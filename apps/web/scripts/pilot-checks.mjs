// Build the WASM package (trajectory + surface) first, then run under Node 24
// node --test apps/web/scripts/pilot-checks.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { PODS, RADIUS, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import {
  body,
  align,
  angle,
  exhaust,
  initialPose,
  mag,
  mu,
  spin,
  sub,
} from '../src/sandbox/simulation/frames.ts'
import { attitudeOn } from '../src/sandbox/simulation/stations.ts'

// Exercise the actual pilot, planner and checkpoint handler. Only the browser
// message port is replaced. Replies cross an independent clone boundary.
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const former = globalThis.self
const replies = []
const port = { postMessage: (r) => replies.push(structuredClone(r)) }
globalThis.self = port
after(() => {
  if (former === undefined) delete globalThis.self
  else globalThis.self = former
})
await import('../src/sandbox/simulation/flight.worker.ts')
async function request(data) {
  await port.onmessage({ data: structuredClone(data) })
  assert.equal(replies.length, 1)
  const reply = replies.pop()
  assert.equal(reply.kind, data.kind === 'plan' ? 'forecast' : 'tick', reply.message)
  if (reply.kind === 'forecast') return reply
  const t = reply.tick
  assert.ok(validSave(saveFrame(t)))
  assert.equal(t.craft.state.time_s, t.station.state.time_s)
  if (t.air) assert.deepEqual(t.air.state, t.craft.state)
  return t
}
const reset = (mission, extra = {}) =>
  request({ kind: 'reset', setup: { ...preset(mission), ...extra } })
const pilot = (dt, throttle = 0, axes = [0, 0, 0], assist = true, samples = false) =>
  request({ kind: 'pilot', dt, throttle, axes, assist, samples })
const plan = (dv, delay = 0, throttle = 1) =>
  request({ kind: 'plan', spec: { dv, delay, throttle }, revision: 1 })
