import assert from 'node:assert/strict'
import test from 'node:test'
import moon from '../../../worlds/moon.json' with { type: 'json' }
import { moonAt } from '../src/sandbox/aloft/orbit.ts'

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)

test('the Moon goes round once a month and always shows the same side', () => {
  const { radius_m, period_s } = moon.orbit
  const first = moonAt(0, [0, 0, 0])
  for (const share of [0, 0.25, 0.6, 1]) {
    const { way, radius, axes } = moonAt(share * period_s, [0, 0, 0])
    assert.ok(Math.abs(radius - moon.radius_m / radius_m) < 1e-9)
    assert.ok(Math.abs(dot(way, axes[2]) + 1) < 1e-9)
    assert.ok(Math.abs(dot(way, first.way) - Math.cos(2 * Math.PI * share)) < 1e-6)
    // Right-handed, as the maps are.
    const [e, n, o] = axes
    const cross = [n[1] * o[2] - n[2] * o[1], n[2] * o[0] - n[0] * o[2], n[0] * o[1] - n[1] * o[0]]
    assert.ok(Math.abs(dot(cross, e) - 1) < 1e-9)
  }
  // From nearer it is larger.
  const near = moonAt(0, first.way.map((v) => v * 0.5 * radius_m))
  assert.ok(Math.abs(near.radius / first.radius - 2) < 1e-9)
})
