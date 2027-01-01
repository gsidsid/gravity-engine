// Real Kestrel, weather, moving ocean and flight worker. Set the initial
// approach once. From there the aircraft has to settle and lift on its own.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { flightMonitor, sounding } from '../src/sandbox/avionics/alerts.ts'
import { validDitching } from '../src/sandbox/simulation/ditching.ts'
import { add, body, cross, scale, spin, unit } from '../src/sandbox/simulation/frames.ts'
import { launchParameters } from '../src/sandbox/simulation/launch.ts'
import { contactPose } from '../src/sandbox/simulation/rollout.ts'
import { RADIUS, canDepart, dryOf, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'

initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
let reply
const before=globalThis.self
const worker=globalThis.self={postMessage(r){if(r.kind!=='landing')reply=structuredClone(r)}}
after(()=>{
  if (before===undefined) delete globalThis.self
  else globalThis.self=before
})
await import('../src/sandbox/simulation/flight.worker.ts')

async function request(data) {
  reply=undefined
  await worker.onmessage({data:structuredClone(data)})
  assert.equal(reply?.kind,'tick',reply?.message)
  const t=reply.tick
  assert.ok(validSave(saveFrame(t)))
  assert.equal(t.craft.state.time_s,t.station.state.time_s)
  return t
}
const fly=(dt,vertical=0)=>
  request({kind:'pilot',dt,throttle:0,axes:[0,0,0],assist:true,samples:false,instruments:{vertical}})
const restore=t=>request({kind:'restore',save:saveFrame(t)})

async function approach(heading,{speed=36,sink=1.5,pitch=6,bank=0,gear=0,height=3.8,drift=0,weather=0,place='0,0'}={}) {
  const launch=launchParameters('?start=air&at='+place+',90&heading='+heading+'&time=09:00&weather='+weather,'kestrel')
  assert.equal(launch.problem,undefined)
  const t=await request({kind:'reset',setup:launch.setup})
  assert.ok(t.air.environment.water)
  const s=t.craft.state, up=unit(s.position_m), {nose,right}=body(t.pose)
  s.position_m=scale(up,RADIUS+t.air.ground_m+height)
  s.velocity_m_s=add(cross([0,0,spin],s.position_m),
    add(scale(up,-sink),add(scale(nose,speed),scale(right,drift))))
  t.pose=contactPose(t.pose,[0,0,pitch*Math.PI/180],1)
  t.pose=contactPose(t.pose,[bank*Math.PI/180,0,0],1)
  t.pose.omega_rad_s=[0,0,0]
  t.systems.switches={...t.systems.switches,down:gear>0,hold:false,level:false,brake:false,rcs:false}
  t.systems.gear=gear
  t.systems.lift=0
  delete t.air.airframe
  return restore(t)
}

for(const heading of [0,45,90,180,270]) {
  test('open ocean at '+heading+'° slows the planing hull to a wave-relative stop',async()=>{
    const initial=await approach(heading)
    assert.equal(initial.air.environment.pool_m,undefined)
    const monitor=flightMonitor()
    const hint=monitor.sample(initial)
    assert.ok(hint.some(w=>w.code==='sea'))
    assert.equal(sounding(hint),undefined)
    let t=initial
    // Keep these requests shorter than one assisted interval to observe
    // the one-piece shock reading before sustained contact clears it.
    for(let i=0;i<100&&!t.air.ditching;i++) t=await fly(1/80)
    const entry=t
    assert.ok(validDitching(t.air.ditching))
    assert.ok(t.air.ditching.impact_m_s>0 && t.air.ditching.speed_m_s>30)
    assert.ok(!t.air.landed&&!t.air.crashed&&!t.hardware.failed)
    assert.equal(monitor.sample(t).length,0)
    const first=await fly(.2)
    assert.equal(first.air.ditching.impact_m_s,0)
    const replay=await restore(entry)
    assert.deepEqual(replay.air.ditching,entry.air.ditching)
    assert.deepEqual(replay.craft.state,entry.craft.state)
    t=await fly(.2)
    assert.deepEqual(t.craft.state,first.craft.state)
    let loaded=false
    for(let i=0;i<32&&!t.air.landed;i++) {
      t=await fly(.5)
      assert.ok(!t.air.crashed&&!t.air.failed&&!t.hardware.failed)
      if(t.air.ditching){
        loaded ||= t.air.ditching.load>1.1 && t.air.ditching.draft_m>.3
        assert.equal(monitor.sample(t).length,0)
      }
    }
    assert.ok(loaded)
    assert.ok(t.air.landed && t.air.ditching.settled)
    assert.ok(t.air.environment.speed_m_s<1e-6)
    assert.ok(Math.abs(t.air.vertical_m_s-t.air.environment.wave_speed_m_s)<1e-6)
    assert.equal(t.craft.state.fuel_kg,initial.craft.state.fuel_kg)
    assert.equal(t.pose.rcs_kg,initial.pose.rcs_kg)
    const floating=await restore(t)
    assert.deepEqual(floating.air.ditching,t.air.ditching)
    assert.deepEqual(floating.craft.state,t.craft.state)
    assert.deepEqual((await fly(.1)).craft.state,t.craft.state)
    const depart=await fly(.8,1)
    assert.ok(!depart.air.ditching&&!depart.air.landed&&!depart.air.crashed)
    assert.ok(depart.craft.state.fuel_kg<t.craft.state.fuel_kg)
    assert.ok(depart.air.vertical_m_s>1)
  })
}

const estuary='52.0689,-17.6629'

test('the Estuary creek supports the trucks on its bed and banks and allows powered lift',async()=>{
  const setup={place:estuary,pitch:0,height:4.12,speed:0,sink:1,gear:1}
  for(const heading of [0,45]) {
    const start=await approach(heading,setup)
    const depth=start.air.environment.pool_m
    assert.ok(depth>.5 && depth<.53 && start.air.ground_m>140)
    assert.equal(start.air.environment.wave_speed_m_s,0)
    const t=await fly(.3), contact=t.air.ditching
    assert.ok(t.air.landed&&contact.settled&&contact.bed.wheels&&!t.hardware.failed)
    assert.ok(contact.draft_m>=0&&contact.draft_m<=depth)
    // One heading spans the creek banks. Turning the trucks into the
    // channel permits them to sink a little further.
    if(heading===0)assert.ok(contact.draft_m<.02)
    else assert.ok(contact.draft_m>.1)
    assert.ok(Math.abs(t.craft.altitude_m-t.air.ground_m-t.air.support_m)<.001)
    assert.ok(t.air.environment.speed_m_s<1e-5)
    assert.ok(!t.hardware.parts?.some(p=>p.damage>0))
    const bad=structuredClone(saveFrame(t))
    bad.air.ditching={...contact,draft_m:depth+.1}
    assert.equal(validSave(bad),false)
    bad.air.ditching=contact
    delete bad.air.environment.pool_m
    assert.equal(validSave(bad),false)
    const saved=await restore(t)
    assert.deepEqual(saved.air.ditching,contact)
    assert.deepEqual(saved.craft.state,t.craft.state)
    const lifted=await fly(.8,1)
    assert.ok(!lifted.air.landed&&!lifted.air.ditching&&lifted.air.vertical_m_s>1)
    assert.ok(lifted.craft.state.fuel_kg<t.craft.state.fuel_kg)
  }
  await approach(0,{...setup,sink:6})
  const heavy=await fly(.3)
  assert.ok(heavy.air.landed && heavy.air.ditching.bed.impact_m_s>5)
  assert.ok(heavy.hardware.parts[4].damage>0)
})

test('a fast belly landing grounds in the Estuary and its surviving fragment cannot fly',async()=>{
  await approach(0,{place:estuary,pitch:0,height:2.67,speed:30,sink:1})
  const hit=await fly(.3)
  assert.ok(hit.air.crashed&&hit.hardware.failed&&hit.air.ditching.bed.impact_m_s>15)
  assert.equal(hit.air.ditching.bed.wheels,false)
  assert.ok(dryOf(hit.setup,hit.hardware)<100)
  const replay=await restore(hit)
  assert.ok(replay.hardware.failed&&replay.air.crashed&&!canDepart(replay))
  assert.deepEqual(replay.craft.state,hit.craft.state)
  assert.deepEqual((await fly(.8,1)).craft.state,hit.craft.state)
})

test('water requires stowed gear, a shallow descent, wings level and little slip',async()=>{
  for(const [input,warning] of [
    [{speed:60},'seaSpeed'], [{sink:10},'seaSink'], [{bank:12,height:6},'seaWings'],
    [{drift:9},'seaSlip'], [{pitch:-4},'seaPitch'], [{gear:1,height:6},'seaGear'],
    [{gear:1,height:5},'seaLock'],
  ]) {
    const t=await approach(0,input)
    const m=flightMonitor()
    const alerts=m.sample(t)
    assert.ok(alerts.some(w=>w.code===warning),warning+' expected at '+JSON.stringify(input))
    assert.ok(!alerts.some(w=>w.code==='gear'))
    assert.equal(sounding(m.silence()),undefined)
  }
  const obstructed=await approach(0)
  obstructed.air.environment.obstruction=true
  assert.equal(sounding(flightMonitor().sample(obstructed))?.code,'terrain')
})

test('a gear-first high-speed impact capsizes and invalid float checkpoints are rejected',async()=>{
  await approach(0,{speed:80,gear:1,height:4.9})
  const t=await fly(.8)
  assert.ok(t.air.ditching.capsized && t.air.crashed && !t.air.landed)
  assert.ok(t.air.ditching.impact_m_s>15)
  for(const patch of [{draft_m:-1},{pitch_rad:null},{settled:true},{sink_m_s:Infinity},{extra:1},
    {bed:{impact_m_s:3,wheels:true}}]){
    const save=structuredClone(saveFrame(t))
    Object.assign(save.air.ditching,patch)
    assert.equal(validSave(save),false)
  }
})

test('a wave encounter at the surface tolerance stays fluid at 30, 60 and 120 Hz',async()=>{
  const times=[]
  for (const rate of [30,60,120]) {
    let t=await approach(0,{weather:80})
    for(let i=0;i<rate&&!t.air.ditching;i++) {
      t=await fly(1/rate)
      assert.ok(!t.air.crashed && !t.hardware.failed)
    }
    assert.ok(t.air.ditching)
    times.push(t.craft.state.time_s)
  }
  assert.ok(Math.max(...times)-Math.min(...times)<1/30)
})

test('a pilot can retract the gear and descend from an ordinary assisted over-water start',async()=>{
  const launch=launchParameters('?start=air&at=0,0,16&heading=0&time=09:00&weather=80','kestrel')
  let t=await request({kind:'reset',setup:launch.setup})
  assert.equal(t.systems.gear,1)
  for(let i=0;i<100&&!t.air.landed;i++) {
    t=await request({kind:'pilot',dt:.1,throttle:0,axes:[0,0,0],assist:true,samples:false,
      instruments:{vertical:-1,settings:{...t.systems.switches,down:false}}})
    assert.ok(!t.air.crashed && !t.hardware.failed)
  }
  assert.ok(t.air.landed && t.air.ditching.settled)
  assert.equal(t.systems.gear,0)
})
