import assert from 'node:assert/strict'
import test from 'node:test'
import { lump, paintOf } from './coarse.ts'
import { finish } from '../view/slices.ts'

test('a far form takes the paint that is seen in front of it', () => {
  // Squares that face up, wound like the parts of the port.
  const sheet = (y, half) => [
    [-half, y, -half],
    [half, y, half],
    [-half, y, half],
    [-half, y, -half],
    [half, y, -half],
    [half, y, half],
  ]
  // A floor, a carpet that merges with it, and a roof well above both.
  const place = [...sheet(0, 4), ...sheet(0.1, 3.9), ...sheet(5, 4)]
  const at = Float32Array.from(place.flat())
  const up = Float32Array.from(place.flatMap(() => [0, 1, 0]))
  const index = Uint32Array.from(place.keys())
  const [a, b, c] = [0, 1, 2].map((v) => place[v])
  const inwards = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
  assert.ok(inwards < 0)
  const form = lump(at, up, index, 1)
  assert.equal(form.index.length, 12)
  const paint = finish(paintOf(at, index, form, 1, (v) => Math.floor(v / 6)))
  const seen = [...paint].map((v, i) => [at[form.place[i] * 3 + 1] < 1, Math.floor(v / 6)])
  for (const [low, sheet] of seen) assert.equal(sheet, low ? 1 : 2)
})
