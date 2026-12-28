import assert from 'node:assert/strict'
import test from 'node:test'
import { flightPressure } from '../src/sandbox/land/pressure.ts'
import { cell, quads, top } from '../src/sandbox/land/tile.ts'

const side = cell * quads
const extent = side * 2 ** top
const east = { x: 2140, y: 0, z: 0 }
const behind = { x: -1, y: .5, z: 0 }
const ahead = { x: 1, y: .5, z: 0 }
const rear = { x: -1, y: -.5, z: 0 }

function schedule(eye, gaze, relief, course = east) {
  const requests = new Map()
  flightPressure(eye, course, gaze, { four: side, two: side / 2 }, 0, 0, () => 0,
    (level, x, z, rank) => {
      const key = [level, x, z].join('/')
      assert(!requests.has(key), key)
      for (const i of [x, z]) {
        assert(i * side * 2 ** level >= -extent, key)
        assert((i + 1) * side * 2 ** level <= extent, key)
      }
      assert(Number.isFinite(rank))
      requests.set(key, rank)
    }, undefined, relief)
  return requests
}

test('a rearward close pass orders both sides of a grid boundary after the crossing', () => {
  // Point the lens above the horizon so only the path can request support.
  for (const z of [-1, 1]) {
    const eye = { x: 0, y: 300, z }
    const here = z > 0 ? 0 : -1, other = -1 - here
    const direct = '3/0/' + here, flank = '3/0/' + other
    const forward = schedule(eye, ahead, assert.fail)
    const back = schedule(eye, behind, assert.fail)
    assert(!forward.has(flank))
    assert.equal(back.get(direct), forward.get(direct))
    assert(back.get(flank) > back.get(direct))
    assert(!back.has('2/0/' + other), 'do not request fine lateral grids')
    assert(!schedule({ ...eye, z: z * 2 * side }, behind, assert.fail).has(flank))
  }
})

test('only a visible broad ridge moves ahead in the queue, without adding requests', () => {
  const eye = { x: 0, y: 1800, z: 2 }
  const base = schedule(eye, rear)
  const mild = schedule(eye, rear, () => 12)
  const raised = schedule(eye, rear, (level, x, z) => {
    assert.equal(level, 4)
    return x === -1 && z === 0 ? 18 : 0
  })
  assert.deepEqual(mild, base)
  assert.deepEqual([...raised.keys()], [...base.keys()])
  const k = '4/-1/0'
  assert(raised.get(k) < base.get(k))
  for (const [name, rank] of raised)
    if (name !== k) assert.equal(rank, base.get(name), name)
  schedule(eye, { ...ahead, y: -1 }, assert.fail)
  schedule(eye, { x: 0, y: -1, z: 0 }, assert.fail)
})

test('the rearward forecast stays within each signed chart edge and respects normal flight speed', () => {
  for (const sign of [-1, 1]) {
    const eye = { x: sign * (extent - 1700), y: 300, z: sign * (extent - 1) }
    const r = schedule(eye, { ...behind, x: -sign }, assert.fail, { ...east, x: sign * east.x })
    assert(r.size > 0)
    assert.equal(schedule(eye, rear, assert.fail, { ...east, x: sign * 535 }).size, 0)
  }
})
