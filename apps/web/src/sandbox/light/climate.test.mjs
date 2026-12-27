import test from 'node:test'
import assert from 'node:assert/strict'
import { climate, deepest, depthStep, falls, mantle } from './climate.ts'
import { deposits } from './matter.ts'

const show = (...a) => { const w = {}; climate(w, 10, ...a); return w }
const mild = { temperature_k: 288, precipitation: 0, wind_m_s: [3, 0, 1] }

test('a dry day leaves nothing on the ground or the ship', () => {
  const w = show(0, mild)
  for (const k of ['rain', 'snowfall', 'wet', 'snowDepth', 'hoar', 'shipSnow', 'shipWet']) assert.equal(w[k], 0, k)
  assert.deepEqual(w.wind, [3, 0, 1])
})
test('rain wets, and reported water outlasts it and dries', () => {
  const now = show(0, { ...mild, precipitation: 0.8 })
  assert.ok(now.rain > 10 && now.wet > 0.9 && now.snowfall === 0)
  const later = [[1, 3], [0.8, 0.5], [0.4, 0], [0, 0]].map(([wet, water_mm]) => show(0, mild, { wet, water_mm, snow_m: 0 }).wet)
  assert.equal(later[0], 1)
  for (let i = 1; i < 4; i++) assert.ok(later[i] < later[i - 1], later.join())
  assert.equal(later[3], 0)
})
test('cold turns the same precipitation into snow', () => {
  const w = show(0.09, { ...mild, temperature_k: 262, precipitation: 0.8 })
  assert.ok(w.snowfall > 5 && w.rain === 0 && w.wet === 0)
  assert.ok(Math.abs(w.hoar - 0.55) < 0.02)
})
test('reported rates win over the old single number', () => {
  assert.deepEqual(falls({ ...mild, precipitation: 1, rain_mm_h: 2, snow_mm_h: 0 }), { rain: 2, snow: 0 })
  assert.equal(show(0, { ...mild, steady_m_s: [1, 0, 0] }).wind[0], 1)
})
test('snow depth moves in steps, so that it is not laid out anew every frame', () => {
  const seen = new Set()
  for (let d = 0.05; d < 0.06; d += 0.0001) seen.add(show(0, mild, { wet: 0, water_mm: 0, snow_m: d }).snowDepth)
  assert.ok(seen.size <= 0.01 / depthStep + 1, String(seen.size))
})
test('the hull shows its own snow and water', () => {
  const w = show(0, mild, undefined, [{ ice_m: 0, snow_m: 0.02, wet: 0.5 }, { ice_m: 0, snow_m: 0.04, wet: 0.1 }])
  assert.ok(Math.abs(w.shipSnow - 0.03) < 1e-9 && Math.abs(w.shipWet - 0.3) < 1e-9)
})
test('high above a warm site the cold air there does not freeze the ground', () => {
  const w = show(0, { ...mild, temperature_k: 228, precipitation: 0.5 }, undefined, [], 9000)
  assert.ok(w.hoar === 0 && w.snowfall === 0 && w.rain > 5)
})

test('snow of the cold season is given in heights of the scene', () => {
  const pack = { depth_m: 0.4, from_m: 300, full_m: 900 }
  const w = {}
  climate(w, 0, 0, undefined, { wet: 0, water_mm: 0, snow_m: 0, pack }, [], 0, -1200)
  assert.deepEqual(w.pack, [0.4, -900, -300])
  assert.equal(w.snowDepth, 0)
  assert.equal(show(0).pack[0], 0)
})

test('the ground counts on snow only where the snow stage covers it whole', () => {
  const step = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  let places = 0
  for (const snowDepth of [0, 0.01, 0.03, 0.2])
    for (const high of [0, 0.01, 0.05, 0.6])
      for (const [from, full] of [[-300, 400], [900, 1500], [2500, 3000]]) {
        const weather = { snowDepth, pack: [high, from, full], yard: -1, deposit: deposits.snow }
        const [above] = mantle(weather),
          most = deepest(weather)
        assert.equal(mantle({ ...weather, yard: 0 })[0], 1e9)
        for (let y = -1000; y < 4000; y += 50) {
          if (y < above) continue
          places++
          // As in `soakShader`: the share of the depth, and the cover at its worst grain.
          const share = Math.max(snowDepth / most, Math.min(1, high / most) * step(from, full, y))
          assert.ok(share - 0.25 * (1 - share) >= 0.25 && most * share >= 0.014, `${snowDepth} ${high} ${from} at ${y}`)
        }
      }
  assert.ok(places > 500)
})
