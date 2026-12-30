import test from 'node:test'
import assert from 'node:assert/strict'
import { climate, coatingDepth, deepest, fittedCoat, depthStep, falls, heldSlope, mantle, uncovered } from './climate.ts'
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

test('no port, thin winter cover or alternate deposit retires the ground', () => {
  const weather = { snowDepth: .22, pack: [0, 0, 1], yard: -1, deposit: deposits.snow }
  const visible = mantle(weather, .2)
  assert.equal(visible[0], 1)
  for (const change of [{ yard: 0 }, { yard: 1 }, { deposit: deposits.sand }, { snowDepth: .03 }, { snowDepth: .14 }])
    assert.equal(mantle({ ...weather, ...change }, .2), uncovered)
  // The very same draw's weather governs the fast path, including thaw.
  const shares = [.15, .16, .17, .18].map(snowDepth => mantle({ ...weather, snowDepth }, .2)[0])
  assert.ok(shares.every((v, i) => !i || v > shares[i - 1]))
  assert.equal(shares[0], 0)
  assert.equal(shares.at(-1), 1)
})

test('the seasonal shortcut never uncovers the soil at the worst clod, bank and rounded height', () => {
  let masked = 0
  for (const snowDepth of [0, .03, .16, .22, .7])
    for (const high of [0, .13, .16, .22, .6])
      for (const [from, full] of [[-800, -300], [600, 1400], [2001, 2300]])
        for (const near of [.05, 1, 15]) {
          const w = { snowDepth, pack: [high, from, full], yard: -1, deposit: deposits.snow }
          const [base, upper, above, bias] = mantle(w, near)
          const most = deepest(w)
          for (const distance of [200, 1700, 9800])
            for (let y = -1600; y <= 3600; y += 31) {
              if (base <= 0 && (upper <= 0 || y - distance * distance * bias - 2 <= above)) continue
              const low = y - distance * distance * 6e-8 / near
              const t = Math.min(1, Math.max(0, (low - from) / (full - from)))
              const depth = Math.max(snowDepth, Math.min(high, most) * t * t * (3 - 2 * t))
              const share = depth / most
              const up = 1 / Math.hypot(1, heldSlope)
              const relief = .047 + .079 * (.5 + .78 * Math.SQRT1_2) + .09 * (1 - up)
              assert.ok(depth >= relief && depth > .014 && share - .25 * (1 - share) >= .25)
              assert.ok(w.deposit.holds - w.deposit.varies * 1.11 - heldSlope - .05 >= .24)
              masked++
            }
        }
  assert.ok(masked > 10000)
})

test('seasonal snow on high ridges neither pops at 2 km nor traces an empty hull', () => {
  const pack = { depth_m: .045, from_m: 3991, full_m: 4784 }
  for (const altitude of [0, 1852, 1990, 1991, 1992, 3900, 4600, 8000]) {
    const weather = show(0, mild, { wet: 0, water_mm: 0, snow_m: 0, pack }, [], 0, -altitude)
    assert.equal(deepest(weather), pack.depth_m)
    assert.equal(weather.pack[1] + altitude, pack.from_m)
    assert.equal(fittedCoat(weather.shipSnow, deepest(weather)), false)
  }
  assert.equal(fittedCoat(.01, .5), false)
  assert.equal(fittedCoat(.0101, .5), true)
})

test('a seasonal dusting shades the mountain without waking the city or coating the ship', () => {
  const uplands = { snowDepth: 0, shipSnow: 0, pack: [.045, 3429, 4222] }
  assert.equal(deepest(uplands), .045)
  assert.equal(coatingDepth(uplands), 0)
  assert.equal(coatingDepth({ ...uplands, snowDepth: .005 }), .045)
  assert.equal(coatingDepth({ ...uplands, shipSnow: .002 }), .045)
  assert.equal(coatingDepth({ ...uplands, pack: [.09, 500, 800] }), .09)
})
