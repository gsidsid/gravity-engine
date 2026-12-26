// node --test src/sandbox/light/coarse.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coarsen } from './coarse.ts'
const sheet = (n) => {
  const position = [], normal = [], index = []
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { position.push((8 * i) / n, 0, (8 * j) / n); normal.push(0, 1, 0) }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1) }
  return { position, normal, index }
}
const area = (s, { index, source }) => {
  let sum = 0
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => source[index[t + k]] * 3)
    sum += Math.abs((s.position[b] - s.position[a]) * (s.position[c + 2] - s.position[a + 2]) - (s.position[c] - s.position[a]) * (s.position[b + 2] - s.position[a + 2])) / 2
  }
  return sum
}
test('a dense sheet keeps its area with far fewer triangles', () => {
  const s = sheet(64), c = coarsen(s.position, s.normal, s.index, 1)
  assert.ok(c.index.length < s.index.length / 20)
  assert.ok(Math.abs(area(s, c) - 64) < 6, String(area(s, c)))
})
test('materials are never merged', () => {
  const s = sheet(16), c = coarsen(s.position, s.normal, s.index, 100, (i) => (s.position[i * 3] < 4 ? 0 : 1))
  assert.equal(c.source.length, 2)
  assert.equal(c.index.length, 0)
})
