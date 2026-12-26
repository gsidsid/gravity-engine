// Run after tools/wasm.sh. These use the same worker boundary and pulses
// as the ship, including hardware, mass flow, actuator travel and weather.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initSync } from '../src/pkg/gravity.js'
import { preset, saveFrame, validSave, RADIUS, PODS } from '../src/sandbox/simulation/schema.ts'
import { add, cross, mag, scale, spin, sub, unit, zero } from '../src/sandbox/simulation/frames.ts'
import { horizonPose } from '../src/sandbox/flightdeck/regulation.ts'
import { loadProgram, advanceProgram, nextPulse } from '../src/sandbox/simulation/guidance.ts'
import { stopped } from '../src/sandbox/simulation/burn.ts'
import { pathFrom, destination, deviation, suggestion } from '../src/sandbox/maneuver/path.ts'
import { relativeFrame } from '../src/sandbox/simulation/neighborhood.ts'
import { orbitPoint } from '../src/sandbox/avionics/orbit.ts'
import { telemetry } from '../src/sandbox/avionics/telemetry.ts'
import { equipment, engines } from '../src/sandbox/avionics/vehicle.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { contact } from './landing.mjs'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const before = globalThis.self
let reply
const port = globalThis.self = { postMessage: result => {reply = result} }
await import('../src/sandbox/simulation/flight.worker.ts')
after(() => {
  if (before === undefined) delete globalThis.self
  else globalThis.self = before
})

async function send(data) {
  reply = undefined
  await port.onmessage({ data })
  assert.ok(reply && reply.kind !== 'error', reply?.message ?? 'Missing worker reply')
  return reply.tick ?? reply
}
const reset = (mission, changes = {}) =>
  send({ kind: 'reset', setup: { ...preset(mission), vehicle: 'kestrel', ...changes } })
const trial = path => send({
  kind: 'plan', revision: 4, spec: { scope: 'local', dv: zero, delay: 0, throttle: 1, path },
})
const idle = (dt=0, throttle=0) => send({kind:'pilot',dt,throttle,axes:zero,assist:true,samples:false})
const land = (t, p) => pathFrom(t,[{ p,speed:0,land:true }])
const controls = { assist:true, steering:false, manual:false, throttle:0, rate:1 }
const close = (a,b,tol=1e-6) => assert.ok(Math.abs(a-b)<tol, a+' vs '+b)

async function hover(mission, height = 50, fuel, east = 0) {
  let start = await reset(mission, fuel ? {fuel} : {})
  if (east) {
    // Only the ground at the new place is read here.
    const save = structuredClone(saveFrame(start)),p=save.craft.position_m
    save.craft.position_m=scale(unit(add(p,scale(unit(cross([0,0,1],p)),east))),mag(p))
    start=await send({kind:'restore',save})
  }
  const save = structuredClone(saveFrame(start))
  save.craft.position_m=scale(unit(save.craft.position_m),RADIUS + (start.air.ground_m ?? 0) + height)
  save.craft.velocity_m_s=cross([0,0,spin],save.craft.position_m)
  save.systems.gear=0
  save.systems.switches.down=false
  save.pose=horizonPose(save.craft)
  assert.ok(validSave(save))
  return send({kind:'restore',save})
}

async function fly(t, maneuver, check = () => {}, untilLap = Infinity) {
  const steps=[.017,.072,.1,.044,.09]
  let program=loadProgram(maneuver,true,t)
  for(let i=0;program && i<25000;i++) {
    const {request}=nextPulse(t,{...controls,program},steps[i%steps.length],zero)
    assert.equal(request.instruments.inhibit,true)
    const next=await send(request)
    check(t,next,program,request)
    program=advanceProgram(program,t,next)
    assert.ok(!program?.missed, t.setup.mission+' missed at '+next.craft.state.time_s)
    t=next
    if(program?.circuit?.lap === untilLap) return {t,program}
    if(stopped(t)) break
  }
  assert.ok(!program, 'Flight never completed')
  return {t}
}

