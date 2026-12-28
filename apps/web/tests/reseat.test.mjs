import assert from 'node:assert/strict'
import test from 'node:test'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { destinations, placeShip } from '../src/sandbox/simulation/destinations.ts'
import { initialSurvey, launchContact } from '../src/sandbox/simulation/launch.ts'
import { directionOn, offsetOn } from '../src/sandbox/simulation/stations.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { foresee, summon } from '../src/sandbox/view/crew.ts'
import { arrivalSurvey, prepareTerrain } from '../src/sandbox/view/reseat.ts'

const cities = destinations.filter(d => d.stands)

// Retain the rotational velocity of a stationary craft and its actual offset
// in the port's coordinate system, including above a raised passenger deck.
function pose(setup, stand) {
  const height = 180 + stand.deck + setup.height
  const position_m = directionOn(setup.place, stand.x, stand.z).map(n => n * (globe.radius_m + height))
  const [x, y] = position_m, w = globe.spin_rad_s
  const state = { position_m, velocity_m_s: [-w * y, w * x, 0], time_s: 0 }
  const environment = { offset_m: offsetOn(setup.place, state) }
  return { setup, craft: { state, altitude_m: height }, air: { ground_m: height - setup.height, environment } }
}

test('the first accepted window is predictable for every pad, bay and upper deck', t => {
  t.after(() => goTo())
  let moved = 0
  for (const { place, stands } of cities) for (const stand of stands) {
    const setup = placeShip({ place, start: 'landed', height: 0, stand: stand.id })
    goTo(setup)
    const tick = pose(setup, stand), world = worldFor(setup)
    const at = launchContact(setup)
    assert.deepEqual(at, [stand.x, stand.z])
    const actual = arrivalSurvey(world, initialSurvey(setup), tick.air.environment.offset_m, tick)
    assert.deepEqual(actual, arrivalSurvey(world, initialSurvey(setup), at))
    const expected = Math.hypot(...at) > 1500 ? at.map(x => 128 * Math.round(x / 128)) : [0, 0]
    assert.deepEqual(actual, expected)
    if (expected.some(Boolean)) moved++
  }
  assert.ok(moved >= 38)
})

test('a distant stand keeps the opening hands and their exact survey when flight accepts', async t => {
  const original = globalThis.Worker
  t.after(() => { foresee(); globalThis.Worker = original; goTo() })
  const hands = new Set(), centres = []
  let spawned = 0
  globalThis.Worker = class {
    constructor() { hands.add(this); spawned++ }
    postMessage(q) { if (q.kind === 'terrain' && !q.part) centres.push(q.at) }
    terminate() { hands.delete(this) }
  }
  for (const { place, stands } of cities) {
    const stand = stands.reduce((a, b) => Math.hypot(a.x, a.z) > Math.hypot(b.x, b.z) ? a : b)
    const setup = placeShip({ place, start: 'air', height: 133, stand: stand.id })
    goTo(setup)
    const tick = pose(setup, stand), world = worldFor(setup)
    const at = arrivalSurvey(world, initialSurvey(setup), tick.air.environment.offset_m, tick)
    prepareTerrain(setup)
    const before = new Set(hands), count = spawned
    assert.ok(before.size >= 3)
    const team = summon(world, assert.fail, assert.fail, at)
    await Promise.resolve()
    assert.deepEqual(centres.splice(0), [at])
    assert.deepEqual(hands, before)
    assert.equal(spawned, count)
    team.dispose()
    assert.equal(hands.size, 0)
    prepareTerrain(placeShip({ place, start: 'orbit', height: 150000 }))
    assert.equal(spawned, count, 'no terrain team for orbital starts')
  }
})
