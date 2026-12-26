import assert from 'node:assert/strict'
import test from 'node:test'
import { facing, fitting, LARGEST, plan, room } from './patches.ts'

const cube = { box: [1, 1, 1] }
const far = [3, 9, 4]
const see = (stone, pixels, eye = far) => ({ tile: 1, stone, pixels, eye })
/** Draws until nothing is missing. Returns the sides in order. */
const fill = (p, most = 1e4) => {
  const order = []
  for (let c; (c = p.next()); ) {
    order.push([c.stone.stone, c.patch.s, c.side])
    p.drawn(c)
    assert.ok(order.length < most, 'never done')
  }
  return order
}
const apart = (p) => {
  const all = [...p.held.values()].flatMap((h) => [h.shown, h.next]).filter(Boolean)
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1))
      assert.ok(
        a.x + 3 * a.s <= b.x || b.x + 3 * b.s <= a.x || a.y + 2 * a.s <= b.y || b.y + 2 * b.s <= a.y,
        'two patches share texels',
      )
  return all
}

test('room is handed out once and joins up again', () => {
  const r = room(2, 1),
    whole = r.texels(),
    got = []
  for (const s of [16, 256, 16, 64, 128, 512, 32, 16, 128]) got.push([s, r.take(s)])
  assert.equal(r.take(512), null)
  assert.equal(r.texels(), whole - got.reduce((n, [s]) => n + 6 * s * s, 0))
  for (const [s, at] of got.reverse()) r.give(s, ...at)
  assert.ok(r.take(LARGEST) && r.take(LARGEST) && !r.take(16))
})

test('the first look is quick, then the largest on screen sharpen first', () => {
  const p = plan(2, 2, new Map([[1, [cube, cube, cube]]]), () => {})
  p.look([see(0, 90), see(1, 500), see(2, 40)])
  const order = fill(p)
  const sides = order.filter(([s, , side]) => s === 1 && side >= 0 && order[0][1] === 64)
  assert.ok(sides.length > 0)
  const sharp = order.findIndex((o) => o[1] > 64)
  assert.deepEqual([...new Set(order.slice(0, sharp).map((o) => o[0]))], [1, 0, 2])
  assert.equal(order[sharp][0], 1)
  assert.deepEqual([...p.held.values()].map((h) => h.shown.s), [128, 512, 32])
  apart(p)
})

test('what is shown stays until the sharper one is whole', () => {
  let row = null
  const p = plan(1, 2, new Map([[1, [cube]]]), (h) => (row = h.shown && { ...h.shown }))
  p.look([see(0, 60)])
  fill(p)
  assert.equal(row.s, 64)
  p.look([see(0, 200)])
  for (let c; (c = p.next()); ) {
    const last = (c.stone.faces & ~c.patch.ready) === 1 << c.side
    assert.equal(row.s, 64)
    p.drawn(c)
    if (last) break
  }
  assert.equal(row.s, 256)
})

test('a full texture gives up what was not seen, and never what matters more', () => {
  const stones = Array.from({ length: 40 }, () => cube)
  const p = plan(2, 1, new Map([[1, stones]]), () => {})
  p.look(stones.map((_, i) => see(i, 200)))
  fill(p)
  // All of them get something, though not the 256 that they ask for.
  assert.equal(apart(p).filter((o) => o.ready).length, 40)
  // One that fills the screen takes a whole page. The other page is left alone.
  p.look([see(0, 900), ...stones.slice(1).map((_, i) => see(i + 1, 100))])
  fill(p)
  assert.equal(p.held.get('1/0').shown.s, LARGEST)
  assert.ok([...p.held.values()].filter((h) => h.shown).length > 15)
  apart(p)
  // Even a small one gets room from those that are out of sight.
  const none = stones.findIndex((_, i) => !p.held.get(`1/${i}`)?.shown)
  p.look([see(none, 50)])
  fill(p)
  assert.equal(p.held.get(`1/${none}`).shown.s, 64)
  p.drop(1)
  assert.equal(p.spots.texels(), 12 * LARGEST * LARGEST)
})

test('a patch that goes while it is drawn is not published', () => {
  const p = plan(1, 1, new Map([[1, [cube]]]), () => {})
  p.look([see(0, 60)])
  const c = p.next()
  p.drop(1)
  assert.equal(p.alive(c), false)
  p.drawn(c)
  assert.equal(p.held.size, 0)
})

test('sides seen and sizes', () => {
  assert.equal(facing([20, 0, 0], [1, 1, 1]) & 3, 1)
  assert.equal(facing([-20, 0, 0], [1, 1, 1]) & 3, 2)
  assert.equal(facing([0.5, 0, 0], [1, 1, 1]), 63)
  assert.deepEqual([1, 40, 170, 400, 5000].map(fitting), [16, 32, 128, 512, 512])
})
