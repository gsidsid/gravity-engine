import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { flightAddress, launchParameters } from './launch.ts'
import { pieceName } from './pieces.ts'
import { setupOf } from './schema.ts'
import { sunOver } from './sun.ts'
import { validWorld, worldFor } from './worlds.ts'

const start = (query) => launchParameters(`?flight=ice&${query}`).setup

test('a flight starts on the day of its address and keeps it', () => {
  const setup = start('day=78')
  assert.equal(setup.day, 78)
  assert.equal(worldFor(setup).day, 78)
  assert.equal(setupOf(setup).day, 78)
  assert.equal(launchParameters(flightAddress('http://a.b/', setup).search).setup.day, 78)
  assert.ok(!('day' in worldFor(start(''))))
})
test('a day that is none is left out', () => {
  for (const day of ['-1', '1.5', '900000', 'x', '0']) assert.equal(start(`day=${day}`).day, undefined, day)
  // The older worlds have no year.
  assert.equal(start('globe=0&day=5').day, undefined)
  assert.ok(!validWorld({ mission: 'ice', day: 5 }))
})
test('the day moves the sun but not the land', () => {
  const [summer, winter] = ['', 'day=78'].map((q) => worldFor(start(q)))
  assert.ok(sunOver(winter)[1] < sunOver(summer)[1])
  assert.equal(pieceName(winter, 'tile'), pieceName(summer, 'tile'))
})

test('ground geometry is byte-identical across flight days while orbital colour changes', async () => {
  const { initSync, ground_tile, ground_seat, landscape_share, planet_rows } = await import('../../pkg/gravity.js')
  initSync({ module: readFileSync(new URL('../../pkg/gravity_bg.wasm', import.meta.url)) })
  const [summer, winter] = ['', 'day=78'].map(q => worldFor(start(q)))
  for (const [kind, generate, args] of [
    ['tile', ground_tile, [2, 1, 0]],
    ['seat', ground_seat, [2, 12, 0, 8, 0, 0]],
    ['terrain', landscape_share, [0, 64, 0, 0]],
  ]) {
    const a = generate(JSON.stringify(summer), ...args)
    const b = generate(JSON.stringify(winter), ...args)
    assert.ok(a.length > 0 && Buffer.from(a).equals(b), kind)
    assert.equal(pieceName(summer, kind, ...args), pieceName(winter, kind, ...args))
  }
  const orbit = world => planet_rows(JSON.stringify(world), 32, 0, 16)
  assert.ok(!Buffer.from(orbit(summer)).equals(orbit(winter)))
  for (const kind of ['whole', 'above'])
    assert.notEqual(pieceName(summer, kind, 0, 1), pieceName(winter, kind, 0, 1))
})
