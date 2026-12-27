import test from 'node:test'
import assert from 'node:assert/strict'
import { natives, organs } from './natives.ts'
import { close, depth, field, finer, layers, side, sprigs, views } from './sprigs.ts'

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
  for (const size of [side, side * finer])
    assert.equal(size & (size - 1), 0, 'sheet wrapping requires power-of-two sides')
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

test('the detailed tiles show the same shoots as their sheet', () => {
  assert.equal(sheets.length, depth * side * side * 4)
  close.forEach((n, k) => {
    let off = 0
    for (let j = 2; j < side; j += 5)
      for (let i = 2; i < side; i += 5) {
        // Mean over the texels of the tiles that lie in this one.
        let sum = 0
        for (let b = 0; b < finer; b++)
          for (let a = 0; a < finer; a++) {
            const x = i * finer + a,
              y = j * finer + b,
              tile = Math.floor(y / side) * finer + Math.floor(x / side)
            sum += cover(layers.length + k * finer * finer + tile, x % side, y % side)
          }
        off += Math.abs(sum / finer ** 2 - cover(n, i, j)) / 255
      }
    assert.ok(off / Math.ceil((side - 2) / 5) ** 2 < 0.2, `${n} differs by ${off}`)
  })
})

test('the sheets are the same each time', () => assert.deepEqual(sprigs(), sheets))
