import assert from 'node:assert/strict'
import test from 'node:test'
import { globe } from './body.ts'
import { summerOver, sunAt, sunOver } from './sun.ts'

const height = (latitude, time_s) => (Math.asin(sunAt((latitude * Math.PI) / 180, time_s)[1]) * 180) / Math.PI
const winter = globe.year_s / 2

test('the sun of the globe follows latitude and season', () => {
  for (let lat = -90; lat <= 90; lat += 7.5)
    for (const t of [0, 0.2, 0.5, 0.9].map((v) => v * globe.year_s))
      assert.ok(Math.abs(Math.hypot(...sunAt((lat * Math.PI) / 180, t)) - 1) < 1e-9)
  assert.ok(height(50, 0) > height(50, winter) + 15)
  // Half a year later the two halves have changed places, but for the shape of the orbit.
  assert.ok(Math.abs(height(-50, winter) - height(50, 0)) < 1e-3)
  // Midnight sun and polar night.
  assert.ok(height(80, 0) > 5 && height(80, winter) < -5)
  // Wherever there is a day, it has begun.
  for (let lat = -66; lat <= 66; lat += 6) assert.ok(height(lat, 0) > 0, `${lat}`)
  // Morning: in the east, and south of a northern place.
  const [east, , south] = sunAt(0.8, winter)
  assert.ok(east > 0 && south > 0)
})
test('an older world keeps its own sun', () => {
  const sun = sunOver({ theme: 'dune', seed: 1, port: false })
  assert.ok(sun[1] > 0.25 && Math.abs(Math.hypot(...sun) - 1) < 1e-12)
})

test('both halves of the globe have their summer in turn', () => {
  const at = (lat, day) => summerOver({ theme: 'meadow', seed: 1, port: false, globe: true, place: [lat * 1e6, 0], day })
  assert.ok(at(50, 0) > 0.999 && at(-50, 0) < -0.999)
  assert.ok(at(50, 78) < -0.999 && at(-50, 78) > 0.999)
  assert.ok(Math.abs(at(0, 0)) < 1e-9)
  // Near its sun the planet hurries, so autumn comes a day after a quarter of the year.
  assert.ok(at(50, 39.5) > 0.01 && at(50, 40.5) < 0)
  assert.equal(summerOver({ theme: 'meadow', seed: 1, port: false }), 1)
})
