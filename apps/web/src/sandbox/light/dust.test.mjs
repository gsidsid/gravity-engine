import assert from 'node:assert/strict'
import test from 'node:test'
import { clearAir, lossOf, sightWithout, stir, whirlCount, whirlsNear } from './dust.ts'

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
