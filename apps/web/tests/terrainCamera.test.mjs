import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js')) specifier += '.js'
      if (/^\.\.?\//.test(specifier) && !/[.](ts|json)$/.test(specifier)) specifier += '.ts'
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { avoidTerrain } = await import('../src/sandbox/view/terrainCamera.ts')
const { dolly, frameAbove, mapLens } = await import('../src/sandbox/view/dolly.ts')
const { RADIUS } = await import('../src/sandbox/simulation/schema.ts')
const { local } = await import('../src/sandbox/simulation/frames.ts')
hooks.deregister()
import { Vector3 as V, Quaternion as Q } from '@babylonjs/core/Maths/math.vector.js'

test('Framing preserves the checked camera position and the requested screen height', () => {
  const eye = new V(26, 1.5, -40)
  const v = { eye, nose: V.Forward(), roof: V.Up() }
  for (const fov of [0.48, 0.82, 1.2]) {
    for (const shift of [0, 0.048, 0.155]) {
      const framed = frameAbove(v, fov, shift)
      assert.deepEqual(framed.eye.asArray(), [26, 1.5, -40])
      assert.ok(Math.abs(V.Dot(framed.roof, framed.nose)) < 1e-8)
      const y = V.Dot(v.nose, framed.roof) / V.Dot(v.nose, framed.nose)
      assert.ok(Math.abs(y / (2 * Math.tan(fov / 2)) - shift) < 1e-8)
    }
  }
})

test('Orbiting the chase camera clears a ridge between the ship and an otherwise safe eye', () => {
  const range = 79
  const terrain = (x, z) => 24 * Math.exp(-(((Math.hypot(x, z) - 39) / 9) ** 2)) - 7
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8
    const d = new V(Math.cos(a), 0, Math.sin(a))
    assert.ok(terrain(d.x * range, d.z * range) < -6)
    avoidTerrain(d, range, terrain)
    assert.ok(d.y > 0.4)
    assert.ok(Math.abs(d.length() - 1) < 1e-8)
    assert.ok(Math.abs(d.x * Math.sin(a) - d.z * Math.cos(a)) < 1e-8)
    for (let r = 5; r <= range; r += 0.25) {
      const clearance = r * d.y - terrain(r * d.x, r * d.z)
      assert.ok(clearance > 1, 'ridge leaves a clear sightline ' + clearance)
    }
  }
})

test('Ground clearance scales with near plane and preserves pilot framing at multiple zooms', () => {
  const heading = local([RADIUS + 12, 0, 0])
  const track = { alpha: 1.19, beta: 1.98, roll: 0.07, radius: 77, fov: 0.78 }
  for (const level of [1.72, 1.85, 2, 2.22, 2.7, 3]) {
    const ground = (x, z) => -12 + 0.27 * Math.hypot(x, z)
    const { view, range } = dolly(
      level,
      track,
      mapLens(),
      heading,
      Q.Identity(),
      12,
      12,
      V.Zero(),
      1.78,
      false,
      ground,
    )
    assert.ok(Math.abs(view.eye.length() - range) < 0.0001)
    assert.ok(view.nose.scale(range).add(view.eye).length() < 0.0001)
    assert.ok(view.eye.y > ground(view.eye.x, view.eye.z) + 2.5)
  }
})

test('A clean line of sight and unknown terrain leave the original bearing untouched', () => {
  const d = new V(0.5, 0.5, 0.75).normalize(),
    v = d.clone()
  avoidTerrain(d, 130, () => -6)
  assert.deepEqual(d, v)
  avoidTerrain(d, 130, () => NaN)
  assert.deepEqual(d, v)
})
