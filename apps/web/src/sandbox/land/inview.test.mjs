import assert from 'node:assert/strict'
import test from 'node:test'
import { inView } from './inview.ts'

const reach = 175,
  cone = 0.8
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const records = new Float32Array(20000 * 8)
for (let k = 0; k < records.length; k += 8) {
  const x = (rand() - 0.5) * 468,
    z = (rand() - 0.5) * 468
  records.set([x, 40 * Math.sin(x / 60) + z / 5, z, rand(), 0, 0, k / 8, 5], k)
}
const ids = (list) => new Set(Array.from({ length: list.length / 8 }, (_, i) => list[i * 8 + 6]))

test('no clump in view is left out, and most others are', () => {
  for (let turn = 0; turn < 40; turn++) {
    const eye = [(rand() - 0.5) * 70, 30 + 60 * rand(), (rand() - 0.5) * 70]
    const a = rand() * 6.283,
      down = -rand() * 1.4
    const gaze = { x: Math.cos(a) * Math.cos(down), y: Math.sin(down), z: Math.sin(a) * Math.cos(down) }
    const shown = inView(records, reach)(...eye, gaze, cone)
    const held = ids(shown)
    assert.equal(held.size, shown.length / 8)
    for (let k = 0; k < records.length; k += 8) {
      const [u, v, w] = [0, 1, 2].map((c) => records[k + c] - eye[c])
      const far = Math.hypot(u, v, w)
      if (far < reach && Math.acos((u * gaze.x + v * gaze.y + w * gaze.z) / far) < cone)
        assert.ok(held.has(records[k + 6]))
    }
    assert.ok(held.size < 0.5 * (records.length / 8))
  }
})

test('a small move or turn shows nothing that was left out', () => {
  const gaze = (a) => ({ x: Math.cos(a), y: 0, z: Math.sin(a) })
  const held = ids(inView(records, reach)(0, 30, 0, gaze(0), cone))
  const eye = [-2, 31, 3],
    g = gaze(0.095)
  for (let k = 0; k < records.length; k += 8) {
    const [u, v, w] = [0, 1, 2].map((c) => records[k + c] - eye[c])
    const far = Math.hypot(u, v, w)
    if (far < reach && Math.acos((u * g.x + v * g.y + w * g.z) / far) < cone)
      assert.ok(held.has(records[k + 6]))
  }
})

test('the same view asks for nothing new', () => {
  const pick = inView(records, reach),
    gaze = { x: 1, y: 0, z: 0 }
  assert.ok(pick(0, 20, 0, gaze, cone).length)
  assert.equal(pick(0, 20, 0, gaze, cone), undefined)
  assert.equal(pick(1, 20, 1, { x: Math.cos(0.05), y: 0, z: Math.sin(0.05) }, cone), undefined)
  assert.ok(pick(0, 20, 0, { x: -1, y: 0, z: 0 }, cone))
  assert.equal(inView([], reach)(0, 0, 0, gaze, cone).length, 0)
})
