import assert from 'node:assert/strict'
import test from 'node:test'
import { cellOf, corners, faceOf, faces, finest, levelFor, onFace, side, span, stepOf, wanted, windowAt } from '../src/sandbox/aloft/tiles.ts'

const unit = (v) => v.map((x) => x / Math.hypot(...v))
const pixel = 0.9 / 900

test('every direction lies on one face, and a face is kept a little past its edge', () => {
  for (const [i, { up, east, south }] of faces.entries()) {
    assert.equal(faceOf(up), i)
    const [e, s] = onFace(unit(up.map((u, k) => u + 0.3 * east[k] - 0.6 * south[k])), i)
    assert.ok(Math.abs(e - 0.3) < 1e-9 && Math.abs(s + 0.6) < 1e-9)
  }
  const edge = unit([1, 1.05, 0])
  assert.equal(faceOf(edge), 1)
  assert.equal(faceOf(edge, 0), 0)
  assert.equal(faceOf(unit([1, 1.6, 0]), 0), 1)
})

test('maps get finer all the way down, without going back and forth', () => {
  let level
  for (let height = 3; height > 1e-3; height *= 0.97) {
    const next = levelFor({ below: [1, 0, 0], height, pixel }, level)
    assert.ok(level === undefined || next >= level, `${height}`)
    assert.equal(levelFor({ below: [1, 0, 0], height: height * 1.02, pixel }, next), next)
    level = next
  }
  assert.ok(level >= 6 && level <= finest)
})

test('the most needed tiles come first, fit their window and are never behind the horizon', () => {
  const below = unit([1, 0.2, 0.31])
  for (const height of [0.004, 0.03, 0.4]) {
    const eye = { below, height, pixel }
    const top = levelFor(eye)
    const tiles = wanted(eye, 0, top)
    assert.ok(tiles.length > 0 && tiles.length <= 5 * span * span)
    assert.ok(tiles.every((t, i) => !i || t.need <= tiles[i - 1].need))
    for (const { level, x, y } of tiles) {
      const [left, first] = windowAt(onFace(below, 0), level)
      assert.ok(x >= left && x < left + span && y >= first && y < first + span)
    }
    // The ground straight below is covered by the finest level.
    const at = onFace(below, 0).map((v) => Math.floor(v / (side * stepOf(top))))
    assert.ok(tiles.some((t) => t.level === top && t.x === at[0] && t.y === at[1]))
    // Tiles of a level never share a place.
    const places = tiles.map((t) => `${t.level}:${cellOf(t)}`)
    assert.equal(new Set(places).size, places.length)
  }
})

test('what the picture shows comes before what lies behind the eye', () => {
  const eye = { below: [1, 0, 0], height: 0.1, pixel, look: unit([-0.5, 1, 0]), cone: 0.6 }
  const top = levelFor(eye), tiles = wanted(eye, 0, top)
  assert.equal(tiles.length, wanted({ ...eye, look: undefined }, 0, top).length)
  assert.ok(tiles.slice(0, 50).every((t) => t.x >= 0))
})

test('a missing tile shows at none of its corners', () => {
  const out = new Uint8Array(span * span)
  corners([-4, -4], (x, y) => (x === 1 && y === 1 ? 0 : 1), out)
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [2, 2]]) assert.equal(out[cellOf({ x, y })], 0)
  assert.equal(out[cellOf({ x: 0, y: 0 })], 255)
  assert.equal(out[cellOf({ x: -4, y: 0 })], 0)
})
