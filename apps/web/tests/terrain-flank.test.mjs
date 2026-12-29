import assert from 'node:assert/strict'
import test from 'node:test'
import { flightPressure } from '../src/sandbox/land/pressure.ts'

function climb(relief, x = 1450, y = 520, turn = .2, z = 0, sight = .96) {
  const requests = new Map()
  flightPressure({ x: 0, y: 1800, z }, { x, y, z: 0 }, { x: sight, y: -.28, z: Math.sqrt(.96**2 - sight**2) },
    { four: 512, two: 256 }, turn, 0, () => 0,
    (level, i, j, rank) => {
      const key = [level, i, j].join('/')
      assert(!requests.has(key))
      requests.set(key, rank)
    }, () => undefined, relief)
  return requests
}

test('a climbing turn advances the visible 32 m ridge without adding any work', () => {
  const initial = climb()
  assert.deepEqual(climb(() => 18), initial)
  const preferred = climb((level, i, j) => {
    assert.equal(level, 2)
    return i === 1 && j === 0 ? 20 : 0
  })
  assert.deepEqual([...preferred.keys()], [...initial.keys()])
  const ridge = '2/1/0'
  assert.ok(preferred.get(ridge) < initial.get(ridge))
  for (const [key, rank] of preferred)
    if (key !== ridge) assert.equal(rank, initial.get(key))
})

test('a full speed sweep, steady track, sideways look and descent keep their own forecasts', () => {
  for (const args of [[1987, 795], [1450, 520, 0], [1450, 520, .2, 0, .45], [1450, -500], [1450, 0]]) {
    const base = climb(undefined, ...args)
    assert(base.size > 0)
    assert.deepEqual(climb(assert.fail, ...args), base)
  }
})
