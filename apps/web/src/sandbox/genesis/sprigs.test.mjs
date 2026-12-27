import test from 'node:test'
import assert from 'node:assert/strict'
import { natives, organs } from './natives.ts'
import { field, layers, side, sprigs, views } from './sprigs.ts'

const sheets = sprigs(),
  cover = (layer, i, j) =>
    sheets[((layer * side + ((j + side) % side)) * side + ((i + side) % side)) * 4]

test('every kind with leaves or needles has a sheet of its own sort', () => {
  natives.forEach(({ leaf }, i) => {
    if (leaf === organs.leaves) assert.equal(layers[field[i][0]].what, 'leaves')
    if (leaf !== organs.needles) return
    assert.equal(layers[field[i][0]].what, 'shoots')
    for (let v = 0; v < views; v++) assert.equal(layers[field[i][1] + v].view, v)
  })
})

test('sheets are neither empty nor full, and meet at their edges', () => {
  layers.forEach((layer, n) => {
    let sum = 0,
      seam = 0,
      inner = 0
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) sum += cover(n, i, j) / 255
      seam += Math.abs(cover(n, -1, j) - cover(n, 0, j))
      for (let i = 1; i < side; i++) inner += Math.abs(cover(n, i - 1, j) - cover(n, i, j)) / (side - 1)
    }
    const share = sum / side ** 2
    assert.ok(share > 0.05 && share < 0.97, `${n} ${layer.what} ${share.toFixed(2)}`)
    assert.ok(
      seam < 2.5 * inner + 255 * 4,
      `${n} ${layer.what} seam ${seam} inside ${inner.toFixed(0)}`,
    )
  })
})

test('the sheets are the same each time', () => assert.deepEqual(sprigs(), sheets))
