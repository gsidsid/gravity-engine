import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('surveyed walls use current primary depth, preserve a one-pixel opening and keep the original draw order', async () => {
    const result = await withGPU(async () => {
      const { exercise } = await import('/tests/gpu-district-visibility-browser.mjs')
      return exercise(window.fixture)
    })
    assert.deepEqual(result.checks, [false, true, true, true, true])
    assert.deepEqual(result.args, [18, 1, 0, 0, 0, 18, 7, 0, 0, 0, 18, 8, 0, 0, 0])
    assert.deepEqual(result.pixel, [255, 0, 128, 255])
    assert.deepEqual(result.restoredArgs, [18, 8, 0, 0, 0])
    assert.deepEqual(result.restoredPixel, [0, 255, 128, 255])
  })
