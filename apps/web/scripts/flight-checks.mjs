// Build with tools/wasm.sh first. Run under Node 24 with
// node --test apps/web/scripts/flight-checks.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { offsetOn, shipLocation } from '../src/sandbox/simulation/stations.ts'
import {
  AIM,
  MISSIONS,
  RADIUS,
  preset,
  saveFrame,
  validSave,
} from '../src/sandbox/simulation/schema.ts'

// Run the actual Web Worker handler and WASM. Only browser I/O is replaced.
// Loading bytes up front lets the same wasm-bindgen module initialize offline.
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const replies = []
const worker = { postMessage: (reply) => replies.push(structuredClone(reply)) }
const formerSelf = globalThis.self
globalThis.self = worker
after(() => {
  if (formerSelf === undefined) delete globalThis.self
  else globalThis.self = formerSelf
})
await import('../src/sandbox/simulation/flight.worker.ts')

async function request(message, kind = 'tick') {
  await worker.onmessage({ data: structuredClone(message) })
  assert.equal(replies.length, 1, 'one reply per command')
  const reply = replies.pop()
  assert.equal(reply.kind, kind, reply.message)
  if (kind !== 'tick') return reply
  const { craft, station } = reply.tick
  assert.equal(craft.state.time_s, station.state.time_s)
  assert.ok(validSave(saveFrame(reply.tick)))
  return reply.tick
}

async function start(mission) {
  const setup = preset(mission)
  const draft = await request({ kind: 'setup', setup }, 'forecast')
  const tick = await request({ kind: 'reset', setup })
  assert.deepEqual(draft.craft, tick.craft)
  assert.ok(!tick.complete && !tick.craft.impact, mission)
  return tick
}

const step = (dt, throttle = 0, aim = 'prograde', samples = false) =>
  request({ kind: 'step', dt, aim, throttle, samples })

const preview = (dt, throttle, aim) => request({ kind: 'preview', dt, aim, throttle }, 'forecast')
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))

// Both are executable with whole-second burns. The second also works with
// throttle controls quantized in increments of five percentage points.
for (const [percent, inward, prograde, coast, across, along, back] of [
  [1, 23, 15, 475, 24, 6, 'radial-in'],
  [5, 5, 3, 500, 3, 2, 'retrograde'],
]) {
  test(`Station approach with two burns and a brake at ${percent}% throttle`, async (t) => {
    const initial = await start('station')
    const first = await step(inward, percent / 100, 'radial-in')
    const second = await step(prograde, percent / 100, 'prograde')
    assert.ok(first.craft.state.fuel_kg < initial.craft.state.fuel_kg)
    assert.ok(second.craft.state.fuel_kg < first.craft.state.fuel_kg)
    assert.ok(!second.complete)
    await step(300)
    const near = await step(coast - 300)
    assert.ok(near.range < 200 && !near.complete)
    assert.equal(near.craft.state.fuel_kg, second.craft.state.fuel_kg)
    await step(across, percent / 100, 'anti-normal')
    const dock = await step(along, percent / 100, back)
    assert.ok(dock.complete && !dock.craft.impact)
    assert.equal(dock.range, distance(dock.craft.state.position_m, dock.station.state.position_m))
    assert.equal(
      dock.relativeSpeed,
      distance(dock.craft.state.velocity_m_s, dock.station.state.velocity_m_s),
    )
    t.diagnostic(
      `After ${dock.craft.state.time_s} s, range ${dock.range.toFixed(2)} m at ${dock.relativeSpeed.toFixed(3)} m/s`,
    )
  })
}

for (const mission of ['raise', 'rescue', 'escape']) {
  test(`${MISSIONS[mission].title} succeeds with finite thrust and matches a single preview`, async (t) => {
    const initial = await start(mission)
    let tick = initial
    for (let i = 0; i < 300 && !tick.complete && !tick.craft.impact; i++) {
      tick = await step(1, 1, MISSIONS[mission].aim)
    }
    assert.ok(tick.complete && !tick.craft.impact)
    const { state } = tick.craft
    assert.ok(state.fuel_kg < initial.craft.state.fuel_kg)
    if (mission === 'escape') {
      assert.equal(tick.craft.apoapsis_m, null)
      assert.equal(tick.craft.period_s, null)
    }
    await request({ kind: 'restore', save: saveFrame(initial) })
    const draft = await preview(state.time_s, 1, MISSIONS[mission].aim)
    const error = distance(draft.craft.state.position_m, state.position_m)
    assert.ok(error < 0.001)
    assert.ok(Math.abs(draft.craft.state.fuel_kg - state.fuel_kg) < 1e-8)
    const replay = await step(state.time_s, 1, MISSIONS[mission].aim, true)
    assert.deepEqual(replay.craft.state, draft.craft.state)
    assert.ok(replay.complete)
    t.diagnostic(
      `${state.time_s} s of thrust, ${state.fuel_kg.toFixed(2)} kg left, preview difference ${error.toExponential(2)} m`,
    )
  })
}

