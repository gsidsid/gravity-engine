// Run after packaging the trajectory worker with tools/wasm.sh.
// node --test apps/web/scripts/attitude-checks.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const pkg = process.env.GRAVITY_PKG
  ? pathToFileURL(process.env.GRAVITY_PKG + '/')
  : new URL('../src/pkg/', import.meta.url)
const { initSync, sandbox, steer } = await import(new URL('gravity.js', pkg))
initSync({ module: readFileSync(new URL('gravity_bg.wasm', pkg)) })

const initial = { attitude_xyzw: [0, 0, 0, 1], omega_rad_s: [0, 0, 0], rcs_kg: 100 }
const idle = [0, 0, 0]
const near = (a, b, tol = 1e-11) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`)
const nose = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)]
function turn({ attitude_xyzw, omega_rad_s, rcs_kg }, axes, step_s, assist = false) {
  const input = { attitude_xyzw, omega_rad_s, rcs_kg, axes, step_s, assist }
  return JSON.parse(steer(JSON.stringify(input)))
}

// Accelerate to 60 degrees/s, drift at that rate and brake. The resulting
// signed angle is 18 + 54 + 18 degrees under the 100 degrees/s² authority.
function quarterTurn(state, axes) {
  for (const dt of [0.25, 0.25, 0.1]) state = turn(state, axes, dt)
  for (const dt of [0.25, 0.25, 0.25, 0.15]) state = turn(state, idle, dt)
  for (const dt of [0.25, 0.25, 0.1]) state = turn(state, idle, dt, true)
  near(Math.hypot(...state.omega_rad_s), 0)
  near(Math.hypot(...state.attitude_xyzw), 1)
  return state
}

test('Signed body axes rotate the nose, coast freely and brake on release', () => {
  for (const [axes, target] of [
    [
      [1, 0, 0],
      [1, 0, 0],
    ],
    [
      [-1, 0, 0],
      [1, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 0, -1],
    ],
    [
      [0, -1, 0],
      [0, 0, 1],
    ],
    [
      [0, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, -1],
      [0, -1, 0],
    ],
  ]) {
    const turned = quarterTurn(initial, axes)
    const forward = nose(turned.attitude_xyzw)
    forward.forEach((value, i) => near(value, target[i]))
    near(turned.rcs_kg, 99.4)
    const nonzero = axes.findIndex((x) => x !== 0)
    near(turned.attitude_xyzw[nonzero], axes[nonzero] * Math.SQRT1_2)
  }
})

test('Pitch, then local yaw, accelerates along the actual inertial nose', () => {
  const turned = quarterTurn(quarterTurn(initial, [0, 0, 1]), [0, 1, 0])
  const forward = nose(turned.attitude_xyzw)
  near(forward[2], -1)
  const flight = (aim, throttle) =>
    JSON.parse(
      sandbox(
        JSON.stringify({
          dry_kg: 12000,
          fuel_kg: 8000,
          aim,
          step_s: 0.01,
          throttle,
          samples: 0,
        }),
      ),
    )
  const coast = flight('prograde', 0)
  const burn = flight({ inertial: forward }, 1)
  const dv = burn.state.velocity_m_s.map((v, i) => v - coast.state.velocity_m_s[i])
  dv.forEach((value, i) => near(value, forward[i] * 0.1, 2e-6))
  assert.ok(burn.state.fuel_kg < coast.state.fuel_kg)
  for (const bad of [
    [0, 0, 0],
    [1, 1, 0],
    [1, 0],
    [Infinity, 0, 0],
  ]) {
    assert.throws(() => flight({ inertial: bad }, 1))
  }
})

test('Rate limiting and depletion meter only delivered jet impulse', () => {
  let p = initial
  for (let i = 0; i < 3; i++) p = turn(p, [1, 0, 0], 0.25)
  near(p.omega_rad_s[0], Math.PI / 3)
  near(p.jets[0], 0.4)
  near(p.rcs_kg, 99.7)
  const limit = turn(p, [1, 0, 0], 0.25)
  assert.deepEqual(limit.jets, idle)
  assert.equal(limit.rcs_kg, p.rcs_kg)
  const dry = turn({ ...initial, rcs_kg: 0.0125 }, [1, -1, 0.5], 0.25)
  assert.equal(dry.rcs_kg, 0)
  ;[0.04, -0.04, 0.02].forEach((value, i) => near(dry.jets[i], value))
  const coast = turn(dry, idle, 0.25, true)
  assert.deepEqual(coast.omega_rad_s, dry.omega_rad_s)
  assert.deepEqual(coast.jets, idle)
  assert.notDeepEqual(coast.attitude_xyzw, dry.attitude_xyzw)
})

test('Mixed-axis checkpoints replay exactly, and paused or invalid commands cannot spend fuel', () => {
  const cut = turn(initial, [0.6, -0.2, 1], 0.18)
  const paused = turn(cut, [-1, 1, 1], 0, true)
  for (const key of Object.keys(initial)) assert.deepEqual(paused[key], cut[key])
  assert.deepEqual(paused.jets, idle)
  const replay = (state) => {
    for (let i = 0; i < 60; i++) state = turn(state, [0, 0.4, i < 40 ? -0.3 : 0], 1 / 60, true)
    return state
  }
  assert.deepEqual(replay(cut), replay(JSON.parse(JSON.stringify(cut))))
  assert.throws(() => turn(initial, [0, 1.01, 0], 0.1))
  assert.throws(() => turn(initial, idle, 0.251))
  assert.throws(() => turn({ ...initial, attitude_xyzw: [0, 0, 0, 0] }, idle, 0.1))
  assert.throws(() => turn({ ...initial, rcs_kg: -1 }, idle, 0.1))
})
