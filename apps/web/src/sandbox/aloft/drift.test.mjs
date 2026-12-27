import test from 'node:test'
import assert from 'node:assert/strict'
import { along, levels, outlines, row, sorted } from './drift.ts'
import rings from '../../../../../worlds/rings.json' with { type: 'json' }

const piece = (far, size, outline) => {
  const at = new Float32Array(row)
  at.set([far, 0, 0, size])
  at[14] = outline
  return at
}

test('every piece is drawn once, with more corners where it looks large', () => {
  const all = [piece(100, 1, 0), piece(100, 5, 0), piece(10, 5, 0), piece(100, 1, 11), piece(0, 1, 3)]
  const lists = sorted(Float32Array.from(all.flatMap(p => [...p])))
  assert.equal(lists.length, outlines * levels)
  const count = (outline, level) => lists[outline * levels + level].length / row
  assert.deepEqual([0, 1, 2].map(l => count(0, l)), [1, 1, 1])
  assert.equal(count(11, 0), 1)
  assert.equal(count(3, 2), 1)
  assert.equal(lists.reduce((sum, l) => sum + l.length, 0), all.length * row)
})

test('a place in the ring goes round the planet and keeps its height', () => {
  const from = [rings.start_m, 0, 65]
  const round = 2 * Math.PI * Math.sqrt(rings.start_m ** 3 / rings.mu_m3_s2)
  const quarter = along(from, round / 4)
  assert.ok(Math.abs(quarter.at[0]) < 1 && Math.abs(quarter.at[1] - rings.start_m) < 1)
  assert.equal(quarter.at[2], 65)
  const back = along(from, round).at
  assert.ok(Math.hypot(...back.map((v, i) => v - from[i])) < 1)
})
