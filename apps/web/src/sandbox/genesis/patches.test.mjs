import assert from 'node:assert/strict'
import test from 'node:test'
import { facing, fitting, KEPT, LARGEST, plan, room } from './patches.ts'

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
  const all = [...p.held.values()].flatMap((h) => [h.small, h.sharp, h.next]).filter(Boolean)
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1))
      assert.ok(
        a.x + 3 * a.s <= b.x || b.x + 3 * b.s <= a.x || a.y + 2 * a.s <= b.y || b.y + 2 * b.s <= a.y,
        'two patches share texels',
      )
  return all
}

test('room is handed out once and joins up again', () => {
  const r = room([[0, 0], [1, 0]]),
    whole = r.texels(),
    got = []
  for (const s of [16, 256, 16, 64, 128, 512, 32, 16, 128]) got.push([s, r.take(s)])
  assert.equal(r.take(512), null)
  assert.equal(r.texels(), whole - got.reduce((n, [s]) => n + 6 * s * s, 0))
  for (const [s, at] of got.reverse()) r.give(s, ...at)
  assert.ok(r.take(LARGEST) && r.take(LARGEST) && !r.take(16))
})

test('the first look is quick, then the largest on screen sharpen first', () => {
  const p = plan(2, 3, new Map([[1, [cube, cube, cube]]]), () => {})
  p.look([see(0, 90), see(1, 500), see(2, 40)])
  const order = fill(p)
  const sharp = order.findIndex((o) => o[1] > KEPT)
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
    assert.equal(row.s, 64)
    p.drawn(c)
  }
  assert.equal(row.s, 256)
  assert.equal(row.ready & p.held.get('1/0').faces, p.held.get('1/0').faces)
})

test('every stone in view gets a surface, however many and however large', () => {
  // As on a slope of scree: the number falls with the square of the size.
  const scree = (n) => Array.from({ length: n }, (_, i) => see(i, Math.min(1200, 40 / Math.sqrt((i + 0.5) / n))))
  const large = (n) => Array.from({ length: n }, (_, i) => see(i, 60 + i))
  for (const seen of [scree(150), scree(400), large(1000)]) {
    const p = plan(2, 3, new Map([[1, seen.map(() => cube)]]), () => {})
    p.look(seen)
    fill(p, 5e4)
    const all = [...p.held.values()]
    assert.equal(all.filter((h) => h.shown && !(h.faces & ~h.shown.ready)).length, seen.length)
    assert.ok(all.every((h) => h.shown.s >= Math.min(KEPT, h.wants)))
    assert.equal(all.filter((h) => h.shown.s < h.wants).length, 0)
    apart(p)
    // Nothing is drawn again while nothing moves.
    p.look(seen)
    assert.equal(p.next(), null)
  }
})

test('large stones that come into view never leave others bare', () => {
  const bare = []
  const stones = Array(160).fill(cube)
  const p = plan(2, 3, new Map([[1, stones]]), (h) => !h.shown && bare.push(h.stone))
  const small = stones.slice(10).map((_, i) => see(i + 10, 150))
  p.look(small)
  fill(p)
  p.look([...small, ...Array.from({ length: 10 }, (_, i) => see(i, 1500))])
  fill(p)
  assert.deepEqual(bare, [])
  assert.ok(p.held.get('1/0').shown.s >= 256)
  apart(p)
  // Those out of sight make way for new ones.
  const all = p.texels()
  p.drop(1)
  assert.ok(all < p.texels())
  assert.equal(p.texels(), 6 * 6 * LARGEST * LARGEST)
})

test('a patch that goes while it is drawn is not published', () => {
  const p = plan(1, 2, new Map([[1, [cube]]]), () => {})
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
