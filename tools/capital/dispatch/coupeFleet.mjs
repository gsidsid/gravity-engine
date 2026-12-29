// Hosted Node 24. Use production city and A1 schedules, placement,
// upload scheduler and traffic batches. Replace only the graphics device,
// spills, junction bulbs and contact *sink* with recording equivalents.
// The field camera checks the real thin meshes and imprint separately.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { root, library, Works } from '../terrace/load.mjs'
import { fleetSource, staffStands } from './coupeLens.mjs'
const { chassis,coachSlot,coachworks }=await library('mobility/workshop/identity.ts')
const { registerDye,roadDye }=await library('mobility/workshop/dyes.ts')
const { roadDemand,roadLot }=await library('mobility/trafficPaint.ts')
const { finish,advance }=await library('../view/slices.ts')
const { dispatch }=await library('../urban/carriageways/dispatch.ts')
const { fleet,spec,rolling }=await library('../urban/fleet.ts')
const { orbits }=await library('orbits/survey.ts')
const { sections,circulate }=await library('orbits/traffic.ts')
const { route,registration,departures }=await library('../urban/motorways/timetable.ts')
const { interchange }=await library('orbits/interchange.ts')
const { ramps }=await library('../urban/fleet/ramp.ts')
const files=process.argv.slice(2).filter(f=>f.endsWith('.json'))
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const standing=process.env.STANDING==='1'
const {forecourt,spaces}=standing?await library('garages/parking.ts'):{}
const {garagePlot}=standing?await library('garages/plan.ts'):{}
const {address,building}=standing?await library('../urban/chart.ts'):{}
const {commissionsForStreet}=standing?await library('../urban/commons/commission.ts'):{}
const {plazaPlan}=standing?await library('projectors/survey.ts'):{}
const {postalVans}=standing?await library('courtyards/postSurvey.ts'):{}
const {goodsDraw}=standing?await library('courtyards/goodsDraw.ts'):{}
const {driveReady,circulation}=standing?await library('access/routes.ts'):{}
const read=file=>readFileSync(new URL(file,root),'utf8')
const src=read('urban/carriageways.ts'),placement=read('urban/batches.ts')
const worker=src.slice(src.indexOf('const limits =')).replace('export function* carriageways','function* carriageways')
const projection=placement.slice(placement.indexOf('export function place('),placement.indexOf('export function incline(')).replace('export function place(','function place(')
if(!worker.includes('const index = count++')||!projection)throw Error('batch anchors moved')
// Camera augmentation must also be parsable on the exact reviewed source.
stripTypeScriptTypes(fleetSource(src))
const recording=worker.replace('const index = count++','const index = count++; sample(mesh,p,index,id,lod)')
  .replace('const k=count++','const k=count++; bay(mesh,car,k,id,lod)')
