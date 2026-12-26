import assert from 'node:assert/strict'
import test from 'node:test'
import { inView } from './inview.ts'

const reach = 175,
  side = 16,
  cone = 0.8
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const all = new Map()
const height = (x, z) => 40 * Math.sin(x / 60) + z / 5
/** Clumps by the place of their square, some a little outside it. */
function grow(column, row) {
  const key = column + ' ' + row
  if (!all.has(key)) {
    const list = []
    for (let n = 0; n < 20; n++) {
      const x = (column + rand() * 1.3 - 0.15) * side,
        z = (row + rand() * 1.3 - 0.15) * side
      list.push(x, height(x, z), z, rand(), 0, 0, all.size * 20 + n, 5)
    }
    all.set(key, list)
  }
  return all.get(key)
}
const ids = (list) => new Set(Array.from({ length: list.length / 8 }, (_, i) => list[i * 8 + 6]))
function complete(shown, eye, gaze) {
  const held = ids(shown)
  assert.equal(held.size, shown.length / 8)
  for (const list of all.values())
    for (let k = 0; k < list.length; k += 8) {
      const [u, v, w] = [0, 1, 2].map((c) => list[k + c] - eye[c])
      const far = Math.hypot(u, v, w)
      if (far < reach && Math.acos((u * gaze.x + v * gaze.y + w * gaze.z) / far) < cone)
        assert.ok(held.has(list[k + 6]))
    }
  return held.size
}
const level = (a) => ({ x: Math.cos(a), y: 0, z: Math.sin(a) })

test('no clump in view is left out along a flight, and most others are', () => {
  const beds = inView(grow, side, reach)
  for (let step = 0; step < 60; step++) {
    const x = 11 * step - 300,
      z = 90 * Math.sin(step / 9)
    const eye = [x, height(x, z) + 2 + 60 * rand(), z]
    const a = rand() * 6.283,
      down = -rand() * 1.4
    const gaze = { x: Math.cos(a) * Math.cos(down), y: Math.sin(down), z: Math.sin(a) * Math.cos(down) }
    beds.advance(eye[0], eye[2], Infinity)
    assert.equal(beds.waiting, 0)
    assert.ok(complete(beds.show(...eye, gaze, cone), eye, gaze) < 6000)
  }
})

test('a small move or turn shows nothing that was left out', () => {
  const beds = inView(grow, side, reach)
  beds.advance(0, 0, Infinity)
  const shown = beds.show(0, 30, 0, level(0), cone)
  assert.equal(beds.show(-2, 31, 3, level(0.095), cone), undefined)
  complete(shown, [-2, 31, 3], level(0.095))
  assert.ok(beds.show(0, 30, 0, level(3), cone))
  beds.forget()
  assert.ok(beds.show(0, 30, 0, level(3), cone))
})

test('squares grow a few at a time, the nearest first', () => {
  const order = []
  const slow = (i, j) => {
    const until = performance.now() + 1
    while (performance.now() < until);
    order.push(Math.hypot(i, j))
    return grow(i, j)
  }
  const beds = inView(slow, side, reach)
  beds.advance(0, 0, 3)
  assert.ok(order.length >= 1 && order.length <= 4 && beds.waiting > 300)
  while (beds.waiting) beds.advance(0, 0, 20)
  assert.deepEqual(
    order,
    order.toSorted((a, b) => a - b),
  )
  const before = order.length
  beds.advance(side, 0, Infinity)
  assert.ok(order.length - before < 40)
})
