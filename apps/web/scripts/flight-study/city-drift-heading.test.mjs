import test from 'node:test'
import assert from 'node:assert/strict'
import {checkpoint,entryHeading,courseEvidence,checkEntry} from './native-entry.mjs'
import {bodyOf,goTo,RADIUS} from '../../src/sandbox/simulation/body.ts'
import {surfaceVelocity,mag,dot,body,sub} from '../../src/sandbox/simulation/frames.ts'
import {launchParameters} from '../../src/sandbox/simulation/launch.ts'
import {validSave} from '../../src/sandbox/simulation/schema.ts'
import {vectorOn} from '../../src/sandbox/simulation/stations.ts'
import {horizonPose,installed} from '../../src/sandbox/flightdeck/regulation.ts'

function launch(){
  const {setup}=launchParameters('?flight=spaceport','kestrel')
  goTo(setup)
  const craft={time_s:0,position_m:[RADIUS+500,0,0],velocity_m_s:[0,250,0],fuel_kg:setup.fuel}
  const station={...craft,position_m:[RADIUS+200000,0,0],fuel_kg:0}
  const air={state:craft,thermal:{skin_k:295,core_k:295,coating_kg:0},heat_w:0,dynamic_pressure_pa:0,
    airspeed_m_s:0,vertical_m_s:0,horizontal_m_s:0,thrust_n:0,failed:false,ground_m:400,landed:true,crashed:false}
  const save={...setup,version:1,craft,station,air,complete:true,pose:horizonPose(craft),systems:installed('kestrel',true,true)}
  const x=-812.79,z=4674.25,yaw=-2.44906567
  const route={x,z,yaw,pitch:.62,margin:35,length:640,evidence:{addresses:26,ward:[-1147,4396]},
    points:Array.from({length:121},(_,i)=>({east:x+Math.cos(yaw)*i*160/30,south:z+Math.sin(yaw)*i*160/30,
      altitude:709,roof:674,ground:218}))}
  return {save,route}
}

test('crosswind turns only the initial city flight vector and craft, respecting the rotating ground',()=>{
  const {save,route}=launch()
  const old=structuredClone({save,route})
  const original=checkpoint(save,'city',route)
  assert.deepEqual(original,checkpoint(save,'city',route,undefined,false))
  const turned=checkpoint(save,'city',route,undefined,true)
  assert.deepEqual(old,{save,route})
  assert.equal(turned.altitude,original.altitude)
  assert.deepEqual(turned.save.craft.position_m,original.save.craft.position_m)
  assert.deepEqual(turned.save.systems,original.save.systems)
  assert.deepEqual(turned.save.station,original.save.station)
  assert.equal(turned.save.weather,original.save.weather)
  for(const [entry,delta] of [[original,0],[turned,Math.PI/90]]){
    const yaw=route.yaw+delta
    const expected=vectorOn(save.place,[160*Math.cos(yaw),0,160*Math.sin(yaw)])
    const v=surfaceVelocity(entry.save.craft)
    assert.ok(validSave(entry.save))
    assert.ok(mag(sub(v,expected))<1e-8)
    assert.ok(Math.abs(mag(v)-160)<1e-8)
    assert.ok(dot(v,body(entry.save.pose).nose)>159.99)
    assert.deepEqual(entry.save.air.state,entry.save.craft)
  }
  assert.throws(()=>checkpoint(save,'forest',route,190,true),/requires city/)
  assert.throws(()=>checkpoint(save,'city',route,undefined,3),/requires city/)
})

test('crosswind markers, device-independent initial pose and the old 10 m limit are mandatory',()=>{
  const {save,route}=launch(),entry=checkpoint(save,'city',route,undefined,true)
  const host={options:{crosswind:true},site:'city'}
  const before={ms:50,t:0,status:'Paused',cam:'track',view:'flight',whole:true,lighting:true,calls:8,
    covered:true,lensReady:true,focus:[route.x,route.z],offset:[route.x,route.z],altitude:709,ground:218,
    alpha:Math.PI+route.yaw,beta:Math.PI/2-route.pitch,velocity:entry.save.craft.velocity_m_s}
  const log={crosswindDeg:2,site:'city',query:'spaceport',launch:{mission:'spaceport',place:save.place},
    before,route,start:100,restore:{altitude:709,sent:1,received:12},errors:[]}
  goTo()
  assert.equal(entryHeading(host,log),2)
  assert.equal(RADIUS,bodyOf().radius_m)
  assert.throws(()=>entryHeading({...host,options:{}},log),/Mismatched/)
  assert.throws(()=>entryHeading(host,{...log,crosswindDeg:0}),/Mismatched/)
  assert.throws(()=>entryHeading(host,{...log,before:{...before,velocity:[0,0,0]}}),/velocity/)
  checkEntry(log)
  assert.deepEqual(log.errors,[])
  const point=d=>[route.x+300*Math.cos(route.yaw)-d*Math.sin(route.yaw),
    route.z+300*Math.sin(route.yaw)+d*Math.cos(route.yaw)]
  for(const d of [9.999,10.001,-10.001]){
    const errors=[]
    courseEvidence({...log,frames:[{...before,ms:2500,t:2,focus:point(d),offset:point(d)}],errors})
    assert.equal(errors.length,Math.abs(d)>10?1:0)
  }
})
