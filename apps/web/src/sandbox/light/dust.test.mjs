import assert from 'node:assert/strict'
import test from 'node:test'
import { clearAir, lossOf, sightWithout, stir, toneOf, whirlCount, whirlsNear } from './dust.ts'
import { hydrometeors } from '../simulation/weather.ts'
import { lay } from '../particles/ground.ts'

const calm = { temperature_k: 308, precipitation: 0, wind_m_s: [3, 0, 2] }
const scene = (air, more = {}) => ({
  air: { ...calm, ...air }, at: [120, -340], above_m: 10, seconds: 500, sunHeight: 0.7, cloud: 0.1,
  run: [900, 0, 400], floor: () => -12, thrust: 0, ...more,
})

test('dust is the same at the ground, seen from any height', () => {
  const near = lossOf(3e-7, 0), up = lossOf(3e-7 * Math.exp(-2000 / 1200), 2000)
  assert.ok(Math.abs(near - 0.18) < 1e-9 && Math.abs(near - up) < 1e-9)
  assert.ok(lossOf(1, 0) < 12)
})

test('dust and what else hides the view add up to the sight that is reported', () => {
  const dust = 7e-7, other = 3.912 / 20, sight = 3.912 / (other + lossOf(dust, 0))
  assert.ok(Math.abs(sightWithout(sight, dust) - 20) < 1e-9)
  assert.ok(Math.abs(sightWithout(30, 0) - 30) < 1e-9)
})

test('air without dust stays as it was', () => {
  const air = clearAir()
  stir(air, scene({ dust_kg_m3: 0 }))
  assert.equal(air.loss_per_km, 0)
  assert.ok(air.turns.every((v) => v === 0))
})

test('dust devils stand only in sun and light wind over dusty ground', () => {
  let seen = 0
  for (let t = 0; t < 4000; t += 50) {
    const at = (sun, wind, loss) => whirlsNear(0, 0, t, { ...calm, wind_m_s: [wind, 0, 0] }, sun, loss)
    const found = at(0.7, 4, 0.08)
    seen += found.length
    assert.ok(found.length <= whirlCount && found.every((w) => w.strength <= 1 && w.height_m >= 35))
    for (const none of [at(0.05, 4, 0.08), at(0.7, 15, 0.08), at(0.7, 4, 0)]) assert.equal(none.length, 0)
  }
  assert.ok(seen > 80)
})

test('a dust devil moves without a jump, and a jet nearby tears it apart', () => {
  let last = new Map()
  for (let t = 1000; t < 1300; t += 0.1) {
    const now = new Map(whirlsNear(0, 0, t, calm, 0.7, 0.08).map((w) => [w.height_m, w]))
    for (const [id, w] of now) {
      const old = last.get(id)
      if (old) assert.ok(Math.hypot(w.east - old.east, w.south - old.south) < 0.5 && Math.abs(w.strength - old.strength) < 0.02)
    }
    last = now
  }
  const still = clearAir(), torn = clearAir(), near = scene({ dust_kg_m3: 1.2e-7 })
  stir(still, near)
  stir(torn, { ...near, thrust: 5000 })
  assert.ok(still.turns[2] > 0 && torn.turns.every((v, i) => i % 4 !== 2 || v === 0))
  assert.equal(still.whirls.length, 4 * whirlCount)
})

const land = ({ iron = 0.5, pale = 0.6, pan = 0, sand = 0, desert = 0 }) => ({
  go: () => true, iron: () => iron, pale: () => pale, pan: () => pan, sand: () => sand, cover: (kind) => (kind === 5 ? desert : 0),
})

test('dust has the colour of the soil', () => {
  const [salt, rust, lava] = [toneOf(0.1, 0.95), toneOf(0.95, 0.4), toneOf(0.08, 0.04)]
  const sum = (c) => c[0] + c[1] + c[2]
  assert.ok(sum(salt) > sum(rust) && sum(rust) > sum(lava))
  assert.ok(rust[0] / rust[2] > 2 && salt[0] / salt[2] < 1.4)
  for (let iron = 0; iron <= 1; iron += 0.1) for (let pale = 0; pale <= 1; pale += 0.1)
    assert.ok(toneOf(iron, pale).every((v) => v > 0.02 && v < 0.65))
  const red = clearAir(), old = clearAir()
  stir(red, scene({ dust_kg_m3: 1e-6 }, { soils: land({ iron: 0.95, pale: 0.4, sand: 1 }) }))
  assert.ok(Math.abs(red.tone[0] - rust[0]) < 1e-9 && red.bare === 1)
  stir(old, scene({ dust_kg_m3: 1e-6 }))
  assert.equal(old.bare, undefined)
})

test('on the globe the ground and not the theme decides what flies', () => {
  const wind = [16, 0, 0]
  assert.equal(hydrometeors('dune', 300, 0, wind, { dust_kg_m3: 0, lying: 0 }).drift, 0)
  const drift = (d) => hydrometeors('meadow', 300, 0, wind, { dust_kg_m3: d, lying: 0 }).drift
  assert.equal(drift(1e-7), 0)
  assert.ok(drift(7e-7) > 0.05 && drift(2.9e-6) > drift(7e-7) && drift(1e-3) <= 0.56)
  const tone = toneOf(0.5, 0.63)
  const desert = lay('meadow', { soil: { bare: 1, tone } }), turf = lay('dune', { soil: { bare: 0, tone } })
  assert.ok(desert.dust === 1 && turf.dust < 0.3 && desert.lifts_m_s < turf.lifts_m_s)
})

test('mist stands over still water in calm cool air, and nowhere else', () => {
  const mist = (pool, wind, sunHeight) => {
    const into = clearAir()
    const soils = { go: () => true, iron: () => 0.3, pale: () => 0.4, pan: () => 0, sand: () => 0, cover: () => 0, pool: () => pool }
    stir(into, { air: { steady_m_s: [wind, 0, 0], wind_m_s: [wind, 0, 0] }, at: [0, 0], above_m: 2, seconds: 0, sunHeight, cloud: 0, run: [0, 0, 0], floor: () => 0, thrust: 0, soils })
    return into.fog_per_km
  }
  assert.ok(mist(0.5, 1, 0.1) > 5)
  assert.ok(mist(0.5, 1, 0.9) < 2)
  assert.equal(mist(0.5, 9, 0.1), 0)
  assert.equal(mist(-0.5, 1, 0.1), 0)
})
