import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { horizonPose, installed } from '../../src/sandbox/flightdeck/regulation.ts'
import { bodyOf, goTo } from '../../src/sandbox/simulation/body.ts'
import { body, dot, mag, sub, surfaceVelocity } from '../../src/sandbox/simulation/frames.ts'
import { launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { validSave } from '../../src/sandbox/simulation/schema.ts'
import { offsetOn, vectorOn } from '../../src/sandbox/simulation/stations.ts'
import { checkpoint, checkEntry, courseEvidence, observePlans, plansDuring, restoreOnce } from './native-entry.mjs'

function original(site){
  const {setup}=launchParameters(site==='forest'?'?flight=forest&day=7':'?flight=spaceport','kestrel')
  goTo(setup)
  const radius=bodyOf(setup).radius_m
  const craft={time_s:0,position_m:[radius+500,0,0],velocity_m_s:[0,250,0],fuel_kg:setup.fuel}
  const station={...craft,position_m:[radius+200000,0,0],fuel_kg:0}
  const air={state:craft,thermal:{skin_k:295,core_k:295,coating_kg:0},heat_w:0,dynamic_pressure_pa:0,
    airspeed_m_s:0,vertical_m_s:0,horizontal_m_s:0,thrust_n:0,failed:false,ground_m:400,landed:true,crashed:false}
  return {...setup,version:1,craft,station,air,complete:true,pose:horizonPose(craft),systems:installed('kestrel',true,true)}
}
function course(site){
  const x=-620,z=-2760,yaw=site==='forest'?Math.PI/2:-.73
  return {x,z,yaw,pitch:.38,length:640,margin:site==='forest'?27:35,
    evidence:site==='forest'?{roots:84}:{addresses:62,ward:[100,50]},
    points:Array.from({length:121},(_,i)=>({east:x+Math.cos(yaw)*i*160/30,south:z+Math.sin(yaw)*i*160/30,
      altitude:i===71?180:150,roof:i===71?145:null,ground:101}))}
}

for(const site of ['city','forest'])test(site+' checkpoint starts on the course at 160 m/s relative to rotating ground',()=>{
  const saved=original(site),route=course(site),prior=structuredClone(saved)
  const {save,altitude}=checkpoint(saved,site,route,190)
  assert.deepEqual(saved,prior)
  assert.ok(validSave(JSON.parse(JSON.stringify(save))))
  assert.equal(altitude,site==='forest'?200:180)
  assert.ok(Math.abs(mag(save.craft.position_m)-bodyOf(save).radius_m-altitude)<1e-6)
  const [a,b]=offsetOn(save.place,save.craft)
  assert.ok(Math.hypot(a-route.x,b-route.z)<1e-6)
  const expected=vectorOn(save.place,[160*Math.cos(route.yaw),0,160*Math.sin(route.yaw)])
  assert.ok(mag(sub(surfaceVelocity(save.craft),expected))<1e-6)
  assert.ok(dot(body(save.pose).nose,expected)>159.99)
  assert.equal(save.air.ground_m,undefined)
  assert.equal(save.air.landed,false)
  assert.equal(save.complete,false)
  assert.equal(save.systems.switches.hold,true)
  assert.equal(save.systems.switches.brake,false)
  assert.equal(save.systems.gear,0)
})

test('reject the wrong world, missing trees, unsafe roof, skewed line and nonzero start clock',()=>{
  const save=original('forest'),route=course('forest')
  assert.throws(()=>checkpoint(save,'city',course('city')),/launch/)
  assert.throws(()=>checkpoint(save,'forest',route),/course/)
  route.points[71].roof=180
  assert.throws(()=>checkpoint(save,'forest',route,190),/course/)
  route.points[71].roof=null
  route.points[33].south++
  assert.throws(()=>checkpoint(save,'forest',route,190),/course/)
  save.craft.time_s=save.station.time_s=1
  assert.throws(()=>checkpoint(save,'forest',course('forest'),190),/launch/)
})

test('the single restore reinstates the observer immediately and notices a rejected native pose',()=>{
  class Worker extends EventTarget { sent=[]; postMessage(q){this.sent.push(q)} }
  const post=Worker.prototype.postMessage,p={errors:[]},worker=new Worker()
  const stock=original('forest'),prepared=checkpoint(stock,'forest',course('forest'),190)
  runInNewContext('('+restoreOnce+')(prepared)',{Worker,prepared,window:{__live:p},performance})
  const query={kind:'restore',save:stock},pilot={kind:'pilot',dt:.125}
  worker.postMessage(pilot)
  worker.postMessage(query)
  assert.equal(Worker.prototype.postMessage,post)
  worker.postMessage(query)
  assert.equal(worker.sent[0],pilot)
  assert.equal(worker.sent[1].save,prepared.save)
  assert.equal(worker.sent[2],query)
  worker.dispatchEvent(new MessageEvent('message',{data:{kind:'landing'}}))
  assert.deepEqual(p.errors,[])
  worker.dispatchEvent(new MessageEvent('message',{data:{kind:'tick',tick:{setup:stock,craft:{state:stock.craft}}}}))
  assert.match(p.errors[0],/accept entry/)
})

test('include only submitted distance by the deadline, reject lateral displacement',()=>{
  const route=course('forest'),restore={sent:1,received:2,altitude:200}
  const row=(ms,t,d)=>({ms,t,focus:[route.x,route.z+d],offset:[route.x,route.z+d],
    altitude:200,ground:101,alpha:Math.PI+route.yaw,beta:Math.PI/2-route.pitch})
  const log={route,restore,before:row(80,0,0),frames:[row(200,0,0),row(4080,2,302),row(4110,2.1,315)],start:100,errors:[]}
  const result=courseEvidence(log)
  assert.deepEqual(log.errors,[])
  assert.equal(result.alongM,302)
  assert.equal(result.metresPerSimSecond,151)
  assert.equal(result.metresPerWallSecond,75.5)
  log.frames[1].focus[0]=log.frames[1].offset[0]=route.x+14
  courseEvidence(log)
  assert.match(log.errors[0],/off-course/)
})

test('untimed restore still requires paused, accepted, settled camera and terrain',()=>{
  const route=course('forest'),restore={sent:1,received:2,altitude:200}
  const before={status:'Paused',t:0,cam:'track',view:'flight',calls:2,covered:true,whole:true,lighting:true,
    lensReady:true,focus:[route.x,route.z],altitude:200,ground:100,alpha:Math.PI+route.yaw,beta:Math.PI/2-route.pitch}
  const log={route,restore,before,errors:[]}
  checkEntry(log)
  assert.deepEqual(log.errors,[])
  for(const edit of [{running:true},{lensReady:false},{calls:0},{beta:.2},{altitude:199},{focus:[0,0]}]){
    const errors=[]
    checkEntry({...log,before:{...before,...edit},errors})
    assert.ok(errors.length)
  }
  restore.received=undefined
  checkEntry(log)
  assert.ok(log.errors.length)
})

test('passive forecasts preserve all messages, count carry-in and unfinished intervals',()=>{
  class Worker extends EventTarget { sent=[]; postMessage(q){this.sent.push(q)} }
  const worker=new Worker(),p={errors:[],start:100,plans:[],frames:[]}
  let ms=40
  runInNewContext('('+observePlans+')()',{Worker,window:{__live:p},performance:{now:()=>ms}})
  const q={kind:'plan',spec:{scope:'local'},snapshot:{craft:{state:{time_s:1}}},revision:7}
  const answer=()=>worker.dispatchEvent(new MessageEvent('message',{data:{kind:'forecast',revision:7,track:{coast:[1,2]}}}))
  worker.postMessage(q)
  ms=250;answer()
  ms=500;worker.postMessage(q)
  ms=590;answer()
  ms=4000;worker.postMessage(q)
  ms=4110;answer()
  assert.equal(worker.sent.length,3)
  assert.ok(worker.sent.every(m=>m===q))
  assert.deepEqual(p.errors,[])
  assert.ok(p.plans.every(m=>!m.snapshot&&m.returnedRevision===7))
  assert.deepEqual(plansDuring(p),{posted:2,alreadyInFlight:1,returned:2,forecasts:2,pending:1,knots:4,outstandingMs:340})
})