test('Unpowered rescue hits the sphere and both clocks stop at first contact', async (t) => {
  let tick = await start('rescue')
  assert.ok(tick.craft.periapsis_m < 0)
  const predicted = tick.craft.path_m.at(-1)
  for (let i = 0; i < 16 && !tick.craft.impact; i++) tick = await step(300)
  const { craft } = tick
  assert.ok(craft.impact && !tick.complete)
  assert.equal(craft.altitude_m, 0)
  assert.ok(Math.abs(Math.hypot(...craft.state.position_m) - RADIUS) < 1e-6)
  assert.ok(distance(predicted, craft.state.position_m) < 0.001)
  assert.deepEqual(saveFrame(await step(120, 1)), saveFrame(tick))
  t.diagnostic(`First contact at ${craft.state.time_s.toFixed(6)} s`)
})

test('A powered dip clips the preview at the same first contact as 60 Hz input', async (t) => {
  const save = saveFrame(await start('rescue'))
  save.craft = {
    time_s: 0,
    fuel_kg: 4803.802981972694,
    position_m: [1000002.423561906, 0, 0],
    velocity_m_s: [1.1971242427825928, 2990, 0],
  }
  await request({ kind: 'restore', save })
  const draft = await preview(15, 1, 'prograde')
  assert.ok(draft.craft.impact)
  assert.ok(Math.abs(draft.craft.state.time_s - 4.6828082473) < 1e-6)
  let tick
  for (let i = 0; i < 600 && !tick?.craft.impact; i++) tick = await step(1 / 60, 1)
  assert.ok(tick.craft.impact)
  const delta = distance(tick.craft.state.position_m, draft.craft.state.position_m)
  assert.ok(delta < 0.01)
  assert.ok(Math.abs(tick.craft.state.fuel_kg - draft.craft.state.fuel_kg) < 5e-5)
  t.diagnostic(
    `First powered contact at ${tick.craft.state.time_s.toFixed(6)} s, preview difference ${delta.toExponential(2)} m`,
  )
})

test('Breakaway can brake at apoapsis, hold using fuel, then release into free fall', async (t) => {
  await start('escape')
  let tick = await step(80, 1)
  // Use the actual post-burn osculating orbit to coast to the next apoapsis.
  const rp = RADIUS + tick.craft.periapsis_m
  const ra = RADIUS + tick.craft.apoapsis_m
  const e = (ra - rp) / (ra + rp)
  const a = (rp + ra) / 2
  const anomaly = Math.acos((1 - (tick.craft.altitude_m + RADIUS) / a) / e)
  const mean = anomaly - e * Math.sin(anomaly)
  const coast = tick.craft.period_s * (0.5 - mean / (2 * Math.PI))
  for (let left = coast; left > 0; left -= 300) tick = await step(Math.min(300, left))
  assert.ok(Math.abs(tick.craft.altitude_m - tick.craft.apoapsis_m) < 1e-4)
  const draft = await preview(270, 1, 'retrograde')
  for (let i = 0; i < 270; i++) tick = await step(1, 1, 'retrograde')
  assert.equal(draft.craft.speed_m_s, 0)
  assert.equal(tick.craft.speed_m_s, 0)
  assert.ok(distance(draft.craft.state.position_m, tick.craft.state.position_m) < 0.001)
  assert.ok(Math.abs(draft.craft.state.fuel_kg - tick.craft.state.fuel_kg) < 1e-5)
  const held = await step(30, 1, 'retrograde')
  assert.deepEqual(held.craft.state.position_m, tick.craft.state.position_m)
  assert.ok(held.craft.state.fuel_kg < tick.craft.state.fuel_kg)
  assert.ok(held.craft.thrust_n > 0 && held.craft.thrust_n < tick.craft.thrust_n)
  const released = await step(30, 0, 'retrograde')
  assert.ok(released.craft.speed_m_s > 0 && released.craft.altitude_m < held.craft.altitude_m)
  assert.equal(released.craft.state.fuel_kg, held.craft.state.fuel_kg)
  t.diagnostic(
    `30 s hold consumed ${(tick.craft.state.fuel_kg - held.craft.state.fuel_kg).toFixed(3)} kg`,
  )
})

test('Steering previews preserve checkpoints, all six axes replay across JSON', async () => {
  const initial = await start('raise')
  const save = JSON.parse(JSON.stringify(saveFrame(initial)))
  const results = new Set()
  for (const aim of Object.keys(AIM)) {
    const draft = await preview(12.5, 0.5, aim)
    assert.deepEqual(saveFrame(await step(0)), save)
    const live = await step(12.5, 0.5, aim)
    assert.deepEqual(live.craft.state, draft.craft.state)
    assert.ok(live.craft.delta_v_m_s < initial.craft.delta_v_m_s)
    assert.equal(live.craft.path_m.length, 0)
    results.add(JSON.stringify(live.craft.state.velocity_m_s))
    await request({ kind: 'restore', save })
  }
  assert.equal(results.size, 6)
  assert.deepEqual(saveFrame(await step(0)), save)
})

