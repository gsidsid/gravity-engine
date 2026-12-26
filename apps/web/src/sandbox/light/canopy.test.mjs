import test from 'node:test'
import assert from 'node:assert/strict'
import { Canopy } from './canopy.ts'
import { deposits } from './matter.ts'

const calm = { time_s: 0, fall_mm_h: 0, depth_m: 0.2, wind_m_s: 1, temperature_k: 262 }
const run = (c, from, hours, change, step = 1) => {
  for (let t = from; t <= from + hours * 3600; t += step) c.update({ ...calm, ...change, time_s: t }, change.matter ?? deposits.snow, 0)
  return c.laden.x
}
test('a calm cold morning after snow finds the trees laden, bare ground finds them bare', () => {
  const c = new Canopy()
  c.update(calm, deposits.snow, 0)
  assert.ok(c.laden.x > 0.7, String(c.laden.x))
  const d = new Canopy()
  d.update({ ...calm, depth_m: 0 }, deposits.snow, 0)
  assert.equal(d.laden.x, 0)
})
test('a storm strips them, a breeze takes most of a day, a thaw takes hours', () => {
  const left = (hours, change) => { const c = new Canopy(); c.update(calm, deposits.snow, 0); const was = c.laden.x; return run(c, 0, hours, change) / was }
  assert.ok(left(1, { wind_m_s: 24 }) < 0.05)
  assert.ok(left(3, { wind_m_s: 4 }) > 0.7)
  assert.ok(left(3, { temperature_k: 275 }) < 0.1)
})
test('snowfall fills them and the length of a frame does not matter', () => {
  const a = new Canopy(), b = new Canopy()
  a.update({ ...calm, depth_m: 0 }, deposits.snow, 0); b.update({ ...calm, depth_m: 0 }, deposits.snow, 0)
  const x = run(a, 0, 2, { fall_mm_h: 5, depth_m: 0.01 }, 0.5), y = run(b, 0, 2, { fall_mm_h: 5, depth_m: 0.01 }, 4)
  assert.ok(x > 0.6 && Math.abs(x - y) < 0.002)
})
test('dust neither melts nor thaws', () => {
  const c = new Canopy()
  c.update({ ...calm, temperature_k: 310 }, deposits.sand, 0)
  assert.ok(c.laden.x > 0.7)
})
test('snow that came to lie between two looks is on the trees as well, and grass learns its depth', () => {
  const c = new Canopy()
  c.update({ ...calm, depth_m: 0 }, deposits.snow, 0)
  c.update({ ...calm, time_s: 1, depth_m: 0.2 }, deposits.snow, 0)
  assert.ok(c.laden.x > 0.9, String(c.laden.x))
  assert.equal(c.laden.w, 0.2)
  c.update({ ...calm, time_s: 2, depth_m: 0 }, deposits.snow, 0)
  assert.equal(c.laden.w, 0)
})
test('snow seen falling is not counted again when the depth moves on by a step', () => {
  const a = new Canopy(), b = new Canopy(), fall = 5
  for (const c of [a, b]) c.update({ ...calm, depth_m: 0 }, deposits.snow, 0)
  for (let t = 1; t <= 3600; t++) {
    const depth = (t * fall) / 3600 / 100
    a.update({ ...calm, time_s: t, fall_mm_h: fall, depth_m: 0 }, deposits.snow, 0)
    b.update({ ...calm, time_s: t, fall_mm_h: fall, depth_m: Math.floor(depth / 0.005) * 0.005 }, deposits.snow, 0)
  }
  assert.ok(Math.abs(a.laden.x - b.laden.x) < 0.01, a.laden.x + ' ' + b.laden.x)
})
test('plants lose their snow no later than the ground, whatever the size of the steps', () => {
  const melt = (steps) => {
    const c = new Canopy(), was = (c.update(calm, deposits.snow, 0), c.laden.x), left = []
    for (let i = 1; i <= steps; i++) { c.update({ ...calm, time_s: i / steps, depth_m: 0.2 * (1 - i / steps) }, deposits.snow, 0); left.push(c.laden.x / was) }
    return left
  }
  const fine = melt(100), rough = melt(4)
  assert.ok(fine.every((v, i) => v <= 1 - (i + 1) / 100 + 1e-9))
  assert.ok(Math.abs(fine[49] - rough[1]) < 0.001 && fine.at(-1) === 0)
})
