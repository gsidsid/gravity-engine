import test from 'node:test'
import assert from 'node:assert/strict'
import { inverseTransform, packWaves, swellCount, tileSize } from './waves.ts'
import { createCascade, packPatches, patches } from './cascades.ts'
import { seas } from './liquids.ts'

test('wave phase survives rebasing and dropped harmonics', () => {
  const frame = {
    time: 38779.3,
    offset: [573918, -258486],
    waves: [
      [0.8, 0.6, 0.82, 58, 0.55],
      [-0.28, 0.96, 0.46, 33, 1.2],
      [0.6, 0.8, 0.26, 17, 2],
      [1, 0, 0.09, 6, 4.2],
    ],
  }
  const out = Array(swellCount * 4).fill(99)
  const y = packWaves(out, frame)
  for (const [east, south] of [
    [0, 0],
    [38.7, -15.3],
    [-80, -40],
  ]) {
    const expected = frame.waves.reduce((total, [e, s, a, l, p]) => {
      const k = (2 * Math.PI) / l
      return (
        total +
        a *
          Math.sin(
            k * (e * (east + frame.offset[0]) + s * (south + frame.offset[1])) -
              Math.sqrt(9.81 * k) * frame.time +
              p,
          )
      )
    }, 0)
    const got = frame.waves.reduce(
      (total, _, i) =>
        total +
        out[4 * i + 2] * Math.sin(east * out[4 * i] + south * out[4 * i + 1] + out[4 * i + 3]),
      0,
    )
    assert.ok(Math.abs(expected - got) < 1e-8)
    if (east === 0) assert.ok(Math.abs(expected - y) < 1e-8)
  }
  assert.ok(out.slice(16).every((value) => value === 0))
})
test('inverse FFT reconstructs a complex sinusoid in both dimensions', () => {
  const n = tileSize
  const re = new Float32Array(n * n),
    im = re.slice()
  re[3 * n + 7] = 1
  inverseTransform()(re, im)
  for (let j = 0; j < n * n; j++) {
    const phase = (2 * Math.PI * (Math.floor(j / n) * 3 + (j % n) * 7)) / n
    assert.ok(Math.abs(re[j] - Math.cos(phase)) < 2e-6 && Math.abs(im[j] - Math.sin(phase)) < 2e-6)
  }
})
test('surface spectrum is repeatable with absolute time, directional and responsive to wind', () => {
  for (const [i, patch] of patches.entries()) {
    const spectrum = createCascade(seas.ocean, i)
    const at = (time, u, v) => {
      spectrum.reset()
      spectrum.step(time, u, v)
      return spectrum.pixels.slice()
    }
    const sea = at(42, 9, 2)
    assert.notDeepEqual(sea, at(42.1, 9, 2))
    assert.notDeepEqual(sea, at(42, -9, -2))
    // Slopes remain resolved even where the shortest crests have little
    // height. Their RMS must increase with wind in all three patches.
    const rms = data => Math.sqrt(data.reduce((s, v, k) =>
      s + (k % 4 < 2 ? (v - 128) ** 2 : 0), 0) / tileSize ** 2)
    assert.ok(rms(sea) > rms(at(42, 0, 0)) * 2, patch.metres + ' m')
    assert.deepEqual(sea, at(42, 9, 2))
  }
})

test('all sixteen swells are included at the contact point', () => {
  const frame = {
    time: 286.781,
    offset: [-4512, 6927],
    waves: Array.from({ length: 16 }, (_, i) => [
      Math.cos(i),
      Math.sin(i),
      0.21 - i * 0.01,
      3.7 + 4.1 * i,
      1.7 * i,
    ]),
  }
  const out = []
  const actual = packWaves(out, frame)
  assert.equal(out.length, 64)
  const expected = frame.waves.reduce((sum, [e, s, a, l, p]) => {
    const k = (2 * Math.PI) / l
    return (
      sum +
      a *
        Math.sin(
          k * (e * frame.offset[0] + s * frame.offset[1]) - Math.sqrt(9.81 * k) * frame.time + p,
        )
    )
  }, 0)
  assert.ok(Math.abs(actual - expected) < 1e-10)
})

test('spectral patch identities follow world position across camera cuts and cell boundaries', () => {
  const sample = (x, z, offset) => {
    const out = []
    packPatches(out, offset)
    return patches.flatMap(({ metres }, i) => {
      const west = (x - offset[0]) / metres,
        south = (z - offset[1]) / metres
      return [
        west - south / Math.sqrt(3) + out[i * 4] + out[i * 4 + 2],
        (2 * south) / Math.sqrt(3) + out[i * 4 + 1] + out[i * 4 + 3],
      ]
    })
  }
  const x = -413582.5,
    z = 510214.2
  const a = sample(x, z, [x - 8, z + 241])
  const b = sample(x, z, [0, 0])
  for (let i = 0; i < a.length; i++) {
    const diff = (a[i] - b[i]) / 4093
    assert.ok(Math.abs(diff - Math.round(diff)) < 1e-10)
  }
})
