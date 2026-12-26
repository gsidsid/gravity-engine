import assert from 'node:assert/strict'
import test from 'node:test'
import { flightAddress, launchParameters } from './launch.ts'
import { pieceName } from './pieces.ts'
import { setupOf } from './schema.ts'
import { sunOver } from './sun.ts'
import { validWorld, worldFor } from './worlds.ts'

const start = (query) => launchParameters(`?flight=ice&${query}`).setup

test('a flight starts on the day of its address and keeps it', () => {
  const setup = start('day=548')
  assert.equal(setup.day, 548)
  assert.equal(worldFor(setup).day, 548)
  assert.equal(setupOf(setup).day, 548)
  assert.equal(launchParameters(flightAddress('http://a.b/', setup).search).setup.day, 548)
  assert.ok(!('day' in worldFor(start(''))))
})
test('a day that is none is left out', () => {
  for (const day of ['-1', '1.5', '900000', 'x', '0']) assert.equal(start(`day=${day}`).day, undefined, day)
  // The older worlds have no year.
  assert.equal(start('globe=0&day=5').day, undefined)
  assert.ok(!validWorld({ mission: 'ice', day: 5 }))
})
test('the day moves the sun but not the land', () => {
  const [summer, winter] = ['', 'day=548'].map((q) => worldFor(start(q)))
  assert.ok(sunOver(winter)[1] < sunOver(summer)[1])
  assert.equal(pieceName(winter, 'tile'), pieceName(summer, 'tile'))
})
