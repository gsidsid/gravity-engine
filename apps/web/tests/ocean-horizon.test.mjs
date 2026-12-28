import assert from 'node:assert/strict'
import test from 'node:test'
import { belowCoast } from '../src/sandbox/visibility/coast.ts'

test('every accepted line of sight crosses the deep part of the measured sheet', () => {
  // Check the actual intersections independently of the envelope in belowCoast.
  // Both signs of the chart offset, all azimuths, the smallest supported planet,
  // changing projection, a raised crest and the lowest possible wave chord.
  let state = 937321, accepted = 0
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  for (let n = 0; n < 2500; n++) {
    const radius = n % 2 ? 1e6 : 6371000
    const coast = { x: 18000 * (rand() - .5), z: 18000 * (rand() - .5),
      surface: -1200 - 10600 * rand(), near: .1 + .08 * rand(), ceiling: 2, surveyed: 20484 }
    const eye = { x: 600 * (rand() - .5), y: 50, z: 600 * (rand() - .5) }
    const bottom = 21 + 2400 * rand()
    const side = 512 * 2 ** (n % 6)
    const angle = n * 2.399963, range = 48000 * rand()
    const a = { x: Math.cos(angle) * range, z: Math.sin(angle) * range }
    const b = { x: a.x + side, z: a.z + side, y: coast.surface - 11 }
    const bounds = { boundingBox: { minimumWorld: a, maximumWorld: b } }
    let rect
    if (!belowCoast(bounds, eye, coast, bottom, (...args) => { rect = args; return true })) continue
    accepted++
    const [west, north, east, south, ceiling, surveyed] = rect
    assert.deepEqual([ceiling, surveyed], [2, 20484])
    const fall = (x, z) => (x*x + z*z) / (2 * radius)
    for (const x of [a.x, b.x, a.x + side * rand()]) {
      for (const z of [a.z, b.z, a.z + side * rand()]) {
        for (const [depth, wave] of [[11, -6.2], [bottom + 40.1, 32]]) {
          const y = coast.surface - fall(x, z) - depth
          const height = t => y + t * (eye.y - y) - coast.surface - wave
            + fall(x + t * (eye.x - x), z + t * (eye.z - z))
          let lo = 0, hi = 1
          assert.ok(height(lo) < 0 && height(hi) > 0)
          for (let i = 0; i < 30; i++) {
            const mid = (lo + hi) / 2
            if (height(mid) < 0) lo = mid
            else hi = mid
          }
          const u = x + lo * (eye.x - x), v = z + lo * (eye.z - z)
          assert.ok(Math.hypot(u, v) >= 1200 && Math.hypot(u, v) < 48000)
          assert.ok(u + coast.x > west + 1 && u + coast.x < east - 1)
          assert.ok(v + coast.z > north + 1 && v + coast.z < south - 1)
          const r = Math.hypot(x - eye.x, y - eye.y, z - eye.z)
          const pushed = r * (1 + 6e-6 * Math.max(0, r - 1500))
          assert.ok(coast.near * (1 / r - 1 / pushed) > 8 * 2 ** -24)
        }
      }
    }
  }
  assert.ok(accepted > 1100, String(accepted))
})
