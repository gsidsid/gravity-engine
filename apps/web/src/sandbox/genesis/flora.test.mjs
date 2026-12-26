import test from 'node:test'
import assert from 'node:assert/strict'
import * as e from './exact.ts'
import * as swift from './swift.ts'
import { decay } from './decay.ts'
import { founders } from './founders.ts'
import { flora, founder, genes, individual, limits, names, thrives } from './genome.ts'
import { grow, palette, skin } from './grow.ts'
import { rind } from './bark.ts'
import { worlds } from './testworlds.ts'
import { apart, outline } from './variety.ts'

const w = worlds.temperate, key = e.root(w.seed), low = { sides: 5, rows: 3, wide: 1, bark: true }
const at = { toLight: [0.2, 0.95, 0.24], light: 0.9, wind: [0.5, 0, 0.2], gravity: 9.81, age: 0.6, vigour: 0.8 }
const all = flora(key, founders, Object.keys(founders), 2, 2)
const raise = (s, seed, keep = 0.1) => { const k = e.child(s.key, seed), g = individual(s, k, seed * 9, 0); return grow(g, k, at, limits(g, w), 9, keep) }
const sound = (m) => {
  const n = m.positions.length / 3
  assert.ok(n > 0 && m.indices.length > 0)
  assert.equal(m.normals.length, n * 3); assert.equal(m.part.length, n * 4)
  for (const list of [m.positions, m.normals, m.part]) for (const v of list) if (!Number.isFinite(v)) assert.fail('not a number')
  for (const i of m.indices) if (!(i >= 0 && i < n)) assert.fail(`index ${i} of ${n}`)
}

test('the quick draws equal the exact ones to the last bit', () => {
  for (let i = 0; i < 20000; i++) {
    const k = e.at(e.root(3), i, 5), n = i % 2 ? i * 77 : -i
    assert.ok(Object.is(swift.draw(k, n), e.draw(k, n))); assert.ok(Object.is(swift.bell(k, n), e.bell(k, n)))
  }
  // Preserve the former leaf kernel's value across a negative lattice cell.
  assert.equal(swift.noise(e.root(17), -2.8, 0.2, 31.4), -0.6676871667122166)
})
test('founders name only known genes, within their range', () => {
  for (const [id, g] of Object.entries(founders)) {
    assert.deepEqual(Object.keys(g).sort(), [...names].sort(), id)
    for (const n of names) assert.ok(g[n] >= genes[n][0] && g[n] <= genes[n][1], `${id}.${n} = ${g[n]}`)
  }
})
test('every family and its descendants grow a sound surface', () => {
  for (const s of all) {
    const p = raise(s, 1), few = { ...p, axes: p.axes.slice(0, 120), leaves: p.leaves.slice(0, 80) }
    sound(skin(few, low)); if (s.id.endsWith('1.1')) sound(skin(few, { sides: 9, rows: 8, wide: 2, bark: true }))
    for (const c of Object.values(palette(p.genome, s.key))) for (const v of c) assert.ok(v >= 0 && v <= 1, s.id)
  }
})
test('a plant is the same in any order, and drawing does not change it', () => {
  const pick = all.filter((s) => s.id.endsWith('1.1')), shape = (s) => { const p = raise(s, 2); return JSON.stringify([p.axes.map((x) => [x.points, x.radii]), p.leaves.slice(0, 200)]) }
  const there = pick.map(shape), back = [...pick].reverse().map(shape).reverse()
  assert.deepEqual(back, there)
  const p = raise(all.find((s) => s.id === 'maple 1.1'), 3), few = { ...p, leaves: p.leaves.slice(0, 50), axes: p.axes.slice(0, 20) }
  assert.deepEqual(skin(few, low).positions, skin(few, low).positions)
})
test('no two seedlings of a family are alike', () => {
  for (const s of all.filter((q) => q.id.endsWith('1.1'))) {
    const forms = [1, 2, 3, 4, 5].map((i) => { const p = raise(s, i); return outline([...p.axes.flatMap((x) => x.points.flat()), ...p.leaves.flatMap((l) => e.add(l.at, l.along, l.length))]) })
    let least = 9
    for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) least = Math.min(least, apart(forms[i], forms[j]))
    assert.ok(least > 0.03, `${s.id}: ${least.toFixed(3)}`)
  }
})
test('a family is data: a new one for a world of any kind needs no code', () => {
  // Never seen by the engine: tall, blue-black, rolled leaves on jointed stalks.
  const mine = { spire: founder({ height_m: 40, stout: 0.004, stems: 4, joint: 0.8, hollow: 0.9, orders: 1, reach: 0.1, roll: 0.9, leaf_m: 0.8, slim: 0.05, pigment: 0.7, warm_k: 230, width_k: 25, wet: 0.2, wood: 0.4 }) }
  const world = { ...worlds.mars, gravity_m_s2: 2 }
  const list = flora(e.root(8), mine, ['spire'], 3, 3)
  assert.equal(list.length, 9)
  for (const s of list) { const g = individual(s, s.key, 0, 0), p = grow(g, s.key, { ...at, gravity: 2 }, limits(g, world), 9, 0.3); sound(skin({ ...p, leaves: p.leaves.slice(0, 200) }, low)) }
  const heavy = limits(mine.spire, { ...world, gravity_m_s2: 20 }), light = limits(mine.spire, world)
  assert.ok(light > heavy * 2, `${light} against ${heavy}`)
})
test('climate chooses: the family from methane rain lives at 94 K and nothing else does', () => {
  const place = { kelvin: 94, moist: 0.6, soil: 1, light: 0.8, slope: 0.1, pool: 0, frozen: 0 }
  const alive = Object.keys(founders).filter((n) => thrives(founders[n], place) > 0.05)
  assert.deepEqual(alive, ['methanereed'])
  assert.equal(thrives(founders.methanereed, { ...place, kelvin: 288 }), 0)
})
test('dead wood loses thin parts first, stays put when cold, and never comes back', () => {
  const p = raise(all.find((s) => s.id === 'oak 1.1'), 1)
  let before = Infinity
  for (const years of [2, 8, 20, 45, 90]) {
    const d = decay(p, p.axes[0].key, { years, kelvin: 285, moist: 0.6 }), thin = Math.min(...d.axes.flatMap((x) => x.radii))
    assert.ok(d.axes.length <= before, `${years} years`); before = d.axes.length
    assert.ok(d.axes.every((x) => x.points.every((q) => q[1] > -0.5 && q.every(Number.isFinite)))); assert.ok(thin > 0)
    sound(skin(d, low))
  }
  const many = (kelvin, moist) => decay(p, p.axes[0].key, { years: 60, kelvin, moist }).axes.length
  assert.ok(many(263, 0.03) > 4 * many(290, 0.6))
})
test('bark cracks where the stem outgrew its skin', () => {
  const g = founders.oak, mean = (radius) => { let c = 0; for (let i = 0; i < 400; i++) { const a = i * 2.4; c += rind(g, key, radius * e.cos(a), i * 0.003, radius * e.sin(a), radius).crack / 400 } return c }
  assert.ok(mean(0.004) === 0); assert.ok(mean(0.02) < mean(0.3)); assert.ok(mean(0.3) > 0.05)
})
