import assert from 'node:assert/strict'
import test from 'node:test'
import { bareness, coldSeason, falls } from './fall.ts'
import { natives } from './natives.ts'
import { pack } from './pack.ts'

const kind = (id) => falls[natives.findIndex((s) => s.id === id)]

test('broad leaves of cold country fall, needles and warm country keep theirs', () => {
  for (const id of ['larch', 'aspen', 'maple', 'oak', 'birch', 'willow', 'alder']) assert.equal(kind(id), true, id)
  for (const id of ['spruce', 'fir', 'pine', 'kapok']) assert.equal(kind(id), false, id)
  natives.forEach((s, i) => assert.ok(s.tree || !falls[i], s.id))
})

test('leaves turn as it gets cold after a warmer summer, not where summers are cool', () => {
  assert.equal(coldSeason(290, 280, 1), 0)
  assert.equal(coldSeason(290, 280, -1), 1)
  const half = coldSeason(290, 280, -0.2)
  assert.ok(half > 0.1 && half < 0.9, String(half))
  assert.equal(coldSeason(276, 275.5, 1), 0)
  assert.equal(coldSeason(300, 297, -1), 0)
})

test('neighbours drop their leaves one after another, and all are nearly bare in the end', () => {
  const mid = Array.from({ length: 50 }, (_, i) => bareness(0.6, i / 50))
  assert.ok(Math.max(...mid) - Math.min(...mid) > 0.3)
  for (let i = 0; i < 50; i++) {
    assert.equal(bareness(0, i / 50), 0)
    assert.ok(bareness(1, i / 50) > 0.9)
  }
})

test('a bare tree has given its room to twigs, and a larch keeps the twigs of its needles', () => {
  const sticks = (species, bare) => {
    const { leaves } = pack({ id: 1, species, x: 20, z: 16, height: 14, fullness: 1, fine: false, slot: 0, quads: 1200, world: 4101, leaves: 4096, bare })
    let n = 0
    for (let i = 0; i < leaves.count; i++) if (((leaves.table[i * 4 + 3] >>> 14) & 3) === 1) n++
    return n / leaves.count
  }
  for (const id of ['maple', 'larch']) {
    const k = natives.findIndex((s) => s.id === id)
    assert.ok(sticks(k, 0) < 0.2 && sticks(k, 0.97) > 0.8, `${id} ${sticks(k, 0)} ${sticks(k, 0.97)}`)
  }
})