const restore = (save) => request({ kind: 'restore', save })
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} outside ${b} ± ${tol}`)
async function start(h, vx, vy, up = false, shield = 0) {
  const save = saveFrame(await reset('raise', { shield }))
  save.craft.position_m = [RADIUS + h, 0, 0]
  save.craft.velocity_m_s = [vx, vy, 0]
  save.pose = initialPose(save.craft, up)
  return restore(save)
}

test('one actuator interval at the atmospheric boundary, including a tangent orbit', async () => {
  for (const [h, vx, vy, enters] of [
    [120002, 0, Math.sqrt(mu / (RADIUS + 120002)), false],
    [120001.01, -700, 7600, true],
    [120100, -700, 7600, false],
  ]) {
    await start(h, vx, vy)
    const t = await pilot(0.125, 0, [0, 0, 1], false, true)
    near(t.craft.state.time_s, 0.125)
    near((t.pose.omega_rad_s[2] * 180) / Math.PI, 12.5)
    near(t.pose.rcs_kg, 99.9375)
    assert.equal(Boolean(t.air), enters)
    assert.equal(t.craft.path_m.length, 193)
  }
})

test('touchdown interrupts an active turn and freezes all actuators', async () => {
  // Over the level floor of a clay pan.
  const [lat, lon] = [-11.0014, -42.267].map((v) => (v * Math.PI) / 180)
  const up = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)]
  const save = saveFrame(await reset('raise'))
  const lower = (height) => {
    const [x, y, z] = up.map((v) => v * (RADIUS + height))
    const craft = { ...save.craft, position_m: [x, y, z], velocity_m_s: [-spin * y, spin * x, 0] }
    craft.velocity_m_s = craft.velocity_m_s.map((v, i) => v - 4 * up[i])
    const pose = initialPose({ ...craft, position_m: [RADIUS + height, 0, 0] }, true)
    pose.attitude_xyzw = attitudeOn([-11.0014e6, -42.267e6], pose.attitude_xyzw)
    return restore({ ...save, craft, pose })
  }
  await lower(3000)
  const { ground_m } = (await pilot(0)).air
  await lower(ground_m + 0.01)
  const t = await pilot(0.125, 0, [0, 0, 1], false)
  const elapsed = t.craft.state.time_s
  assert.ok(elapsed > 0 && elapsed < 0.003)
  assert.equal(t.air.landed, true)
  near((t.pose.omega_rad_s[2] * 180) / Math.PI, 100 * elapsed)
  near(t.pose.rcs_kg, 100 - 0.5 * elapsed)
  assert.deepEqual(await pilot(1, 1, [1, 0, 0]), t)
  const restored = await restore(saveFrame(t))
  assert.ok(restored.air.landed && !restored.craft.impact)
})

test('skip to vacuum retains the reduced shield and clears loads across a checkpoint', async () => {
  await start(119950, 1000, 7600, false, 500)
  const save = saveFrame(await pilot(0))
  save.air.thermal.coating_kg = 27.5
  await restore(save)
  const first = await pilot(2)
  const a = await pilot(10, 0.4)
  assert.ok(a.craft.altitude_m > 120000)
  assert.equal(a.air.heat_w, 0)
  assert.equal(a.air.dynamic_pressure_pa, 0)
  assert.equal(a.air.thermal.coating_kg, 27.5)
  near(
    a.craft.delta_v_m_s,
    exhaust * Math.log1p(a.craft.state.fuel_kg / (PODS[a.setup.pod].dry + 27.5)),
  )
  const checkpoint = saveFrame(first)
  checkpoint.air.state = save.craft
  checkpoint.air.heat_w = 1e6
  const restored = await restore(checkpoint)
  assert.equal(restored.air.heat_w, 0)
  assert.deepEqual(await pilot(10, 0.4), a)
})

test('planner reports the first blocked phase and detects an interior grazing pass', async () => {
  await reset('rescue')
  for (const [delay, reason] of [
    [0, undefined],
    [600, 'atmosphere'],
    [1200, 'impact'],
  ]) {
    const { maneuver: m } = await plan([100, 0, 0], delay)
    assert.equal(m.reason, reason)
    assert.equal(m.enough, !reason)
  }
  await reset('raise', { fuel: 1 })
  assert.equal((await plan([100, 0, 0])).maneuver.reason, 'fuel')
  await reset('raise')
  assert.equal((await plan([100, 0, 0], 0, 0.01)).maneuver.reason, 'duration')
  // Derive an osculating ellipse with a 119.9 km periapsis. Both ends of
  // this 150 second coast are in vacuum but the intervening arc enters air.
  const e = 0.05,
    p = (RADIUS + 119900) * (1 + e),
    theta = -0.1,
    k = Math.sqrt(mu / p)
  const t = await start(
    p / (1 + e * Math.cos(theta)) - RADIUS,
    k * e * Math.sin(theta),
    k * (1 + e * Math.cos(theta)),
  )
  const f = await plan([100, 0, 0], 150)
  assert.ok(t.craft.altitude_m > 120000 && mag(f.maneuver.point.position_m) > RADIUS + 120000)
  assert.equal(f.maneuver.reason, 'atmosphere')
  assert.equal(f.maneuver.enough, false)
})

test('planner catches a shallow atmospheric dip inside a powered interval', async () => {
  const e = 0.05,
    p = (RADIUS + 119990) * (1 + e),
    theta = -0.02,
    k = Math.sqrt(mu / p)
  const t = await start(
    p / (1 + e * Math.cos(theta)) - RADIUS,
    k * e * Math.sin(theta),
    k * (1 + e * Math.cos(theta)),
  )
  const f = await plan([100, 0, 0], 0, 0.35)
  assert.ok(t.craft.altitude_m > 120000 && f.craft.altitude_m > 120000)
  assert.equal(f.maneuver.reason, 'atmosphere')
  assert.equal(f.maneuver.enough, false)
  const mid = await pilot(7, 0.35)
  assert.ok(mid.air && mid.craft.altitude_m < 120000)
})

test('an aligned manual burn reproduces the inertial forecast without forecast debits', async () => {
  const t = await reset('raise')
  const f = await plan([100, 0, 0])
  assert.equal(f.maneuver.enough, true)
  assert.deepEqual(saveFrame(await pilot(0)), saveFrame(t))
  const a = await pilot(f.maneuver.duration, 1)
  near(mag(sub(a.craft.state.position_m, f.craft.state.position_m)), 0, 1e-6)
  near(mag(sub(a.craft.state.velocity_m_s, f.craft.state.velocity_m_s)), 0, 1e-8)
  near(a.craft.state.fuel_kg, f.craft.state.fuel_kg)
})

test('guidance physically slews through 180 degrees and a two-axis correction using RCS', async () => {
  for (const goal of [
    [0, -1, 0],
    [0.2, 0.3, 0.4],
  ]) {
    let t = await reset('raise')
    for (let i = 0; i < 48; i++) t = await pilot(0.125, 0, align(t.pose, goal))
    assert.ok(angle(body(t.pose).nose, goal) < 0.2)
    assert.ok(t.pose.rcs_kg < 100)
    assert.equal(t.craft.state.fuel_kg, t.setup.fuel)
  }
})

test('entry succeeds with ablation and terminates early on bare hull failure', async () => {
  await reset('entry')
  await pilot(60)
  const shielded = await pilot(60)
  assert.ok(shielded.complete && shielded.air.thermal.coating_kg < 495 && !shielded.air.failed)
  assert.equal(shielded.air.on_pad, undefined)
  await reset('entry', { shield: 0 })
  const bare = await pilot(80)
  // Without a shield a part burns through before the whole hull reaches its limit.
  assert.ok(!bare.complete && bare.hardware.failed && bare.craft.state.time_s < 75)
})

test('landing range reports on-pad success only for a braked descent', async () => {
  const start = await reset('landing')
  assert.equal(start.air.on_pad, true)
  const impact = await pilot(5)
  assert.ok(impact.air.crashed && impact.craft.impact && !impact.complete)
  await reset('landing')
  await pilot(3)
  await pilot(4, 1)
  const t = await pilot(6, 0.45)
  assert.ok(t.air.on_pad && t.air.landed && !t.craft.impact && t.complete)
  assert.ok(t.air.airspeed_m_s < 5)
  assert.ok(t.craft.state.fuel_kg < start.craft.state.fuel_kg)
  assert.equal(t.craft.thrust_n, 0)
})
