import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Motion, bodyLimit } from './motion.ts'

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
