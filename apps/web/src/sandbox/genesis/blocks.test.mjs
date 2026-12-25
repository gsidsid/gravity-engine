import test from 'node:test'
import assert from 'node:assert/strict'
import { block, blockKey, hull } from './blocks.ts'

const ways = Array.from({ length: 200 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 200, a = i * 2.399963, r = Math.sqrt(1 - y * y)
  return [r * Math.cos(a), y, r * Math.sin(a)]
})
const form = (b) => ways.map((d) => hull(b.planes, d, b.worn))
test('a stone is always the same and never leaves its size', () => {
  for (let i = 0; i < 400; i++) {
    const k = blockKey(Math.fround(i * 0.00237), Math.fround(i * 13.7 - 900)), b = block(k, (i % 11) / 10, (i % 7) / 5)
    const f = form(b)
    assert.deepEqual(f, form(block(k, (i % 11) / 10, (i % 7) / 5)))
    for (const r of f) assert.ok(r > 0.1 && r < 2.2, `radius ${r}`)
  }
})
test('no two of 600 stones are alike', () => {
  const all = Array.from({ length: 600 }, (_, i) => form(block(blockKey(Math.fround(i / 600), 5), 0.5, 0.3)))
  let least = Infinity
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
    let d = 0, s = 0
    for (let q = 0; q < 200; q += 2) { d += (all[i][q] - all[j][q]) ** 2; s += (all[i][q] ** 2 + all[j][q] ** 2) / 2 }
    least = Math.min(least, Math.sqrt(d / s))
  }
  console.log('nearest pair differs by', least.toFixed(3))
  assert.ok(least > 0.02)
})
