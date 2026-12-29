import test from 'node:test'
import assert from 'node:assert/strict'
import { grassOrbit } from '../src/sandbox/renderer/grassOrbit.ts'

const eye = {x:47.17, y:17.87, z:-12.64}
const flat = () => -6.17

test('A resting exterior orbit prepares the low end of the actual camera arc', () => {
  const orbit = grassOrbit()
  const read = () => orbit(eye.x+614, eye.y, eye.z-1031, eye, 25, flat)
  for (let i=0; i<9; i++) assert.equal(read(), undefined)
  const low = read()
  assert.ok(low)
  assert.ok(Math.abs(low.x - 614 - 50.23) < .03)
  assert.ok(Math.abs(low.z + 1031 + 13.46) < .03)
  assert.equal(low.y, 0)
  assert.equal(orbit(eye.x+614, eye.y, eye.z-1031, eye, 25, (x) => x > 650 ? 32 : -5).y, 33)
  assert.equal(orbit(eye.x+830, eye.y, eye.z-1031, eye, 25, flat), undefined)
})

test('Fast transit, a rising craft and a low or overhead camera do no speculative work', () => {
  for (const [speed, offset, view] of [
    [535, 0, eye], [2140, 0, eye], [0, 100, eye], [0, 0, {x:0,y:60,z:0}],
    [0, 0, {x:18,y:1,z:4}], [0, 0, {x:80,y:40,z:110}],
  ]) {
    const orbit = grassOrbit()
    for (let i=0; i<600; i++)
      assert.equal(orbit(view.x + speed*i/60, view.y + offset, view.z, view, 1000/60, flat), undefined)
  }
})
