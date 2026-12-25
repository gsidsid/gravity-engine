import test from 'node:test'
import assert from 'node:assert/strict'
import { child } from './exact.ts'
import { condensed, litter, place, plants } from './matter.ts'
import { between, refine, settle } from './processes.ts'
import { worlds } from './testworlds.ts'
import { regime } from './world.ts'

const cells = { temperate: 180, lee: 800, moon: 210, asteroid: 3, mars: 210, titan: 210, cliffs: 180, rockrain: 150 }
const n = 96
const ground = Object.fromEntries(Object.entries(worlds).map(([name, w]) => [name, settle(w, n, cells[name], 8).ground]))
const top = (g, p) => g.rock[p] + g.loose[p]

test('every world settles into finite ground without one-cell spikes', () => {
  for (const [name, g] of Object.entries(ground)) {
    let out = 0
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const p = j * n + i, h = top(g, p)
      assert.ok(Number.isFinite(h) && g.loose[p] >= 0, `${name} ${p}`)
      const near = [p + 1, p - 1, p + n, p - n, p + n + 1, p + n - 1, p - n + 1, p - n - 1].map((q) => top(g, q))
      if (Math.min(...near) - h > 0.35 * g.cell || h - Math.max(...near) > 0.35 * g.cell) out++
    }
    assert.ok(out < n * n * 0.004, `${name}: ${out} cells stand out`)
  }
})
test('the same seed gives the same ground, bit for bit', () => {
  for (const name of ['mars', 'titan']) {
    const again = settle(worlds[name], n, cells[name], 8).ground
    assert.deepEqual(again.rock, ground[name].rock)
    assert.deepEqual(again.loose, ground[name].loose)
    const at = (g) => refine(g, 40 * g.cell, 40 * g.cell, 64, g.cell / 5, 3).ground
    assert.deepEqual(at(again).rock, at(ground[name]).rock)
  }
})
test('a closer look keeps the ground it started from', () => {
  for (const [name, g] of Object.entries(ground)) {
    const f = refine(g, 30 * g.cell, 30 * g.cell, 80, g.cell / 5, 3).ground
    let sum = 0
    for (let p = 0; p < 6400; p++) sum += Math.abs(top(f, p) - between(g, (q) => top(g, q), f.x0 + (p % 80) * f.cell, f.z0 + Math.floor(p / 80) * f.cell))
    assert.ok(sum / 6400 < 0.9 * g.cell, `${name}: ${(sum / 6400 / g.cell).toFixed(2)} cells apart`)
  }
})
test('snow, forest and dry ground follow from heat and rain, and change gradually', () => {
  const n = 160, g = settle(worlds.lee, n, 500).ground, detail = child(g.key, 41), at = []
  for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) { const x = i * g.cell, z = j * g.cell, p = place(g, x, z); at.push({ p, rain: g.rain[j * n + i], ...plants(g, p, x, z, detail) }) }
  const mean = (l, f) => l.reduce((s, a) => s + f(a), 0) / l.length
  const cold = at.filter((a) => a.p.kelvin < 273.5), mild = at.filter((a) => a.p.kelvin > 281)
  assert.ok(cold.length > 20 && mean(cold, (a) => a.p.frozen) > 0.5 && mean(mild, (a) => a.p.frozen) < 0.01, 'snow lies where it stays cold')
  assert.ok(mean(cold, (a) => a.p.height) > mean(mild, (a) => a.p.height) + 800, 'and that is high up')
  // The same land in a colder climate carries its snow lower down.
  const line = (w) => {
    const land = settle(w, 96, 800, 8).ground, snow = []
    for (let j = 2; j < 94; j++) for (let i = 2; i < 94; i++) { const p = place(land, i * 800, j * 800); if (p.frozen > 0.3 && p.frozen < 0.7) snow.push(p.height) }
    return mean(snow, (h) => h)
  }
  const chill = (k) => ({ ...worlds.lee, climate: { ...worlds.lee.climate, mean_k: worlds.lee.climate.mean_k - k } })
  assert.ok(line(chill(6)) > line(chill(10)) + 300, 'a colder climate lowers the snow line')
  const warm = at.filter((a) => a.p.kelvin > 280 && a.p.slope < 0.3 && a.p.soil > 1 && a.p.pool === 0).sort((a, b) => a.rain - b.rain)
  const eighth = Math.floor(warm.length / 8), wood = (l) => mean(l, (a) => a.wood)
  assert.ok(wood(warm.slice(0, eighth)) < 0.35 && wood(warm.slice(-eighth)) > 0.8, 'forest grows where rain falls, and thins out where it does not')
  const some = (f) => at.filter((a) => f(a) > 0.1 && f(a) < 0.9).length / at.length
  assert.ok(some((a) => a.wood) > 0.1, 'the edge of the forest is wide')
  // Nothing jumps where one cell meets the next: 5 cm apart, on both sides of the line.
  for (let t = 0; t < 4000; t++) {
    const x = (8 + (t % 140)) * g.cell - 0.025, z = 6000 + t * 16.3, a = place(g, x, z), b = place(g, x + 0.05, z)
    const here = plants(g, a, x, z, detail), there = plants(g, b, x + 0.05, z, detail)
    for (const k of ['wood', 'grass']) assert.ok(Math.abs(here[k] - there[k]) < 0.03, `${k} at ${x}, ${z}`)
    assert.ok(Math.abs(a.frozen - b.frozen) < 0.03, `snow at ${x}, ${z}`)
  }
})
test('ground without air or liquid has no streams, dunes, shore, frost or plants', () => {
  for (const name of ['moon', 'asteroid']) {
    const g = ground[name], r = regime(worlds[name])
    assert.equal(r.runoff, 0); assert.equal(r.wind, 0); assert.equal(r.ripple_m, Infinity)
    const p = place(g, 40 * g.cell, 40 * g.cell)
    assert.equal(p.frozen, 0); assert.equal(p.pool, 0); assert.equal(plants(g, p, 0, 0, g.key).wood, 0)
    assert.ok(litter(g, p, 0, 0, g.key).share >= 0)
  }
  assert.ok(condensed(ground.titan, place(ground.titan, 0, 0)).every((v) => v > 0))
})
