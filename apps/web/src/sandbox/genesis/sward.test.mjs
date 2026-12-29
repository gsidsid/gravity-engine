import test from 'node:test'
import assert from 'node:assert/strict'
import { root } from './exact.ts'
import * as S from './sward.ts'

const spot = {
  height: 0,
  slope: 0,
  sx: 0,
  sz: 0,
  kelvin: 286,
  moist: 0.5,
  soil: 0.8,
  light: 0.85,
  frozen: 0,
  pool: 0,
  sand: 0,
  fresh: 0,
  stone: 0.03,
  clay: 0.4,
  shed: 0,
  worn: 0,
  tone: [0.2, 0.15, 0.1],
}
const land =
  (over = {}) =>
  () => ({ ...spot, ...over })
const flat = () => 0,
  near = () => 0.0003
const grass = (t, l, ...box) => [...S.grass(t, l, flat, ...box, near)]
const sorted = (list) => list.map((b) => JSON.stringify(b)).sort()

test('a square of grass is the same in any order and from any tile', () => {
  const whole = grass(S.turf(root(5)), land(), -4, 8, 4, 16)
  const t = S.turf(root(5))
  const parts = [
    [0, 12, 4, 16],
    [-4, 8, 0, 12],
    [0, 8, 4, 12],
    [-4, 12, 0, 16],
  ].flatMap((b) => grass(t, land(), ...b))
  assert.ok(whole.length > 300)
  assert.deepEqual(sorted(parts), sorted(whole))
  assert.notDeepEqual(sorted(grass(S.turf(root(6)), land(), -4, 8, 4, 16)), sorted(whole))
})
test('moss is the same from any tile', () => {
  const high = () => 0.01,
    wet = land({ moist: 0.8, light: 0.3 })
  const sow = (...b) => [...S.mosses(S.turf(root(5)), wet, high, flat, ...b, near)]
  assert.deepEqual(sorted([...sow(5, 0, 20, 9), ...sow(-3, 0, 5, 9)]), sorted(sow(-3, 0, 20, 9)))
})
test('uninhabitable grass keeps the soil, signed zero mix, moss and fallen leaves', () => {
  const soil = { ...spot, soil: 0, moist: 0.82, light: 0.3 }
  const full = S.turf(root(5))
  const moss = S.turf(root(5), ['herb', 'creeper', 'moss'])
  const litter = ([r, g, b]) => [r * 0.9, g * 0.8, b + 0.05]
  let covered = 0
  for (let i = -64; i < 64; i++) {
    const x = i * 0.7, z = i * 1.2
    assert.equal(S.stand(full, soil, x, z).fit, 0)
    const result = S.canopy(full, soil, spot.tone, x, z, litter)
    assert.deepEqual(result, S.canopy(moss, soil, spot.tone, x, z, litter))
    covered += result.moss
  }
  assert.ok(covered > 0)
  const empty = S.canopy(S.turf(root(5), ['grass']), soil, [-0, 0, 0.1], 0, 0)
  assert.deepEqual(empty.tone, [0, 0, 0.1])
  assert.equal(empty.height, 0)
})

