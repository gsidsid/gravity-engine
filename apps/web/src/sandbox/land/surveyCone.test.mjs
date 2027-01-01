import assert from 'node:assert/strict'
import test from 'node:test'
import { splitReach, surveyCone } from './surveyCone.ts'
import { detail } from './tile.ts'

const eye = { x: 100, y: 210, z: 0 }
const ahead = { x: 1, y: 0, z: 0 }
const plain = { x: 2, z: 0, size: 1024, low: 20, high: 35, error: .1 }
const cone = surveyCone(.8, 16 / 9)
const reach = (tile, grain = .002) => splitReach(tile, eye, ahead, cone, grain)

test('the survey includes every lens corner and a turn reserve', () => {
  for (const aspect of [9/16, 1, 16/9, 32/9]) for (const fov of [.28, .8, 1.56]) {
    const t = Math.tan(fov / 2)
    const corner = 1 / Math.hypot(1, t, aspect * t)
    assert.ok(surveyCone(fov, aspect) < corner)
  }
  for (const invalid of [0, NaN, Infinity]) {
    assert.equal(surveyCone(invalid, 1), -1)
    assert.equal(surveyCone(.7, invalid), -1)
    assert.equal(splitReach(plain, eye, ahead, -1, .002), detail)
  }
})

test('smooth visible terrain spends less than relief or a long lens, with no reduction under the eye', () => {
  assert.ok(reach(plain) < detail)
  assert.equal(reach(plain, .0003), detail)
  assert.equal(reach({ ...plain, error: 9 }), detail)
  assert.equal(reach({ ...plain, error: undefined }), detail)
  assert.equal(reach({ ...plain, x: 0 }), detail)
  assert.equal(reach(plain, 0), detail)
  assert.ok(reach({ ...plain, x: -3, error: 9 }) < reach(plain))
  assert.equal(reach({ ...plain, x: 1, high: 1513, error: 9 }), detail)
})
