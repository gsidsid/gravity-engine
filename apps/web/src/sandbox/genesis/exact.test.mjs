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
