import assert from 'node:assert/strict'
import test from 'node:test'
import { bareness, coldSeason, falls } from './fall.ts'
import { natives } from './natives.ts'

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
