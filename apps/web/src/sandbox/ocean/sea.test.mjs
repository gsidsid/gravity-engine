import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCascade, patches, slopeRange } from './cascades.ts'
import { frequency, likeEarth, seas, whitecaps } from './liquids.ts'
import { surveyCoast, openWater } from './coast.ts'
import { inverseTransform, tileSize } from './waves.ts'

const slopes = (c) => {
  let sum = 0
  for (let i = 0; i < c.pixels.length; i += 4)
    for (const v of [c.pixels[i], c.pixels[i + 1]]) sum += (((v - 128) / 127) * slopeRange) ** 2
  return sum / (c.pixels.length / 4)
}
test('patches meet without a gap and steepen with the wind', () => {
  for (let i = 1; i < patches.length; i++) assert.equal(patches[i].from, patches[i - 1].to)
  const at = (wind) => {
    const c = createCascade(seas.ocean, 1)
    c.step(5, wind, 0)
    return slopes(c)
  }
  const [calm, fresh, gale] = [3, 10, 20].map(at)
  assert.ok(calm < fresh && fresh < gale)
  // Crests are sharpened, so the slope lies a little above the linear one.
  const linear = (0.003 + 0.00512 * 10) * (Math.log2(patches[1].to / patches[1].from) / 10.5)
  assert.ok(fresh > linear && fresh < 1.6 * linear, String(fresh / linear))
})

test('a seek shows the same waves as playing, and foam only in wind', () => {
  const played = createCascade(seas.ocean, 1),
    sought = createCascade(seas.ocean, 1)
  for (let i = 0; i <= 160; i++) played.step(20 + i / 16, 14, 4)
  sought.step(30, 14, 4)
  let foam = 0,
    apart = 0
  for (let i = 0; i < played.pixels.length; i += 4) {
    for (let k = 0; k < 3; k++) assert.equal(played.pixels[i + k], sought.pixels[i + k])
    foam += played.pixels[i + 3]
    apart += Math.abs(played.pixels[i + 3] - sought.pixels[i + 3])
  }
  assert.ok(foam > 0 && apart < 0.6 * foam, String(apart / foam))
  const still = createCascade(seas.ocean, 1)
  still.step(30, 2, 0)
  assert.ok(still.pixels.every((v, i) => i % 4 !== 3 || v === 0))
})

test('another liquid only needs other numbers', () => {
  // The same wave runs slower where gravity is weak.
  assert.ok(frequency(seas.methane, 0.5) < 0.4 * frequency(seas.ocean, 0.5))
  // Thick air over a light liquid raises more sea from the same wind.
  assert.ok(likeEarth(seas.methane, 3) > 10)
  assert.equal(likeEarth(seas.ocean, 7), 7)
  assert.equal(whitecaps({ ...seas.ocean, foams: 0 }, 30), 0)
})

test('waves turn to a straight beach, and land shelters its lee', () => {
  // The bed falls 1 in 20 to the east of the shore at x = 0.
  const n = 81,
    axis = Float64Array.from({ length: n }, (_, i) => (i - 20) * 10)
  const vertices = new Float32Array(n * n * 4)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) vertices[4 * (j * n + i)] = 50 - axis[i] / 20
  const land = { east: axis, south: axis, vertices }
  const off = surveyCoast(land, 50, 9.81, [10, 0]),
    on = surveyCoast(land, 50, 9.81, [-10, 0])
  const cell = (c, i) => c.cells.subarray(4 * (40 * n + i), 4 * (40 * n + i) + 4)
  // Travel time over a plane slope s is 2 sqrt(x / (g s)).
  for (const i of [30, 34]) {
    const exact = 2 * Math.sqrt(axis[i] / (9.81 / 20))
    assert.ok(Math.abs(cell(off, i)[0] / exact - 1) < 0.2, cell(off, i)[0] + ' ' + exact)
    assert.ok(cell(off, i)[1] > 0 && Math.abs(cell(off, i)[2]) < 1e-4)
  }
  assert.ok(cell(off, 24)[3] < 100 && cell(off, 60)[3] > 250)
  assert.equal(Math.floor(cell(on, 60)[3]), openWater)
  // Far swell reaches an open coast whatever the wind here does.
  const open = (c, i) => cell(c, i)[3] % 1
  assert.ok(open(off, 30) > 0.9 && open(on, 30) > 0.9)
  // The survey keeps it when the wind turns.
  assert.deepEqual(surveyCoast(land, 50, 9.81, [-10, 0], off.open).cells, on.cells)
  assert.equal(cell(on, 10)[0], 0)
})

test('dropping every other frame keeps the same foam, wave height and slopes as continuous play', () => {
  for (let i = 0; i < patches.length; i++) {
    const steady = createCascade(seas.ocean, i)
    const slow = createCascade(seas.ocean, i)
    for (let tick = 0; tick <= 8; tick++) {
      const time = 45 + tick / 16
      steady.step(time, 15, -4)
      if (tick % 2 === 0) {
        slow.step(time, 15, -4)
        assert.deepEqual(slow.pixels, steady.pixels)
      }
    }
    slow.step(70, 15, -4)
    slow.step(45, 15, -4)
    const reset = createCascade(seas.ocean, i)
    reset.step(45, 15, -4)
    assert.deepEqual(slow.pixels, reset.pixels)
  }
})

test('skipping empty Fourier rows preserves both signs and both fields exactly', () => {
  const n = tileSize
  for (const limit of [0, ...patches.map(({ to, metres }) => Math.floor((to * metres) / (2 * Math.PI)))]) {
    const re = new Float32Array(n * n)
    const im = re.slice()
    for (let z = -limit; z <= limit; z++)
      for (let x = 0; x < n; x++) {
        const index = ((n + z) % n) * n + x
        re[index] = Math.cos(index)
        im[index] = Math.sin(index * 0.73)
      }
    const full = [re.slice(), im.slice()]
    inverseTransform()(...full)
    inverseTransform(limit)(re, im)
    assert.deepEqual(re, full[0])
    assert.deepEqual(im, full[1])
  }
})
