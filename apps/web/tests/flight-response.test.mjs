import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contribution, changed } from '../scripts/flight-response.mjs'

test('alpha writes and discarded pixels cannot satisfy a visible pass', () => {
  const original = new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0])
  const pixels = original.slice()
  pixels[7] = 255
  const metrics = contribution(original, pixels, 1, 2)
  assert.equal(metrics.pixels, 0)
  assert.equal(metrics.energy, 0)
  assert.equal(changed(null, metrics), false)
})

test('compare energized pixels in top-down screen coordinates including byte and HDR targets', () => {
  const first = contribution(new Uint8Array(8), new Uint8Array([255, 0, 0, 255, 0, 0, 0, 0]), 1, 2)
  assert.deepEqual(first, { width: 1, height: 2, energy: 1, peak: 1, pixels: 1, center: [0, 1] })
  assert.equal(changed(null, first), true)
  const next = contribution(new Float32Array(8), new Float32Array([0, 0, 0, 0, 1, 0, 0, 1]), 1, 2)
  assert.equal(changed(first, next), true)
  assert.equal(changed(next, { ...next }), false)
  const hdr = contribution(new Float32Array([4, 1, 0, 1]), new Float32Array([2, 3, 1, 0]), 1, 1)
  assert.equal(hdr.energy, 5)
  assert.equal(hdr.peak, 5)
})

test('bad buffers or non-finite colors fail a proof', () => {
  assert.throws(() => contribution(new Float32Array(3), new Float32Array(4), 1, 1), /RGBA/)
  assert.throws(
    () => contribution(new Float32Array([NaN, 1, 1, 1]), new Float32Array(4), 1, 1),
    /finite/,
  )
})
