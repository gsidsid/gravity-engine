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

test('a steady crossing grows every visible square first, including pitched and sideways views', () => {
  const roots = (i, j) => {
    const plants = []
    for (const dx of [-2, 8, 18]) for (const dz of [-2, 8, 18]) {
      const x = i * side + dx, z = j * side + dz
      plants.push(x, height(x, z), z, 0.75, 0, 0, (x + 9999) * 1000 + z, 5)
    }
    return plants
  }
  for (const pitch of [0, -0.3, -1.3]) for (const heading of [0, 1.57, 2.62]) {
    const gaze = { x: Math.cos(heading) * Math.cos(pitch), y: Math.sin(pitch), z: Math.sin(heading) * Math.cos(pitch) }
    let n = 0, total = 0
    const beds = inView((i, j) => { n++; return roots(i, j) }, side, reach)
    const all = inView((i, j) => { total++; return roots(i, j) }, side, reach)
    for (let i = 0; i < 5; i++) {
      const x = 32 * i, y = 48, z = 4 * i
      beds.advance(x, z, Infinity, { gaze, cone })
      all.advance(x, z, Infinity)
      const got = ids(beds.show(x, y, z, gaze, cone))
      const full = all.show(x, y, z, gaze, cone)
      for (let k = 0; k < full.length; k += 8) {
        const u = full[k] - x, v = full[k + 1] - y, w = full[k + 2] - z
        const d = Math.hypot(u, v, w)
        if (d < reach && u * gaze.x + v * gaze.y + w * gaze.z > Math.cos(cone) * d)
          assert.ok(got.has(full[k + 6]))
      }
    }
    if (pitch === 0) assert.ok(n < 0.8 * total)
    if (pitch === -1.3) assert.equal(n, total)
    // A reversal can happen without a change of ground cell.
    beds.advance(128, 16, Infinity)
    assert.equal(beds.waiting, 0)
    beds.forget()
    all.forget()
    const back = level(Math.PI)
    assert.deepEqual(ids(beds.show(128, 48, 16, back, cone)), ids(all.show(128, 48, 16, back, cone)))
  }
})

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

test('visible plots precede speculative ones and a stationary lens restores the missing ring', () => {
  const jobs = []
  const beds = inView((i, j) => { jobs.push([i, j]); return [] }, side, reach)
  const view = { gaze: { x: 0, y: -1, z: 0 }, cone, priority: (i, j) => j === 0 ? i === 3 ? 2 : i === 0 ? 1 : 0 : 0 }
  beds.advance(0, 0, Infinity, view)
  assert.deepEqual(jobs, [[3, 0], [0, 0]])
  beds.advance(0, 0, Infinity)
  assert.ok(jobs.length > 300)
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
