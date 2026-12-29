import assert from 'node:assert/strict'
import test from 'node:test'
import { canopy } from '../src/sandbox/land/canopy.ts'
import { finish } from '../src/sandbox/view/slices.ts'

test('sedge has several rooted tufts in every portrait without losing its canopy', () => {
  const size = 1536, width = size / 8, height = size / 4
  const atlas = finish(canopy(size))
  for (let portrait = 0; portrait < 4; portrait++) {
    const offset = portrait * height * size + 7 * width
    let area = 0, tips = 0
    for (let row = 0; row < height; row++) {
      let tufts = 0, run = 0, longest = 0
      for (let col = 0; col < width; col++) {
        const alpha = atlas[4 * (offset + row * size + col) + 3]
        if (!alpha) {
          run = 0
          continue
        }
        area++
        if (row >= height / 2) tips++
        if (!run++) tufts++
        longest = Math.max(longest, run)
      }
      // Before mip filtering, water must show through between roots,
      // even within the first ten pixels above the atlas gutter.
      if (row > 0 && row <= 10) {
        assert.ok(tufts >= 5, `merged roots in portrait ${portrait} at row ${row}`)
        assert.ok(longest < width / 6, `wall of stems in portrait ${portrait} at row ${row}`)
      }
    }
    assert.ok(area > width * height / 3, 'the reed bed still fills its portrait')
    assert.ok(tips > width * height / 10, 'the upper blades remain full')
  }
})
