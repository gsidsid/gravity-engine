import assert from 'node:assert/strict'
import test from 'node:test'
import { coarsen, lump, paintOf } from './coarse.ts'
import { finish } from '../view/slices.ts'

test('cell coordinates, opposite faces and paint codes remain distinct across packing limits', () => {
  const paint = [-33554433, -33554432, 0, 33554430, 33554431, 33554432, 33554432.5]
  const p = [], n = [], code = []
  for (const x of [-384, -128, 127, 383])
    for (const side of [1, -1])
      for (const stock of paint) {
        p.push(x, 127, 127, x, 126, 127, x, 127, 126)
        n.push(side, 0, 0, side, 0, 0, side, 0, 0)
        code.push(stock, stock, stock)
      }
  const ids = Uint32Array.from(code.keys())
  const form = coarsen(p, n, ids, 1, i => code[i])
  assert.deepEqual(form.source, ids)
  assert.deepEqual(form.index, ids)
})

test('cyclic order, opposing sides and outer corners keep the correct paint', () => {
  // Both front faces fall in the same cells. The wider plate determines
  // paint. Its back still faces the other way and must keep its own colour.
  const positions = [0, 0, 0, 4, 0, 0, 0, 4, 0, -0.1, -0.1, 0, 4.1, 0, 0, 0, 4.1, 0, 0, 0, 0]
  const normals = [...Array(6).fill([0, 0, 1]).flat(), 0, 0, -1]
  const ids = [0, 1, 2, 2, 0, 1, 3, 4, 5, 6, 2, 1, 0, 0, 1]
  const fine = coarsen(positions, normals, ids, 1)
  assert.deepEqual([...fine.index], [0, 1, 2, 3, 2, 1])
  assert.deepEqual([...fine.source], [3, 4, 5, 6])
  const distant = lump(positions, normals, ids, 1)
  assert.deepEqual([...distant.source], [3, 4, 5, 6, 2, 1])
  assert.deepEqual([...distant.place], [3, 4, 5, 3, 5, 4])
})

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
