// Node 24, release WASM and real flight worker. No generated road packages
// or browser fixtures required. Use the same controls as the two launchers.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { flightMonitor } from '../src/sandbox/avionics/alerts.ts'
import { runwayEnd, runwayMark, thresholdFinal, thresholdStart } from '../src/sandbox/flightdeck/runway.ts'
import { add, body, cross, dot, local, scale, spin, unit } from '../src/sandbox/simulation/frames.ts'
import { ports } from '../src/sandbox/simulation/home.ts'
import { flightAddress, launchParameters } from '../src/sandbox/simulation/launch.ts'
import { runway, runwayStart, validRollout, wheelCommand, wheelPose } from '../src/sandbox/simulation/rollout.ts'
import { canDepart, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { siteFor } from '../src/sandbox/simulation/worlds.ts'

initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
const previous = globalThis.self, replies=[]
const worker = globalThis.self = {postMessage({kind,tick,message}) {
  if (kind!=='landing') replies.push(structuredClone({kind,tick,message}))
}}
after(()=>{
  if (previous===undefined) delete globalThis.self
  else globalThis.self=previous
})
await import('../src/sandbox/simulation/flight.worker.ts')

async function request(data, expected='tick') {
  await worker.onmessage({data:structuredClone(data)})
  assert.equal(replies.length,1)
  const {kind,tick,message}=replies.pop()
  assert.equal(kind,expected,message)
  if (kind==='error') return message
  assert.equal(tick.craft.state.time_s,tick.station.state.time_s)
  assert.ok(validSave(saveFrame(tick)))
  return tick
}
const fly=(dt,throttle=0,axes=[0,0,0],instruments={})=>
  request({kind:'pilot',dt,throttle,axes,instruments,assist:true,samples:false})
const restore=t=>request({kind:'restore',save:saveFrame(t)})
const near=(measured,wanted,tolerance=1e-6)=>
  assert.ok(Math.abs(measured-wanted)<tolerance,measured+' expected near '+wanted)
const query=({place,start,height,heading})=>
  '?start='+start+'&at='+place.map(v=>v/1e6).join(',')+','+height+'&heading='+heading+'&time=09:00&weather=0'

function checkRunway() {
  const monitor=flightMonitor()
  return t=>assert.deepEqual(monitor.sample(t).map(w=>w.code).filter(c=>['terrain','low','gear'].includes(c)),
    [],'runway warning at '+t.craft.state.time_s)
}

async function lineUp(port,south,final) {
  const where=(final?thresholdFinal:thresholdStart)(port.layout,port.place,south)
  const launch=launchParameters(query(where),'kestrel')
  assert.equal(launch.problem,undefined)
  const setup=launch.setup
  assert.equal(setup.stand,undefined)
  assert.deepEqual(setup.place,port.place)
  assert.deepEqual(setup.startPlace,where.place)
  const copied=flightAddress('https://example.org/sandbox.html',setup)
  assert.deepEqual(launchParameters(copied.search,'kestrel').setup,setup)
  const t=await request({kind:'reset',setup})
  const [x,z]=t.air.environment.offset_m
  near(x,0)
  near(z,(south?-1:1)*(runway(port.layout).threshold+(final?40:-40)),.01)
  near(t.craft.altitude_m,final?196:184.1,.001)
  near(dot(body(t.pose).nose,local(t.craft.state.position_m).north),south?-1:1)
  assert.equal(t.air.landed,!final)
  assert.equal(t.systems.switches.brake,!final)
  assert.equal(t.systems.gear,1)
  return t
}

for (const port of ports) for (const south of [true,false]) {
  const number=runwayEnd(port.layout,south)
  test(port.name+' RWY '+number+' short final, wheel braking and complete stop',async()=>{
    let t=await lineUp(port,south,true)
    const clear=checkRunway()
    clear(t)
    near(t.air.horizontal_m_s,92)
    near(t.air.vertical_m_s,-3)
    for (let i=0;i<32 && !t.air.rollout;++i) {
      t=await fly(.25,0,[0,0,0],{vertical:-1})
      assert.ok(!t.air.crashed && !t.hardware.failed && !t.air.landed)
      clear(t)
    }
    assert.ok(validRollout(t.air.rollout))
    assert.ok(t.air.rollout.speed_m_s>55 && t.air.rollout.speed_m_s<75)
    assert.equal(t.air.rollout.braking,false)
    assert.match(runwayMark(t.air,t.setup),new RegExp('RWY '+number+' · ROLLING'))
    const down=t
    const coast=await fly(.5)
    clear(coast)
    const blocked=structuredClone(coast)
    blocked.air.environment.obstruction=true
    assert.equal(flightMonitor().sample(blocked)[0]?.code,'terrain')
    const replay=await restore(down)
    assert.deepEqual(replay.craft.state,down.craft.state)
    assert.deepEqual(replay.air.rollout,down.air.rollout)
    assert.deepEqual((await fly(.5)).craft.state,coast.craft.state)
    const settings={...coast.systems.switches,brake:true}
    t=await fly(1.5,0,[0,0,0],{settings})
    clear(t)
    assert.ok(t.air.rollout.braking)
    assert.match(runwayMark(t.air,t.setup),/BRAKING/)
    assert.ok(t.air.rollout.speed_m_s < coast.air.rollout.speed_m_s-5)
    for (let i=0;i<10&&!t.air.landed;++i) {
      t=await fly(1.5)
      clear(t)
    }
    assert.ok(canDepart(t))
    assert.equal(t.air.rollout,undefined)
    assert.ok(t.air.environment.speed_m_s<.01)
    assert.equal(t.craft.state.fuel_kg,down.craft.state.fuel_kg)
    assert.equal(t.pose.rcs_kg,down.pose.rcs_kg)
    assert.equal(t.systems.lift,0)
    assert.ok(Math.abs(t.air.environment.offset_m[1])<runway(port.layout).threshold)
    assert.deepEqual((await restore(t)).craft.state,t.craft.state)
  })
  test(port.name+' RWY '+number+' brake interlock, rolling takeoff and sustained rotation',async()=>{
    const parked=await lineUp(port,south,false)
    const clear=checkRunway()
    clear(parked)
    assert.equal(runwayStart(parked,1),undefined)
    assert.deepEqual((await fly(.1,1)).craft.state,parked.craft.state)
    const settings={...parked.systems.switches,brake:false}
    assert.ok(runwayStart(parked,1,false))
    let t=south?await fly(.18,1,[0,0,0],{settings}):
      await request({kind:'depart',roll:{throttle:1,settings}})
    assert.ok(t.air.rollout.speed_m_s>0)
    clear(t)
    const bad=saveFrame(t)
    bad.air=structuredClone(bad.air)
    bad.air.rollout.stroke_m=2
    assert.equal(validSave(bad),false)
    assert.match(await request({kind:'restore',save:bad},'error'),/checkpoint/)
    t=await restore(t)
    t=await fly(2,1)
    assert.ok(t.air.rollout.speed_m_s>20 && t.air.rollout.speed_m_s<50)
    assert.ok(t.craft.state.fuel_kg<parked.craft.state.fuel_kg)
    assert.equal(t.pose.rcs_kg,parked.pose.rcs_kg)
    assert.equal(t.actuators.ventral,0)
    const steering=wheelPose(t.pose,t.craft.state,t.air.rollout,[0,1,0],.01)
    assert.ok(steering.omega_rad_s[1]>0 && steering.omega_rad_s[1]*t.air.rollout.speed_m_s<4.5)
    const rolling=t
    for (let i=0;i<28 && t.craft.altitude_m<194;++i) {
      t=await fly(.42,1,[0,0,t.air.horizontal_m_s>65?1:0])
      clear(t)
      assert.ok(!t.air.landed && !t.air.crashed && !t.hardware.failed)
    }
    assert.equal(t.air.rollout,undefined)
    assert.ok(t.craft.altitude_m>194 && t.air.vertical_m_s>2)
    await restore(rolling)
    const turn=await fly(.8,1,[0,.75,0])
    assert.ok(turn.air.rollout && !turn.air.crashed && !turn.hardware.failed)
    assert.ok(Math.abs(turn.air.environment.offset_m[0]-rolling.air.environment.offset_m[0])>.25)
    assert.equal(turn.pose.rcs_kg,rolling.pose.rcs_kg)
  })
}

test('an unsafe descent, short landing, lateral departure, raised gear or obstacle still warns',async()=>{
  const final=await lineUp(ports[0],true,true)
  const danger=adjust=>{
    const t=structuredClone(final)
    t.craft.altitude_m=188
    adjust(t)
    return flightMonitor().sample(t).map(w=>w.code)
  }
  assert.deepEqual(danger(()=>{}),[])
  assert.ok(danger(t=>{t.air.vertical_m_s=-7}).includes('terrain'))
  assert.ok(danger(t=>{t.craft.altitude_m=184.3}).includes('terrain'))
  assert.ok(danger(t=>{t.air.environment.offset_m[0]=42}).includes('terrain'))
  assert.ok(danger(t=>{t.air.environment.obstruction=true}).includes('terrain'))
  assert.ok(danger(t=>{t.air.ground_m=182}).includes('terrain'))
  assert.ok(danger(t=>{t.systems.gear=0;t.systems.switches.down=false}).includes('gear'))
})

test('the quick links use the stencilled designators and reject an arbitrary short final',()=>{
  const copper=ports.find(p=>p.layout==='badlands')
  assert.equal(runwayEnd('badlands',true),'17')
  assert.equal(runwayEnd('badlands',false),'35')
  assert.equal(runwayEnd('ice',true),'18')
  assert.equal(runwayEnd('alpine',false),'36')
  const final=thresholdFinal(copper.layout,copper.place,true)
  assert.ok(launchParameters(query({...final,place:copper.place}),'kestrel').problem)
  assert.ok(launchParameters(query({...final,heading:0}),'kestrel').problem)
})

async function strike(parked,sink,side,speed) {
  const t=structuredClone(parked), state=t.craft.state
  const up=unit(state.position_m), {nose,right}=body(t.pose)
  state.position_m=add(state.position_m,scale(up,.003))
  state.velocity_m_s=add(cross([0,0,spin],state.position_m),
    add(add(scale(nose,speed),scale(right,side)),scale(up,-sink)))
  t.air.landed=false
  Object.assign(t.systems.switches,{hold:false,level:false,brake:true,rcs:false})
  await restore(t)
  return fly(.012)
}

test('hard landings and lateral skids load the actual mounting parts, with lasting brake loss',async()=>{
  const parked=await lineUp(ports[0],true,false)
  let grip=1, stopped=0
  for(const [sink,side] of [[4,0],[6,0],[7.5,0],[8.5,0],[2,8]]){
    const first=await strike(parked,sink,side,76)
    assert.ok(!first.air.crashed && !first.hardware.failed)
    assert.ok(first.air.rollout.speed_m_s>65)
    assert.ok(first.hardware.parts[4].damage>0)
    if (side) {
      assert.ok(first.air.rollout.skid_m_s>5)
      assert.match(runwayMark(first.air,first.setup),/SKID/)
    }
    const replay=await restore(first)
    assert.deepEqual(replay.air.rollout,first.air.rollout)
    let t=await fly(.1)
    const wheels=t.air.rollout
    assert.equal(wheels.skid_m_s,0)
    assert.equal(wheels.sink_m_s,0)
    assert.ok(wheels.grip<1)
    if (!side) {
      assert.ok(wheels.grip<grip)
      grip=wheels.grip
      if(sink>5)assert.match(runwayMark(t.air,t.setup),/GRIP/)
    }
    for(let k=0;k<24&&!t.air.landed;k++) {
      t=await fly(1.5)
      assert.ok(!t.air.crashed&&!t.hardware.failed)
    }
    assert.ok(t.air.landed)
    near(t.air.environment.speed_m_s,0,1e-5)
    if(!side) {
      assert.ok(t.craft.state.time_s>stopped)
      stopped=t.craft.state.time_s
    }
    if (sink===8.5) {
      assert.ok(t.hardware.parts[17].away && t.hardware.parts[18].away)
      assert.equal(runwayStart(t,1,false),undefined)
    }
    const saved=await restore(t)
    assert.deepEqual(saved.craft.state,t.craft.state)
    const installation=wheelCommand(t.setup,{belly:true,extension:1},t.air,false,saved.hardware)
    near(installation.mounts.reduce((a,b)=>a+b,0)/4,wheels.grip)
  }
  const fatal=await strike(parked,2,13,76)
  assert.ok(fatal.air.crashed && !fatal.air.rollout)
})

const at=(mission,stand,lot=0)=>request({kind:'reset',setup:{
  ...preset(mission),...siteFor(mission,lot),vehicle:'kestrel',start:'landed',height:0,shield:0,...stand&&{stand},
}})

test('ordinary VTOL, a hard drop and a short skid on real pads, raised decks and open ground',async()=>{
  // The primary forest site's centre is a lake. The third wetland
  // clearing has a broad dry bank with room for a slide in both axes.
  for(const [mission,stand,lot] of [['dustport','P1'],['dustport','U1'],['marsh',undefined,2]]) {
    const parked=await at(mission,stand,lot)
    assert.equal(parked.air.environment.water,false)
    if(stand==='U1')assert.ok(parked.air.on_pad&&parked.air.ground_m>900)
    const soft=await strike(parked,4,0,0)
    assert.ok(soft.air.landed&&!soft.air.rollout&&!soft.hardware.failed)
    let damage=0
    for(const [sink,side,speed] of [[5.1,0,0],[6,0,0],[7.5,1,2],[10.5,0,0],[2,0,7],[2,7,0]]) {
      const first=await strike(parked,sink,side,speed)
      assert.ok(first.air.rollout?.off_strip && !first.air.crashed && !first.hardware.failed)
      assert.ok(first.hardware.parts[4].damage>0)
      if(sink>5) {
        assert.ok(first.hardware.parts[4].damage>damage)
        damage=first.hardware.parts[4].damage
      }
      assert.equal(first.air.rollout.remaining_m,0)
      assert.doesNotMatch(runwayMark(first.air,first.setup),/RWY/)
      assert.ok(!flightMonitor().sample(first).some(w=>w.code==='terrain'))
      const saved=saveFrame(first)
      const falseRunway=structuredClone(saved)
      falseRunway.air.rollout.remaining_m=300
      assert.equal(validSave(falseRunway),false)
      const replay=await restore(first)
      assert.deepEqual(replay.air.rollout,first.air.rollout)
      let t=await fly(.068)
      if(sink>5) {
        assert.ok(t.air.rollout.stroke_m>.12)
        const recovered=await fly(.25)
        assert.ok(recovered.air.rollout.stroke_m<t.air.rollout.stroke_m)
        t=recovered
      }
      for(let i=0;i<12&&!t.air.landed;i++) t=await fly(.25)
      assert.ok(t.air.landed&&!t.air.crashed&&!t.hardware.failed)
      assert.equal(t.air.rollout,undefined)
      near(t.air.environment.speed_m_s,0,1e-5)
      if (sink===10.5) assert.ok(t.hardware.parts[17].away && t.hardware.parts[18].away)
      if (speed===7 || side===7) {
        const [x,z]=t.air.environment.offset_m
        const [x0,z0]=parked.air.environment.offset_m
        const travel=Math.hypot(x-x0,z-z0)
        assert.ok(travel>1&&travel<10)
      }
      assert.deepEqual((await restore(t)).craft.state,t.craft.state)
    }
    for (const [sink,speed] of [[14,0],[1,20]]) {
      const tooHard=await strike(parked,sink,0,speed)
      assert.ok(tooHard.air.crashed&&!tooHard.air.rollout)
    }
  }
  // A rocky hollow can hold a parked launch but the rear axles would
  // straddle almost a metre of relief. No rollout across it.
  const uneven=await strike(await at('alpine'),2,0,7)
  assert.ok(uneven.air.crashed&&!uneven.air.rollout)
})
