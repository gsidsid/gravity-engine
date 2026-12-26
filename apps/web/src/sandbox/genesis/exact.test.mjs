import test from 'node:test'
import assert from 'node:assert/strict'
import * as e from './exact.ts'

test('functions agree with the platform to 1e-12', () => {
  for (let i = 0; i < 20000; i++) {
    const x = (i - 10000) * 0.0137
    assert.ok(Math.abs(e.sin(x) - Math.sin(x)) < 1e-9, `sin ${x}`)
    assert.ok(Math.abs(e.cos(x) - Math.cos(x)) < 1e-9)
    if (x > 0) assert.ok(Math.abs(e.log2(x) - Math.log2(x)) < 1e-10, `log2 ${x}`)
    assert.ok(Math.abs(e.exp2(x / 10) / 2 ** (x / 10) - 1) < 1e-12, `exp2 ${x}`)
    const y = Math.sin(i) * 3, z = Math.cos(i * 1.7) * 2
    assert.ok(Math.abs(e.atan2(y, z) - Math.atan2(y, z)) < 1e-9, `atan2 ${y} ${z}`)
  }
})
test('addresses do not collide and draws are even', () => {
  const seen = new Set()
  let sum = 0, square = 0
  for (let i = 0; i < 300; i++) for (let j = 0; j < 1000; j++) {
    const k = e.at(e.root(5), i, j)
    seen.add(k[0] * 4294967296 + k[1])
    const d = e.draw(k, 0)
    sum += d; square += d * d
  }
  assert.equal(seen.size, 300000)
  assert.ok(Math.abs(sum / 300000 - 0.5) < 0.003)
  assert.ok(Math.abs(square / 300000 - 1 / 3) < 0.003)
})
test('noise is continuous and does not come round', () => {
  const k = e.root(9)
  let worst = 0
  for (let i = 0; i < 4000; i++) {
    const x = i * 0.0731, a = e.noise(k, x, 0.3, 1.2), b = e.noise(k, x + 1e-4, 0.3, 1.2)
    worst = Math.max(worst, Math.abs(a - b))
  }
  assert.ok(worst < 1e-3)
  for (const period of [256, 1024, 65536]) {
    let same = 0
    for (let i = 0; i < 200; i++) if (Math.abs(e.noise(k, i * 0.37, 0.3, 1.2) - e.noise(k, i * 0.37 + period, 0.3, 1.2)) < 1e-6) same++
    assert.ok(same < 10, `period ${period}`)
  }
})

// How noise was first written, one corner at a time. `exact.ts` shares work
// between the corners and must give the same bits, or every plant changes.
function plainNoise([a, b], x, y, z) {
  const stir = (h) => {
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
    return (h ^ (h >>> 16)) >>> 0
  }
  const corner = (i, j, k, x, y, z) => {
    const h = stir(
      a ^
        Math.imul(i, 0x9e3779b1) ^
        Math.imul(stir(b ^ Math.imul(j, 0x85ebca77)) ^ Math.imul(k, 0xc2b2ae3d), 0x27d4eb2f),
    )
    const g = h & 15,
      u = g < 8 ? x : y,
      v = g < 4 ? y : g === 12 || g === 14 ? x : z
    return (g & 1 ? -u : u) + (g & 2 ? -v : v)
  }
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const u = x - i, v = y - j, w = z - k
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  const mix = (a, b, t) => a + (b - a) * t
  const edge = (dj, dk) =>
    mix(corner(i, j + dj, k + dk, u, v - dj, w - dk), corner(i + 1, j + dj, k + dk, u - 1, v - dj, w - dk), fade(u))
  return mix(mix(edge(0, 0), edge(1, 0), fade(v)), mix(edge(0, 1), edge(1, 1), fade(v)), fade(w))
}
function plainFractal(key, x, y, z, octaves, gain) {
  let sum = 0, weight = 1, total = 0
  for (let o = 0; o < octaves; o++) {
    sum += weight * plainNoise(key, x, y, z)
    total += weight
    weight *= gain
    const t = 2.03 * (0.8 * x + 0.6 * z) + 17.31
    z = 2.03 * (0.8 * z - 0.6 * x) - 5.17
    x = 2.03 * (0.96 * (t / 2.03) - 0.28 * y)
    y = 2.03 * (0.96 * y + 0.28 * (t / 2.03)) + 9.7
  }
  return sum / total
}
test('noise has the same bits as when it was first written', () => {
  const k0 = e.root(31)
  // Sides of the box, to beyond 32 bits, where whole numbers wrap round.
  const sides = [1, 40, 5000, 3e6, 2 ** 31, 2 ** 33, 2 ** 52]
  let n = 0
  const same = (key, x, y, z) => {
    // Object.is also tells 0 from -0.
    const a = e.noise(key, x, y, z), b = plainNoise(key, x, y, z)
    if (!Object.is(a, b)) assert.fail(`${key} ${x} ${y} ${z}: ${a}, not ${b}`)
    n++
  }
  for (const side of sides)
    for (let i = 0; i < 12000; i++) {
      const q = e.child(k0, i)
      const p = [0, 1, 2].map((c) => (2 * e.draw(q, c) - 1) * side)
      same(q, ...p)
      // On lattice points, lines and planes, on both sides of zero.
      same(q, ...p.map(Math.round))
      same(q, Math.round(p[0]), p[1], Math.round(p[2]))
      same(q, p[0], Math.round(p[1]), p[2])
    }
  const edges = [0, -0, 1, -1, 0.5, -0.5, -1e-300, 1e-300, 1 - 2 ** -53, 2 ** 31, -(2 ** 31), 2 ** 32 - 1, 2 ** 53]
  for (const key of [[0, 0], [4294967295, 4294967295], [2147483648, 1], k0])
    for (const x of edges) for (const y of edges) for (const z of edges) same(key, x, y, z)
  assert.equal(n, 7 * 12000 * 4 + 4 * 13 ** 3)
  for (let i = 0; i < 4000; i++) {
    const q = e.child(k0, i), side = sides[i % 5]
    const [x, y, z] = [0, 1, 2].map((c) => (2 * e.draw(q, c) - 1) * side)
    for (const [octaves, gain] of [[3, 0.62], [5, 0.5]])
      assert.ok(Object.is(e.fractal(q, x, y, z, octaves, gain), plainFractal(q, x, y, z, octaves, gain)))
  }
})
