import { turbulentClouds } from '../src/sandbox/sky/turbulence.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { cloudLayer, cloudOrigin, opticalColumn } from '../src/sandbox/sky/column.ts'

function observer(x, z, eyeX, eyeZ) {
  const longitude = Math.atan2(x, 6371000)
  const latitude = Math.atan2(-z, Math.hypot(6371000, x))
  return cloudOrigin(0.5 + longitude / (2 * Math.PI), latitude, -eyeX / 6371000, -eyeZ / 6371000)
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9)
test('cloud origin follows the ground chart across a rebase and a return', () => {
  const a = observer(-1800, 160, 53, -74)
  const b = observer(-1650, 210, -97, -124)
  near(a[0], -1.747)
  near(a[1], 0.086)
  near(a[0], b[0])
  near(a[1], b[1])
  assert.deepEqual(observer(-1800, 160, 53, -74), a)
  const c = observer(-2800, -2750, 0, 0)
  near(c[0], -2.8)
  near(c[1], -2.75)
  assert.ok(cloudOrigin(0.25, Math.PI / 2, 0, 0).every(Number.isFinite))
})

test('finite tangent extinction, with clearer air at height and dimmer direct light in mist', () => {
  const [air, mist, raySun, hazeSun] = opticalColumn(0, 35, 0.3)
  near(air, 8)
  near(mist, 1.24 * (3.912 / 35 - 0.012))
  const zenith = opticalColumn(0, 35, 1)
  assert.ok(zenith[2] < raySun && zenith[3] < hazeSun)
  const tangent = opticalColumn(0, 35, 0)
  assert.ok(tangent[2] > raySun && tangent[3] > hazeSun)
  assert.deepEqual(tangent, opticalColumn(0, 35, -0.273))
  const storm = opticalColumn(0, 0, 0.3)
  assert.ok(storm[1] > mist && storm[3] > hazeSun)
  assert.ok(opticalColumn(0, 0, 0).every(Number.isFinite))
  const high = opticalColumn(8, 35, 0.3)
  near(high[0], air / Math.E)
  assert.ok(high[1] / mist < high[0] / air)
})

test('erosion preserves all published water samples, including after re-creation', () => {
  const size = 24
  const density = Uint8Array.from({ length: size ** 3 }, (_, i) => i % 256)
  const copy = density.slice()
  const packed = turbulentClouds(density, size)
  assert.deepEqual(
    packed.filter((_, i) => !(i % 2)),
    copy,
  )
  assert.deepEqual(density, copy)
  assert.deepEqual(packed, turbulentClouds(copy, size))
  const fine = packed.filter((_, i) => i % 2)
  assert.ok(new Set(fine).size > 100)
  // Interpolated neighbours wrap to the first cell on all three axes.
  for (const step of [1, size, size * size]) {
    let seam = 0,
      inside = 0
    for (let i = 0; i < fine.length; i++)
      if (Math.floor(i / step) % size === size - 1) {
        seam += Math.abs(fine[i] - fine[i - (size - 1) * step])
        inside += Math.abs(fine[i] - fine[i - step])
      }
    assert.ok(seam > 0 && seam < 1.6 * inside)
  }
  assert.throws(() => turbulentClouds(new Uint8Array(8 ** 3 - 1), 8), RangeError)
  assert.throws(() => turbulentClouds(new Uint8Array(7 ** 3), 7), RangeError)
})

test('light on a cloud layer depends on its height and the haze, not on who looks', () => {
  const [base, depth, air, mist] = cloudLayer(1.4, 3.6, 3, 0.45)
  near(base, 1.4)
  near(depth, 2.2)
  const crest = opticalColumn(1.4 + 0.57 * 2.2, 3, 0.45)
  near(air, crest[2])
  near(mist, crest[3])
  assert.ok(mist < opticalColumn(0, 3, 0.45)[3])
  const tangent = cloudLayer(1.4, 3.6, 3, 0)
  assert.ok(tangent.every(Number.isFinite) && tangent[3] > mist)
  assert.deepEqual(cloudLayer(1.4, 3.6, 3, -0.273), tangent)
  // A thunderhead is cut at eight kilometres, and a wisp still has some depth.
  near(cloudLayer(0.8, 14, 3, 0.45)[1], 8)
  near(cloudLayer(2, 2.01, 40, 0.45)[1], 0.3)
})
