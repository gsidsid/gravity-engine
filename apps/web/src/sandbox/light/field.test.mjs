// node --test src/sandbox/light/field.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceField } from './field.ts'
test('distance field of a flat square is the height above it', () => {
  const position = [0, 0, 0, 4, 0, 0, 4, 0, 4, 0, 0, 4]
  const f = distanceField([{ position, index: [0, 1, 2, 0, 2, 3] }], 0.25)
  const at = (x, y, z) => {
    const [i, j, k] = [x, y, z].map((v, a) => Math.floor((v - f.low[a]) / f.cell))
    return f.data[i + f.size[0] * (j + f.size[1] * k)]
  }
  for (const y of [0.5, 1, 1.75, -1]) assert.ok(Math.abs(at(2, y, 2) - Math.abs(y)) <= 0.26, `${y}: ${at(2, y, 2)}`)
  assert.ok(Math.abs(at(5.5, 0.1, 2) - 1.5) <= 0.3)
  assert.equal(at(1, 0, 1), 0)
})
