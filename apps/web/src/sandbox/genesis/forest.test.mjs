import assert from 'node:assert/strict'
import test from 'node:test'
import { climates, roof, roofSize, seasons, surveyTint, tints } from './forest.ts'

const relief = roof(7)

test('the same seed gives the same roof, and another seed another', () => {
  assert.deepEqual(roof(7), relief)
  assert.notDeepEqual(roof(8), relief)
})

test('crowns differ in height, leave gaps and meet across the border', () => {
  let gaps = 0,
    seam = 0,
    inside = 0
  const tops = new Set()
  for (let j = 0; j < roofSize; j++)
    for (let i = 0; i < roofSize; i++) {
      const h = relief[4 * (j * roofSize + i)]
      if (!h) gaps++
      if (h > 90) tops.add(h)
      const step = Math.abs(h - relief[4 * (j * roofSize + ((i + 1) % roofSize))])
      if (i === roofSize - 1) seam += step / roofSize
      else inside += step / roofSize / (roofSize - 1)
    }
  const share = gaps / roofSize ** 2
  assert.ok(share > 0.08 && share < 0.35, `gaps ${share}`)
  assert.ok(tops.size > 100)
  assert.ok(seam < 1.5 * inside, `${seam} at the border, ${inside} inside`)
})

test('thinner woods hold fewer crowns, evenly down to none', () => {
  const ranks = []
  for (let q = 0; q < relief.length; q += 4) if (relief[q]) ranks.push(relief[q + 3] / 255)
  const standing = (cover) => ranks.filter((r) => r < cover).length / ranks.length
  assert.equal(standing(0.02), 0)
  assert.ok(Math.abs(standing(0.5) - 0.5) < 0.06)
  assert.equal(standing(0.97), 1)
})

test('every climate has a tree colour and height, and warm woods differ from cold ones', () => {
  const t = climates()
  const at = (moist, warm, half) => [...t.subarray(4 * (warm * 2 * seasons * tints + half * tints + moist)).subarray(0, 4)]
  for (let j = 0; j < tints; j++)
    for (let i = 0; i < 2 * tints; i++) {
      const [r, g, b, h] = t.subarray(4 * (j * 2 * seasons * tints + i))
      assert.ok(g > 0 && g >= b && r > 0 && h > 10, `${i} ${j}`)
    }
  assert.notDeepEqual(at(16, 10, 0), at(16, 24, 0))
})

test('the survey follows local woodland colour through leaf, autumn and bare branches', () => {
  const table = new Uint8Array(8 * tints * tints * seasons)
  // The first knot has mild temperature 287 K. All other climate rows are black.
  const at = 4 * (Math.floor(51 / 88 * tints) * 2 * seasons * tints + tints / 2)
  const colours = [[0, 255, 0, 80], [255, 0, 0, 80], [0, 0, 255, 102]]
  for (const [s, colour] of colours.entries())
    for (const half of [0, 1]) table.set(colour, at + (2 * s + half) * 4 * tints)
  const climate = Float32Array.of(.5, 0, 288, 1, .2, 0, 300, 0)
  const state = Float32Array.of(0, 0, 0, 78 / 127.5, 0, 0, 0, 0)
  const tint = summer => surveyTint({ climate, state }, table, summer)
  assert.deepEqual(tint(1), [0, .88, 0, 1])
  assert.ok(tint(0)[0] > .65)
  const bare = tint(-1)
  assert.ok(bare[2] > .8 && Math.abs(bare[3] - .4) < 1e-6)
  climate[3] = 0
  assert.deepEqual(tint(0), [0, 0, 0, 0])
})

test('bare woods hide less of the ground, and evergreen ones stay as they are', () => {
  const t = climates(),
    row = 2 * seasons * tints
  const at = (moist, warm, half) => [...t.subarray(4 * (warm * row + half * tints + moist)).subarray(0, 4)]
  let thinned = 0
  for (let j = 0; j < tints; j++)
    for (let i = 0; i < tints; i++) {
      const left = at(i, j, 4)[3]
      assert.ok(left >= 101 && left <= 255)
      if (left < 255) thinned++
      else assert.deepEqual(at(i, j, 4).slice(0, 3), at(i, j, 0).slice(0, 3))
    }
  assert.ok(thinned > 20 && thinned < tints * tints - 20, String(thinned))
})
