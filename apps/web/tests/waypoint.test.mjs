import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bearingTo, groundArc, groundPoint, landmark, markAt,
} from '../src/sandbox/avionics/waypoint.ts'
import { RADIUS } from '../src/sandbox/simulation/schema.ts'
import { local, mag, scale, spin, sub, unit } from '../src/sandbox/simulation/frames.ts'

const state = (position_m, time_s = 0) => ({ position_m, time_s })
const equator = state([RADIUS + 190, 0, 0])
const east = { attitude_xyzw: [0, 0, Math.SQRT1_2, Math.SQRT1_2] }
const up = { attitude_xyzw: [0, 0, 0, 1] }
const near = (value, target, delta = 1e-6) =>
  assert.ok(Math.abs(value-target) <= delta, value + ' differs from ' + target)

test('Picking uses the visible ground intersection, leaving sky and rear rays unselected', () => {
  const eye = [5*RADIUS, 0, 0]
  const hit = markAt(equator, eye, [0,-4,0])
  assert.deepEqual(hit.fixed, [1,0,0])
  assert.equal(markAt(equator, eye, [0,1,0]), undefined)
  assert.equal(markAt(equator, eye, [1,-1,0]), undefined)
  assert.equal(markAt(equator, eye, [0,0,0]), undefined)
  assert.equal(markAt(equator, eye, [NaN,0,0]), undefined)
  assert.equal(markAt(equator, [1,0,0], [0,-1,0]), undefined)
})

test('An arbitrary screen ray round-trips from the local lens into rotating ground coordinates', () => {
  const known = landmark('Relay', 12.32, -148.501)
  for(const t of [0, 33, 5100, 2*Math.PI/spin + 1800]) {
    const at = state(groundPoint(landmark('Ship',-61,75),t), t)
    const planet = groundPoint(known,t)
    for(const scaleFactor of [1.153, 5, 49]) {
      const eye = scale(groundPoint(landmark('Camera', 6, -136), t),scaleFactor)
      const sight = local(at.position_m).project(unit(sub(planet,eye)))
      const picked = markAt(at, eye, sight)
      near(mag(sub(groundPoint(picked,t),planet)),0,1e-5)
      near(mag(sub(groundPoint(picked,t+8000),groundPoint(known,t+8000))),0,1e-5)
    }
  }
})

test('True bearing, nose-relative arrow and distance use the short path over the ground', () => {
  for(const [lat,lon,bearing,turn] of [[1,0,0,-90],[0,1,90,0],[-1,0,180,90],[0,-1,270,-180]]) {
    const next = bearingTo(equator, east, landmark('Target',lat,lon))
    near(next.distance, RADIUS*Math.PI/180)
    near(next.bearing, bearing)
    near(next.turn, turn)
  }
  const first = landmark('Ship',0,179.9), next = landmark('Target',0,-179.9)
  for(const time of [0,32000,90000]) {
    const result = bearingTo(state(groundPoint(first,time),time), up, next)
    near(result.distance, RADIUS*Math.PI/900)
    near(result.bearing,90)
  }
})

test('Undefined courses and near-vertical attitude never invent a turn cue', () => {
  for (const lon of [0,180]) {
    const mark = landmark('Target',0,lon)
    const result = bearingTo(equator,east,mark)
    near(result.distance, RADIUS*Math.PI*lon/180)
    assert.equal(result.bearing,undefined)
    assert.equal(result.turn,undefined)
    assert.deepEqual(groundArc(equator.position_m,groundPoint(mark,0)),[])
  }
  const vertical = bearingTo(equator,up,landmark('Relay',12,1))
  assert.ok(Number.isFinite(vertical.bearing))
  assert.equal(vertical.turn,undefined)
  const northPole = state([0,0,RADIUS+190])
  near(bearingTo(northPole,east,landmark('Port',0,0)).distance,RADIUS*Math.PI/2)
})

test('The dotted course starts at the sub-ship point and stays on the sphere', () => {
  const destination = groundPoint(landmark('Site',-54,96),0)
  const points = groundArc(equator.position_m,destination)
  near(mag(sub(points[0],[RADIUS,0,0])),0)
  near(mag(sub(points.at(-1),destination)),0)
  let remaining = Infinity
  for(const p of points) {
    near(mag(p), RADIUS)
    const d = mag(sub(p,destination))
    assert.ok(d < remaining)
    remaining = d
  }
})
