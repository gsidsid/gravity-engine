import test from 'node:test'
import assert from 'node:assert/strict'
import { at, child, clamp, root } from './exact.ts'
import { individual } from './genome.ts'
import { grow } from './grow.ts'
import { leafage, needleOf } from './leafage.ts'
import { natives, organs } from './natives.ts'
import { pack } from './pack.ts'

// Construct an ordinary, unabridged plant at a known address. Use its
// actual leaf count to decide when the old packer had to grow it again.
function specimen(name, x, height, room, bare = 0, fullness = 1) {
  const species = natives.findIndex((s) => s.id === name)
  const o = { species, x, z: 12, height, fullness, bare, leaves: room, world: 7,
    fine: room > 10000, id: 3, slot: 1, quads: 1200 }
  const s = natives[species]
  const key = at(child(root(o.world), 71), Math.round(x * 8), Math.round(o.z * 8))
  const g = individual(s, key, x, o.z)
  const needles = s.leaf === organs.needles ? needleOf(s.genome) : 0
  if (needles) {
    g.leaves = 0
    g.crowd *= 1.3
    g.ratio *= 1.12
  }
  g.orders = 3
  g.bloom = 0
  g.reach = s.genome.reach * fullness
  const setting = {
    toLight: [0.12, 0.97, 0.2], light: 0.92, wind: [0.5, 0, 0.2],
    gravity: 9.81, age: clamp(height / g.height_m - 0.3), vigour: 0.8,
  }
  return {
    o,
    raise: (sample, packed = false) => grow(g, key, setting, height, 9, 1, sample,
      packed ? { room, bare, needles: !!needles } : undefined),
    table: (plant) => leafage(plant, height, room, needles, bare),
  }
}

test('a limited crown has the original order, lighting, coverage and piece bounds across worker requests', () => {
  const shares = new Map()
  let saved = 0
  for (const args of [
    ['maple', 40, 13, 1024], ['aspen', 9, 12, 1024, 0.64],
    ['maple', 3, 5, 1024, 0.45, 0.68], ['aspen', 4, 16, 1024, 0.91],
    ['maple', 40, 13, 32768], ['maple', 40, 13, 1024],
  ]) {
    const { o, raise, table } = specimen(...args)
    const kind = o.species + '/' + o.leaves
    const sample = shares.get(kind) ?? 1
    let original = raise(sample)
    const total = original.leaves.length + original.skipped
    const fits = o.leaves / Math.max(1, total)
    if (sample < 1 && fits > 0.95 * sample) original = raise(1)
    shares.set(kind, Math.min(1, 1.5 * fits))
    const limited = raise(sample, true)
    assert.equal(limited.leaves.length + limited.skipped, total)
    if (o.bare) assert.equal(limited.skipped, original.skipped)
    saved += limited.skipped - original.skipped
    const reference = table(original)
    assert.deepEqual(table(limited), reference)
    assert.deepEqual(pack(o).leaves, reference)
  }
  assert.ok(saved > 0, 'A comparison must skip actual leaf construction')
})

test('a failed estimate on a partly bare tree still gives the full seasonal sample', () => {
  const { raise, table } = specimen('maple', 40, 13, 8192, 0.72)
  const original = raise(1)
  const limited = raise(1 / 65536, true)
  assert.ok(original.leaves.length > 8192)
  assert.equal(limited.skipped, 0)
  assert.deepEqual(table(limited), table(original))
})

test('a conifer keeps every shoot chord and its rank, including winter twigs', () => {
  for (const name of ['spruce', 'larch']) {
    const { raise, table } = specimen(name, 40, 13, 8192, name === 'larch' ? 0.82 : 0)
    const original = raise(1)
    const packed = raise(1, true)
    assert.equal(packed.axes.length, original.axes.length)
    let omitted = 0
    for (const [i, axis] of original.axes.entries()) {
      const other = packed.axes[i]
      assert.deepEqual(other.key, axis.key)
      for (const field of ['points', 'radii']) {
        const v = axis[field]
        assert.deepEqual(other[field], axis.order === 3 ? [v[0], v.at(-1)] : v)
      }
      omitted += axis.points.length - other.points.length
    }
    assert.ok(omitted > 0)
    assert.deepEqual(table(packed), table(original))
  }
})

test('a small bark buffer is an exact prefix, with no change to the crown', () => {
  const { o } = specimen('pine', 7, 12, 16384)
  const full = pack(o)
  const small = pack({ ...o, quads: 8 })
  assert.ok(full.quads > small.quads)
  assert.equal(small.quads, 8)
  assert.deepEqual(small.data, full.data.slice(0, small.data.byteLength))
  assert.deepEqual(small.leaves, full.leaves)
})
