// Fly real Kestrel checkpoints under the same WASM as the sandbox.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { globe } from '../src/sandbox/simulation/body.ts'
import { add, body, cross, dot, initialPose, mag, scale, surfaceVelocity, unit } from '../src/sandbox/simulation/frames.ts'
import { horizonPose } from '../src/sandbox/flightdeck/regulation.ts'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'

initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const old = globalThis.self
const replies = []
globalThis.self = { postMessage(reply) {
  if (reply.kind !== 'landing') replies.push(structuredClone(reply))
} }
after(() => {
  if (old === undefined) delete globalThis.self
  else globalThis.self = old
})
await import('../src/sandbox/simulation/flight.worker.ts')

async function ask(data) {
  await self.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const r = replies.pop()
  assert.equal(r.kind, 'tick', r.message)
  assert.ok(validSave(saveFrame(r.tick)))
  return r.tick
}
const initial = await ask({ kind: 'reset', setup: { ...preset('entry'), vehicle: 'kestrel' } })

async function fly(speed, height, stick, assist = false, rcs = false) {
  const save = saveFrame(structuredClone(initial))
  const r = globe.radius_m + height
  save.craft.position_m = [r, 0, 0]
  save.craft.velocity_m_s = [0, speed + globe.spin_rad_s * r, 0]
  save.pose = initialPose(save.craft, false, true)
  Object.assign(save.systems.switches, { rcs, mode: 'off', level: false, hold: false, brake: false })
  await ask({ kind: 'restore', save })
  const t = await ask({ kind: 'pilot', dt: 0.1, axes: [0, 0, stick], assist, samples: false, throttle: 0 })
  if (!rcs) {
    assert.equal(t.pose.rcs_kg, save.pose.rcs_kg)
    assert.deepEqual(t.pose.jets, [0, 0, 0])
  }
  return t
}

test('the unpowered Kestrel steers continuously across 900 m/s with jets disabled', async () => {
  for (const assist of [false, true]) {
    const rates = []
    for (const speed of [899, 900, 901]) {
      const up = await fly(speed, 22000, 1, assist)
      const down = await fly(speed, 22000, -1, assist)
      assert.ok(up.pose.omega_rad_s[2] > 0 && down.pose.omega_rad_s[2] < 0)
      rates.push(up.pose.omega_rad_s[2] - down.pose.omega_rad_s[2])
    }
    assert.ok(Math.max(...rates) / Math.min(...rates) < 1.02)
  }
})

test('above Mach 3 the same stick loses its moment with air density, including below 0.5 Pa', async () => {
  let previous = Infinity
  for (const height of [40000, 60000, 80000, 100000, 110000, 119500]) {
    const up = await fly(1800, height, 1)
    const down = await fly(1800, height, -1)
    const rate = up.pose.omega_rad_s[2] - down.pose.omega_rad_s[2]
    assert.ok(rate > 0 && rate < previous, `${height} m: ${rate} rad/s`)
    previous = rate
  }
  const coast = await fly(1800, 121000, 1)
  assert.deepEqual(coast.pose.omega_rad_s, [0, 0, 0])
  const powered = await fly(1800, 121000, 1, true, true)
  assert.ok(powered.pose.rcs_kg < 100 && powered.pose.omega_rad_s[2] > 0)
})

test('Mach-dependent control moments survive checkpoints, with old saves still accepted', async () => {
  const t = await fly(2200, 48000, 1)
  const save = saveFrame(t)
  const reach = save.air.airframe.reach_m3
  assert.ok(reach.every(Number.isFinite))
  assert.deepEqual((await ask({ kind: 'restore', save })).air.airframe.reach_m3, reach)
  save.air.airframe.reach_m3 = [1, 2]
  assert.equal(validSave(save), false)
  delete save.air.airframe.reach_m3
  assert.ok(validSave(save))
  await ask({ kind: 'restore', save })
})

async function brakeRun(speed, gas, rcs = true) {
  const save = saveFrame(await ask({ kind: 'reset', setup: { ...preset('dune'), vehicle: 'kestrel' } }))
  const p = scale(unit(save.craft.position_m), globe.radius_m + 1800)
  save.craft.position_m = p
  save.craft.velocity_m_s = add(cross([0, 0, globe.spin_rad_s], p), scale(unit(cross([0, 0, 1], p)), speed))
  save.pose = { ...horizonPose(save.craft), rcs_kg: gas }
  Object.assign(save.systems.switches, { brake: true, rcs, level: true, hold: true })
  let t = await ask({ kind: 'restore', save })
  let distance = 0, vectoring = false
  for (let step = 0; step < 165 && t.air.horizontal_m_s >= 1; step++) {
    const before = t
    t = await ask({ kind: 'pilot', dt: .2, axes: [0, 0, 0], assist: true, samples: false, throttle: 0 })
    distance += .1 * (before.air.horizontal_m_s + t.air.horizontal_m_s)
    assert.ok(t.pose.rcs_kg <= before.pose.rcs_kg)
    if (!rcs || !gas) {
      assert.equal(t.pose.rcs_kg, gas)
      assert.equal(mag(t.actuators.trim), 0)
      assert.equal(mag(t.pose.jets), 0)
    }
    if (t.actuators.ventral > 0 && mag(t.actuators.vanes) > .01) vectoring = true
  }
  assert.ok(vectoring && t.craft.state.fuel_kg < save.craft.fuel_kg)
  assert.ok(t.air.horizontal_m_s < 1, 'did not stop within 33 seconds')
  assert.ok(Math.abs(t.craft.altitude_m - 1800) < 2)
  return { left: t.pose.rcs_kg, distance }
}

