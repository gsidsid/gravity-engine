import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Vector3 as V, Quaternion as Q } from '@babylonjs/core/Maths/math.vector.js'
import { ground_tile, initSync } from '../src/pkg/gravity.js'
import { gridTile, quads, spacing } from '../src/sandbox/land/tile.ts'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { local } from '../src/sandbox/simulation/frames.ts'
import { elevation } from '../src/sandbox/simulation/relief.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { dolly, mapLens } = await import('../src/sandbox/view/dolly.ts')
const { avoidTerrain } = await import('../src/sandbox/view/terrainCamera.ts')
hooks.deregister()

test('A cliff beside the ship stays in the zoom sightline as the eye recedes kilometres', () => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const world = worldFor({ mission: 'alpine', ...siteFor('alpine') })
  goTo(world)
  // The actual 2 m mesh beside the Alpine landing site. Leave other tiles
  // unknown to isolate the ridge less than 25 m from the hull.
  const tile = { level: -2, x: 0, z: 0 }
  const packet = ground_tile(JSON.stringify(world), tile.level, tile.x, tile.z)
  const { heights } = gridTile(packet, tile, () => 0)
  const axis = Float64Array.from({ length: quads + 1 }, (_, i) => spacing(tile.level) * i)
  const vertices = new Float32Array(4 * heights.length)
  heights.forEach((height, i) => { vertices[4 * i] = height })
  const surface = { east: axis, south: axis, vertices }
  const alt = elevation(surface, 24, 48) + 6
  const ground = (x, z) => elevation(surface, x + 24, z + 48) - alt
  const horizon = local([globe.radius_m + alt, 0, 0])
  function shot(level, alpha) {
    const track = { alpha, beta: 1.34, radius: 52, roll: 0, fov: 0.75 }
    const { view, range } = dolly(
      level, track, mapLens(), horizon, Q.Identity(), alt, 6, V.Zero(), 16 / 9, false, ground,
    )
    const ray = view.eye.scale(1 / range)
    assert.ok(Math.abs(ray.length() - 1) < 1e-7)
    const bearing = (ray.x * Math.cos(alpha) + ray.z * Math.sin(alpha)) / Math.hypot(ray.x, ray.z)
    assert.ok(bearing > 1 - 1e-8, 'retain the requested azimuth')
    for (let s = 4; s <= 32; s += 0.25)
      assert.ok(ray.y * s > ground(ray.x * s, ray.z * s), `obscured at ${s} m on zoom ${level}`)
    return ray
  }
  const heading = 1.25 * Math.PI
  let last = shot(2.2, heading)
  let worst = 1
  for (let i = 1; i <= 400; i++) {
    const ray = shot(2.2 + i * 0.002, heading)
    worst = Math.min(worst, V.Dot(last, ray))
    last = ray
  }
  assert.ok(worst > Math.cos(0.001), 'no vertical kick during zoom')
  for (let i = 1; i <= 100; i++) {
    const ray = shot(3, heading + i * Math.PI / 1800)
    assert.ok(V.Dot(last, ray) > Math.cos(0.003), 'a small drag stays a small turn')
    last = ray
  }
})

test('Pitch probes reuse the current bearing only, including on reversal or a survey change', () => {
  const range = 5800
  let calls = 0
  const hill = (x, z) => {
    calls++
    assert.ok(Math.hypot(x, z) <= range)
    return 165 * Math.exp(-(((x - 1825) / 100) ** 2)) - 55
  }
  const raised = V.Right()
  avoidTerrain(raised, range, hill)
  assert.ok(raised.y * 1825 / raised.x > 110, 'a distant ridge must still clear')
  assert.ok(calls < 160, `sampled ${calls} heights for one sightline`)
  const reversed = V.Left()
  avoidTerrain(reversed, range, hill)
  assert.deepEqual(reversed, V.Left())
  const cleared = V.Right()
  avoidTerrain(cleared, range, () => -55)
  assert.deepEqual(cleared, V.Right())
})
