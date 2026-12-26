import test from 'node:test'
import assert from 'node:assert/strict'
import { drying, seasonAt, sere } from './sere.ts'
import { summerOver } from '../simulation/sun.ts'
import { globe } from '../simulation/body.ts'

const read = (kelvin, moist, depth, yearly) => ({
  kelvin: () => kelvin,
  moist: () => moist,
  depth: () => depth,
  yearly: () => yearly,
})

const time = (latitude, time_s = 0) =>
  seasonAt(latitude, summerOver({ globe: true, place: [latitude * 1e6, 0] }, time_s))

test('a savanna is green in its summer and golden in its winter', () => {
  const at = (latitude, time_s) => sere(298, 0.57, 0.9, 297, time(latitude, time_s))
  assert.ok(at(12) < 0.1 && at(-12) > 0.5, [at(12), at(-12)].join())
  assert.ok(at(12, globe.year_s / 2) > 0.5 && at(-12, globe.year_s / 2) < 0.1)
  // No rain comes and goes at the equator, and a jungle never dries.
  assert.equal(time(0)[0], 0)
  assert.equal(sere(298, 0.85, 0.9, 297, time(-12)), 0)
})
test('frost fades the grass of a cool winter only', () => {
  const at = (latitude) => sere(287, 0.65, 0.9, 277, time(latitude))
  assert.ok(at(50) < 0.05 && at(-50) > 0.4, [at(50), at(-50)].join())
})
test('thin soil dries first, and small worlds have no straw', () => {
  const place = [50e6, 0]
  const dry = drying({ globe: true, place })
  assert.ok(dry(read(292, 0.5, 0.2, 285)) > dry(read(292, 0.5, 0.9, 285)) + 0.2)
  assert.equal(drying({})(read(300, 0.1, 0.1, 290)), 0)
})
