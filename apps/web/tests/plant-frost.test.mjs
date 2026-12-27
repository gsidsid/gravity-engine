import assert from 'node:assert/strict'
import test from 'node:test'
import { boils, frost, frostTest, homeward, shore } from '../src/sandbox/land/frost.ts'
import { homes } from '../src/sandbox/simulation/stations.ts'

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

test('bounded frost placement matches the complete water and silt expressions across moving banks', () => {
  let seed = 2026
  const sample = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  let wet = 0, dry = 0, mottled = 0
  for (const at of [[1408, 1408], [-2944, 2432], [-7552, -3968]]) {
    const data = { place: [52068900, -17662900], at }
    const seats = homes(data.place, at)
    const tested = frost(data), rejected = frostTest(data)
    for (let i = 0; i < 4500; i++) {
      const x = at[0] + (sample() - .5) * 9216, z = at[1] + (sample() - .5) * 9216
      const year = 260 + 16 * sample(), summer = 264 + 22 * sample(), moist = sample()
      const ground = { yearly: () => year, kelvin: () => summer, moist: () => moist }
      const slope = i % 5 ? .13 * sample() : sample()
      const height = (a, b) => (a - x) * slope + (b - z) * .5 * slope
      const grade = 1 - 1 / Math.hypot(1, slope, .5 * slope)
      const { at: station, gathers, edge } = homeward(seats, x, z)
      const water = shore(...station, moist, grade, gathers, edge) - 12 * smooth(268, 271.5, year)
      const cold = 1 - smooth(270, 277, year)
      const bare = smooth(-.03, .05, boils(...station)) * cold * (1 - smooth(.02, .1, grade)) *
        (1 - smooth(-2.5, -1, water))
      const expected = Math.max(1 - smooth(263, 270, summer), smooth(-.3, .1, water), bare)
      assert.equal(tested(ground, height, x, z), expected)
      for (const roll of [sample(), expected, Math.max(0, expected - 1e-12), Math.min(1, expected + 1e-12)]) {
        assert.equal(rejected(ground, height, x, z, roll), roll < expected)
      }
      if (expected === 1) wet++
      else if (expected === 0) dry++
      else mottled++
    }
  }
  assert.ok(wet > 200 && dry > 200 && mottled > 200)
})
