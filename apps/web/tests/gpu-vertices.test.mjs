// GRAVITY_BROWSER=chromium node tests/gpu-vertices.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('byte capacity skips zero transfers and pending camera views receive isolated prefixes', async () => {
    const { samples, writes } = await withGPU(async () => {
      const { checkStreams } = await import('/tests/gpu-vertices-browser.mjs')
      return checkStreams()
    })
    assert.deepEqual(writes, [12, 2 * 64, 64, 17 * 64])
    assert.equal(samples.length, 5)
    assert.deepEqual(samples[0], new Array(7).fill(0))
    assert.deepEqual(samples[1], [1.5, -2, 3.25])
    for (const [i, value, count, limit] of [[2, 1.25, 2, 8], [3, 2.5, 1, 8], [4, -6, 17, 32]]) {
      const data = samples[i]
      assert.equal(data.length, limit * 16)
      assert.ok(data.slice(0, count * 16).every(n => n === value))
      assert.ok(data.slice(count * 16).every(n => n === 0))
    }
  })
