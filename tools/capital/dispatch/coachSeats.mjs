// Hosted Node 24. Use production city and A1 schedules, placement,
// upload scheduler and traffic batches. Replace only the graphics device,
// spills, junction bulbs and contact *sink* with recording equivalents.
// The field camera checks the real thin meshes and imprint separately.
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { root, library, Works } from '../terrace/load.mjs'
import { fleetSource } from './coachlens.mjs'
const { chassis,coachSlot,coachworks }=await library('mobility/workshop/identity.ts')
const { roadDemand,roadLot }=await library('mobility/trafficPaint.ts')
const { finish,advance }=await library('../view/slices.ts')
const { dispatch }=await library('../urban/carriageways/dispatch.ts')
const { fleet,spec,rolling }=await library('../urban/fleet.ts')
const { orbits }=await library('orbits/survey.ts')
const { sections,circulate }=await library('orbits/traffic.ts')
const { route,registration }=await library('../urban/motorways/timetable.ts')
const { interchange }=await library('orbits/interchange.ts')
const { ramps }=await library('../urban/fleet/ramp.ts')
const files=process.argv.slice(2).filter(f=>f.endsWith('.json'))
const themes=(process.env.THEMES??'alpine,badlands,ice').split(',')
const read=file=>readFileSync(new URL(file,root),'utf8')
const src=read('urban/carriageways.ts'),placement=read('urban/batches.ts')
const worker=src.slice(src.indexOf('const limits =')).replace('export function* carriageways','function* carriageways')
const projection=placement.slice(placement.indexOf('export function place('),placement.indexOf('export function incline(')).replace('export function place(','function place(')
if(!worker.includes('const index = count++')||!projection)throw Error('batch anchors moved')
// Camera augmentation must also be parsable on the exact reviewed source.
stripTypeScriptTypes(fleetSource(src))
const recording=worker.replace('const index = count++','const index = count++; sample(mesh,p,index,id,lod)')
const compiled=stripTypeScriptTypes(projection+'\n'+recording)
const names=['hire','sweeper','tractor','shuttle','estate','reefer',...coachworks]
const visible={visible:()=>true}
const counts=()=>names.map(()=>0)
const almost=(a,b,tolerance=.00001)=>Math.abs(a-b)<tolerance
const fail=new Set()
let cases=0,total=0,events=0
function observe(city,theme){
  const draws=[],meshes=[],contacts=[],clips=new Map()
  const failAt=reason=>fail.add(theme+'/'+reason)
  let batch,express
  const deps={
    Works,advance,roadDemand,roadLot,chassis,coachSlot,coachworks,fleet,rolling,spec,
    TransformNode:class{setEnabled(){} dispose(){}},
    webOf:()=>undefined,spill:()=>undefined,
    controls:function*(){return {begin(){},finish(){},dispose(){}}},
    rollingContact:()=>({
      place:(m,k,id,bend,range)=>contacts.push({m,k,id,bend,range}),
      commit(){},dispose(){},
    }),
    sample:(mesh,p,index,id,lod)=>draws.push({mesh,p,index,id,lod}),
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
  const chunks=sections(orbits(city).loops)
  const links=interchange(city.motorways.map(r=>route(city,r)),chunks,registration)
  const service=ramps(city,chunks,links)
  if(!service)failAt('missing A1')
  const slots=counts().map(()=>[0,0,0]),sample=counts().map(()=>null),street=counts(),arterial=counts()
  const tick=(eye,time,survey=false)=>{
    draws.length=contacts.length=0
    express=[]
    if(service){
      circulate(service.through,visible,time,eye,express,links)
      service.update(time,eye,visible,express)
    }
    flow.update(time,eye,express)
    const highway=new Set(express),seen=new Set()
    const caps=[0,0,0]
    for(const [i,{mesh,p,index,id,lod}] of draws.entries()){
      const c=contacts[i],car=batch[i],key=id+'/'+lod
      const {motorPhase:phase,motorDemand:demand,matrix:m}=mesh.buffers
      const gauge=car.id,expected=coachSlot(gauge,car.number)
      if(car.p!==p||id!==expected||chassis(id)!==gauge||mesh.name!=='Urban • traffic '+key||!mesh.isVisible||
        mesh.thinInstanceCount<=index||m!==c.m||16*index!==c.k||c.id!==gauge||c.bend!==p.bend||c.range!==car.range)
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
         !almost(demand[k],track)||!almost(demand[k+1],p.bend)||!almost(demand[k+2],p.signal)||
         !almost(demand[k+3],roadDemand(roadLot(theme,gauge),car.number,p.brake),.00008))
        failAt('optics or phase '+key)
      if(![p.x,p.y,p.z].every((a,j)=>m[16*index+12+j]===Math.fround(a)))failAt('height '+key)
      if(survey){
        if(highway.has(car))arterial[id]++
        else {
          street[id]++
          if(!sample[id]||sample[id].car.range>car.range)sample[id]={car,time}
        }
      }
    }
    if(contacts.length!==draws.length||caps[0]>242||caps[1]>35||caps[2]>5)failAt('batch cap')
    if(meshes.reduce((n,m)=>n+(m.isVisible?m.thinInstanceCount:0),0)!==draws.length)failAt('commit')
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
  const crossings=[]
  for(const [id,item] of sample.entries()){
    if(!item){failAt('absent street sample '+id);continue}
    const {car,time}=item,{p,number}=car
    const path=[]
    // Move perpendicular to the road, retaining a fixed clock, so the
    // target stays first in the sorted queue regardless of culling.
    for(const d of [2,46.97,47.03,195.97,196.03,421,47.02,46.98]){
      let hit
      const desired=d<47?2:d<196?1:0
      for(let i=0;i<60;i++){
        hit=tick({x:p.x,y:p.y+d,z:p.z},time).find(({p:r},j)=>batch[j].number===number&&batch[j].id===car.id&&
          almost(r.x,p.x)&&almost(r.y,p.y)&&almost(r.z,p.z))
        if(hit?.lod===desired)break
      }
      if(!hit||hit.id!==id||hit.lod!==desired)failAt('threshold '+[id,number,d,hit?.id,hit?.lod,desired])
      path.push(hit?.lod??'-')
      events++
    }
    crossings.push(names[id]+' '+number+' '+path.join(''))
  }
  for(const id of [7,8,9])if(!arterial[id])failAt('absent express sample '+id)
  console.log('street',street.join(' '),'express',arterial.join(' '))
  console.log('submissions per mesh',slots.map(v=>v.join('/')).join(' '))
  console.log('same trip thresholds',crossings.join(' | '))
  console.log('loaded banks',clips.size,meshes.length,'triangles',meshes.reduce((n,m)=>n+m.triangles,0))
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
