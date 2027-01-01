import assert from 'node:assert/strict'
import test from 'node:test'
import { carryPool, poolFrame } from '../src/sandbox/land/poolFrame.ts'
import { globe, goTo } from '../src/sandbox/simulation/body.ts'
import { directionOn, offsetOn } from '../src/sandbox/simulation/stations.ts'

// Evaluate UVs independently of the handoff. Compare the wrapped error
// in metres, including the WGSL float path at a remote harbour station.
function sample(frame, [east, south], t, f = Number) {
  const [a, b] = frame.axis.map(f)
  const dx = f(f(east) - f(frame.origin[0])),
    dz = f(f(south) - f(frame.origin[1]))
  const x = f(f(a * dx) + f(b * dz)),
    z = f(f(a * dz) - f(b * dx))
  const at = (p, period, speed, offset) => {
    const phase = f(f(f(t / 2048) * speed) - f(offset))
    return f(f(p * f(1 / period)) - f(phase - Math.floor(phase)))
  }
  return [
    at(x, 319, 14, frame.swell[0]),
    at(z, 675, 1, frame.swell[1]),
    at(f(f(f(0.84) * x) - f(f(0.54) * z)), 68, 31, frame.chop[0]),
    at(f(f(f(0.54) * x) + f(f(0.84) * z)), 146, 1, frame.chop[1]),
    at(x, 14, 72, frame.grain[0]),
    at(z, 33, 2, frame.grain[1]),
  ]
}
function difference(a, b) {
  const periods = [319, 675, 68, 146, 14, 33]
  return Math.max(...a.map((x, i) => Math.abs(x - b[i] - Math.round(x - b[i])) * periods[i]))
}

test('wave phases follow the same physical point over a high-latitude lake, the date line, pole and harbour', (t) => {
  goTo({ globe: true })
  t.after(() => goTo())
  for (const [start, end, xy] of [
    [
      [52068900, -17662900],
      [52200000, -16700000],
      [8417.241, -1741.548],
    ],
    [
      [0, 179820000],
      [0, -179520000],
      [12345.123, 785.55],
    ],
    [
      [89500000, 0],
      [89500000, 180000000],
      [18.342, -8872.61],
    ],
    [
      [0, 0],
      [0, 7210000],
      [126000.347, 547.76],
    ],
  ]) {
    const project = (p) => offsetOn(end, { position_m: directionOn(start, ...p), time_s: 0 })
    const here = project(xy)
    const old = poolFrame([5, -7]),
      next = carryPool(old, start, end, xy, here)
    for (const time of [0, 73.4, 2047.998]) {
      const error = difference(sample(old, xy, time), sample(next, here, time))
      const fp32 = difference(sample(old, xy, time, Math.fround), sample(next, here, time, Math.fround))
      assert.ok(error < 1e-8, 'anchor error in metres ' + error)
      assert.ok(fp32 < 0.035, 'GPU coordinate error in metres ' + fp32)
    }
    if (Math.hypot(...xy) < 20000) {
      // An origin correction without the bearing rotation fails at the pole.
      for (const [x, z] of [
        [57, -22],
        [-19, 43],
      ]) {
        const p = [xy[0] + x, xy[1] + z]
        const error = difference(sample(old, p, 0), sample(next, project(p), 0))
        assert.ok(error < 0.016, 'neighbouring crest jumped ' + error + ' m')
      }
    }
    const back = carryPool(next, end, start, here, xy)
    assert.ok(Math.hypot(...back.axis.map((v, i) => v - old.axis[i])) < 1e-12)
    assert.ok(difference(sample(old, xy, 37), sample(back, xy, 37)) < 1e-8)
  }
})

test('long trips retain bounded phases and inaccessible charts cannot contaminate a fresh landing', () => {
  const frame = poolFrame([0, 0])
  assert.deepEqual(frame.axis, [1, 0])
  assert.equal(carryPool(frame, [0, 0], [0, 180000000], [Infinity, Infinity], [0, 0]), undefined)
  const step = Math.tan(Math.PI / 360) * globe.radius_m
  const longitude = (i) => (((i + 360) % 720) - 360) * 500000
  let waves = frame
  for (let i = 0; i < 7200; i++) {
    waves = carryPool(waves, [0, longitude(i)], [0, longitude(i + 1)], [step, 0], [0, 0])
    for (const band of [waves.swell, waves.chop, waves.grain]) assert.ok(band.every((x) => x >= 0 && x < 1))
  }
  assert.ok(difference(sample(waves, [0, 0], 0), sample(frame, [7200 * step, 0], 0)) < 1e-7)
})
