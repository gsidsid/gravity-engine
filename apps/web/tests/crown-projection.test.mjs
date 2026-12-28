import assert from 'node:assert/strict'
import test from 'node:test'
import { grown, natives, spread } from '../src/sandbox/genesis/natives.ts'
import { overtopping } from '../src/sandbox/land/crownLight.ts'
import { castingCrowns, coverExtent } from '../src/sandbox/land/scatter.ts'

// Check every pixel. No bounds or row clipping from the production rasterizer.
function fullMap(trees, left, bytes, side, centre, sun) {
  const scale = side / coverExtent
  const [x, y, z] = sun
  const dx = -x / Math.max(0.145, y), dz = -z / Math.max(0.145, y)
  for (let i = 0; i < trees.length; i += 8) {
    const a = (trees[i] - centre[0]) * scale + (side - 1) / 2
    const b = (trees[i + 2] - centre[1]) * scale + (side - 1) / 2
    const height = trees[i + 3], h = height * scale
    const vx = dx * h, vz = dz * h, inv = 1 / (vx * vx + vz * vz + 0.00001)
    const form = trees[i + 7]
    const width = form >= grown ? Math.min(1, 0.9 * spread[form]) : form === 3 ? 0.294 : form === 4 ? 0.68 : 0.224
    const radius = 0.59 + h * width, leaf = left ? left[i / 8] : 1
    const opacity = Math.min(1, h / 0.98) * leaf
    for (let row = 0; row < side; row++) for (let col = 0; col < side; col++) {
      const u = col - a, v = row - b
      const t = Math.min(1, Math.max(0, (u * vx + v * vz) * inv))
      const p = u - t * vx, q = v - t * vz
      const r = radius * (form < 3 ? 1 - 0.69 * t : 0.63 + 0.34 * t)
      const strength = Math.max(0, 1 - (p * p + q * q) / (r * r))
      const at = (row * side + col) * 4
      bytes[at] = Math.max(bytes[at], strength * (0.81 - 0.31 * t) * opacity * 255)
      bytes[at + 2] = Math.max(bytes[at + 2], Math.min(1, 2 * strength) * leaf * t * height * 255 / overtopping)
    }
  }
}

test('tapered crown shadows match all texels at each yield through sunrise, zenith and dusk', () => {
  const centre = [-2944, 2432], side = 101
  const patches = [[], [], []]
  for (let form = 0; form < natives.length; form++) {
    // Real trees, plus long footprints spanning many pixels on a small map.
    for (const h of [0.8, 24, 78, 371]) {
      const col = (form * 23 + h) % 110 - 5
      const row = (form * 31 + 2 * h) % 110 - 5
      const x = centre[0] + (col - 50) * coverExtent / side
      const z = centre[1] + (row - 50) * coverExtent / side
      patches[form % 3].push(x, 120, z, h, 0, 0, 0, form)
    }
  }
  const stands = patches.map((p, k) => ({
    trees: Float32Array.from(p),
    left: k ? Float32Array.from({ length: p.length / 8 }, (_, i) => (i % 11) / 10) : null,
  }))
  const actual = Uint8Array.from({ length: side * side * 4 }, (_, i) => (i * 113) & 255)
  const expected = actual.slice()
  for (const sun of [
    [0, -1, 0], [0.5, 0, 0.8], [0.8, 0.000001, -0.6], [-0.6, 0.145, 0.8],
    [0, 0.01, 1], [-1, 0.0001, 0], [0.71, 0.12, 0.68], [-0.67, 0.28, -0.69],
    [0.000001, 1, -0.000001], [0, 1, 0], [0.893, 0.443, -0.079], [0, 0, -1],
  ]) {
    const held = trees => stands.find(p => p.trees === trees).left
    const job = castingCrowns(stands, actual, side, ...sun, centre, held)
    for (let i = 0; i < expected.length; i += 4) expected[i] = expected[i + 2] = 0
    if (sun[1] > 0) for (const p of stands) {
      assert.equal(job.next().done, false)
      assert.deepEqual(actual, expected)
      fullMap(p.trees, p.left, expected, side, centre, sun)
    }
    assert.equal(job.next().done, true)
    assert.deepEqual(actual, expected)
  }
})