test('distant blades use the same shared cell centre as a plot with thatch', () => {
  const sample = (x, z) => ({ ...spot, soil: x < 0 ? 0 : 0.8, light: z < 0 ? 0.5 : 1 })
  const blades = (thatch) => [...S.grass(
    S.turf(root(26)), sample, flat, -32, -16, 48, 48, flat,
    { cell: 1.5, share: 1, apart: 4, thatch },
  )]
  // Positive, but too small to increase the integer count of dead blades.
  const eager = blades(Number.MIN_VALUE)
  assert.ok(eager.length > 0)
  assert.deepEqual(blades(0), eager)
})
test('no two blades are alike', () => {
  const seen = new Set(),
    all = grass(S.turf(root(5)), land(), 0, 0, 48, 48)
  for (const b of all) seen.add([b.length, b.bend, b.way, b.lean].map((v) => v.toFixed(4)).join())
  assert.ok(all.length > 20000)
  assert.equal(seen.size, all.length)
})
test('cover follows heat, water, light and wear', () => {
  const t = S.turf(root(5))
  const mean = (over, what) => {
    let s = 0
    for (let i = 0; i < 400; i++)
      s += S.stand(t, { ...spot, ...over }, (i % 20) * 0.7, Math.floor(i / 20) * 0.7)[what]
    return s / 400
  }
  assert.ok(mean({}, 'grassy') > 0.4)
  for (const bad of [
    { kelvin: 250 },
    { moist: 0 },
    { light: 0.1 },
    { worn: 1 },
    { stone: 1 },
    { shed: 1, light: 0.3 },
  ])
    assert.ok(mean(bad, 'grassy') < 0.5 * mean({}, 'grassy'), JSON.stringify(bad))
  assert.ok(mean({ moist: 0.8, light: 0.3, soil: 0.02 }, 'mossy') > 3 * mean({ moist: 0.2 }, 'mossy'))
  assert.equal(S.turf(root(5), []).grasses.length, 0)
})
test('wind and snow bend a blade, never stretch it, and it stays above ground', () => {
  const all = grass(S.turf(root(5)), land(), 0, 0, 6, 6).filter((b) => b.age < 0.7 && b.length > 0.05)
  const tip = (b, strain) => S.trail(b, 8, strain, flat).points
  let still = 0,
    blown = 0,
    laden = 0
  for (const b of all) {
    for (const strain of [S.calm, { push: [0.95, 0, 0], load: 0 }, { push: [0, 0, 0], load: 0.6 }]) {
      const p = tip(b, strain)
      let l = 0
      for (let i = 1; i < p.length; i++) {
        l += Math.hypot(...p[i].map((v, k) => v - p[i - 1][k]))
        assert.ok(p[i][1] > 0)
      }
      assert.ok(Math.abs(l / b.length - 1) < 0.2, `${l} of ${b.length}`)
    }
    still += tip(b, S.calm)[8][0] - b.x
    blown += tip(b, { push: [0.95, 0, 0], load: 0 })[8][0] - b.x
    laden += tip(b, { push: [0, 0, 0], load: 0.6 })[8][1] - tip(b, S.calm)[8][1]
  }
  assert.ok((blown - still) / all.length > 0.03)
  assert.ok(laden / all.length < 0)
})
test('fewer, wider blades cover the same ground', () => {
  const t = S.turf(root(5)),
    area = (f) =>
      [...S.grass(t, land(), flat, 0, 0, 40, 40, () => f)].reduce((s, b) => s + b.length * b.width, 0)
  assert.ok(Math.abs(area(0.012) / area(0.0003) - 1) < 0.15)
  assert.equal([...S.grass(t, land(), flat, 0, 0, 40, 40, () => 0.05)].length, 0)
})
test('grass grows wherever it is warm and moist, in cool and in hot places', () => {
  for (const seed of [3, 5, 7, 26])
    for (const kelvin of [284, 288, 298, 308]) {
      const t = S.turf(root(seed))
      const s = { ...spot, kelvin }
      let sum = 0
      for (let i = 0; i < 40; i++) sum += S.stand(t, s, i * 1.7, i).grassy / 40
      assert.ok(sum > 0.5, `${sum} at ${kelvin} K in world ${seed}`)
    }
})
test('short summers leave thin sedge in wet places, and moss has the rest', () => {
  const t = S.turf(root(5))
  const mean = (moist, what) => {
    let sum = 0
    for (let i = 0; i < 60; i++)
      sum += S.stand(t, { ...spot, kelvin: 274, moist }, i * 1.7, i)[what] / 60
    return sum
  }
  assert.ok(mean(0.5, 'grassy') < 0.2)
  assert.ok(mean(0.9, 'grassy') > 2 * mean(0.5, 'grassy'))
})
test('leaves of low herbs face the sky, so none is lit from below', () => {
  const f = S.herbs(S.turf(root(26)), land({ moist: 0.7 }), flat, 0, 0, 30, 30, () => 0.003)
  let leaves = 0
  f.kinds.forEach((kind, v) => {
    if (!kind) return
    leaves++
    assert.ok(f.normals[3 * v + 1] >= 0)
  })
  assert.ok(leaves > 1000)
})

test('grass on dry ground stands as straw, near and from afar', () => {
  const t = S.turf(root(26)),
    share = (sere) => {
      const blades = grass(t, land({ kelvin: 294, moist: 0.38, sere }), 0, 0, 24, 24).filter(
        (b) => b.kind === 0 && b.lean < 1.3,
      )
      return blades.filter((b) => b.age >= 0.75).length / blades.length
    },
    red = (sere) => {
      let sum = [0, 0]
      for (let i = 0; i < 80; i++) {
        const c = S.canopy(t, { ...spot, kelvin: 294, moist: 0.38, sere }, spot.tone, i * 1.7, i).tone
        sum = [sum[0] + c[0], sum[1] + c[1]]
      }
      return sum[0] / sum[1]
    }
  assert.ok(
    share(1) > 0.7 && share(0) < 0.5 && share(1) > share(0.5),
    [share(0), share(0.5), share(1)].join(),
  )
  assert.ok(red(1) > red(0) + 0.05, [red(0), red(1)].join())
})