if(standing&&!recording.includes('bay(mesh,car,k,id,lod)'))throw Error('park anchor moved')
const compiled=stripTypeScriptTypes(projection+'\n'+recording)
const names=['hire','sweeper','tractor','shuttle','estate','reefer',...coachworks]
const visible={visible:()=>true}
const counts=()=>names.map(()=>0)
const almost=(a,b,tolerance=.00001)=>Math.abs(a-b)<tolerance
const fail=new Set()
let cases=0,total=0,events=0
function observe(city,theme){
  const draws=[],meshes=[],contacts=[],clips=new Map()
  const parked=[],locations=new Map(),lots=standing?forecourt(city):undefined
  const stakes=standing?new Float32Array(16*(city.houses.length+(city.frontage?.length??0))):null
  const failAt=reason=>fail.add(theme+'/'+reason)
  let batch,express
  const deps={
    Works,advance,roadDemand,roadLot,registerDye,roadDye,chassis,coachSlot,coachworks,fleet,rolling,spec,
    TransformNode:class{setEnabled(){} dispose(){}},
    webOf:()=>undefined,spill:()=>undefined,
    controls:function*(){return {begin(){},finish(){},dispose(){}}},
    rollingContact:()=>({
      place:(m,k,id,bend,range,slot)=>contacts.push({m,k,id,bend,range,slot}),
      commit(){},dispose(){},
    }),
    sample:(mesh,p,index,id,lod)=>draws.push({mesh,p,index,id,lod}),
    bay:(mesh,p,index,id,lod)=>parked.push({mesh,p,index,id,lod}),
    dispatch:function*(...args){
      const submit=yield* dispatch(...args)
      return (...args)=>batch=submit(...args)
    },
    worksMesh:function*(g,material,garage,name){
      const buffers={}
      const mesh={name,buffers,triangles:g.g.idx.length/3,dispose(){},
        thinInstanceSetBuffer(label,buffer){buffers[label]=buffer},
        thinInstanceBufferUpdated(){}}
      if(!(mesh.triangles>0))failAt('empty body '+name)
      meshes.push(mesh)
      yield
      yield
      return mesh
    }
  }
  const make=Function(...Object.keys(deps),compiled+'\nreturn carriageways')(...Object.values(deps))
  const flow=finish(make({getScene:()=>({})},city,theme,{},visible))
  // Compare the private camera address to the completed interchange
  // timetables below. Read-only path lookup, no synthesized cars.
  const guesses=[0,17,61,283,614,733].map(time=>[time,staffStands(city,time,route,departures,coachSlot)])
  console.log('road camera addresses',guesses.map(([time,list])=>time+'='+list.length).join(' '))
  const chunks=sections(orbits(city).loops)
  const paths=city.motorways.map(r=>route(city,r))
  const links=interchange(paths,chunks,registration)
  const service=ramps(city,chunks,links)
  const actual=departures(paths,visible,()=>{},()=>{},links)
  for(const [time,list] of guesses)for(const target of list){
    const {p,number}=target
    if(!actual(time,p).some(c=>c.number===number&&c.id===0&&coachSlot(c.id,c.number,true)===17&&
        Math.hypot(c.p.x-p.x,c.p.y-p.y,c.p.z-p.z)<.001))failAt('wrong camera forecast '+number)
  }
  if(!service)failAt('missing A1')
  const slots=counts().map(()=>[0,0,0]),sample=counts().map(()=>null),street=counts(),arterial=counts()
  const tick=(eye,time,survey=false,waiting)=>{
    draws.length=contacts.length=parked.length=0
    express=actual(time,eye)
    if(service){
      circulate(service.through,visible,time,eye,express,links)
      service.update(time,eye,visible,express)
    }
    flow.update(time,eye,express,waiting)
    const highway=new Set(express),seen=new Set()
    const caps=[0,0,0]
    for(const [i,{mesh,p,index,id,lod}] of draws.entries()){
      const c=contacts[i],car=batch[i],key=id+'/'+lod
      const {motorPhase:phase,motorDemand:demand,matrix:m}=mesh.buffers
      const gauge=car.id,expected=coachSlot(gauge,car.number,highway.has(car))
      if(gauge===0){
        const unit=Math.imul(car.number,0x9e3779b1)>>>27
        if(id!==(unit<2&&highway.has(car)?17:unit<13?10:0))failAt('changed civilian allocation')
      }
      if(gauge===5){
        const unit=Math.imul(car.number+235,0x9e3779b1)>>>27
        if(id!==(unit>=27?16:5))failAt('incorrect freight dispatch')
      }
      if(gauge===1){
        const unit=Math.imul(car.number+47,0x9e3779b1)>>>27
        if(id!==(unit<14?6:unit<20?14:1))failAt('displaced sweeper or assigned courier')
      }
      if(highway.has(car)&&gauge===3){
        const unit=Math.imul(car.number+141,0x9e3779b1)>>>27
        if(id!==(unit<3?15:unit<14?8:unit>=26?13:3))failAt('incorrect rescue dispatch')
      }
      if(!highway.has(car)&&gauge===3){
        const unit=Math.imul(car.number+141,0x9e3779b1)>>>27
        if(id!==(unit<14?8:3))failAt('displaced municipal shuttle')
      }
      if(car.p!==p||id!==expected||chassis(id)!==gauge||mesh.name!=='Urban • traffic '+key||!mesh.isVisible||
        mesh.thinInstanceCount<=index||m!==c.m||16*index!==c.k||c.id!==gauge||c.slot!==id||c.bend!==p.bend||c.range!==car.range)
        failAt('submission '+key)
      if(clips.has(key)&&clips.get(key)!==mesh)failAt('duplicate bank '+key)
      clips.set(key,mesh)
      if(seen.has(p))failAt('duplicated trip '+key)
      seen.add(p)
      caps[lod]++
      slots[id][lod]++
      total++
      const [radius,track]=rolling[gauge],k=index*4
      if(!almost(phase[k],(p.wheel+track*p.yaw)/radius%(2*Math.PI))||
         !almost(phase[k+1],(p.wheel-track*p.yaw)/radius%(2*Math.PI))||
         phase[k+2]!==roadDye(id,car.number)||phase[k+3]!==0||
         !almost(demand[k],track)||!almost(demand[k+1],p.bend)||!almost(demand[k+2],p.signal)||
         !almost(demand[k+3],roadDemand(roadLot(theme,gauge),car.number,p.brake),.00008))
        failAt('optics or phase '+key)
      if(![p.x,p.y,p.z].every((a,j)=>m[16*index+12+j]===Math.fround(a)))failAt('height '+key)
      if(survey){
        if(highway.has(car)){
          arterial[id]++
          if((id===13||id===15||id===17)&&(!sample[id]||sample[id].car.range>car.range)){
            // Range is measured at the road shoulder on a girder, at
            // the platform sill on a lift and one metre up on ramps.
            const miss=h=>Math.abs((p.x-eye.x)**2+(p.y+h-eye.y)**2+(p.z-eye.z)**2-car.range)
            const origin=[0,-.014,1].sort((a,b)=>miss(a)-miss(b))[0]
            if(miss(origin)<.0001)sample[id]={car,time,origin}
          }
        }else {
          street[id]++
          if(!sample[id]||sample[id].car.range>car.range)sample[id]={car,time}
        }
      }
    }
    if(contacts.length!==draws.length+parked.length||caps[0]>242||caps[1]>35||caps[2]>5)failAt('batch cap')
    if(meshes.reduce((n,m)=>n+(m.isVisible?m.thinInstanceCount:0),0)!==draws.length+parked.length)failAt('commit')
    if(standing){
      const spaces=new Set(),used=[0,0,0]
      for(const [j,{mesh,p,index,id,lod}] of parked.entries()){
        const c=contacts[draws.length+j],gauge=chassis(id)
        const {matrix:m,motorDemand:demand,motorPhase:phase}=mesh.buffers,k=4*index
        const key=id+'/'+lod
        if(c.m!==m||c.k!==index*16||c.id!==gauge||c.slot!==id||c.bend!==0||p.id!==id||c.range!==p.range||
          !mesh.isVisible||mesh.name!=='Urban • traffic '+key||p.range>=195**2||seen.has(p)||
          index<mesh.thinInstanceCount-mesh.metadata.parked||index>=mesh.thinInstanceCount)
          failAt('stationary batch '+key)
        if(m[k*4]!==Math.fround(p.c)||m[k*4+8]!==Math.fround(p.s)||
          ![p.x,p.y,p.z].every((v,h)=>m[k*4+12+h]===Math.fround(v))||
          phase[k+2]!==roadDye(id,p.number,p.showroom===true)||phase[k+3]!==0||
          demand[k+2]!==(p.showroom?4:3)||demand[k+1]!==0||phase[k]!==0||phase[k+1]!==0||
          !almost(demand[k+3],roadDemand(roadLot(theme,gauge),p.number,0),.00008))
          failAt('stationary optics or seat '+key)
        seen.add(p);spaces.add(p);used[lod]++
      }
      if(used[0]>18||used[1]>7||used[2]>3||used[2]===3&&(used[1]>6||parked.some(x=>x.lod===2&&!x.p.showroom))||spaces.size!==parked.length||
        meshes.reduce((n,m)=>n+(m.metadata?.parked??0),0)!==parked.length)failAt('stationary budget')
      if(waiting&&waiting.length<=18&&waiting.some(p=>spaces.has(p)!==(p.range<195**2)))
        failAt('missing address')
    }
    return draws
  }
  // Read full corridors of each land use on both the live and alternate
  // city. Let the real 0.89 ms timetable issue budget fill each sample.
  for(const category of [7,4,5,6]){
    const sites=city.wards.filter(w=>w[10]===category).sort((a,b)=>b[2]-a[2])
    for(let k=0;k<3&&sites.length;k++){
      const [x,z,,,y]=sites[Math.floor(k*sites.length/3)]
      const eye={x,y:y+2,z},time=614+k*59+category
      for(let j=0;j<32;j++)tick(eye,time)
      tick(eye,time,true)
    }
  }
  if(service)for(const {belt} of service.belts){
    const {x,y,z}=belt.gate
    for(let k=0;k<4;k++)tick({x,y:y+17,z},733+k*87,true)
  }
  if(!sample[17]){
    for(const [time,list] of guesses){
      if(sample[17])break
      for(const {p} of list){
        if(sample[17])break
        tick({x:p.x,y:p.y+2,z:p.z},time,true)
      }
    }
  }
  const crossings=[]
  for(const [id,item] of sample.entries()){
    if(!item){failAt('absent '+(id===13||id===15||id===17?'through':'street')+' sample '+id);continue}
    const {car,time,origin=0}=item,{p,number}=car
    const path=[]
    // Move perpendicular to the road, retaining a fixed clock, so the
    // target stays first in the sorted queue regardless of culling.
    for(const d of [2,46.97,47.03,195.97,196.03,421,47.02,46.98]){
      let hit
      const desired=d<47?2:d<196?1:0
      for(let i=0;i<60;i++){
        hit=tick({x:p.x,y:p.y+d+origin,z:p.z},time).find(({p:r},j)=>batch[j].number===number&&batch[j].id===car.id&&
          almost(r.x,p.x)&&almost(r.y,p.y)&&almost(r.z,p.z))
        if(hit?.lod===desired)break
      }
      if(!hit||hit.id!==id||hit.lod!==desired)failAt('threshold '+[id,number,d,hit?.id,hit?.lod,desired])
      path.push(hit?.lod??'-')
      events++
    }
    crossings.push(names[id]+' '+number+' '+path.join(''))
  }
  if(!street[14]||!street[6]||!street[1])failAt('absent street courier, parcel or sweeper')
  if(street[13]||street[15]||street[17])failAt('Consul, Sumi or D2 replacing a local run')
  for(const id of [7,8,9,13,15,17])if(!arterial[id])failAt('absent express sample '+id)
  console.log('street',street.join(' '),'express',arterial.join(' '))
  console.log('submissions per mesh',slots.map(v=>v.join('/')).join(' '))
  console.log('same trip thresholds',crossings.join(' | '))
  console.log('loaded banks',clips.size,meshes.length,'triangles',meshes.reduce((n,m)=>n+m.triangles,0))
  if(standing){
    const select=commissionsForStreet(),plazas=plazaPlan(city),vans=postalVans(city)
    const templates=new Uint16Array(stakes.length/16)
    const handling={motor:0,walk:0,post:0}
    let checking=0
    const fittings=goodsDraw({
      part:name=>({name}),request:()=>true,
      stand:(mesh,x,y,z)=>{
        if(!Number.isFinite(x+y+z))failAt('handling matrix')
        if(checking===0)failAt('unexpected postal gear')
        const road=/charging|wheel-stop/.test(mesh.name)
        if(road!==(checking===1))failAt('handling mismatch '+mesh.name)
      }
    },theme,templates)
    for(const w of city.wards){
      if(plazas.at.has(w))continue
      const garage=garagePlot(city,w)
      for(let i=w[8];i<w[8]+w[9];i++){
        const a=address(city,i),f=a[5]
        if(i!==garage?.i&&(f<82||f>89))continue
        const k=i===garage?.i?garage.variant:select(w,a)
        const van=vans.get(i),slot=van?'postal '+i:f>=99&&k>=2?'display '+f+'/'+k:f
        if(van&&(f!==86||k!==3||van.id!==6))failAt('postal plot '+i)
        if(!(van||spaces(f,k).length))continue
        if(locations.has(slot)&&f>=99)continue
        const [x,z,,,y,,c,s]=building(w,a)
        const j=16*i
        stakes[j]=stakes[j+10]=c;stakes[j+2]=-s;stakes[j+8]=s
        stakes[j+5]=stakes[j+15]=1;stakes[j+12]=x;stakes[j+13]=y;stakes[j+14]=z
        templates[i]=f*4+k
        if(f>=82&&f<=89){
          const ready=driveReady(city,w,i)
          const drives=circulation(city,w).paths.filter(p=>p.address===i&&p.kind==='drive')
          if(van&&(ready||!drives.some(p=>p.source==='post')))failAt('postal drive '+i)
          if(ready&&(a[7]%2||!drives.some(p=>p.source==='commons')))failAt('sidewalk traffic '+i)
          checking=van?0:ready?1:2
          const parks=fittings(i,stakes,62,2,ready)
          if(parks!==!!(van||ready))failAt('goods permissions '+i)
          if(parks!==fittings(i,stakes,168,1,ready))failAt('goods LOD '+i)
          if(van)handling.post++
          else if(ready)handling.motor++
          else handling.walk++
          if(!parks||locations.has(slot))continue
        }
        locations.set(slot,{x,y,z,c,s,i,f,k,van})
      }
    }
    const submitted=counts(),levels=[0,0,0],competition={settled:0,full:0,roof:0,indoor:0,shows:0,trios:0}
    for(const {x,y,z,i,f,k,van,c,s} of locations.values()){
      lots.begin();lots.offer(stakes,i,f,k)
      const waitingAtDoor=lots.visible({x,y,z})
      const p=f>=99&&k>=2?waitingAtDoor.find(car=>car.showroom&&car.id===(k===3?f===100?17:f-86:f-89)):waitingAtDoor[0]
      if(!p){failAt('hidden bay '+i);continue}
      if(van&&(p.id!==6||Math.hypot(x+c*van.x+s*van.z-p.x,y+van.y-p.y,z-s*van.x+c*van.z-p.z)>.006))
        failAt('postal registration '+i)
      const keys=new Set()
      for(const h of [1.37,2,4.19,4.61,30.97,31.03,86.97,87.03,194.97,195.03,11]){
        const eye={x:p.x,y:p.y+h,z:p.z},waiting=lots.visible(eye)
        const level=h<31?2:h<87?1:h<195?0:-1
        // Exchange the same real registration in isolation. Looking down
        // from above a showroom, both reserved close places can be nearer
        // to cars on the roof, so the threshold and ranking are independent.
        const settle=(cars,expected)=>{
          for(let j=0;j<128;j++){
            tick(eye,735,false,cars)
            if(parked.length===expected.size&&parked.every(q=>expected.get(q.p)===q.lod))return true
          }
          return false
        }
        if(!settle([p],level<0?new Map():new Map([[p,level]])))
          failAt('parked threshold '+[f,k,p.id,h,level])
        // Recompute the entire queue using world positions, without
        // trusting either the supplied ranges or the order from visible().
        const distance=q=>Math.hypot(q.x-eye.x,q.y-eye.y,q.z-eye.z)
        const rank=waiting.slice().sort((a,b)=>distance(a)-distance(b))
        const floor=rank.filter(q=>q.showroom&&Math.abs(q.y-eye.y+1.6)<2.8&&distance(q)<23).slice(0,3)
        const expected=new Map(),places=floor.length===3?[18,6,3]:[18,7,2]
        for(const q of [...floor,...rank.filter(q=>!floor.includes(q))]){
          const d=distance(q)
          if(!almost(q.range,d*d))failAt('parked distance '+[f,k,q.id,h])
          const desired=d<31&&places[2]?2:d<87&&places[1]?1:d<195&&places[0]?0:-1
          if(desired<0)continue
          places[desired]--;expected.set(q,desired)
        }
        if(!settle(waiting,expected)){
          const observed=parked.map(q=>q.p.number+'/'+q.lod)
          const wanted=[...expected].map(([q,lod])=>q.number+'/'+lod)
          failAt('parked ranking '+[f,k,h,observed.join(' '),'expected '+wanted.join(' ')])
        }else{
          competition.settled++
          if(floor.length>0){
            competition.indoor++
            competition.shows+=floor.length
            if(floor.length===3)competition.trios++
            const exhibits=parked.filter(q=>q.lod===2&&q.p.showroom)
            if(floor.some(q=>!exhibits.some(x=>x.p===q)))failAt('indoor display demoted '+[f,k,h])
          }
          if(level===2&&expected.get(p)!==2){
            const close=parked.filter(q=>q.lod===2)
            if(close.length!==2||close.some(q=>distance(q.p)>=distance(p)))
              failAt('close slots not occupied by nearer cars '+[f,k,h])
            competition.full++
            if(p.showroom&&close.every(q=>q.p.y>p.y+3&&!q.p.showroom))competition.roof++
          }
        }
        for(const {p,id,lod} of parked){
          submitted[id]++;levels[lod]++;keys.add(p.number)
        }
      }
      if(keys.size!==spaces(f,k).length+(van?1:0))failAt('lost parked body '+f)
      lots.begin()
      tick({x,y,z},735,false,lots.visible({x,y,z}))
      if(parked.length)failAt('orphaned car after lease removal')
    }
    console.log('standing families',Array.from(locations.keys()),'submissions',submitted,'levels',levels,'handling',handling,'competition',competition)
    if([...locations.keys()].some(k=>String(k).startsWith('display '))&&(!competition.roof||competition.shows<18||!competition.trios))
      failAt('no crossover above showroom')
    if(!handling.motor||!handling.walk||handling.post!==vans.size)failAt('incomplete delivery coverage')
    if(![99,100,101].every(f=>locations.has(f)&&locations.has('display '+f+'/2')&&locations.has('display '+f+'/3'))||!levels.every(Boolean))failAt('missing parking fixture')
    if(vans.size!==3||![...vans.keys()].every(i=>locations.has('postal '+i)))failAt('missing postal van')
  }
  flow.dispose()
}
for(const file of files){
  const plan=JSON.parse(readFileSync(file,'utf8')),city=plan.capital??plan,theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  cases++
  console.log(file,theme,names.join(' '))
  observe(city,theme)
}
console.log({cases,total,events,issues:fail.size})
for(const report of [...fail].slice(0,80))console.log('FAIL',report)
if((!cases||fail.size)&&process.env.STRICT!=='0')process.exitCode=1
