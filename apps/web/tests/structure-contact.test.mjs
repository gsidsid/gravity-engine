// Run after tools/wasm.sh. These are ordinary reset, checkpoint and pilot
// requests through the browser's worker, including the real city survey.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { initSync, hardware } from '../src/pkg/gravity.js'
import { airframeOf } from '../src/sandbox/simulation/airModel.ts'
import { detached as fragments } from '../src/sandbox/simulation/fragments.ts'
import { engines } from '../src/sandbox/avionics/vehicle.ts'
import { horizonPose } from '../src/sandbox/flightdeck/regulation.ts'
import { RADIUS, spin } from '../src/sandbox/simulation/body.ts'
import { add, cross, dot, mag, rotate, scale, sub, surfaceVelocity, unit } from '../src/sandbox/simulation/frames.ts'
import { PODS, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { directionOn, vectorOn } from '../src/sandbox/simulation/stations.ts'
import { debrisInterval, wreckView } from '../src/sandbox/simulation/debris.ts'

test('a Range 04 wing strike leaves the other wing and pressure hull flying', async t => {
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const prior = globalThis.self
  let reply
  const worker = globalThis.self = {postMessage: r => { reply = r }}
  t.after(() => { if (prior) globalThis.self = prior; else delete globalThis.self })
  await import('../src/sandbox/simulation/flight.worker.ts')
  async function send(data) {
    reply = undefined
    await worker.onmessage({data})
    assert.equal(reply?.kind,'tick',reply?.message)
    return reply.tick
  }
  const setup = {...preset('spaceport'), vehicle:'kestrel'}
  const initial = saveFrame(await send({kind:'reset',setup}))
  // The north tower has a clear west approach and a surveyed hard edge.
  const site = JSON.parse(reply.roads.site)
  const [x,z,w,d,h] = site.central[138]
  assert.deepEqual([x,z,w,d,h],[1237,-989,52,51,266])
  const pilot = (throttle=0,hz=60) => send({kind:'pilot', dt:1/hz, throttle, axes:[0,0,0], assist:true, samples:false})
  async function place(side, runup=55, speed=160, slope=0) {
    const save = structuredClone(initial)
    assert.equal(save.craft.time_s,0)
    const p = scale(directionOn(setup.place,x-w-runup,z+side), RADIUS+site.base+h-66)
    const way = scale([1,0,slope],1/Math.hypot(1,slope))
    save.craft.position_m = p
    save.craft.velocity_m_s = add(cross([0,0,spin],p),scale(vectorOn(setup.place,way),speed))
    save.pose = horizonPose(save.craft)
    save.air.state = save.craft
    save.air.ground_m = site.base
    save.systems.switches.brake = save.systems.switches.hold = false
    assert(validSave(save))
    return send({kind:'restore',save})
  }
  async function approach(side) {
    let tick = await place(side)
    for (let i=0; i<40 && !tick.hardware.marks?.length && !tick.hardware.failed; ++i) tick = await pilot()
    return tick
  }
  const clear = await approach(-d-15)
  assert(!clear.air.crashed && !clear.hardware.failed && !clear.hardware.shed)
  const clipped = await approach(-d-8.75)
  assert(!clipped.air.crashed && !clipped.hardware.failed)
  assert(mag(surfaceVelocity(clipped.craft.state))>145)
  const detached = h => h.parts.flatMap((p,i) => p.away ? [i] : [])
  assert.deepEqual(detached(clipped.hardware),[10,14])
  assert.equal(clipped.hardware.marks.at(-1).part,10)
  assert.equal(clipped.hardware.parts[9].damage,0)
  assert.deepEqual(clipped.debris.map(d=>d.parts),[[10,14]])
  const restored = await send({kind:'restore',save:structuredClone(saveFrame(clipped))})
  assert.deepEqual(detached(restored.hardware),[10,14])
  assert.deepEqual(restored.debris,clipped.debris)
  const next = await pilot()
  assert(!next.hardware.failed && next.craft.state.time_s > clipped.craft.state.time_s)
  // The breaking root is still inside its old nacelle on this step.
  // A second hit against a neighbouring panel here would be spurious.
  assert.deepEqual(next.hardware.marks.map(m=>m.part),[10])

  await t.test('a returning radome and tower cannot both take the same wing inside a frame',async()=>{
    const frame=airframeOf(setup.hull),dry=PODS[setup.pod].dry
    const zero=[0,0,0]
    async function approachEdge(runup,above){
      const save=saveFrame(await place(-d-8.75,runup))
      const {craft:s,pose:p}=save
      save.hardware=JSON.parse(hardware(JSON.stringify({
        drive:'kestrel',parts:frame.parts,dry_kg:dry,step_s:0,nose:[1,0,0],roof:[0,1,0],velocity_m_s:zero,
        heat_w:0,dynamic_pressure_pa:0,fuel_kg:s.fuel_kg,burned_kg:0,coating_kg:0,ablated_kg:0,
        hits:[{part:8,energy_j:dry*4+1,normal:[-1,0,0],at_m:frame.centers_m[8],
          speed_m_s:110,width_m:.3,kind:'structure'}],
      })))
      assert.deepEqual(detached(save.hardware),[8])
      const {debris}=fragments(setup,JSON.stringify(frame.parts),s,s,p,p,dry+s.fuel_kg,
        save.hardware.parts,[],{hits:[],outlets:[]})
      // Turn the detached cap across the wing. It clears both the
      // nacelle and the wall. Change only which obstacle arrives first.
      const [a,b,c,u]=p.attitude_xyzw,cap=debris[0]
      cap.turn=[a+c,b-u,c-a,u+b].map(v=>v*Math.SQRT1_2)
      cap.at_m=add(s.position_m,rotate(p.attitude_xyzw,[-5,above,7.7]))
      cap.velocity_m_s=add(s.velocity_m_s,rotate(p.attitude_xyzw,[0,-110,0]))
      cap.spin_rad_s=zero
      cap.armed=true
      assert.ok(validSave({...save,debris}))
      return {save,debris}
    }
    async function run(save,n){
      let tick=await send({kind:'restore',save:structuredClone(save)})
      for(let i=0;i<n;i++) tick=await pilot(0,n*60)
      assert.deepEqual(detached(tick.hardware),[8,10,14])
      assert.deepEqual(tick.hardware.marks.map(m=>m.part),[8,10])
      return tick
    }
    const {save,debris}=await approachEdge(-4,2.8)
    for(const n of [1,2]){
      const control=await run(save,n)
      const live=await run({...save,debris},n)
      assert(mag(sub(control.craft.state.velocity_m_s,live.craft.state.velocity_m_s))<1e-7)
      assert(mag(sub(control.pose.omega_rad_s,live.pose.omega_rad_s))<1e-7)
    }
    const contact=await approachEdge(-2.4,2.2)
    const ram={...contact.save,debris:contact.debris}
    const once=await run(ram,1),twice=await run(ram,2)
    const speed=tick=>tick.hardware.marks.at(-1).speed_m_s
    assert(speed(once)>100&&speed(once)<110)
    assert(Math.abs(speed(once)-speed(twice))<.3)
  })

  // Closer to the same edge, an outboard motor follows the wing.
  // Verify the live engine on both sides of the broken feed, including
  // the actual commanded thrust and the spent local propellant.
  let powered = await place(-d-6)
  let approachSave = saveFrame(powered)
  for(let i=0;i<32 && !powered.debris?.some(d=>d.parts.includes(18));i++){
    approachSave=saveFrame(powered)
    powered=await pilot(.95)
  }
  const motor = t => t.debris.find(d=>d.parts.includes(18))
  const released = motor(powered)
  assert.deepEqual(released.parts,[12,16,18])
  assert.equal(released.outlets[0].part,18)
  assert(mag(released.outlets[0].force_n)>75000)
  const header = released.outlets[0].fuel_kg
  assert(header>15 && header<16)
  // For the whole frame three running engines draw the same total
  // mass. At the actual strike they stop sharing it. Measure that instant
  // independently with shorter flights from the preceding checkpoint.
  const before=approachSave.craft
  const after=powered.craft.state
  const {mainN,mainExhaust}=engines(setup)
  assert.equal(powered.air.ventral_n,0)
  const flow=.95*mainN/mainExhaust
  const duration=after.time_s-before.time_s
  const used=flow*duration
  assert(Math.abs(before.fuel_kg-used-after.fuel_kg-header)<1e-8)
  const rate=mag(released.outlets[0].force_n)/released.outlets[0].exhaust_m_s
  let lo=0,hi=duration
  for(let i=0;i<16;i++){
    const dt=(lo+hi)/2
    await send({kind:'restore',save:structuredClone(approachSave)})
    const probe=await pilot(.95,1/dt)
    if(probe.debris?.some(d=>d.parts.includes(18)))hi=dt
    else lo=dt
  }
  assert(hi>0&&hi<duration-.0002,'the break is within the frame')
  const expected=(before.fuel_kg-flow*hi)*.005-rate*(duration-hi)
  assert(Math.abs(header-expected)<rate*.00005,`header ${header} vs ${expected}, strike ${hi} s`)
  assert.equal(powered.actuators.outlets.main[0],0,'the missing valve is off in the same frame')
  await t.test('a nearly empty header can die before the two attached engines in one frame',async()=>{
    // There is too little for all three to finish a 60 Hz frame, but
    // enough for two once the local header and its engine fly away.
    const initialKg=.114
    assert(initialKg<used)
    const fly=async n=>{
      const save=structuredClone(approachSave)
      save.craft.fuel_kg=initialKg
      save.air.state=save.craft
      let t=await send({kind:'restore',save})
      for(let i=0;i<n;i++)t=await pilot(.95,60*n)
      assert(!motor(t).outlets?.length)
      assert(t.craft.thrust_n>105000&&t.craft.thrust_n<115000)
      assert(t.craft.state.fuel_kg>.02&&t.craft.state.fuel_kg<.03)
      assert(validSave(saveFrame(t)))
      return t
    }
    const coarse=await fly(1),fine=await fly(8)
    assert(Math.abs(coarse.craft.state.fuel_kg-fine.craft.state.fuel_kg)<.00005)
    assert(mag(sub(coarse.craft.state.velocity_m_s,fine.craft.state.velocity_m_s))<.01)
  })
  await send({kind:'restore',save:structuredClone(approachSave)})
  const repeated=await pilot(.95)
  assert.deepEqual(repeated.debris,powered.debris)
  assert.deepEqual(repeated.pose,powered.pose)
  // From the next step on it draws only from its local header.
  powered=await pilot(.95)
  const nextHeader=header-rate*(powered.craft.state.time_s-after.time_s)
  assert(Math.abs(motor(powered).outlets[0].fuel_kg-nextHeader)<1e-8)
  for(let i=1;i<28;i++) powered=await pilot(.95)
  assert(!powered.hardware.failed && motor(powered).armed)
  assert.deepEqual(powered.hardware.marks.map(m=>m.part),[10,18])
  assert.equal(motor(powered).id,released.id)
  assert(motor(powered).outlets[0].fuel_kg<header-1)
  assert(mag(motor(powered).spin_rad_s)>1)
  assert.deepEqual(powered.actuators.outlets.main,[0,.95,.95])
  assert(powered.craft.thrust_n>105000 && powered.craft.thrust_n<115000)
  assert(Math.abs(powered.pose.omega_rad_s[1])>.05)

  const settle = (dt=1/30) => send({kind:'settle',dt})
  assert.equal(debrisInterval(powered),0)
  assert.deepEqual(await settle(),powered,'no second debris clock while piloting')
  await t.test('a detached engine keeps firing past a subsequent fatal tank hit',async()=>{
    let hit=powered
    for(let i=0;i<180&&!hit.hardware.failed;i++)hit=await pilot(.95)
    assert.equal(hit.hardware.failure,'tank')
    assert.ok(motor(hit).outlets[0].fuel_kg>4)
    assert.ok(debrisInterval(hit)>0)
    const dt=1/30,live=await settle(dt)
    assert.deepEqual(live.craft,hit.craft,'preserve flight result')
    assert.deepEqual(live.station,hit.station)
    assert.deepEqual(live.hardware,hit.hardware)
    const start=motor(hit),end=motor(live)
    assert.ok(Math.abs(start.outlets[0].fuel_kg-end.outlets[0].fuel_kg-rate*dt)<1e-8)
    // The tumbling engine fires against its motion here. At about 28 m/s
    // it travels less than a metre. Aftermath positions stay in the impact
    // epoch, so integrate the surface-relative velocities over this frame.
    const relative=d=>surfaceVelocity({position_m:d.at_m,velocity_m_s:d.velocity_m_s})
    const v0=relative(start),v1=relative(end)
    const thrust=rotate(start.turn,unit(start.outlets[0].force_n))
    assert.ok(dot(sub(v1,v0),thrust)>2,'engine accelerates along its initial thrust axis')
    const travel=sub(end.at_m,start.at_m)
    assert.ok(mag(sub(travel,scale(add(v0,v1),dt/2)))<.01)
    const wreck=live.after.wreck
    const groups=[...live.debris,wreck]
    assert.deepEqual(groups.flatMap(g=>g.parts).sort((a,b)=>a-b),hit.hardware.parts.map((_,i)=>i))
    assert.ok(mag(sub(wreckView(live).craft.state.position_m,hit.craft.state.position_m))>.01)
    const saved=saveFrame(live)
    assert.ok(validSave(saved))
    const invented=structuredClone(saved)
    invented.after.wreck.parts[0]=invented.debris[0].parts[0]
    assert(!validSave(invented))
    const reference=await settle()
    const restored=await send({kind:'restore',save:structuredClone(saved)})
    assert.deepEqual(restored.after,live.after)
    const again=await settle()
    assert.deepEqual(again.debris,reference.debris)
    assert.deepEqual(again.after,reference.after)
    assert.deepEqual((await pilot(1)).debris,again.debris,'pilot cannot double step the aftermath')
    let cold
    for(let i=0;i<10;i++)cold=await settle(.25)
    assert.ok(validSave(saveFrame(cold)))
    assert.ok(!motor(cold).outlets?.length,'detached header must run dry')
    assert.equal(cold.craft.state.time_s,hit.craft.state.time_s)
    // Several light panels land on a roof above the terrain. Without
    // support there the parked simulation keeps waking up indefinitely.
    let last = cold
    for (let i=0; i<30*30 && debrisInterval(last); ++i) last = await settle()
    assert.equal(debrisInterval(last),0)
    assert.ok(last.after.wreck.resting)
    assert.equal(last.debris.length,hit.debris.length)
    assert.ok(last.debris.every(d=>d.resting))
    assert.deepEqual(await settle(),last)
  })

  // The wing scrapes along the wall as the mount clears it. At one
  // wall impulse per tick it used to jump into the opposite nacelle
  // only at 30 and 60 Hz. Check the same physical instant at each rate.
  const tip = tick => tick.debris.find(d=>d.parts.includes(10))
  async function glance(hz) {
    let fast = await place(-d-5.6,18,230,.01)
    for(let i=0;i<.3*hz;i++) fast=await pilot(1,hz)
    assert.deepEqual(detached(fast.hardware),[10,12,14,16,18])
    assert.deepEqual(fast.hardware.marks.map(m=>m.part),[10,18])
    assert.ok(tip(fast).armed)
    return fast
  }
  const fast = await glance(60)
  for(const hz of [30,120]) {
    const other = await glance(hz)
    assert.ok(mag(sub(tip(fast).at_m,tip(other).at_m))<1)
  }
  // Isolate a real return strike from the wall scrape. Start the
  // separated panel on a closing trajectory behind the other motor.
  // Keep every other part, the building and the flight unchanged.
  const passage = structuredClone(saveFrame(fast))
  const back = tip(passage)
  const inertial = v => rotate(passage.pose.attitude_xyzw,v)
  back.at_m = add(passage.craft.position_m,inertial([-23,0,-4.55]))
  back.velocity_m_s = add(passage.craft.velocity_m_s,inertial([85,0,0]))
  back.turn = [...passage.pose.attitude_xyzw]
  back.spin_rad_s = [0,0,0]
  assert(validSave(passage))
  const replay = async (save,hz=60) => {
    let tick = await send({kind:'restore',save})
    for(let i=0;i<.2*hz;i++) tick = await pilot(1,hz)
    return tick
  }
  // Remove only the free wing from the checkpoint. The same building,
  // same damaged ship and same powered motor now pass without that hit.
  const cleared = structuredClone(passage)
  cleared.debris = cleared.debris.filter(d=>!d.parts.includes(10))
  const passed = await replay(cleared)
  assert.deepEqual(detached(passed.hardware),[10,12,14,16,18])
  assert.deepEqual(passed.actuators.outlets.main,[0,1,1])
  for(const hz of [30,60,120]){
    const struck = await replay(structuredClone(passage),hz)
    assert(!struck.hardware.failed)
    assert.equal(struck.hardware.marks.at(-1).part,17)
    assert(struck.hardware.marks.at(-1).speed_m_s>30)
    assert.deepEqual(struck.actuators.outlets.main,[0,0,1])
    assert(struck.craft.thrust_n>30000 && struck.craft.thrust_n<35000)
    assert(passed.craft.thrust_n>struck.craft.thrust_n+80000)
  }

  const direct = await approach(0)
  assert(direct.hardware.failed)
  assert(direct.hardware.marks.some(m => m.part < 9))

  await t.test('returning debris can break a parked engine while receding debris goes to sleep',async()=>{
    const landed=await send({kind:'reset',setup:{...setup,start:'landed',stand:'P1',height:0,weather:0}})
    assert.ok(landed.air.landed)
    const parked=saveFrame({...landed,hardware:clipped.hardware,debris:clipped.debris})
    async function park(velocity,at=[-23,1.3,-4.55]){
      const save=structuredClone(parked),d=tip(save)
      const inertial=v=>rotate(save.pose.attitude_xyzw,v)
      d.at_m=add(save.craft.position_m,inertial(at))
      d.velocity_m_s=add(save.craft.velocity_m_s,inertial(velocity))
      d.turn=[...save.pose.attitude_xyzw]
      d.spin_rad_s=[0,0,0]
      d.armed=true
      return send({kind:'restore',save})
    }
    const still=await park([85,0,0])
    let hit=still
    for(let i=0;i<10&&!hit.hardware.parts[17].away;i++)hit=await settle()
    assert.deepEqual(hit.craft.state.position_m,still.craft.state.position_m)
    assert.equal(hit.craft.state.time_s,still.craft.state.time_s)
    assert.ok(hit.air.landed&&hit.hardware.parts[17].away)
    assert.ok(hit.debris.some(row=>row.parts.includes(17)))
    assert.ok(hit.debris.every(row=>!row.outlets?.some(o=>mag(o.force_n)>0)))
    assert.ok(validSave(saveFrame(hit)))
    // The first 400 ms of vertical departure are piloted flight. A
    // returning panel here can rupture the tank before liftoff completes.
    const waiting=await park([0,0,-170],[6,1,31])
    const fatal=await send({kind:'depart'})
    assert.equal(reply.departure,true)
    assert.equal(fatal.hardware.failure,'tank')
    assert.ok(fatal.hardware.failed&&fatal.craft.state.fuel_kg<waiting.craft.state.fuel_kg)
    assert.ok(fatal.craft.state.time_s>0&&fatal.craft.state.time_s<.4)
    const saved=saveFrame(fatal)
    assert.ok(validSave(saved))
    const replay=await send({kind:'restore',save:structuredClone(saved)})
    assert.equal(reply.departure,undefined)
    assert.deepEqual(replay.hardware,fatal.hardware)
    assert.deepEqual(replay.debris,fatal.debris)
    assert.ok(debrisInterval(replay)>0)
    const wreckage=await settle()
    assert.ok(wreckage.after.wreck)
    assert.equal(wreckage.craft.state.time_s,fatal.craft.state.time_s)
    let safe=await park([-5,0,0])
    for(let i=0;i<240&&debrisInterval(safe);i++)safe=await settle()
    assert.equal(debrisInterval(safe),0)
    assert.ok(tip(safe).resting)
    assert.ok(!safe.hardware.parts[17].away)
    assert.deepEqual(await settle(),safe)
    const resumed=await send({kind:'restore',save:structuredClone(saveFrame(safe))})
    assert.equal(debrisInterval(resumed),0)
    const lift=await send({kind:'depart'})
    assert.equal(reply.departure,true)
    assert.ok(!lift.air.landed&&!lift.air.crashed)
    assert.equal(lift.after,undefined)
    assert.equal(lift.debris.length,1)
    assert.ok(mag(sub(tip(lift).at_m,lift.craft.state.position_m))<50)
  })
})