test('restored gear-up hover lands at the selected point and never advances the live clock in preview', async () => {
  const start=await hover('landing')
  const position=relativeFrame(start).position(start)
  const path=land(start,[position[0]+50,0,position[2]])
  const snapshot=structuredClone(saveFrame(start))
  const {maneuver:m,craft}=await trial(path)
  assert.equal(m.reason,undefined)
  assert.ok(m.enough && m.evaluation.landed)
  assert.ok(m.evaluation.fuel<250 && m.evaluation.rcs<2)
  assert.ok(m.evaluation.speedError<.12)
  close(start.craft.state.fuel_kg-craft.state.fuel_kg,m.evaluation.fuel)
  const unchanged=await idle()
  assert.equal(unchanged.craft.state.time_s,snapshot.craft.time_s)
  assert.equal(unchanged.craft.state.fuel_kg,snapshot.craft.fuel_kg)
  assert.equal(unchanged.systems.gear,0)
  assert.equal(unchanged.systems.switches.down,false)
  const {t}=await fly(start,m,(a,b,_,request)=>{
    if(!a.systems.switches.down)assert.ok(request.instruments.settings.down)
    assert.ok(b.systems.gear>=a.systems.gear)
    assert.ok(b.systems.gear<=b.craft.state.time_s/equipment(b.setup.vehicle).gear.travelS+1e-7)
  })
  assert.ok(t.air.landed&&!t.air.crashed)
  assert.equal(t.systems.gear,1)
  assert.ok(Math.abs(t.air.vertical_m_s)<.15)
  close(relativeFrame(t,path.anchor).position(t)[0],position[0]+50,.2)
  const restored=await send({kind:'restore',save:snapshot})
  assert.equal(restored.setup.vehicle,'kestrel')
  assert.equal(restored.systems.gear,0)
  assert.deepEqual((await trial(path)).maneuver.evaluation,m.evaluation)
})

test('stop and pass reach distinct terminal velocities on the real pilot', async () => {
  for(const speed of [0,10]){
    const t=await hover('landing')
    const f=relativeFrame(t)
    const point=add(f.position(t),[50,0,0])
    const {maneuver}=await trial(pathFrom(t,[{p:point,speed}]))
    assert.equal(maneuver.reason,undefined)
    const {t:end}=await fly(t,maneuver)
    assert.equal(end.air.landed,false)
    assert.ok(mag(sub(f.position(end),point))<.65)
    close(mag(f.velocity(end)),speed,.18)
  }
})

test('a measured slope, impossible deadline and insufficient tank cannot arm a descent', async () => {
  const slope=await hover('forest',50,undefined,-400)
  assert.ok(slope.air.tilt_deg > equipment(slope.setup.vehicle).contact.maxTiltDeg, 'fixture must be a steep slope')
  const [x,,z]=relativeFrame(slope).position(slope)
  const unsafe=await trial(land(slope,[x,slope.air.ground_m,z]))
  assert.equal(unsafe.maneuver.reason,'impact')
  assert.equal(unsafe.maneuver.evaluation.rejection.cause,'tilt')
  assert.ok(unsafe.maneuver.evaluation.rejection.measured>15)
  const short=await hover('landing')
  const rushed=await trial(pathFrom(short,[{p:zero,speed:0,land:true,seconds:.5}]))
  assert.equal(rushed.maneuver.enough,false)
  assert.throws(()=>loadProgram(rushed.maneuver,true,short))
  const depleted=await hover('landing',50,12)
  const dry=await trial(land(depleted,zero))
  assert.equal(dry.maneuver.reason,'fuel')
  assert.throws(()=>loadProgram(dry.maneuver,true,depleted))
})

test('separate tank and drive accounting for a full Kestrel and the chemical reference', async () => {
  for (const vehicle of ['kestrel', 'lander']) {
    const t=await reset('raise',{vehicle,pod:'survey',fuel:5000})
    const pack=engines(t.setup)
    const q=telemetry(t)
    close(q.fraction,1)
    close(q.deltaV,pack.mainExhaust*Math.log(1+5000/PODS.survey.dry))
    const end=await idle(1,1)
    close(t.craft.state.fuel_kg-end.craft.state.fuel_kg,pack.mainN/pack.mainExhaust)
    close(end.craft.thrust_n,pack.mainN)
    close(end.mainImpulse, q.deltaV-end.craft.delta_v_m_s)
  }
})

