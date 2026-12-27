import assert from 'node:assert/strict'
import test from 'node:test'
import { flightArc } from './route.ts'

test('the descent estimate follows a tightening bank and clears on a jump', () => {
  const path = flightArc()
  const step = y => ({ x: 490, y, z: 0 })
  for (let i = 0; i < 48; i++)
    path.follow(step(-4 * i), step(-4 * (i + 1)), 24.5)
  assert.ok(path.drop > 79 && path.drop <= 80)
  path.follow(step(-192), step(-44), 24.5)
  assert.equal(path.drop, 0)
  path.follow(step(-44), step(-1400), 24.5)
  assert.ok(path.drop > 0 && path.drop <= 245)
  path.follow(step(-1400), step(-1510), 12000)
  assert.equal(path.drop, 0)
})

for (const sign of [1, -1]) {
  test('a 535 m/s bank forecasts the next 256 m family on the ' + (sign > 0 ? 'right' : 'left'), () => {
    // Near the forest crest the eye flies nearly parallel to the edge.
    // The tangent misses this crossing until less than half a second out.
    const path = flightArc(), speed = 535, rate = .17
    const heading = t => ({ x: speed * Math.cos(t * rate), z: sign * speed * Math.sin(t * rate) })
    let seconds = -2
    for (let i = 0; i < 60; i++) {
      const dt = i % 2 ? .05 : 1/60
      path.follow(heading(seconds), heading(seconds + dt), dt * speed)
      seconds += dt
    }
    const north = sign > 0 ? 45 : -301
    const eta = path.entry(490, north, 746, north + 256, 2)
    const expected = Math.acos(1 - 45 * rate / speed) / rate
    assert.ok(Math.abs(eta - expected) < .02, 'predicted ' + eta + ', expected ' + expected)
    assert.equal(path.entry(490, north, 746, north + 256, .9), Infinity)
    assert.equal(path.entry(490, -north-256, 746, -north, 2), Infinity)
    assert.equal(path.follow(heading(0), {x:-speed,z:0}, speed/30), false)
    assert.equal(path.follow(heading(0), heading(0), 0), false)
    assert.equal(path.follow(heading(0), heading(.1), 12000), false)
  })
}
