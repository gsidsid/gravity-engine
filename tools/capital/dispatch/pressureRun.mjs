// Scene-less worker replay. Real lanes, speed laws, interchanges and
// carriage submissions. Record only the sinks for graphics and lighting.
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {root,library,Works} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {chassis,coachSlot}=await library('mobility/workshop/identity.ts')
const {fleet,spec,rolling,lamps}=await library('../urban/fleet.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {registerDye,roadDye}=await library('mobility/workshop/dyes.ts')
const {roadDemand,roadLot}=await library('mobility/trafficPaint.ts')
const {lampPair}=await library('../urban/fleet/rampLamp.ts')
const {place}=await library('../urban/placements.ts')
const {route,registration,departures}=await library('../urban/motorways/timetable.ts')
const {interchange}=await library('orbits/interchange.ts')
const {sections}=await library('orbits/traffic.ts')
const {orbits}=await library('orbits/survey.ts')
const source=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const body=source('urban/carriageways'),lights=source('urban/carriageways/lighting')
const worker=body.slice(body.indexOf('const limits ='),body.indexOf('/** Distinct vehicles share'))
const glow=lights.slice(lights.indexOf('export function spill')).replace('export function spill','function spill')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')),city=streetPlan(raw.capital??raw)
const theme=['alpine','badlands','ice'][city.gate[6]]
const beams=new Set(),halos=[],pipe={lamps:beams,haze:{local:new Set()},frame:{sunward:{y:-.15},air:{}}}
const parent={getScene(){},getWorldMatrix(){},onDisposeObservable:{addOnce(){}}}
const bySlot=new Map()
let receiver,glass,bank
const dep={
  fleet,Works,place,rolling,lamps,lampPair,coupeLamps,chassis,coachSlot,registerDye,roadDye,roadDemand,roadLot,
  Vector3:class{},EMBER:12,lowBeam:()=>1,rearLamp:()=>10,pipelineOf:()=>pipe,
  halo:(data,j,m,x,y,z)=>halos.push([x,y,z]),
  surfaceLamp:(p,m,x,y,z)=>Object.assign(p,{x,y,z}),
  cutLights(){},webOf:()=>({follow:(mesh,shadow)=>{mesh.cast=shadow}}),portPaint(){},
  worksMesh:function*(g,t,r,name){
    bank={name,onDisposeObservable:{addOnce(){}},buffers:{},
      thinInstanceSetBuffer(key,v){this.buffers[key]=v},
      thinInstanceBufferUpdated(){},dispose(){}}
    return bank
  }
}
const make=Function(...Object.keys(dep),stripTypeScriptTypes(worker+'\n'+glow)+';return {batch,spill}')(...Object.values(dep))
const motion=make.spill(parent)
const marks={place:(m,k,id,bend,range,slot,d=0)=>{receiver={m,k,d}}}
const film={place:(sheet,m,k)=>{glass={m,k};return 0}}
function asset(slot,lod){
  const key=[slot,lod].join('/')
  if(!bySlot.has(key)){
    const gen=make.batch(parent,parent,theme,{},slot,lod,marks,film)
    let next
    do{next=gen.next()}while(!next.done)
    bySlot.set(key,{flow:next.value,mesh:bank})
  }
  return bySlot.get(key)
}
const reports={},records=new Map()
let frames=0,total=0,loaded=0,bridged=0,handoffs=0,photos=0,dispersion=0,heightError=0,edge=0,instances=0
const paths=(city.motorways??[]).map(r=>route(city,r))
const links=interchange(paths,sections(orbits(city).loops),registration)
for(const path of paths){
  const observe=departures([path],{visible:()=>true},()=>{},()=>{},links)
  const steps=Math.max(1,Math.ceil(path.length/1800))
  for(let i=0;i<steps;i++)for(const t of [0,31,72.3,171,436,681.6]){
    const travel=((i+.5)/steps-.5)*path.length
    const eye={x:path.x+path.c*travel,y:path.y,z:path.z-path.s*travel}
    frames++
    for(const car of observe(t,eye)){
      const {p,id,number,deflection:d=0}=car
      const slot=coachSlot(id,number,true),compact=id===0||id===4
      total++
      if(d){
        assert(compact&&Math.abs(d-.0119)<1e-8)
        loaded++
        const stat=reports[slot]??={drive:0,lift:0,seam:0}
        stat.drive++
        if(p.grade){stat.seam++;bridged++}
        if(p.y<path.y-.05){stat.lift++;handoffs++}
        const zone=p.grade?'seam':p.y<path.y-.05?'lift':'ordinary'
        records.set(slot+'/'+zone,car)
        if(!p.grade&&p.y>=path.y-.05){
          const x=Math.min(...[path.road[0],path.road.at(-1)].map(a=>Math.hypot(p.x-a[0],p.z-a[2])))
          if(x>18){
            heightError=Math.max(heightError,Math.abs(p.y+d-path.y-.0004))
            photos++
          }
        }
      }else if(compact)records.set(slot+'/exchange',car)
      else if(slot<6)records.set(slot+'/heavy',car)
    }
  }
  // At both transfers verify actual ownership just before and after the
  // lift releases, including selected orbital exchanges that stay unloaded.
  for(const lane of path.lanes.filter(a=>a.clock))for(const end of [-1,1]){
    const [x,y,z]=path.road[end===1?0:path.road.length-1]
    const eye={x,y,z}
    for(let k=0;k<10;k++){
      const {id,number}=registration(lane.seed,k)
      if(id!==0&&id!==4)continue
      const t=k*lane.period-lane.phase+(end===lane.hand?0:lane.duration)
      const rows=[]
      for(const delta of [-.0001,0,.0001]){
        const near=observe(t+delta,eye).filter(c=>Math.hypot(c.p.x-x,c.p.z-z)<13.5&&c.id===id&&c.number===number&&
          c.p.dx*path.c*lane.hand-c.p.dz*path.s*lane.hand>.99)
        if(near.length===1)rows.push(near[0])
      }
      if(rows.length!==3)continue
      for(const q of rows){
        const a=rows[0].p,b=q.p
        edge=Math.max(edge,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z))
        assert.equal(q.deflection??0,rows[0].deflection??0)
      }
    }
  }
}
for(const [key,car] of records){
  const {p,id,number,deflection:d=0}=car,slot=coachSlot(id,number,true)
  const compact=id===0||id===4
  for(const lod of [0,1,2]){
    const {flow,mesh}=asset(slot,lod)
    flow.begin();flow.submit(car);flow.cast(car);flow.commit()
    const {matrix:m,motorLoad:loads}=mesh.buffers
    assert.equal(!!loads,compact)
    assert.equal(loads?.[0]??0,Math.fround(d))
    assert.equal(receiver.d,d)
    assert(receiver.m===m&&glass.m===m)
    if(!lod)assert.deepEqual([...mesh.cast.slice(0,16)],[...m.slice(0,16)])
    const predicted=(x,y,z)=>[0,1,2].map(i=>m[12+i]+m[i]*x+m[i+4]*y+m[i+8]*z)
    const check=(a,b)=>{dispersion=Math.max(dispersion,Math.hypot(...a.map((q,i)=>q-b[i])))}
    halos.length=0
    motion.update([{...car,range:4}])
    const [gap,h,front,back]=slot===17?coupeLamps:lamps[id]
    const guide=[0,4,10,11,17].includes(slot)
    const head=slot===0?.6328:slot===4?.6954:h
    const tail=slot===0?.618:slot===4?.611:slot===17?.605:h
    for(const [i,beam] of [...beams].slice(0,2).entries()){
      const offset=i?back:front,sign=i?-1:1
      check(predicted(0,h,offset+sign*.085),[beam.from.x,beam.from.y,beam.from.z])
      for(const s of [-1,1])check(predicted(gap*s,i?tail:head,offset+sign*(guide?.018:.085)),halos[2*i+(s===-1?0:1)])
    }
    const parked={x:1,y:2,z:3,c:1,s:0,range:1,number,showroom:true}
    flow.begin();flow.park(parked,marks);flow.commit()
    assert.equal(receiver.d,0)
    assert.equal(loads?.[0]??0,0)
    flow.begin();flow.submit({...car,deflection:undefined});flow.commit()
    assert.equal(loads?.[0]??0,0)
    instances++
  }
}
const report={theme,frames,instances,total,loaded,bridged,handoffs,photos,dispersion,heightError,edge,reports}
console.log(JSON.stringify(report))
writeFileSync('pressureRun.json',JSON.stringify(report,null,2))
assert(loaded>0&&photos>0&&heightError<.00001)
assert(dispersion<.003&&edge<.002,'lamp or lift alignment')
