import assert from 'node:assert/strict'
import test from 'node:test'
import { cellOf, corners, finest, layers, layerShare, levelFor, side, span, stepOf, windowAt } from '../aloft/tiles.ts'

const eye = (metres, rows = 540) => ({
  height: metres / 1_000_000,
  pixel: (2 * Math.tan(0.4)) / rows,
  below: [1, 0, 0],
})

test('the last metre of the Badlands orbital chart no longer replaces the entire foreground', () => {
  const a = eye(115_329)
  const b = eye(115_330)
  assert.equal(levelFor(a, 4), 4)
  assert.equal(levelFor(b, 4), 3)
  assert.equal(Math.round(255 * layerShare(a, 4)), 0)
  assert.equal(layerShare(a, 3), 1)
  assert.equal(layerShare(b, 3), 1)
})

test('a reused layer is already dark on ascent and descent, with full detail in between', () => {
  for (const rows of [360, 540, 810, 1080, 2160]) {
    let previous
    let level
    let retired = 0
    for (const rising of [true, false]) {
      for (let h = 3500; h <= 155_000; h += 10) {
        const view = eye(rising ? h : 158_500 - h, rows)
        const next = levelFor(view, level)
        if (previous && level !== next) {
          const lost = next > level ? level - layers + 1 : level
          if (lost >= 0) {
            assert.ok(layerShare(previous, lost) < 0.002, `${rows} rows, ${h} metres, lost ${lost}`)
            retired++
          }
        }
        assert.ok(layerShare(view, Math.max(0, next - 1)) === 1)
        previous = view
        level = next
      }
    }
    assert.ok(retired >= 6)
  }
  assert.equal(layerShare(eye(5), finest), 1)
  assert.equal(layerShare(eye(20_000_000), 0), 1)
})

test('a moving orbital window eases its trailing corners before recycling their texture cells', () => {
  const width = side * stepOf(5)
  const inspect = (x, y) => {
    const weights = new Uint8Array(span * span)
    corners(windowAt([x * width, y * width], 5), () => 1, weights, [x, y])
    return weights
  }
  const strength = (x) => inspect(x, 0)[cellOf({ x: -3, y: 0 })]
  assert.equal(strength(0), 255)
  assert.equal(strength(0.25), 128)
  assert.equal(strength(0.49999), 0)
  for (const axis of [1, -1]) {
    assert.deepEqual(inspect(0.49999, axis * 0.49999), inspect(0.50001, axis * 0.50001))
  }
})
