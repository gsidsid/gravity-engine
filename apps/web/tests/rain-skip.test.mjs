// The small WebGPU fixture is opt-in: node tests/rain-skip.test.mjs --gpu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { withGPU } from './gpu-fixture.mjs'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { rainPoints, soakShader, weatherTile } = await import('../src/sandbox/light/rain.ts')
loader.deregister()

test('only an active wilderness sea under the craft can use weather squares', () => {
  const sea = { yard: -1, tide: [-180, .21] }
  assert.equal(rainPoints(sea, true, 322, 182), 41 * 23)
  assert.equal(rainPoints(sea, false, 322, 182), 0)
  for (const yard of [0, 1]) assert.equal(rainPoints({ ...sea, yard }, true, 322, 182), 0)
  assert.equal(rainPoints({ ...sea, tide: [0, 0] }, true, 322, 182), 0)
  assert.equal(rainPoints(sea, true, weatherTile - 1, 182), 0)
  assert.equal(rainPoints(sea, true, 322, weatherTile - 1), 0)
  // Primitive boundaries cannot affect a gradient or implicit LOD.
  assert.doesNotMatch(soakShader, /\b(?:textureSample|textureSampleBias|dpdx\w*|dpdy\w*|fwidth\w*)\s*\(/)
})

if (process.argv.includes('--gpu'))
  test('actual weather draw preserves three attachments through sea, edge pixels, clip and restore', async () => {
    const report = await withGPU(async () => {
      const { weather } = await import('/tests/gpu-weather-browser.mjs')
      return weather(window.fixture)
    })
    assert.equal(report.changed, 8)
    assert.equal(report.leaked, false)
    assert.deepEqual(report.results, [[false, 0], [true, 0], [false, 0], [false, 0], [false, 0], [true, 0]])
  })