test('automatic braking from forward flight saves attitude gas while limiting stopping distance', async () => {
  const approach = await brakeRun(105, 100)
  assert.ok(approach.left > 85 && approach.left < 100 && approach.distance < 800, JSON.stringify(approach))
  const fast = await brakeRun(410, 100)
  assert.ok(fast.left > 80 && fast.distance < 2800, JSON.stringify(fast))
  const low = await brakeRun(105, 12)
  assert.ok(low.left > 5 && low.left < 12 && low.distance < 930, JSON.stringify(low))
})

test('a hover brake still vectors lift on main fuel when attitude jets are isolated or dry', async () => {
  await brakeRun(18, 45, false)
  await brakeRun(18, 0)
})

const radians = Math.PI / 180
function lean([a,b,c,d], axis, degrees) {
  const rot = [0,0,0], w = Math.cos(degrees * radians / 2)
  rot[axis] = Math.sin(degrees * radians / 2)
  const [x,y,z] = rot
  return [a*w+d*x+b*z-c*y,b*w+d*y+c*x-a*z,c*w+d*z+a*y-b*x,d*w-a*x-b*y-c*z]
}

// Roll and pitch in degrees, RCS kg, velocity offsets in the initial
// forward/right/up frame, switch positions, roll and pitch rates in deg/s.
async function land(start, [roll,pitch,gas,forward=0,right=0,up=-1,rcs=true,brake=true,p=0,q=0]) {
  const save = saveFrame(structuredClone(start)), basis = body(save.pose)
  const {pose,craft} = save
  pose.attitude_xyzw = lean(lean(pose.attitude_xyzw,0,roll),2,pitch)
  pose.omega_rad_s = [p*radians,0,q*radians]
  pose.rcs_kg = gas
  craft.velocity_m_s = add(craft.velocity_m_s,add(scale(unit(craft.position_m),up),
    add(scale(basis.nose,forward),scale(basis.right,right))))
  Object.assign(save.systems.switches,{level:true,hold:true,down:true,rcs,brake})
  let t = await ask({kind:'restore',save}), last = t, balanced = false, depleted = false
  const cadence = [.2,.18,.125,.2,.093,.19]
  for (let i=0; i<125 && !t.air.landed; i++) {
    last = t
    t = await ask({kind:'pilot',dt:cadence[i%cadence.length],axes:[0,0,0],throttle:0,
      assist:true,instruments:{vertical:-1},samples:false})
    assert.ok(!t.air.crashed && !t.air.failed && !t.craft.impact)
    if (!rcs || !last.pose.rcs_kg) {
      assert.equal(t.pose.rcs_kg,last.pose.rcs_kg)
      assert.equal(mag(t.pose.jets),0)
      assert.equal(mag(t.actuators.trim),0)
    }
    if (gas && !t.pose.rcs_kg && !t.air.landed) depleted = true
    const {balance,ventral} = t.actuators
    if (balance && ventral > 0) {
      const transfer = Math.abs(balance[0]) + Math.abs(balance[1])
      assert.ok(transfer <= 1+1e-9 && ventral*(1+transfer) <= 1+1e-9)
      if (transfer > .01) balanced = true
    }
  }
  assert.ok(t.air.landed && t.air.on_pad)
  assert.ok(t.craft.state.fuel_kg < craft.fuel_kg)
  assert.ok(dot(body(last.pose).roof,unit(last.craft.state.position_m)) > Math.cos(radians))
  assert.ok(mag(surfaceVelocity(last.craft.state)) < 2)
  return {balanced,depleted}
}

// node tests/entry-authority.test.mjs --landings runs 16 approaches to
// each of eight stand, altitude and weather combinations in release WASM.
const sweep = process.argv.includes('--landings')
const ports = [
  ['dustport','P1',31,10], ['dustport','P1',12,0], ['spaceport','P1',31,80], ['snowport','P1',31,75],
  ['dustport','C4',31,50], ['snowport','P1',12,32], ['spaceport','P1',17,100], ['dustport','U1',31,90],
]
for (const [mission,stand,height,weather] of sweep ? ports : ports.slice(0,1)) {
  test(`Level lands on powered lift with RCS empty, depleted in flight and isolated at ${mission} ${stand} ${height}m`,async()=>{
    const setup = {...preset(mission),vehicle:'kestrel',start:'air',stand,height,weather}
    const start = await ask({kind:'reset',setup})
    assert.ok((await land(start,[-12,9,0,-1.8,1.2,-1.75])).balanced)
    const empty = await land(start,[16,6,.21,1,-1,-2])
    assert.ok(empty.balanced && empty.depleted)
    assert.ok((await land(start,[8,-6,100,1,2,-1,false,true,-5,5])).balanced)
    if (sweep) for (const drift of [
      [0,0,0], [13,7,0], [15,-6,0,1.5,-2], [5,12,.025,1,-1],
      [5,10,.017,0,1,-1,true,true,5,-3], [5,-4,0,0,0,-2,false,true,7,7],
      [-6,8,0,0,.3,-1,false,false,1,-4], [0,0,.1], [0,0,0,6], [12,4,0,-4,-4,-2],
      [-15,-1,0], [7,3,0,2,2,-1,false,true,0,-5], [-9,3,0,0,0,-2,true,true,4,4],
    ]) await land(start,drift)
  })
}
