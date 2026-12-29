import assert from 'node:assert/strict'
import test from 'node:test'
import { flightArc } from '../src/sandbox/land/route.ts'
import { flightPressure } from '../src/sandbox/land/pressure.ts'

const speed = 2140
const east = { x: speed, y: 0, z: 0 }
const velocity = a => ({ x: speed * Math.cos(a), y: 0, z: speed * Math.sin(a) })

// Pitch above the horizon to isolate the flight corridor from lens votes.
function requests(eye, course, turn) {
  const families = new Map()
  flightPressure(eye, course, {x:0,y:1,z:0}, {four:512, two:256}, turn, 0, () => 0,
    (level, x, z, rank) => families.set([level, x, z].join('/'), rank))
  return families
}

test('a steady tight bank retains the outside 8 m family on either turn', () => {
  for (const sign of [-1, 1]) {
    const arc = flightArc()
    let angle = 0, crossing
    for (let i = 0; i < 60; i++) {
      const dt = i % 2 ? 1 / 60 : .05
      const next = angle + sign * .64 * dt
      crossing = arc.follow(velocity(angle), velocity(next), dt * speed)
      if (i > 15) assert(sign * arc.sweep > 0 && sign * arc.sweep <= .5)
      angle = next
    }
    assert(Math.abs(arc.rate) > .5)
    assert.equal(crossing, false, 'the long intercept still rejects a tight bank')
    const eye = {x:0, y:810, z:-sign * 180}
    const next = sign > 0 ? '1/1/0' : '1/1/-1'
    assert(!requests(eye, east, 0).has(next))
    assert(requests(eye, east, arc.sweep).has(next))
    arc.follow(velocity(angle), velocity(angle - sign * .16), speed / 30)
    assert(arc.sweep * sign <= 0, 'a sudden input cannot continue the old turn')
  }
})

test('no extrapolation from a single jolt, teleport, reversal or stop', () => {
  const arc = flightArc()
  assert.equal(arc.follow(east, velocity(.15), speed / 30), false)
  assert.equal(arc.sweep, 0)
  for (const [next, distance] of [[east, 0], [east, speed], [velocity(Math.PI), 80], [{x:0,z:0}, 80]]) {
    assert.equal(arc.follow(east, next, distance), false)
    assert.equal(arc.sweep, 0)
  }
  assert(arc.follow(east, velocity(.025), speed / 12))
  assert.equal(arc.sweep, arc.rate)
})

test('a 4 m crossing at a 64 m boundary gets shoulder support before looking back', () => {
  for (const sign of [-1, 1]) {
    const eye = {x:-sign * 664, y:375, z:1400}
    const course = { ...east, x: sign * speed }
    const direct = sign > 0 ? '3/0/0' : '3/-1/0'
    const neighbour = sign > 0 ? '3/-1/0' : '3/0/0'
    const near = requests(eye, course, .3)
    assert(near.get(direct) < near.get(neighbour), 'direct first, then its side')
    assert(!requests(eye, course, 0).has(neighbour))
    assert(!requests({...eye, y:900}, course, .3).has(neighbour))
    assert(!requests({...eye, x:0}, course, .3).has(neighbour))
    assert.equal(requests(eye, {...course, x:sign * 535}, 0).size, 0)
  }
})