test('Restoring in mid-burn reproduces both bodies through a change of heading', async () => {
  await start('station')
  const cut = await step(3.125, 0.32, 'normal')
  const save = JSON.parse(JSON.stringify(saveFrame(cut)))
  async function replay(samples) {
    const trace = []
    for (let i = 0; i < 48; i++) {
      const tick = await step(1 / 60, 0.32, i < 24 ? 'normal' : 'retrograde', samples)
      trace.push(saveFrame(tick))
    }
    return trace
  }
  const original = await replay(false)
  const restored = await request({ kind: 'restore', save })
  assert.deepEqual(saveFrame(restored), save)
  assert.deepEqual(await replay(true), original)
})

test('Fuel exhaustion, invalid requests and rollback keep the worker usable', async () => {
  const initial = await request({ kind: 'reset', setup: { ...preset('raise'), fuel: 1 } })
  const spent = await step(12, 1)
  assert.equal(spent.craft.state.fuel_kg, 0)
  assert.equal(spent.craft.thrust_n, 0)
  assert.equal(spent.craft.delta_v_m_s, 0)
  for (const [dt, throttle] of [
    [301, 0],
    [-1, 1],
    [1, 1.1],
    [1, NaN],
  ]) {
    await request({ kind: 'step', dt, throttle, aim: 'prograde', samples: false }, 'error')
  }
  const save = saveFrame(initial)
  save.craft.time_s += 1
  await request({ kind: 'restore', save }, 'error')
  assert.deepEqual(saveFrame(await step(0)), saveFrame(spent))
  const noFuel = await step(120, 1)
  await request({ kind: 'restore', save: saveFrame(spent) })
  assert.deepEqual(noFuel, await step(120, 0))
})

test('A flight from orbit gets land under it before it meets the air', async () => {
  const save = saveFrame(await start('station'))
  assert.equal(save.globe, true)
  assert.equal(save.place, undefined)
  assert.equal((await step(1)).air, undefined)
  // Straight down through the top of the air, over 40 degrees north.
  const up = [Math.cos(0.7) * Math.cos(2), Math.cos(0.7) * Math.sin(2), Math.sin(0.7)]
  save.craft.position_m = up.map((x) => x * (RADIUS + 130050))
  save.craft.velocity_m_s = up.map((x) => -100 * x)
  save.pose = undefined
  const high = await request({ kind: 'restore', save: JSON.parse(JSON.stringify(save)) })
  assert.equal(high.setup.place, undefined)
  const pilot = (dt) => request({ kind: 'pilot', dt, axes: [0, 0, 0], assist: true, throttle: 0, samples: false })
  let low = high
  for (let i = 0; i < 6; i++) low = await pilot(1)
  // The ship descends inside the expanded Range 04 province. Its chart
  // must be centred on the port while the craft stays on its own track.
  assert.deepEqual(low.setup.place, preset('spaceport').place)
  const position = shipLocation(low.craft.state)
  const [lat, lon] = position.map((v) => (v / 1e6) * (Math.PI / 180))
  assert.ok(Math.abs(lat - 0.7) < 0.02 && Math.abs(lon - 2) < 0.02, `${position}`)
  for (let i = 0; i < 110; i++) low = await pilot(1)
  assert.ok(low.craft.altitude_m < 118000 && Number.isFinite(low.air.ground_m))
  assert.ok(low.air.environment)
  const [east, south] = offsetOn(low.setup.place, low.craft.state)
  const [x, z] = low.air.environment.offset_m
  assert.ok(Math.hypot(east - x, south - z) < 1e-5)
  assert.deepEqual(saveFrame(await request({ kind: 'restore', save: saveFrame(low) })), saveFrame(low))
})

test('The track of an entry runs on without a jump', async () => {
  await start('entry')
  const spec = { scope: 'local', dv: [0, 0, 0], delay: 0, throttle: 0.5 }
  const { track } = await request({ kind: 'plan', revision: 1, spec }, 'forecast')
  assert.ok(track.coast.length > 20)
  for (const [i, k] of track.coast.entries()) if (i) assert.ok(k.p[0] > track.coast[i - 1].p[0], `${k.time}`)
})

test('A save from the older, larger planet stays in its orbit', async () => {
  const r = 6371000 + 420000
  const v = Math.sqrt(3.986004418e14 / r)
  const save = saveFrame(await start('station'))
  delete save.globe
  save.craft = { ...save.craft, position_m: [r, 0, 0], velocity_m_s: [0, v, 0] }
  save.station = { ...save.station, position_m: [r - 175, 1040, 845], velocity_m_s: [0, v, 0] }
  const old = await request({ kind: 'restore', save })
  assert.ok(Math.abs(old.craft.altitude_m - 420000) < 1e-3)
  assert.ok(Math.abs(old.craft.periapsis_m - 420000) < 1)
})
