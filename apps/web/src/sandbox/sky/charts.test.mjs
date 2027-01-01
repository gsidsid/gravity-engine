import assert from 'node:assert/strict'
import test from 'node:test'
import { belowHorizon, chartBuffer, chartWorkers, firstCorners, shellVisible } from './charts.ts'

test('reversed and offset chart strips preserve the exact colour and half float bytes', () => {
  const input = new Uint8Array(4 + 160 * 12).map((_, i) => (i * 37 + 11) & 255)
  const bytes = input.subarray(4)
  const chart = chartBuffer(160)
  for (let i = 4; i >= 0; i--) chart.fill(bytes.subarray(i * 32 * 12, (i + 1) * 32 * 12), i * 32)
  const heights = new Uint8Array(chart.relief.buffer)
  for (let i = 0; i < 160; i++) {
    assert.deepEqual(chart.colour.subarray(4 * i, 4 * i + 4), bytes.subarray(12 * i, 12 * i + 4))
    assert.deepEqual(heights.subarray(8 * i, 8 * i + 8), bytes.subarray(12 * i + 4, 12 * i + 12))
  }
  const first = chart.colour
  chart.fill(bytes.fill(0))
  assert.equal(chart.colour, first)
  assert.ok(chart.colour.every(x => !x) && heights.every(x => !x))
})

test('orbital maps leave cores for the nearby ground and the flight', () => {
  assert.deepEqual([1, 2, 4, 6, 8, 10, 12, 24].map(chartWorkers), [1, 1, 2, 4, 5, 6, 6, 6])
})

test('the same view can miss the land, graze clouds and still see the outer atmosphere', () => {
  const m = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0]
  assert.ok(shellVisible(m, 0, 0, 2, 1))
  assert.ok(!shellVisible(m, 0, 0, -3, 1))
  assert.ok(!shellVisible(m, 0, 0, -1.08, 1.075))
  assert.ok(!shellVisible(m, 2.17, 0, 2, 1.0042))
  assert.ok(shellVisible(m, 2.17, 0, 2, 1.075))
  assert.ok(shellVisible(m, 0, 0, 0, 1))
})

test('only omit the local weather when the entire screen remains below the deck', () => {
  // Near-plane rays in a perspective camera, with roll, pitch and a shifted lens.
  const rays = (pitch, roll = 0, shift = 0) => {
    const c = Math.cos(roll), s = Math.sin(roll), up = Math.cos(pitch), down = Math.sin(pitch)
    return [
      c, s * up, -s * down, 0, -s / 2, c * up / 2, -c * down / 2, 0,
      0, 0, 0, -1, 0, -down + up * shift, -up - down * shift, 1,
    ]
  }
  assert.ok(belowHorizon(rays(1.46), 0.586, 1000)) // F1
  for (const camera of [rays(0.22), rays(-1.4), rays(0.72, 1), rays(0.72, 0, 0.2), Array(16).fill(0)])
    assert.ok(!belowHorizon(camera, 0.586, 1000))
  // A ray just below the geometric horizon can still curve back through
  // the middle sheet in the shader's 240 km range on a smaller planet.
  assert.ok(!belowHorizon(rays(0.59), 0.1, 1000))
  assert.ok(belowHorizon(rays(0.59), 0.1, 6371))
  for (const roll of [0, 0.5, 1.1, 2.5]) for (const shift of [-0.23, 0, 0.14]) {
    for (let pitch = 0; pitch < 1.6; pitch += 0.07) {
      const m = rays(pitch, roll, shift)
      if (!belowHorizon(m, 2, 1000)) continue
      for (const u of [-1, -0.63, 0, 0.48, 1]) for (const v of [-1, -0.6, 0, 0.4, 1]) {
        const d = [0, 1, 2].map(i => u * m[i] + v * m[4 + i] + m[i + 12])
        const e = d[1] / Math.hypot(...d)
        assert.ok(e < 0 && e * e * 1000 > 2 * 2)
        assert.ok(e * 240 + (1 - e * e) * 240 ** 2 / 2000 < 0)
      }
    }
  }
})

test('off-axis, tilted and reversed views never cull a shell intersecting a screen ray', () => {
  for (const sign of [1, -1]) for (const offset of [-0.7, 0, 0.31]) for (const roll of [0, 0.57, -1.2]) {
    const c = Math.cos(roll), s = Math.sin(roll)
    const m = [1.4 * c, 2 * s, 0, 0, -1.4 * s, 2 * c, 0, 0, offset, 0, 1, sign, 0, 0, 0, 0]
    for (const u of [-1, -0.1, 0.87, 1]) for (const v of [-1, 0, 1]) {
      const x = (u - offset * sign) / 1.4, y = v / 2
      // Touch the ray at a point ten units in front of the eye.
      const px = 10 * (c * x + s * y), py = 10 * (-s * x + c * y)
      assert.ok(shellVisible(m, px + 0.6, py - 0.8, sign * 10, 1))
    }
  }
})

test('startup covers complete corners instead of scattering isolated tiles across levels', () => {
  const tiles = [[0, 0], [-1, -1], [-1, 0], [0, -1]].flatMap(([x, y]) =>
    [4, 5, 6, 7].map(level => ({ level, x, y })))
  const ordered = firstCorners(tiles, [0, 0], 8)
  assert.deepEqual(ordered.slice(0, 8).map(t => t.level), [4, 4, 4, 4, 5, 5, 5, 5])
  assert.deepEqual(ordered.slice(8), tiles.filter(t => t.level > 5))
  assert.equal(ordered.length, tiles.length)
  assert.deepEqual(new Set(ordered), new Set(tiles))
  assert.deepEqual(firstCorners(tiles, [0, 0], 0), tiles)
})