test('Meridian intercept, two full powered laps, reserve cutout and immediate manual takeover', async () => {
  const start=await reset('station')
  const frame=relativeFrame(start)
  const wp=orbitPoint(frame.kind,frame.position(start),suggestion(start).points[0])
  const {maneuver}=await trial(pathFrom(start,[wp]))
  assert.equal(maneuver.reason,undefined)
  const entry=maneuver.course.nodes[1].via[0].time
  let circuitTime=0, minRange=Infinity, maxError=0, closing
  const {t,program}=await fly(start,maneuver,(a,b,p)=>{
    closing={a,b,p}
    minRange=Math.min(minRange,b.range)
    if (b.craft.state.time_s>=entry) {
      circuitTime+=b.craft.state.time_s-a.craft.state.time_s
      maxError=Math.max(maxError,mag(deviation(b,p.node.course).delta))
    }
  },3)
  assert.ok(minRange>260 && maxError<5,JSON.stringify({minRange,maxError}))
  assert.ok(circuitTime>=2*2*Math.PI*wp.orbit.radius/wp.speed-1e-6)
  assert.equal(program.circuit.lap,3)
  assert.equal(program.node.evaluation,undefined)
  assert.ok(t.craft.state.fuel_kg<start.craft.state.fuel_kg)
  const roll=nextPulse(t,{...controls,program},.08,[1,0,0])
  assert.deepEqual(roll.request.axes,[1,0,0])
  assert.equal(roll.request.instruments,undefined)
  const burn=nextPulse(t,{...controls,program,manual:true,throttle:.7},.08,zero)
  assert.equal(burn.request.throttle,.7)
  assert.equal(burn.request.instruments,undefined)
  const {a,b,p}=closing
  // Reuse the last real closure. The same position and speed are
  // insufficient to repeat when either consumable falls below reserve.
  assert.equal(advanceProgram(p,a,b).circuit.lap,3)
  assert.equal(advanceProgram(p,a,{...b,craft:{...b.craft,state:{...b.craft.state,fuel_kg:1}}}),undefined)
  assert.equal(advanceProgram(p,a,{...b,pose:{...b.pose,rcs_kg:0}}),undefined)
})

test('a tall site and a moving sea use measured support through the flare', async () => {
  for(const mission of ['meadow','ocean']){
    // The meadow start itself is on a slope, with level ground beside it.
    const t=await hover(mission,50,undefined,mission==='meadow'?-400:0)
    if (mission==='meadow') assert.ok(t.air.ground_m > 100 && t.air.tilt_deg < 15)
    else assert.ok(t.air.environment.water)
    const [x,,z]=relativeFrame(t).position(t)
    // On land the point is some metres under the ground, as on a coarse map.
    const y=mission==='meadow'?contact(worldFor(t.setup),x,z+150).height-4.4:t.air.ground_m
    const path=land(t,[x,y,z+150])
    const {maneuver}=await trial(path)
    assert.equal(maneuver.reason,undefined,mission)
    assert.ok(maneuver.evaluation.landed)
    assert.ok(maneuver.evaluation.speedError<.5)
    assert.ok(maneuver.evaluation.error<.5)
  }
})

test('a surface circuit tracks an airborne centre and reserves fuel for a following lap', async () => {
  const t=await hover('landing')
  const f=relativeFrame(t),here=f.position(t)
  const center=add(here,[50,0,0])
  const point=orbitPoint(f.kind,here,{p:center,speed:0})
  point.orbit.clockwise=false
  const {maneuver}=await trial(pathFrom(t,[point]))
  assert.ok(maneuver.enough)
  const {program}=await fly(t,maneuver,(_,end)=>{
    assert.ok(!stopped(end))
    assert.ok(telemetry(end).clearanceM>40)
  },2)
  assert.ok(program?.circuit?.lap===2)
})

test('fast Range 04 and Frost terminal passes can brake first and land in the real port simulation', async () => {
  for (const mission of ['spaceport','snowport']) {
    const t=await reset(mission)
    const {maneuver}=await trial(land(t,destination(t)))
    assert.equal(maneuver.reason,undefined,mission)
    assert.equal(maneuver.evaluation.landed,true)
    assert.ok(maneuver.evaluation.fuel < t.setup.fuel*.5)
    assert.ok(maneuver.evaluation.error<.5)
    assert.ok(maneuver.evaluation.speedError<.15)
  }
})
