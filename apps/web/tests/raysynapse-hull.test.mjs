import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { pipelines } from '../src/sandbox/light/pipelineRegistry.ts'
import { resolveHull } from '../src/sandbox/vessel/shape.ts'

const hooks = registerHooks({
  resolve(path, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (path.startsWith('@babylonjs/core/') && !path.endsWith('.js')) path += '.js'
      if (/^\.\.?\//.test(path) && !/\.(ts|js|json)$/.test(path)) path += '.ts'
    }
    return next(path, context)
  },
})
const { flightHull } = await import('../src/sandbox/vessel/hull.ts')
const { bindHullPixel } = await import('../src/sandbox/vessel/surface.ts')
hooks.deregister()

test('only the two exposed strips carry tube radii, even on a refit', () => {
  for (const shape of [resolveHull(), resolveHull({ span: 17, fairingWidth: 1.06 })]) {
    const [body] = flightHull(shape)
    const { pos, norm, uv, finish } = body.content()
    const marked = new Set()
    for (let i = 0; i < uv.length / 2; i++) {
      if (uv[i * 2] !== -1 || uv[i * 2 + 1] <= 0) continue
      assert.equal(finish[i * 2 + 1], 4)
      assert.equal(uv[i * 2 + 1], .024)
      assert(pos[i * 3] > -3 && pos[i * 3] < 0)
      marked.add(i)
    }
    assert.equal(marked.size, 2 * 9 * 6)
    const rings = Array.from(marked)
    for (let j = 0; j < rings.length; j += 6) {
      const first = rings[j]
      for (let k = 0; k < 3; k++) {
        const axis = (pos[first * 3 + k] + pos[(first + 3) * 3 + k]) / 2
        for (const i of rings.slice(j, j + 6)) {
          assert(Math.abs(pos[i * 3 + k] - axis - norm[i * 3 + k] * uv[i * 2 + 1]) < 1e-8)
        }
      }
    }
    for (let i = 0; i < body.idx.length; i += 3) {
      const a = marked.has(body.idx[i])
      assert.equal(marked.has(body.idx[i + 1]), a)
      assert.equal(marked.has(body.idx[i + 2]), a)
    }
  }
})

test('hull sampling follows the bound odd camera, resetting between native and auxiliary passes', () => {
  let output = [1919, 1079], grid = [960, 540], m = [0, 0, 0, 0, 0, 2.3]
  const engine = {
    getRenderWidth: screen => (screen ? output : grid)[0],
    getRenderHeight: screen => (screen ? output : grid)[1],
  }
  const scene = { getEngine: () => engine, getProjectionMatrix: () => ({ m }) }
  const bind = () => {
    const seen = []
    bindHullPixel(scene, { setFloat3: (...v) => seen.push(v) })
    assert.equal(seen.length, 1)
    return seen[0]
  }
  const physical = ['hullPixel', 1, 1, 0]
  assert.deepEqual(bind(), physical)
  const state = { get opaquePixels() { return grid[0] * grid[1] } }
  pipelines.set(scene, state)
  assert.deepEqual(bind(), ['hullPixel', 960 / 1919, 540 / 1079, 1 / (270 * 2.3)])
  scene.metadata = { portCapture: true }
  assert.deepEqual(bind(), physical)
  scene.metadata = { reflectionGrain: true }
  assert.deepEqual(bind(), physical)
  scene.metadata = {}
  grid = output
  assert.deepEqual(bind(), physical)
  grid = [1286, 723]
  m[5] = 1.85
  assert.deepEqual(bind(), ['hullPixel', 1286 / 1919, 723 / 1079, 1 / (361.5 * 1.85)])
  output = [1280, 720]
  assert.deepEqual(bind(), physical)
  grid = [640, 360]
  assert.deepEqual(bind(), ['hullPixel', .5, .5, 1 / (180 * 1.85)])
  pipelines.set(scene, { opaquePixels: 0 })
  assert.deepEqual(bind(), physical)
})

if (process.argv.includes('--gpu')) {
  test('subpixel strips preserve light and depth while paint follows the display grid', async () => {
    const { withGPU } = await import('./gpu-fixture.mjs')
    const { compareHull } = await import('./raysynapse-hull-browser.mjs')
    const { physical, reduced, covered, reset, paint } = await withGPU(compareHull, null, { width: 256, height: 128 })
    assert.deepEqual(physical, reset, 'a reduced view leaked into the next capture')
    assert.deepEqual(physical.left, physical.right)
    assert.deepEqual(reduced.left, physical.left, 'the unmarked lamp changed')
    assert.ok(reduced.left.rows > 10 && reduced.right.rows > 1.4 * reduced.left.rows, 'sample coverage')
    assert.ok(Math.abs(reduced.right.power / reduced.left.power - 1) < .06, 'linear light per metre')
    assert.equal(covered.right.rows, 0, 'the emitter moved through a foreground plate')
    assert.ok(paint.pixels > 20 && paint.before > 5, 'a visible, undersampled nameplate')
    assert.ok(paint.after < .1 * paint.before, 'native paint coverage at the same sample positions')
  })
}
