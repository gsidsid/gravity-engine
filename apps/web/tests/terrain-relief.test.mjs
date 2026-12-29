import assert from 'node:assert/strict'
import test from 'node:test'
import { delayedFamily, flightPressure, queueDelay } from '../src/sandbox/land/pressure.ts'

test('the delivery forecast ages with travel while a full queue waits for replies', () => {
  function interval(dt, completions) {
    let delay = 0
    for (let k = 0; k < 160; k++)
      delay = queueDelay(delay, 1500 * dt, 1500, 8 + completions, 8, 8)
    return delay
  }
  const slow = interval(.036, 1)
  assert(Math.abs(slow - 8 * .036) < 1e-6)
  assert(Math.abs(slow - interval(.072, 2)) < 1e-6, 'two replies in a long frame')
  assert(delayedFamily(slow, 8) > .42)
  assert.equal(delayedFamily(interval(.025, 1), 8), 0)
  assert(queueDelay(slow, 45, 1500, 8, 8, 8) > slow, 'no replies')
  assert(queueDelay(slow, 45, 1500, 12, 8, 8) < slow, 'burst of replies')
  for (const [travel, speed, work] of [[0, 1500, 8], [1000, 1500, 8], [10, 535, 8], [45, 1500, 6]])
    assert.equal(queueDelay(slow, travel, speed, work, work, 8), 0)
})

test('a slow queue advances only the measured 32 m ridge on a crossing it can reach', () => {
  const flight = (lead, loss, turn = .3, speed = 1450) => {
    const ranks = new Map()
    flightPressure({x:500, y:780, z:120}, {x:speed, y:-80, z:0}, {x:0, y:1, z:0},
      {four:512,two:256}, turn, 0, () => 0,
      (level, x, z, rank) => ranks.set([level,x,z].join('/'), rank),
      undefined, (level,x,z) => level === 2 && x === 1 && z === 0 ? loss : 0, lead)
    return ranks
  }
  const original = flight(0, 30), earlier = flight(.42, 30)
  assert.deepEqual([...original.keys()], [...earlier.keys()])
  const ridge = '2/1/0'
  assert(earlier.get(ridge) < original.get(ridge))
  for (const [key, rank] of earlier)
    if (key !== ridge) assert.equal(rank, original.get(key))
  assert.deepEqual(flight(.42, 18), original, 'low projected relief')
  assert.deepEqual(flight(.6, 30), original, 'delivery after the useful interval')
  for (const [turn, speed] of [[0, 1450], [.3, 2140], [.3, 535]])
    assert.deepEqual(flight(.42, 30, turn, speed), flight(0, 30, turn, speed))
})
