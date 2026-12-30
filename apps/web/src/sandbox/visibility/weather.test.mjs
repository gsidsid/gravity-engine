import assert from 'node:assert/strict'
import test from 'node:test'
import { obscured, weatherHorizon } from './weather.ts'

test('dense air never trims the high tracking overview, clean sky or a disabled atmosphere', () => {
  const air = { haze: [1, 1, .15, 0], overview: 0 }
  assert.equal(weatherHorizon(undefined, 0), undefined)
  assert.equal(weatherHorizon({ ...air, overview: .00001 }, 0), undefined)
  for (const sight of [0, 1, 50, NaN])
    assert.equal(weatherHorizon({ ...air, haze: [1, 0, sight, 0] }, 0), undefined)
  assert.equal(weatherHorizon({ ...air, haze: [0, 1, .15, 0] }, 0), undefined)
  const near = weatherHorizon(air, 0)
  assert.equal(obscured(near, 0, -4, 400, 1, 1, 1), true)
  assert.equal(obscured(near, 0, -4, 400, 1, 1, 60), false)
  assert.equal(obscured(near, 0, 2, 400, 1, 1, 1), false)
  const high = weatherHorizon(air, 3000)
  assert.ok(high.above === Infinity)
  assert.equal(obscured(high, 0, 800, 30000, 1, 1, 1), false, 'never trim the visible sky')
})

test('every view rejected by the bound has less than a thousandth of direct light left', () => {
  let cut = 0, seen = 0
  for (const km of [.1, .15, .35, .6, .92]) for (const eye of [-240, 0, 850, 1540, 3700, 9100]) {
    const horizon = weatherHorizon({ overview: 0, haze: [1, 0, km, 0] }, eye)
    for (let pitch = -90; pitch <= 90; pitch += 3) for (let d = 80; d < 65000; d *= 1.16) {
      const dy = d * Math.sin(pitch * Math.PI / 180)
      if (!obscured(horizon, Math.sqrt(Math.max(0, d*d - dy*dy)), dy, 0, 0, 0, 0)) { seen++; continue }
      cut++
      // Reconstruct the actual exponential column between camera and pixel.
      const a = .00074 * Math.max(0, eye), b = .00074 * Math.max(0, eye + dy)
      const air = Math.abs(a-b) < .01 ? Math.exp(-.5 * (a+b)) : (Math.exp(-a)-Math.exp(-b)) / (b-a)
      assert.ok(Math.exp(-3.9 / km * d * .001 * air) < .001)
    }
  }
  assert.ok(cut > 10000 && seen > 10000)
})
