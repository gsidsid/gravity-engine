// Fly the sandbox ship through its own air: wings, stick, storms.
// Build the WASM package (trajectory + surface) first, then
// node --test apps/web/scripts/air-checks.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { initSync, outlook } from '../src/pkg/gravity.js'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { morning, worldFor } from '../src/sandbox/simulation/worlds.ts'
import { resolveHull } from '../src/sandbox/vessel/shape.ts'
import { airframeOf, skinNames, skinOf } from '../src/sandbox/simulation/airframe.ts'
import { body, dot, unit } from '../src/sandbox/simulation/frames.ts'

initSync({
  module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)),
})
const replies = []
globalThis.self = { postMessage: (r) => replies.push(structuredClone(r)) }
await import('../src/sandbox/simulation/flight.worker.ts')
async function ask(data) {
  await self.onmessage({ data: structuredClone(data) })
  const reply = replies.pop()
  assert.equal(reply.kind, 'tick', reply.message)
  return reply.tick
}
const start = (mission, extra = {}) => ask({ kind: 'reset', setup: { ...preset(mission), ...extra } })
const step = (dt, { axes = [0, 0, 0], throttle = 0, assist = true } = {}) =>
  ask({ kind: 'pilot', dt, axes, assist, throttle, samples: false })
const slope = (t) => {
  const up = unit(t.craft.state.position_m)
  const b = body(t.pose)
  return {
    pitch: (Math.asin(dot(b.nose, up)) * 180) / Math.PI,
    bank: (Math.atan2(dot(b.right, up), dot(b.roof, up)) * 180) / Math.PI,
    path: (Math.asin(t.air.vertical_m_s / t.air.airspeed_m_s) * 180) / Math.PI,
  }
}
const fly = async (t, seconds, command) => {
  for (let i = 0; i < seconds * 10 && !t.air?.crashed; i++) t = await step(0.1, command)
  return t
}

test('the hull glides on its wings, and trims without the jets', async () => {
  let t = await fly(await start('alpine'), 6)
  const { path } = slope(t)
  // Without lift it would fall at 60 m/s by now.
  assert.ok(path < -4 && path > -20, `${path}`)
  assert.ok(t.air.airspeed_m_s > 60 && t.air.airframe.lift_n > 60000)
  assert.ok(t.pose.rcs_kg > 99.5)
  assert.ok(t.air.airframe.stick[2] > 0.1, 'elevons hold the nose up')
  const before = slope(t)
  t = await fly(t, 1.5, { axes: [0, 0, 0.4], throttle: 0.4 })
  t = await fly(t, 2, { throttle: 0.6 })
  assert.ok(slope(t).pitch > before.pitch + 10 && t.air.vertical_m_s > 5)
  assert.ok(validSave(saveFrame(t)))
})

test('the stick banks and a slow nose-high ship stalls', async () => {
  let t = await fly(await start('snowport'), 1, {
    axes: [1, 0, 0],
    throttle: 0.3,
  })
  assert.ok(Math.abs(slope(t).bank) > 20)
  assert.ok(t.pose.rcs_kg > 99.5)
  t = await start('snowport')
  let worst = 0
  for (let i = 0; i < 200 && !t.air.crashed; i++) {
    t = await step(0.1, { axes: [0, 0, slope(t).pitch < 40 ? 0.6 : 0] })
    worst = Math.max(worst, ...t.air.airframe.stall)
  }
  assert.ok(worst > 0.5, `${worst}`)
})

test('let go without assist, the nose finds the wind', async () => {
  let t = await start('snowport')
  t = await fly(t, 0.6, { assist: false, axes: [0, 0, 1] })
  const kicked = Math.abs(slope(t).pitch - slope(t).path)
  t = await fly(t, 6, { assist: false })
  assert.ok(kicked > 6 && Math.abs(slope(t).pitch - slope(t).path) < 5)
})

test('a slow display flies the same path as a fast one', async () => {
  const path = async (hz, command) => {
    let t = await start('alpine')
    for (let i = 0; i < 5 * hz; i++) t = await step(1 / hz, command(i / hz))
    return t.craft.state.position_m
  }
  const turn = (s) => ({
    axes: s < 1 ? [0.6, 0, 0] : s < 3 ? [0, 0, 0.5] : [0, 0, 0],
  })
  for (const command of [() => ({}), turn]) {
    const usual = await path(60, command)
    const apart = async (hz) => Math.hypot(...(await path(hz, command)).map((v, i) => v - usual[i]))
    // Steps of up to 1/60 s make 30 and 60 frames per second the same flight.
    const [slow, fast] = [await apart(30), await apart(120)]
    console.log(`apart from 60 frames/s: ${slow.toExponential(1)} m at 30, ${fast.toFixed(2)} m at 120`)
    assert.ok(slow < 0.01 && fast < 0.8)
  }
})

