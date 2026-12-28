import assert from 'node:assert/strict'
import test from 'node:test'
import { child, clamp, mix, root } from './exact.ts'
import { bareGround, block, channels, field, sow, sowFar, survey, texels } from './pasture.ts'
import { canopy, turf } from './sward.ts'

const world = 26, key = child(root(world), 72), grass = turf(key)
function plot(n = 4) {
  const ground = new Float32Array((n + 1) ** 2 * channels)
  for (let i = 0; i < (n + 1) ** 2; i++)
    ground.set([i * 0.09, i % 7 / 600, 1, 0.7, 0.1, 0, 0, 0, 287, 0.9, 0.35,
      0.15 + i / 300, 0.2 - i / 500, 0.11, 0.6], i * channels)
  return ground
}
test('bare charts preserve the full wet-soil picture at every resolution', () => {
  for (let scale = 0; scale < 4; scale++) {
    const n = scale === 3 ? 8 : 4, ground = plot(n)
    assert.ok(bareGround(grass, ground, true))
    const result = survey({ id: 1, world, scale, i: -3, j: 7, n, ground })
    const texel = texels[scale], side = texel * block, x0 = -3 * side, z0 = 7 * side
    const { land } = field(key, ground, x0, z0, side, n)
    const looks = Math.max(1, scale)
    for (let j = 0; j < block; j++) for (let i = 0; i < block; i++) {
      const sum = [0, 0, 0]
      for (let k = 0; k < looks; k++) {
        const x = x0 + (i + (k + 0.5) / looks) * texel, z = z0 + (j + (k * 0.618 + 0.5) % 1) * texel
        const s = land(x, z)
        const soil = s.tone.map(t => t * mix(1, 0.62, clamp(s.moist)))
        const m = canopy(grass, s, soil, x, z)
        assert.equal(m.height, 0)
        assert.equal(m.hides, 0)
        for (let c = 0; c < 3; c++) sum[c] += (m.tone[c] * Math.pow(m.shade[c], 0.55)) / looks
      }
      const offset = 4 * (j * block + i)
      assert.deepEqual(Array.from(result.pixels.subarray(offset, offset + 4)),
        [...sum.map(v => Math.round(255 * Math.sqrt(clamp(v)))), 128])
    }
    assert.ok(result.heights.every(v => Object.is(v, 0)))
  }
})

test('bare blade plots keep the empty rank lists, sight data and identifiers', () => {
  const q = { id: 11, i: 1, j: -1, world, ground: plot() }
  for (const p of [sow({ ...q, level: 0 }), sowFar({ ...q, ring: 0, n: 4, minimum: 0.001 })]) {
    assert.equal(p.id, q.id)
    assert.equal(p.count, 0)
    assert.equal(p.blades.byteLength, 0)
    assert.deepEqual(p.ranks, new Uint32Array(33))
    if (p.sight) assert.deepEqual(p.sight.counts, new Uint32Array(65))
  }
})

test('one fertile corner, intermediate temperatures, moss and leaf litter keep the original path', () => {
  const ground = plot()
  const set = (c, v) => { for (let k = c; k < ground.length; k += channels) ground[k] = v }
  ground[5] = 0.001
  assert.equal(bareGround(grass, ground, true), false)
  ground[5] = 0
  ground[1] = 1
  set(8, 225)
  ground[8] = 375
  assert.equal(bareGround(grass, ground, true), false)
  set(3, 0)
  assert.equal(bareGround(grass, ground, false), true)
  assert.equal(bareGround(grass, ground, true), false)
  ground[1] = NaN
  assert.equal(bareGround(grass, ground, false), false)
})
