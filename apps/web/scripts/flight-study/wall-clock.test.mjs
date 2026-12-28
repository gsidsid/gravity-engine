import test from 'node:test'
import assert from 'node:assert/strict'
import { deadlines,pointAt,summarizeWall,wallHarness } from './wall-clock.mjs'
import { liveEvidence } from './wall-live.mjs'

test('deadline slots include startup and terminal stalls and do not bank surplus updates',()=>{
  const frames=[10,12,40,100,115].map(dt=>({ms:500+dt}))
  assert.deepEqual(deadlines(frames,500,100,30),{total:3,missed:0,longest:0})
  assert.deepEqual(deadlines(frames,500,100,60),{total:6,missed:3,longest:2})
  assert.deepEqual(deadlines([{ms:5010},{ms:6000}],1000,4000,60),{total:240,missed:240,longest:240})
})

function run(){
  const points=Array.from({length:121},(_,i)=>({east:i*160/30,south:0,ground:i/4,altitude:16+i/4}))
  const route={x:0,z:0,yaw:0,pitch:.38,margin:16,length:640,points,evidence:{desert:1,sand:1}}
  const output=[1280,720],mission='dune',place=[12,34],wallStart=100
  const ages=[0,719,1200,2120,3240,4200]
  const frames=ages.map((age,index)=>{
    const point=Math.min(120,age*30/1000),clockMs=wallStart+age,p=pointAt(points,point)
    const focus=[p.east,0],view=Array(16).fill(0)
    view[2]=-1
    return {index,point,t:point/30,clockMs,ms:clockMs+20,began:clockMs+1,cpu:19,dt:index?age-ages[index-1]:null,
      quarter:Math.floor(point/30),focus,offset:focus,altitude:p.altitude,chart:place,theme:mission,mission,
      level:2,dest:2,requested:2,band:'ship',active:true,low:true,range:61,fov:.75,eye:[-59,20,0],
      view,projection:view,output,render:output,ground:[p.ground],observer:[p.east-59,30,0],below:p.ground,
      whole:true,lighting:true,calls:15,activeMeshes:25,tiles:{covered:true,focused:true,lensReady:index!==2}}
  })
  return {frames,route,wallStart,launch:{mission,world:'dune',place,output},origin:{time:0,place},
    steps:120,rate:30,speed:160,mode:'timed',site:'dune',timed:true,done:true,ready:1,whole:1,errors:[],shots:[]}
}

test('nonuniform wall samples retain the survey, pose and quality checks',async()=>{
  const {routeSummary}=await wallHarness()
  const log=run()
  routeSummary(log)
  const wall=summarizeWall(log)
  assert.deepEqual(log.errors,[])
  assert.equal(log.timing,undefined)
  assert.equal(wall.updates,5)
  assert.equal(wall.overrunMs,220)
  assert.ok(Math.abs(wall.metresByDeadline-518.4)<1e-6)
  assert.equal(wall.endpointMetres,640)
  assert.equal(wall.heldMs['pending lens'],920)
  for(const alter of [
    l=>l.frames[1].focus[0]++,
    l=>l.frames[2].clockMs++,
    l=>l.frames[3].t=.1,
    l=>l.frames.pop(),
    l=>l.frames[1].fov=1,
    l=>l.route.points[118].ground+=1,
    l=>l.frames[2].calls=0,
  ]){
    const broken=run()
    alter(broken)
    routeSummary(broken)
    assert.ok(broken.errors.length,'Failed to reject '+alter)
  }
})

test('native smoke requires a running simulation, trusted input and an optical response',()=>{
  const make=()=>{
    const base={view:'flight',mission:'forest',cam:'track',calls:30,focus:[0,0],t:0,level:2,dest:2,range:56}
    return {errors:[],done:true,start:100,launch:{mission:'forest'},before:{...base,status:'Paused',running:false},
      frames:[500,1500,2500,4100].map((ms,i)=>({...base,ms,running:true,t:i*.6,focus:[i,0],
        ...i===1?{level:2.1,dest:2.1,range:78}:{}})),
      events:[{ms:100,code:'KeyP',trusted:true},{ms:1000,dy:160,dest:2,level:2,trusted:true},
        {ms:2000,dy:-160,dest:2.1,level:2.1,trusted:true}]}
  }
  const log=make()
  assert.deepEqual(liveEvidence(log,4000,'forest').wheel.map(w=>w.responseMs),[500,500])
  assert.deepEqual(log.errors,[])
  for(const alter of [l=>l.events[1].trusted=false,l=>l.frames[1].range=56,l=>l.frames.forEach(f=>f.t=0)]){
    const broken=make()
    alter(broken)
    liveEvidence(broken,4000,'forest')
    assert.ok(broken.errors.length)
  }
})