test('the shape of the hull decides its wings', () => {
  const [narrow, wide] = [15, 22].map((span) => airframeOf(resolveHull({ span })))
  assert.ok(wide.wings[0].area_m2 > narrow.wings[0].area_m2)
  assert.ok(wide.reach[0] > 1.4 * narrow.reach[0], 'a wide wing rolls harder')
  const delta = airframeOf(resolveHull({ wingSweep: 1 }))
  const straight = airframeOf(resolveHull({ wingSweep: 0 }))
  assert.ok(delta.wings[0].area_m2 < straight.wings[0].area_m2)
  for (const span of [15, 22])
    for (const wingSweep of [0, 0.5, 1]) {
      const hull = resolveHull({ span, wingSweep })
      assert.ok(airframeOf(hull).stiffness > 0, 'stable in pitch')
      assert.equal(skinOf(hull).length, skinNames.length)
      for (const p of skinOf(hull)) assert.ok(Math.abs(Math.hypot(...p.normal) - 1) < 1e-9)
    }
})

// Look for the first time that this world has such a storm over the site.
// Which storms form follows the biomes, so new land has other storms. The
// strongest gales cross one place only every few weeks: search 230 days.
async function stormAt(mission, kinds, least) {
  const t = await start(mission)
  const world = worldFor(t.setup)
  const p = t.craft.state.position_m
  for (let time = 0; time < 2e7; time += 900) {
    const a = 7.292115e-5 * time,
      [c, s] = [Math.cos(a), Math.sin(a)]
    const position_m = [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]
    const now = JSON.parse(outlook(JSON.stringify({ world, position_m, time_s: time, reach_m: 0 })))
    const storm = now.storms.find((v) => kinds.includes(v.kind) && v.severity * v.strength > least)
    const middle = storm && Math.hypot(...storm.center_m) < 0.35 * storm.radius_m
    if (middle) return { t, time, position_m, c, s }
  }
  throw Error('no such storm')
}
async function enter({ t, time, position_m, c, s }) {
  const save = saveFrame(t)
  const turn = ([x, y, z]) => [c * x - s * y, s * x + c * y, z]
  save.craft = {
    ...save.craft,
    position_m,
    velocity_m_s: turn(save.craft.velocity_m_s),
    time_s: time,
  }
  save.station = { ...save.station, time_s: time }
  const [x, y, z, w] = save.pose.attitude_xyzw
  const [h, k] = [Math.sin(Math.atan2(s, c) / 2), Math.cos(Math.atan2(s, c) / 2)]
  save.pose.attitude_xyzw = [k * x - h * y, k * y + h * x, k * z + h * w, k * w - h * z]
  delete save.air.airframe
  delete save.skin
  return ask({ kind: 'restore', save })
}
const roughness = async (t, seconds) => {
  let sum = 0
  for (let i = 0; i < seconds * 10; i++) {
    t = await step(0.1, { throttle: 0.3 })
    sum += Math.hypot(...t.air.airframe.air_rad_s2)
  }
  assert.ok(!t.air.crashed)
  return { t, mean: sum / (seconds * 10) }
}

test('a flight begins trimmed, and a gale shakes the ship', async () => {
  const calm = await roughness(await start('snowport'), 10)
  const found = await stormAt('snowport', ['gale'], 0.9)
  const gale = await roughness(await enter(found), 10)
  console.log(`shake: calm ${calm.mean.toFixed(3)}, gale ${gale.mean.toFixed(3)} rad/s2`)
  assert.ok(gale.mean > 1.5 * calm.mean)
  // No jolt while the surfaces find their angles.
  await start('meadow')
  const first = await step(0.1, { throttle: 0.3 })
  assert.ok(Math.hypot(...first.air.airframe.air_rad_s2) < 0.1)
})

test('a storm wets the ship, and a paused flight resumes the same', async () => {
  const calm = await roughness(await start('meadow'), 9)
  const found = await stormAt('meadow', ['rain', 'thunder'], 0.35)
  const entered = await enter(found)
  assert.ok(entered.air.environment.rain_mm_h > 1, JSON.stringify(entered.air.environment))
  const storm = await roughness(entered, 9)
  assert.ok(storm.t.air.environment.visibility_m < calm.t.air.environment.visibility_m)
  const wet = (t, name) => t.skin.frost[skinNames.indexOf(name)].wet
  assert.ok(wet(storm.t, 'nose') > 0.02 && wet(calm.t, 'nose') === 0)
  const saved = saveFrame(storm.t)
  assert.ok(validSave(saved))
  const ahead = saveFrame(await step(0.3, { axes: [0.2, 0, 0.1] }))
  await ask({ kind: 'restore', save: JSON.parse(JSON.stringify(saved)) })
  assert.deepEqual(saveFrame(await step(0.3, { axes: [0.2, 0, 0.1] })), ahead)
  saved.skin.frost[0].wet = 2
  assert.equal(validSave(saved), false)
})

test('snow and cloud leave ice on the edges in the cold', async () => {
  let t = await enter(await stormAt('ice', ['snow'], 0.3))
  assert.ok(t.air.environment.snow_mm_h > 0.2)
  t = await fly(t, 5, { throttle: 0.3 })
  const at = (name) => t.skin.frost[skinNames.indexOf(name)]
  assert.ok(at('leftEdge').ice_m > 2 * at('belly').ice_m && at('leftEdge').ice_m > 0)
  assert.ok(Object.keys(morning).length === 7)
})

test('a ship in space has no air on its skin', async () => {
  const t = await start('station')
  assert.equal(t.skin, undefined)
  assert.equal((await step(1)).air, undefined)
})
