import assert from 'node:assert/strict'
import test from 'node:test'
import { patches } from '../src/sandbox/ocean/cascades.ts'
import { inverseTransform, tileSize as n } from '../src/sandbox/ocean/waves.ts'

// Independent reference. Split each line into even and odd harmonics,
// using a separate Float32 workspace for the intermediate complex values.
function reference(re, im, limit) {
  const out = new Float32Array(2 * n)
  function split(from, stride, to, count) {
    if (count === 1) {
      out[to] = re[from]
      out[to + 1] = im[from]
      return
    }
    split(from, 2 * stride, to, count / 2)
    split(from + stride, 2 * stride, to + count, count / 2)
    for (let j = 0; j < count / 2; j++) {
      const a = to + 2 * j, b = a + count
      const angle = (2 * Math.PI * j) / count
      const c = Math.fround(Math.cos(angle)), s = Math.fround(Math.sin(angle))
      const x = c * out[b] - s * out[b + 1], y = s * out[b] + c * out[b + 1]
      out[b] = out[a] - x
      out[b + 1] = out[a + 1] - y
      out[a] += x
      out[a + 1] += y
    }
  }
  function line(start, stride) {
    split(start, stride, 0, n)
    for (let i = 0; i < n; i++) {
      re[start + stride * i] = out[2 * i]
      im[start + stride * i] = out[2 * i + 1]
    }
  }
  for (let i = 0; i < n; i++) if (Math.min(i, n - i) <= limit) line(i * n, 1)
  for (let i = 0; i < n; i++) line(i, n)
}

test('both wave fields match the scalar transform bit for bit at each spectral cutoff', () => {
  const limits = patches.map(({ to, metres }) => Math.floor((to * metres) / (2 * Math.PI)))
  for (const limit of [0, ...limits, n / 2]) {
    const run = inverseTransform(limit)
    for (const zero of [false, true]) {
      const re = new Float32Array(n * n), im = re.slice()
      for (let i = 0; i < n * n; i++) {
        const row = Math.floor(i / n)
        if (Math.min(row, n - row) > limit) continue
        re[i] = zero ? (i % 3 ? -0 : 0) : Math.cos(i * .241) * (i % 17)
        im[i] = zero ? (i % 5 ? 0 : -0) : Math.sin(i * .19) * (i % 11)
      }
      const x = re.slice(), y = im.slice()
      reference(x, y, limit)
      run(re, im)
      for (const [field, actual, expected] of [['real', re, x], ['imaginary', im, y]]) {
        const words = new Uint32Array(expected.buffer)
        const mismatch = new Uint32Array(actual.buffer).findIndex((word, i) => word !== words[i])
        assert.equal(mismatch, -1, field + ' limit ' + limit + ' first mismatch at ' + mismatch)
      }
    }
  }
})
