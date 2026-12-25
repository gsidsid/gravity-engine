// Build the trajectory,surface package first. Override GRAVITY_PKG to test a
// separately staged WASM build. No browser or render loop is required.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const pkg = process.env.GRAVITY_PKG
  ? pathToFileURL(process.env.GRAVITY_PKG + '/')
  : new URL('../src/pkg/', import.meta.url)
const { initSync, hardware, descent, sandbox, steer } = await import(new URL('gravity.js', pkg))
initSync({ module: readFileSync(new URL('gravity_bg.wasm', pkg)) })
assert.equal(typeof hardware, 'function', 'Build trajectory + surface WASM with the hardware export')
const call = (fn, value) => JSON.parse(fn(JSON.stringify(value)))
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b} ± ${tol}`)
const unit = (v) => v.map((x) => x / Math.hypot(...v))
const R = 6371000,
  spin = 7.292115e-5
const relative = ({ velocity_m_s: v, position_m: r }) => [v[0] + spin * r[1], v[1] - spin * r[0], v[2]]
const sample = (options) =>
  call(hardware, {
    step_s: 0,
    nose: [1, 0, 0],
    velocity_m_s: [7600, 0, 0],
    heat_w: 0,
    dynamic_pressure_pa: 0,
    burned_kg: 0,
    fuel_kg: 2500,
    ablated_kg: 0,
    coating_kg: 0,
    ...options,
  })

test('idle warp, warning threshold, malformed input and thermal checkpoint replay', () => {
  const cold = sample()
  assert.deepEqual(sample({ step_s: 120, prior: cold }), cold)
  for (const part of [cold.nose, cold.cabin, cold.pod, cold.drive]) {
    assert.deepEqual([part.temp_k, part.integrity, part.heat], [295, 1, 0])
  }
  const warm = sample({ step_s: 6, heat_w: 12e6, coating_kg: 500 })
  assert.ok(warm.nose.heat > 0.5 && warm.cabin.heat < 0.1)
  near(warm.nose.heat, (warm.nose.temp_k - 295) / (warm.nose.limit_k - 295))
  const saved = JSON.stringify(warm)
  assert.deepEqual(sample({ prior: warm }), warm)
  const later = (prior) => sample({ prior, step_s: 20 })
  const cooled = later(warm)
  assert.deepEqual(cooled, later(JSON.parse(saved)))
  assert.ok(cooled.nose.temp_k < warm.nose.temp_k && cooled.cabin.temp_k > warm.cabin.temp_k)
  const bad = structuredClone(warm)
  bad.drive.integrity = 1.1
  for (const value of [
    { prior: bad },
    { step_s: 121 },
    { heat_w: -1 },
    { nose: [0, 0, 0] },
    { up: [2, 0, 0] },
    { step_s: 1, burned_kg: 300 },
    { coating_kg: 500, ablated_kg: 1 },
    { impact_m_s: 8 },
    { unknown: 0 },
  ]) {
    assert.throws(() => sample(value))
  }
  assert.deepEqual(later(warm), cooled)
})

// The shell integrator owns ablation and consumable use. Pass the measured
// changes over just the elapsed interval, including a truncated impact step.
function observe(before, after, nose, prior) {
  const state = after.state
  return sample({
    prior,
    nose,
    velocity_m_s: relative(state),
    up: unit(state.position_m),
    step_s: state.time_s - before.state.time_s,
    dynamic_pressure_pa: (before.dynamic_pressure_pa + after.dynamic_pressure_pa) * 0.5,
    heat_w: (before.heat_w + after.heat_w) * 0.5,
    fuel_kg: state.fuel_kg,
    burned_kg: before.state.fuel_kg - state.fuel_kg,
    coating_kg: after.thermal.coating_kg,
    ablated_kg: before.thermal.coating_kg - after.thermal.coating_kg,
    impact_m_s: after.crashed ? after.airspeed_m_s : 0,
  })
}
function fly(q, phases, dt = 0.25) {
  let frame = call(descent, { ...q, step_s: 0, throttle: 0 })
  let parts = sample()
  let peak = 0
  for (const [duration, command] of phases) {
    for (let remaining = duration; remaining > 1e-8; remaining -= dt) {
      const prior = frame
      frame = call(descent, {
        ...q,
        state: prior.state,
        thermal: prior.thermal,
        step_s: Math.min(remaining, dt),
        throttle: command * parts.thrust_fraction,
      })
      parts = observe(prior, frame, q.nose, parts)
      peak = Math.max(peak, parts.nose.heat)
      if (parts.failed || frame.failed || frame.landed || frame.crashed) return { frame, parts, peak }
    }
  }
  return { frame, parts, peak }
}

test('actual entry survives on the windward shield, bare or misaligned entry fails', (t) => {
  const state = {
    position_m: [R + 75000, 0, 0],
    velocity_m_s: [-700, 7600, 0],
    time_s: 0,
    fuel_kg: 2500,
  }
  const q = { state, dry_kg: 8900, shield_kg: 500, nose: unit(relative(state)) }
  const plan = [[90, 0]]
  const shield = fly(q, plan)
  const bare = fly({ ...q, shield_kg: 0 }, plan)
  const roll = fly({ ...q, nose: [0, 0, 1] }, plan)
  const tail = fly({ ...q, nose: q.nose.map((x) => -x) }, plan)
  assert.ok(!shield.parts.failed && !shield.frame.failed && shield.peak > 0.5)
  assert.equal(shield.frame.state.time_s, 90)
  assert.ok(shield.frame.thermal.coating_kg < 450)
  assert.ok(bare.frame.failed || bare.parts.failed)
  assert.ok(bare.frame.state.time_s < 20 && bare.parts.nose.integrity < 1)
  assert.ok(roll.parts.pod.heat > 0.5 && roll.parts.cabin.heat > 0.5)
  assert.ok(tail.parts.drive.heat > 0.5 && tail.parts.drive.heat > roll.parts.drive.heat)
  assert.ok(roll.frame.failed || roll.parts.failed)
  assert.ok(tail.frame.failed || tail.parts.failed)
  t.diagnostic(
    `Shield peak ${(shield.peak * 100).toFixed(2)}%, bare failure ${bare.frame.state.time_s.toFixed(3)} s, side pod ${roll.parts.pod.temp_k.toFixed(1)} K, aft drive ${tail.parts.drive.temp_k.toFixed(1)} K`,
  )
})

test('actual touchdown preserves a braked vehicle and damages an unpowered arrival', () => {
  const q = {
    state: {
      position_m: [R + 190, 0, 0],
      velocity_m_s: [-18, spin * (R + 190), 0],
      time_s: 0,
      fuel_kg: 1350,
    },
    dry_kg: 8900,
    shield_kg: 0,
    nose: [1, 0, 0],
    pad: [1, 0, 0],
  }
  const safe = fly(q, [
    [3, 0],
    [4, 1],
    [5, 0.45],
  ])
  const crash = fly(q, [[5, 0]])
  assert.ok(safe.frame.landed && safe.frame.on_pad && !safe.parts.failed)
  assert.ok(safe.parts.drive.temp_k > 295)
  assert.equal(safe.parts.thrust_fraction, 1)
  assert.ok(crash.frame.crashed && crash.parts.failed)
  assert.equal(crash.parts.drive.integrity, 0)
  assert.equal(crash.parts.thrust_fraction, 0)
})

test('broadside overload reduces delivered main and RCS impulse and cannot be undone by cooling', () => {
  const exposure = { step_s: 1, dynamic_pressure_pa: 100000 }
  const axial = sample(exposure)
  const side = sample({ ...exposure, nose: [0, 1, 0] })
  assert.equal(axial.thrust_fraction, 1)
  near(side.thrust_fraction, 0.5)
  assert.ok(side.rcs_fraction < 1 && side.rcs_fraction > 0.9)
  assert.deepEqual(sample({ step_s: 120, prior: side }), side)
  const burn = (p) =>
    call(sandbox, {
      dry_kg: 8900,
      fuel_kg: 2500,
      step_s: 0.25,
      throttle: p.thrust_fraction,
      aim: { inertial: [0, 1, 0] },
      samples: 0,
    })
  const fired = burn(side),
    nominal = burn(axial)
  near(fired.thrust_n, nominal.thrust_n * side.thrust_fraction)
  near(2500 - fired.state.fuel_kg, (2500 - nominal.state.fuel_kg) * side.thrust_fraction)
  const turn = (p) =>
    call(steer, {
      attitude_xyzw: [0, 0, 0, 1],
      omega_rad_s: [0, 0, 0],
      rcs_kg: 100,
      axes: [0, 1, 0],
      authority: p.rcs_fraction,
      assist: false,
      step_s: 0.125,
    })
  near(turn(side).omega_rad_s[1], turn(axial).omega_rad_s[1] * side.rcs_fraction)
  const tripped = sample({ ...exposure, nose: [0, 1, 0], step_s: 1.1, prior: side })
  assert.ok(tripped.failed)
  assert.equal(burn(tripped).state.fuel_kg, 2500)
  assert.deepEqual(turn(tripped).omega_rad_s, [0, 0, 0])
})

test('a nominal escape burn heats the drive, then heat flows to the pod at cutoff', (t) => {
  let state,
    parts = sample()
  const initial = 15000
  for (const step_s of [120, 74]) {
    const before = state?.fuel_kg ?? initial
    const fired = call(sandbox, {
      state,
      fuel_kg: initial,
      dry_kg: 10800,
      altitude_m: 550000,
      eccentricity: 0.38,
      step_s,
      throttle: parts.thrust_fraction,
      aim: { inertial: [0, 1, 0] },
      samples: 0,
    })
    state = fired.state
    parts = sample({
      prior: parts,
      nose: [0, 1, 0],
      velocity_m_s: relative(state),
      step_s,
      fuel_kg: state.fuel_kg,
      burned_kg: before - state.fuel_kg,
    })
  }
  const coast = sample({ prior: parts, step_s: 120, fuel_kg: state.fuel_kg })
  assert.ok(parts.drive.heat > 0.5 && !parts.failed && parts.thrust_fraction === 1)
  assert.ok(coast.drive.temp_k < parts.drive.temp_k && coast.pod.temp_k > parts.pod.temp_k)
  t.diagnostic(
    `Drive ${parts.drive.temp_k.toFixed(2)} K at cutoff, ${coast.drive.temp_k.toFixed(2)} K after 120 s coast`,
  )
})

test('continued firing derates the drive, and replay preserves the altered orbit and fuel', (t) => {
  const command = {
    altitude_m: 550000,
    eccentricity: 0.38,
    dry_kg: 10800,
    fuel_kg: 15000,
    aim: { inertial: [0, 1, 0] },
    samples: 0,
  }
  function burn(snapshot, n) {
    let { state, parts } = snapshot
    for (let i = 0; i < n; i++) {
      const before = state?.fuel_kg ?? command.fuel_kg
      const out = call(sandbox, { ...command, state, step_s: 0.25, throttle: parts.thrust_fraction })
      state = out.state
      parts = sample({
        step_s: 0.25,
        nose: [0, 1, 0],
        velocity_m_s: relative(state),
        prior: parts,
        fuel_kg: state.fuel_kg,
        burned_kg: before - state.fuel_kg,
      })
    }
    return { state, parts }
  }
  const before = burn({ parts: sample() }, 776)
  assert.equal(before.parts.thrust_fraction, 1)
  const warm = burn(before, 144)
  assert.ok(warm.parts.thrust_fraction < 1 && warm.parts.thrust_fraction > 0)
  const saved = JSON.stringify(warm)
  const final = burn(warm, 280)
  assert.deepEqual(burn(JSON.parse(saved), 280), final)
  const unlimited = call(sandbox, { ...command, step_s: 300, throttle: 1 })
  assert.equal(final.state.time_s, unlimited.state.time_s)
  assert.ok(final.parts.thrust_fraction < 0.3 && final.parts.thrust_fraction > 0 && !final.parts.failed)
  assert.equal(final.parts.rcs_fraction, 1)
  assert.ok(final.state.fuel_kg > unlimited.state.fuel_kg + 1e3)
  assert.ok(Math.hypot(...final.state.velocity_m_s) < unlimited.speed_m_s - 200)
  t.diagnostic(
    `After 300 s commanded burn, drive delivers ${(final.parts.thrust_fraction * 100).toFixed(2)}%, ${final.state.fuel_kg.toFixed(2)} kg retained`,
  )
})

test('the live worker saves damage, restores exactly, and ignores preview and rejected commands', async (t) => {
  const { preset, saveFrame, validSave } = await import('../src/sandbox/simulation/schema.ts')
  const installed = globalThis.self
  const replies = []
  const worker = { postMessage: (reply) => replies.push(structuredClone(reply)) }
  globalThis.self = worker
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (
        name === '../../pkg/gravity.js' &&
        context.parentURL?.endsWith('/simulation/flight.worker.ts')
      ) {
        return next(new URL('gravity.js', pkg).href, context)
      }
      return next(name, context)
    },
  })
  t.after(() => {
    hooks.deregister()
    if (installed === undefined) delete globalThis.self
    else globalThis.self = installed
  })
  await import('../src/sandbox/simulation/flight.worker.ts')
  async function request(data, kind = 'tick') {
    await worker.onmessage({ data: structuredClone(data) })
    assert.equal(replies.length, 1)
    const r = replies.pop()
    assert.equal(r.kind, kind, r.message)
    if (kind !== 'tick') return r
    assert.ok(validSave(saveFrame(r.tick)))
    return r.tick
  }
  const pilot = (dt) =>
    request({ kind: 'pilot', dt, throttle: 1, axes: [0, 0, 0], assist: true, samples: false })
  await request({ kind: 'reset', setup: preset('escape') })
  await pilot(120)
  const damaged = await pilot(110)
  assert.ok(damaged.hardware.thrust_fraction < 0.9 && damaged.hardware.thrust_fraction > 0.5)
  const saved = JSON.stringify(saveFrame(damaged))
  await request(
    { kind: 'plan', revision: 1, spec: { dv: [100, 0, 0], delay: 0, throttle: 1 } },
    'forecast',
  )
  const corrupt = JSON.parse(saved)
  corrupt.hardware.drive.integrity = -0.1
  await request({ kind: 'restore', save: corrupt }, 'error')
  assert.deepEqual(saveFrame(await pilot(0)), JSON.parse(saved))
  const result = await pilot(70)
  assert.ok(result.hardware.thrust_fraction < 0.3 && result.craft.thrust_n < 60000)
  assert.ok(result.craft.state.fuel_kg > 3000)
  await request({ kind: 'restore', save: JSON.parse(saved) })
  assert.deepEqual(await pilot(70), result)
})
