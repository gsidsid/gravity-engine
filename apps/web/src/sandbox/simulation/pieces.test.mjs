import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pieceName, surplus, weigh } from './pieces.ts'

test('every piece has its own name', () => {
  const world = { theme: 'alpine', seed: 7, port: false }
  const names = [
    pieceName(world, 'tile', 0, 1, 2),
    pieceName(world, 'tile', 0, 1, -2),
    pieceName(world, 'rubble', 0, 1, 2),
    pieceName({ ...world, port: true }, 'tile', 0, 1, 2),
    pieceName({ ...world, seed: 71 }, 'tile', 0, 1, 2),
    pieceName({ ...world, place: [7, 0] }, 'tile', 0, 1, 2),
    pieceName({ ...world, place: [70, 0] }, 'tile', 0, 1, 2),
  ]
  assert.equal(new Set(names).size, names.length)
  // The order of its keys doesn't matter to a world.
  assert.equal(pieceName({ port: false, seed: 7, theme: 'alpine' }, 'tile', 0, 1, 2), names[0])
})
test('the longest unused pieces go first, until a fifth is free', () => {
  const entries = [5, 1, 4, 2, 3].map((used) => ({ name: `${used}`, used, size: 25 }))
  assert.deepEqual(surplus(entries, 125), [])
  assert.deepEqual(surplus(entries, 100), ['1', '2'])
})
test('weighs the arrays of a piece', () => {
  const size = weigh({
    kind: 'tile',
    data: { position: new Float32Array(1000), low: 1 },
    waves: [[1, 2]],
  })
  assert.ok(size >= 4000 && size < 4200)
})
