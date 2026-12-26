// node --test src/sandbox/light/bvh.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildTree, linkTree, traceTree, transformBounds, triangleBounds } from './bvh.ts'

function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
function soup(n, seed) {
  const r = random(seed),
    p = [],
    idx = []
  for (let i = 0; i < n; i++) {
    const c = [r() * 100, r() * 20, r() * 100]
    for (let j = 0; j < 3; j++) {
      p.push(...c.map((v) => v + (r() - 0.5) * 6))
      idx.push(i * 3 + j)
    }
  }
  return { p, idx }
}
function intersect(p, idx, t, o, d) {
  const v = (i) => [0, 1, 2].map((a) => p[idx[t * 3 + i] * 3 + a])
  const [a, b, c] = [v(0), v(1), v(2)]
  const sub = (x, y) => x.map((q, i) => q - y[i])
  const cross = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]
  const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]
  const e = sub(b, a),
    f = sub(c, a),
    q = cross(d, f),
    det = dot(e, q)
  if (Math.abs(det) < 1e-12) return Infinity
  const s = sub(o, a),
    u = dot(s, q) / det,
    w = cross(s, e),
    k = dot(d, w) / det,
    at = dot(f, w) / det
  return u >= 0 && k >= 0 && u + k <= 1 && at > 0 ? at : Infinity
}

test('finds the same nearest triangle as a brute-force search', () => {
  const { p, idx } = soup(3000, 7)
  const tree = buildTree(triangleBounds(Float32Array.from(p), idx))
  const r = random(99)
  let hits = 0,
    steps = 0
  for (let i = 0; i < 300; i++) {
    const o = [r() * 100, 30, r() * 100],
      d = [r() - 0.5, -r(), r() - 0.5]
    let brute = Infinity
    for (let t = 0; t < 3000; t++) brute = Math.min(brute, intersect(p, idx, t, o, d))
    const found = traceTree(tree, o, d, (first, count, near) => {
      for (let k = first; k < first + count; k++) near = Math.min(near, intersect(p, idx, tree.order[k], o, d))
      return near
    })
    if (brute < Infinity) hits++
    steps += found.steps
    if (brute === Infinity) assert.equal(found.nearest, Infinity)
    else assert.ok(Math.abs(found.nearest - brute) < 1e-6)
  }
  assert.ok(hits > 100)
  assert.ok(steps / 300 < 250, 'visits ' + steps / 300)
})
test('keeps every item once, and leaves stay small', () => {
  const { p, idx } = soup(977, 3)
  const tree = buildTree(triangleBounds(p, idx))
  assert.deepEqual([...tree.order].sort((a, b) => a - b), [...Array(977).keys()])
  let seen = 0
  for (let i = 0; i < tree.count; i++)
    for (const k of [3, 7]) {
      const ref = tree.nodes[i * 16 + k]
      if (ref < 0) {
        const c = (-ref - 1) & 7
        assert.ok(c <= 4)
        seen += c
      } else assert.ok(ref < tree.count)
    }
  assert.equal(seen, 977)
})
test('handles nothing, one item and identical boxes', () => {
  assert.equal(traceTree(buildTree(new Float32Array(0)), [0, 9, 0], [0, -1, 0], () => 1).nearest, Infinity)
  const one = Float32Array.from([-1, -1, -1, 1, 1, 1])
  assert.equal(traceTree(buildTree(one), [0, 9, 0], [0, -1, 0], (_f, c) => (c ? 8 : Infinity)).nearest, 8)
  const same = Float32Array.from({ length: 600 }, (_, i) => (i % 6 < 3 ? -1 : 1))
  let n = 0
  traceTree(buildTree(same), [0, 9, 0], [0, -1, 0], (_f, c) => ((n += c), Infinity))
  assert.equal(n, 100)
})
test('transformed boxes contain the transformed corners', () => {
  const m = [0, 2, 0, 0, -1, 0, 0, 0, 0, 0, 3, 0, 5, 6, 7, 1]
  const out = new Float32Array(6)
  transformBounds([-1, -2, -3], [1, 2, 3], m, 0, out, 0)
  assert.deepEqual([...out], [3, 4, -2, 7, 8, 16])
})

test('GPU nodes retain leaf counts beyond 32 MiB and across row boundaries', () => {
  const texels = new Float32Array(48)
  const tree = buildTree(new Float32Array(12))
  for (const first of [0, 8191, 8192, 2097151, 2097152, 2335072, 16777217]) {
    for (const count of [0, 1, 2, 3, 4]) {
      for (const stride of [3, 4]) {
        tree.nodes[3] = -(5 * 8 + count) - 1
        tree.nodes[7] = -(0 * 8 + count) - 1
        linkTree(tree, texels, 4, first, stride)
        for (const k of [19, 23]) {
          const code = -(texels[k] + 65536 * texels[k + 8]) - 1
          assert.equal(code >> 3, first + (k === 19 ? 5 * stride : 0))
          assert.equal(code & 7, count)
        }
      }
    }
  }
  tree.nodes[3] = 17001
  linkTree(tree, texels, 4, 0, 3)
  assert.equal(texels[19] + 65536 * texels[27], 4 + 4 * 17001)
})
