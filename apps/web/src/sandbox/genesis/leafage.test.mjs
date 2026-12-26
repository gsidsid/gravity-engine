import test from 'node:test'
import assert from 'node:assert/strict'
import { box, corners, entry, piece, unfold } from './leafage.ts'
import { natives } from './natives.ts'
import { pack } from './pack.ts'
import { shows, stride } from './quads.ts'

const kind = (id) => natives.findIndex((n) => n.id === id)
const tree = (id, x = 40, room = 32768) =>
  pack({
    id: 1,
    species: kind(id),
    x,
    z: 12,
    height: 13,
    fullness: 1,
    fine: room > 10000,
    slot: 0,
    quads: 6144,
    world: 7,
    leaves: room,
  })
const plant = (...o) => tree(...o).leaves
const at = (table, n) => {
  const [a, b] = [table[n * 4], table[n * 4 + 1]]
  const span = (v, low, high) => low + ((high - low) * v) / 65535
  return [
    span(a & 65535, -box.side, box.side),
    span(b & 65535, box.low, box.high),
    span(a >>> 16, -box.side, box.side),
  ]
}
const kinds = (l) => Array.from({ length: l.count }, (_, n) => (l.table[n * 4 + 3] >>> 14) & 3)

test('the same tree has the same leaves, and its neighbour has others', () => {
  assert.deepEqual(plant('maple'), plant('maple'))
  assert.notDeepEqual(plant('maple').table, plant('maple', 48).table)
})

test('broad trees have leaves and twigs, conifers have shoots', () => {
  const maple = kinds(plant('maple')),
    spruce = kinds(plant('spruce'))
  assert.ok(maple.filter((k) => k === entry.leaf).length > 8000)
  assert.ok(maple.includes(entry.stick) && !maple.includes(entry.shoot))
  assert.ok(spruce.every((k) => k === entry.shoot))
})

test('each piece lies inside the ball that says if it is in view', () => {
  for (const [id, room] of [
    ['maple', 32768],
    ['spruce', 32768],
    ['oak', 8192],
  ]) {
    const l = plant(id, 40, room)
    assert.equal(l.bounds.length, 4 * Math.ceil(l.count / piece))
    for (let n = 0; n < l.count; n++) {
      const [x, y, z] = at(l.table, n),
        b = l.bounds.subarray(Math.floor(n / piece) * 4)
      // The ball holds the middles of the leaves, the table where they start.
      assert.ok(Math.hypot(x - b[0], y - b[1], z - b[2]) < b[3] + 0.06, `${id} ${n}`)
    }
  }
})

test('the first block is a fair sample of the crown', () => {
  const l = plant('maple'),
    block = corners(32768) * piece
  const mean = (from, to) => {
    let y = 0
    for (let n = from; n < to; n++) y += at(l.table, n)[1]
    return y / (to - from)
  }
  assert.ok(l.count > 3 * block)
  assert.ok(Math.abs(mean(0, block) - mean(0, l.count)) < 0.02)
})

test('the inside of a crown is darker than its rim', () => {
  // One tree may be open on one side, so several of them count together.
  const inner = [0, 0],
    rim = [0, 0]
  for (const x of [40, 57, 74, 91, 108]) {
    const l = plant('maple', x)
    // Leaves in deep shade have fallen, twigs are everywhere.
    const twigs = kinds(l).flatMap((k, n) => (k === entry.stick ? [[at(l.table, n), (l.table[n * 4 + 2] >>> 20) & 63]] : []))
    const middle = [0, 1, 2].map((k) => twigs.reduce((sum, [p]) => sum + p[k], 0) / twigs.length)
    const ranked = twigs.map(([p, light]) => [Math.hypot(...p.map((v, k) => v - middle[k])), light]).sort((a, b) => a[0] - b[0])
    const part = ranked.length >> 2
    for (const [, light] of ranked.slice(0, part)) ((inner[0] += light), inner[1]++)
    for (const [, light] of ranked.slice(-part)) ((rim[0] += light), rim[1]++)
  }
  assert.ok(inner[0] / inner[1] < 0.8 * (rim[0] / rim[1]), `${inner} ${rim}`)
})

test('ways survive the folding', () => {
  for (const [u, v] of [
    [0.2, 0.3],
    [0.9, 0.8],
    [-0.7, 0.6],
  ])
    assert.ok(Math.abs(Math.hypot(...unfold(u, v)) - 1) < 1e-9)
})

test('trees grown before it do not change a tree', () => {
  // The worker learns from each how many leaves of the next it can use.
  const first = plant('aspen', 40, 8192)
  for (const x of [48, 56, 64]) plant('aspen', x, 8192)
  assert.deepEqual(plant('aspen', 40, 8192), first)
})

test('climbers and ropes hang in trees of warm wet woods', () => {
  for (const id of ['kapok', 'mangrove'])
    for (const room of [32768, 8192]) {
      const { data, quads } = tree(id, 40, room),
        parts = new Uint8Array(data)
      let fans = 0
      for (let n = 0; n < quads; n++) if (parts[n * 4 * stride + 12] % 32 === shows.fan) fans++
      assert.ok(fans > 10, `${id} ${room} ${fans}`)
    }
})
