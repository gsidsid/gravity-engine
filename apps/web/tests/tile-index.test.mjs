import test from 'node:test'
import assert from 'node:assert/strict'
import { TileIndex } from '../src/gpu/tiles.ts'

test('packed tile lists cover odd image edges and preserve order after growth, overlap and reuse', () => {
  const grid = new TileIndex(43, 29, 8)
  for (const count of [1301, 0, 1, 1751]) {
    const expected = Array.from({ length: 24 }, () => [])
    for (let i = 0; i < count; i++) {
      const x = i * 23 % 43, y = i * 11 % 29
      const right = Math.min(42, x + i % 20), bottom = Math.min(28, y + i % 14)
      assert.equal(grid.add(x, y, right, bottom), i)
      for (let tile = 0; tile < 24; tile++) {
        const u = tile % 6 * 8, v = Math.floor(tile / 6) * 8
        if (u <= right && u + 8 > x && v <= bottom && v + 8 > y) expected[tile].push(i)
      }
    }
    const packed = grid.finish()
    assert.equal(packed[0], 25)
    assert.equal(packed[24], packed.length)
    for (let i = 0; i < 24; i++) assert.deepEqual(Array.from(packed.subarray(packed[i], packed[i + 1])), expected[i])
  }
})
