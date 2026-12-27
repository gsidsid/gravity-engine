import assert from 'node:assert/strict'
import { test } from 'node:test'
import { approachFor, approaches, middleFor, siteFor, worldFor } from './worlds.ts'

test('the first ground lies around the ship once it is all there', () => {
  for (const mission of Object.keys(approaches)) {
    const world = worldFor({ mission, ...siteFor(mission) })
    const middle = middleFor(mission, world)
    assert.deepEqual(middle.map((v) => Math.abs(v % 128)), [0, 0])
    if (world.port || world.town || world.theme === 'ocean') {
      assert.deepEqual(middle, [0, 0])
      continue
    }
    const { east, south, velocity } = approachFor(mission)
    // Beyond 1500 m the page makes a second ground.
    for (const seconds of [10, 20, 30])
      assert.ok(Math.hypot(east + seconds * velocity[0] - middle[0], south + seconds * velocity[2] - middle[1]) < 1200, mission)
  }
  assert.deepEqual(middleFor('forest', worldFor({ mission: 'forest', ...siteFor('forest') }), 500), [0, 0])
})
