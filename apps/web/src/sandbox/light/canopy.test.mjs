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
