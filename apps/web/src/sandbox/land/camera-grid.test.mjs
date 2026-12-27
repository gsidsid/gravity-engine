import assert from 'node:assert/strict'
import test from 'node:test'
import { flightArc } from './route.ts'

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
