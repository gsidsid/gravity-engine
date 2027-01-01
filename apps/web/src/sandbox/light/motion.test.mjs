import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Motion, bodyLimit } from './motion.ts'
import { fall } from '../land/curve.ts'

const close = (a, b) => assert.ok(Vector3.Distance(a, b) < 1e-4, `${a} is not ${b}`)
const at = (packed, frame, p) => Vector3.TransformCoordinates(p, Matrix.FromArray(packed, (frame - 2) * 16))

test('a point on a moving body is traced back to where it was', () => {
  const motion = new Motion(), frame = motion.claim(), screen = Matrix.Identity()
  const before = Matrix.RotationY(0.3).multiply(Matrix.Translation(4, 0, 1)),
    now = Matrix.RotationY(0.5).multiply(Matrix.Translation(6, 1, 1)), local = new Vector3(1, 2, 3)
  motion.move(frame, before)
  let packed = motion.advance(screen)
  close(at(packed, frame, Vector3.TransformCoordinates(local, before)), Vector3.TransformCoordinates(local, before))
  motion.move(frame, now)
  packed = motion.advance(screen)
  close(at(packed, frame, Vector3.TransformCoordinates(local, now)), Vector3.TransformCoordinates(local, before))
})

test('a new body does not inherit the place of the one before it', () => {
  const motion = new Motion(), frame = motion.claim()
  motion.move(frame, Matrix.Translation(100, 0, 0)); motion.advance(Matrix.Identity()); motion.release(frame)
  assert.equal(motion.claim(), frame)
  motion.move(frame, Matrix.Translation(-5, 0, 0))
  const p = new Vector3(-5, 1, 0)
  close(at(motion.advance(Matrix.Identity()), frame, p), p)
})

test('places run out quietly', () => {
  const motion = new Motion()
  const frames = Array.from({ length: bodyLimit + 2 }, () => motion.claim())
  assert.equal(frames[0], 2); assert.equal(frames[bodyLimit - 1], 30); assert.equal(frames.at(-1), 0)
  motion.release(0); motion.move(0, Matrix.Identity())
})

test('the trackside body turns with the site and releases its slot on a cut or a missing port', () => {
  const motion = new Motion(), route = {}, sheet = Matrix.Identity(), local = new Vector3(1, 2, .25)
  const placement = (angle, x, z) => Matrix.RotationY(angle).multiply(Matrix.Translation(x, 5, z))
  const project = (body, site) => {
    const world = body.multiply(site), { x, y, z } = world.getTranslation()
    world.setTranslationFromFloats(x, y - fall(Math.hypot(x, z)), z)
    return Vector3.TransformCoordinates(local, world)
  }
  const a = placement(.25, 812, 35), b = placement(.48, 813, 33)
  const old = Matrix.Translation(11, 4, 7), site = Matrix.Translation(17, 4, 10)
  motion.follow(route, a.m)
  motion.advance(sheet, old)
  assert.deepEqual(motion.road.asArray(), [812, 5, 35, 2])
  motion.follow(route, b.m)
  const packed = motion.advance(sheet, site)
  const here = project(b, site)
  close(at(packed, 2, here), project(a, old))
  motion.follow({}, b.m)
  close(at(motion.advance(sheet, site), 2, here), here)
  motion.advance(sheet)
  assert.equal(motion.road.w, 0)
  assert.equal(motion.claim(), 2)
  for (let i = 1; i < bodyLimit; i++) motion.claim()
  motion.follow(route, a.m)
  assert.equal(motion.road.w, 0)
  motion.release(7)
  motion.follow(route, b.m)
  assert.equal(motion.road.w, 7)
  motion.leave()
  assert.equal(motion.claim(), 7)
})
