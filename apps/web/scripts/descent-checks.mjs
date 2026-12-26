// Build tools/wasm.sh trajectory,surface first. Optionally set GRAVITY_PKG
// to a separate binding directory. No browser, clock or network is needed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const pkg = process.env.GRAVITY_PKG
  ? pathToFileURL(process.env.GRAVITY_PKG + '/')
  : new URL('../src/pkg/', import.meta.url)
const { initSync, descent, sandbox } = await import(new URL('gravity.js', pkg))
initSync({ module: readFileSync(new URL('gravity_bg.wasm', pkg)) })
// Vite finds these files without their extensions. Node needs them.
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
    if (
      /^\.\.?\//.test(name) &&
      !/\.(ts|json)$/.test(name) &&
      context.parentURL?.includes('/src/sandbox/')
    )
      name += '.ts'
    return next(name, context)
  },
})
const { coordinate, grid, heightAt } = await import('../src/sandbox/terrain/height.ts')

const R = 6371000
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b} within ${tol}`)
const unit = (v) => v.map((x) => x / Math.hypot(...v))
const altitude = (frame) => Math.hypot(...frame.state.position_m) - R
const vehicle = (height, velocity_m_s, fuel_kg, shield_kg, nose) => ({
  state: { position_m: [R + height, 0, 0], velocity_m_s, fuel_kg, time_s: 0 },
  dry_kg: 8900,
  shield_kg,
  nose: unit(nose),
  throttle: 0,
  step_s: 0,
})
const sample = (q) => JSON.parse(descent(JSON.stringify(q)))
function tick(q, step_s, throttle = 0) {
  const frame = sample({ ...q, step_s, throttle })
  Object.assign(q, { state: frame.state, thermal: frame.thermal })
  assert.ok(frame.state.fuel_kg >= 0 && frame.thermal.coating_kg >= 0)
  near(Math.hypot(frame.horizontal_m_s, frame.vertical_m_s), frame.airspeed_m_s, 1e-8)
  return frame
}
const hot = (shield) => vehicle(75000, [-700, 7600, 0], 2500, shield, [-700, 7600, 0])
const approach = () => vehicle(190, [-18, 464.6, 0], 1350, 0, [1, 0, 0])

test('The rotating atmosphere begins below 120 km and the vacuum side matches the orbital solver', () => {
  const q = vehicle(120250, [-200, 7800, 0], 2500, 500, [0, 1, 0])
  const orbit = JSON.parse(
    sandbox(
      JSON.stringify({
        state: q.state,
        dry_kg: q.dry_kg + q.shield_kg,
        step_s: 0.5,
        throttle: 1,
        aim: { inertial: q.nose },
        samples: 0,
      }),
    ),
  )
  const vacuum = tick(q, 0.5, 1)
  assert.equal(vacuum.heat_w, 0)
  assert.equal(vacuum.dynamic_pressure_pa, 0)
  assert.equal(vacuum.thrust_n, 200000)
  assert.equal(vacuum.thermal.coating_kg, 500)
  near(vacuum.state.fuel_kg, orbit.state.fuel_kg, 1e-8)
  vacuum.state.position_m.forEach((v, i) => near(v, orbit.state.position_m[i], 1e-5))
  vacuum.state.velocity_m_s.forEach((v, i) => near(v, orbit.state.velocity_m_s[i], 1e-7))
  const entry = tick(q, 5)
  assert.ok(altitude(entry) < 120000 && entry.heat_w > 0 && entry.dynamic_pressure_pa > 0)
})

test('A forward shield ablates through peak heating and the vehicle slows below 500 m/s', (t) => {
  const q = hot(500)
  let peakHeat = 0,
    peakSkin = 0,
    frame
  for (let i = 0; i < 60; i++) {
    frame = tick(q, 2)
    assert.ok(!frame.failed && !frame.landed && !frame.crashed)
    peakHeat = Math.max(peakHeat, frame.heat_w)
    peakSkin = Math.max(peakSkin, frame.thermal.skin_k)
  }
  assert.ok(peakHeat > 20e6 && peakSkin >= 850 && peakSkin < 1350)
  assert.ok(frame.thermal.core_k > 295 && frame.thermal.core_k < 460)
  assert.ok(frame.thermal.coating_kg > 0 && frame.thermal.coating_kg < 450)
  assert.equal(frame.state.fuel_kg, 2500)
  assert.ok(frame.airspeed_m_s < 500 && altitude(frame) > 10000)
  t.diagnostic(
    `Peak ${(peakHeat / 1e6).toFixed(2)} MW, ${peakSkin.toFixed(1)} K skin, ${frame.thermal.coating_kg.toFixed(2)} kg coating remains`,
  )
})

for (const rear of [false, true]) {
  test(
    rear ? 'Turning the shield away exposes the hull' : 'A bare hull stops at its first thermal limit',
    (t) => {
      const q = hot(rear ? 500 : 0)
      if (rear) q.nose = q.nose.map((x) => -x)
      let frame = tick(q, 0)
      for (let i = 0; i < 5 && !frame.failed; i++) frame = tick(q, 5)
      assert.ok(frame.failed && !frame.landed && !frame.crashed)
      near(frame.thermal.skin_k, 1350, 1e-5)
      assert.ok(frame.state.time_s > 0 && frame.state.time_s < 20)
      assert.equal(frame.thermal.coating_kg, q.shield_kg)
      assert.deepEqual(tick(q, 5, 1), frame)
      t.diagnostic(
        `Failure at ${frame.state.time_s.toFixed(6)} s and ${(altitude(frame) / 1000).toFixed(3)} km`,
      )
    },
  )
}

function landing(maxStep) {
  const q = approach()
  let frame
  for (const [seconds, throttle] of [
    [3, 0],
    [4, 1],
    [5, 0.45],
  ]) {
    const count = Math.ceil(seconds / maxStep)
    for (let i = 0; i < count; i++) {
      frame = tick(q, seconds / count, throttle)
      if (frame.crashed || frame.landed || frame.failed) return frame
    }
  }
  return frame
}

test('Three seconds coasting, four at full thrust and 45% until contact gives a soft landing', (t) => {
  const contact = landing(5)
  assert.ok(contact.landed && !contact.failed && !contact.crashed)
  assert.ok(contact.airspeed_m_s < 5 && contact.state.fuel_kg < 1350)
  assert.ok(Math.hypot(...contact.state.velocity_m_s) > 450)
  near(altitude(contact), 0, 1e-6)
  const live = landing(1 / 60)
  assert.ok(live.landed)
  near(contact.state.time_s, live.state.time_s, 1e-5)
  near(contact.state.fuel_kg, live.state.fuel_kg, 1e-3)
  near(contact.airspeed_m_s, live.airspeed_m_s, 1e-4)
  t.diagnostic(
    `Contact ${contact.state.time_s.toFixed(6)} s, ${contact.airspeed_m_s.toFixed(3)} m/s relative speed, ${contact.state.fuel_kg.toFixed(2)} kg fuel left`,
  )
})

test('The same approach without thrust hits the rotating ground and stops accepting commands', () => {
  const q = approach()
  const contact = tick(q, 5)
  assert.ok(contact.crashed && !contact.landed && !contact.failed)
  assert.ok(contact.state.time_s < 5 && contact.airspeed_m_s > 50)
  assert.equal(contact.state.fuel_kg, 1350)
  near(altitude(contact), 0, 1e-6)
  assert.deepEqual(tick(q, 5, 1), contact)
})

test('Thermal checkpoints replay exactly, exhaustion cannot overdraw, invalid state is rejected', () => {
  const q = hot(500)
  for (let i = 0; i < 6; i++) tick(q, 5)
  const restored = JSON.parse(JSON.stringify(q))
  assert.deepEqual(tick(q, 1.5, 0.3), tick(restored, 1.5, 0.3))
  const spare = vehicle(5000, [-5, 465, 0], 1, 0, [1, 0, 0])
  const spent = tick(spare, 2.5, 1)
  assert.equal(spent.thrust_n, 0)
  assert.equal(spent.state.fuel_kg, 0)
  for (const override of [
    { step_s: 5.1 },
    { throttle: 1.5 },
    { shield_kg: 501 },
    { nose: [0, 0, 0] },
    { thermal: { ...q.thermal, coating_kg: 501 } },
    { dry_kg: 0 },
  ]) {
    assert.throws(() => sample({ ...q, ...override }))
  }
})

// A craft at rest over the ground at a point of the range, with the pad at
// longitude zero on the equator. Up is +X, east is +Y and south is -Z.
const SPIN = 7.292115e-5
function over(east, south, height, down, nose = [1, 0, 0]) {
  const scale = (R + height) / R
  const p = [Math.sqrt(R * R - east * east - south * south), east, -south].map((v) => v * scale)
  const q = vehicle(0, [-SPIN * p[1] - down, SPIN * p[0], 0], 500, 0, nose)
  return { ...q, state: { ...q.state, position_m: p }, pad: [1, 0, 0] }
}
// The drawn mesh stores f32 vertices and splits each cell into two triangles.
const rows = Array.from({ length: grid }, (_, i) => coordinate(i))
function drawn(x, z) {
  const i = rows.findLastIndex((v) => v <= x),
    j = rows.findLastIndex((v) => v <= z)
  const f = Math.fround,
    vertex = (a, b) => f(heightAt(rows[a], rows[b]))
  const u = (x - f(rows[i])) / (f(rows[i + 1]) - f(rows[i])),
    v = (z - f(rows[j])) / (f(rows[j + 1]) - f(rows[j]))
  const [b, c] = [vertex(i + 1, j), vertex(i, j + 1)]
  if (u + v <= 1) return vertex(i, j) * (1 - u - v) + b * u + c * v
  return vertex(i + 1, j + 1) * (u + v - 1) + b * (1 - v) + c * (1 - u)
}

test('A touchdown lands only with the nose within 15 degrees of straight up', () => {
  for (const [degrees, lands] of [
    [0, true],
    [14.9, true],
    [15.1, false],
    [90, false],
    [180, false],
  ]) {
    const a = (degrees * Math.PI) / 180
    const q = over(0, 0, 0.01, 3, [Math.cos(a), Math.sin(a), 0])
    const contact = tick(q, 1)
    assert.equal(contact.landed, lands, `${degrees}`)
    assert.equal(contact.crashed, !lands, `${degrees}`)
    assert.equal(contact.on_pad, true)
    near(contact.tilt_deg, degrees, 1e-3)
    assert.deepEqual(tick(q, 1, 1), contact)
  }
})

test('Contact height follows the drawn hills across the whole range', (t) => {
  let hills = 0,
    worst = 0
  for (let i = 0; i < 4000; i++) {
    const reach = [400, 1500, 11300][i % 3]
    const x = reach * Math.sin(i * 1.7),
      z = reach * Math.sin(i * 2.9 + 1)
    const height = drawn(x, z),
      { ground_m } = sample(over(x, z, 1390, 0))
    // The level apron is drawn a little below the sphere that carries contact.
    assert.ok(height > -1.4)
    if (height > 0) hills++
    worst = Math.max(worst, Math.abs(ground_m - Math.max(0, height)))
  }
  assert.ok(hills > 2000 && worst < 1e-7, `${hills} ${worst}`)
  t.diagnostic(`${hills} points on hills, largest difference ${worst.toExponential(1)} m`)
})

test('A craft rests on a hill, replays exactly and cannot start inside one', () => {
  const height = drawn(500, 300)
  const q = over(500, 300, height + 2, 1)
  const contact = tick(q, 5)
  assert.ok((contact.landed || contact.crashed) && !contact.on_pad)
  near(altitude(contact), height, 0.01)
  near(altitude(contact), contact.ground_m, 1e-6)
  assert.deepEqual(tick(JSON.parse(JSON.stringify(q)), 5, 1), contact)
  assert.throws(() => sample(over(500, 300, height - 1, 0)), /below the ground/)
  // Without a pad the same fall continues to the smooth sphere.
  const { pad, ...open } = over(500, 300, height + 2, 1)
  const falling = tick(open, 1)
  assert.ok(!falling.landed && !falling.crashed && !('on_pad' in falling))
})

test('Dust stays under the craft when the terrain is moved and turned', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine')
  const { Scene } = await import('@babylonjs/core/scene')
  const { TransformNode } = await import('@babylonjs/core/Meshes/transformNode')
  const { Vector3 } = await import('@babylonjs/core/Maths/math.vector')
  const { effects } = await import('../src/sandbox/terrain/effects.ts')
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const parent = new TransformNode('parent', scene),
    root = new TransformNode('root', scene)
  root.parent = parent
  const cues = effects(scene, root, [])
  let centre
  cues.material.setVector2 = (_, v) => ((centre = [v.x, v.y]), cues.material)
  const check = (craft) => {
    cues.update(1, 10, 1, craft)
    const [x, z] = centre
    // Back in the scene, the centre is directly below the craft.
    const y = Vector3.TransformCoordinates(
      craft ?? Vector3.Zero(),
      root.getWorldMatrix().clone().invert(),
    ).y
    const back = Vector3.TransformCoordinates(new Vector3(x, y, z), root.getWorldMatrix())
    near(Vector3.Distance(back, craft ?? Vector3.Zero()), 0, 1e-4)
  }
  root.position.set(10, -30, 4)
  check()
  assert.deepEqual(centre, [-10, -4])
  root.rotation.y = Math.PI / 2
  check()
  near(centre[0], 4, 1e-5)
  near(centre[1], -10, 1e-5)
  check(new Vector3(25, 3, -60))
  parent.position.set(-7, 2, 90)
  parent.rotation.y = 0.7
  check(new Vector3(25, 3, -60))
  engine.dispose()
})
