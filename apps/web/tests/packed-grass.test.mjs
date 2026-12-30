import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { child, root } from '../src/sandbox/genesis/exact.ts'
import { channels, field, rings, sowFar } from '../src/sandbox/genesis/pasture.ts'
import { grass, turf } from '../src/sandbox/genesis/sward.ts'

const n = 4
// One plot straddles both warm and cool growing conditions.
const ground = new Float32Array((n + 1) ** 2 * channels)
for (let i = 0; i < (n + 1) ** 2; i++) {
  const u = (i % (n + 1)) / n, v = Math.floor(i / (n + 1)) / n
  ground.set([0, .55, 1, .7, .05, 0, 0, 0, 274 + 20 * u, .2, .35, .13, .09, .055, v], i * channels)
}

test('cards omit only unused detail and keep the straw colour on a dead blade', () => {
  const key = child(root(26), 72)
  const { land } = field(key, ground, -2, -2, 4, n)
  const flat = () => 0
  const bed = [turf(key), land, flat, -32, -32, 32, 32, flat]
  let living = 0, fallen = 0
  for (const thin of [{ share: 1, cell: .5, thatch: 0, apart: 4 }, { share: .1, cell: .25, thatch: .2 }]) {
    const cards = grass(...bed, thin, 'card')
    for (const full of grass(...bed, thin)) {
      const { veer, fold, old, ...shape } = full
      assert.ok(Number.isFinite(veer) && Number.isFinite(fold) && old.length === 3)
      const { old: straw, veer: turn, fold: crease, ...packed } = cards.next().value
      assert.equal(turn, undefined)
      assert.equal(crease, undefined)
      assert.deepEqual(packed, shape)
      assert.deepEqual(straw, full.age >= 1 ? old : undefined)
      if (full.age >= 1) fallen++
      else living++
    }
    assert.equal(cards.next().done, true)
  }
  assert.ok(living > 100 && fallen > 10)
})

test('packed fields preserve every byte and sight cutoff with and without a road', () => {
  // Reference packets from the full leaf generator, before specialising cards.
  const m = 8
  const metres = Float32Array.from({ length: (m + 1) ** 2 }, (_, k) => Math.abs(k % (m + 1) - 4) - 1)
  const hash = createHash('sha256')
  for (const ring of rings.keys()) {
    const order = { world: 26, i: -2, j: 3, id: ring, ring, n, ground, minimum: .0047 }
    const open = sowFar(order), road = sowFar({ ...order, room: { m, metres } })
    assert.ok(road.count > 0 && road.count < open.count)
    for (const plot of [open, road]) {
      hash.update(new Uint8Array(plot.blades)).update(plot.ranks).update(plot.sight.counts)
    }
  }
  assert.equal(hash.digest('hex'), '1386744fc91f5092d9e2e703323a9c34823c7bb5a76e23d600c80a3c93748062')
})
