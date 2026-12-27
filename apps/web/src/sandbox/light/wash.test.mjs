import test from 'node:test'
import assert from 'node:assert/strict'
import { scarLimit, Wash } from './wash.ts'

const burn = (wash, from, to, gust, depth = 0.09, fall = 0) => {
  for (let t = from; t <= to + 1e-9; t += 0.05) wash.update(t, gust ? [gust] : [], depth, fall)
}
test('a burn clears a patch that grows to what the wash reaches', () => {
  const w = new Wash()
  burn(w, 0, 0.5, { x: 10, z: -4, radius: 30 })
  const early = w.packed[2]
  burn(w, 0.55, 6, { x: 10, z: -4, radius: 30 })
  assert.deepEqual(w.packed.slice(0, 2), [10, -4])
  assert.ok(early < w.packed[2] && Math.abs(w.packed[2] - 30) < 3)
  assert.equal(w.packed[3], 1)
})
test('snowfall fills it again, dry cold weather does not', () => {
  const w = new Wash()
  burn(w, 0, 4, { x: 0, z: 0, radius: 20 })
  burn(w, 4.05, 8, undefined)
  assert.equal(w.packed[3], 1)
  burn(w, 8.05, 14, undefined, 0.09, 0.03)
  assert.deepEqual(w.packed, new Array(24).fill(0))
})
test('a jump in time starts clean and a long flight stays within the limit', () => {
  const w = new Wash()
  for (let i = 0; i < 600; i++) w.update(i * 0.05, [{ x: i * 2, z: 0, radius: 12 }], 0.09, 0)
  assert.equal(w.packed.length, scarLimit * 4)
  assert.ok(w.packed.every(Number.isFinite))
  w.update(900, [], 0.09, 0)
  assert.deepEqual(w.packed, new Array(24).fill(0))
})
test('steady wash does not lay the snow anew every frame', () => {
  const w = new Wash(), seen = new Set()
  for (let t = 0; t < 10; t += 1 / 60) { w.update(t, [{ x: 1, z: 1, radius: 40 }], 0.09, 0); seen.add(w.packed.join()) }
  assert.ok(seen.size < 20, String(seen.size))
})
test('bared ground has no more snow to give, and the land around it has', () => {
  const w = new Wash()
  assert.equal(w.gone(0, 0), 0)
  burn(w, 0, 1, { x: 0, z: 0, radius: 30 }, 0.25)
  assert.ok(w.gone(0, 0) > 0.3 && w.gone(0, 0) < 0.7)
  burn(w, 1.05, 8, { x: 0, z: 0, radius: 30 }, 0.25)
  assert.ok(w.gone(0, 0) > 0.99 && w.gone(28, 0) > 0.2 && w.gone(40, 0) === 0)
})
test('the swept patch under a jet is known by its radius and share', () => {
  const w = new Wash()
  assert.deepEqual(w.swept(0, 0), [0, 0])
  burn(w, 0, 9, { x: 0, z: 0, radius: 30 }, 0.25)
  const [radius, share] = w.swept(3, 0)
  assert.ok(radius > 29 && share > 0.99)
  assert.deepEqual(w.swept(80, 0), [0, 0])
})
