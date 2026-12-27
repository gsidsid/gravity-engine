import test from 'node:test'
import assert from 'node:assert/strict'
import { surveyPreview } from './preview.ts'
import { transitions } from './morph.ts'
import { quads } from './tile.ts'
import { fall } from './curve.ts'

const side = quads + 1
const n = side * side
const axis = Float64Array.from({ length: 257 }, (_, i) => (i - 128) * 8)
const south = Float64Array.from(axis, (x) => x + 3)
const vertices = Float32Array.from({ length: axis.length ** 2 * 4 }, (_, i) => (i % 4 ? 0 : 2046))
const chart = { axis, south, vertices }
const tile = (level, x, z) => ({
  level,
  x,
  z,
  low: 1842,
  high: 1842,
  heights: new Float32Array(n).fill(1842),
})
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.002, a + ' vs ' + b)
test('no extrapolation outside the chart, on final ground or when a finer survey is unavailable', () => {
  const sample = surveyPreview(chart),
    root = tile(6, -1, 0)
  const focus = sample(root, -33, 12)
  assert.equal(focus.height, 2046)
  assert.equal(focus, sample(root, -31, 13))
  assert.notEqual(focus, sample(root, -80, 13))
  assert.equal(sample(root, -1110, 10), undefined)
  assert.equal(sample(root, -120, 1030), undefined)
  assert.equal(sample(undefined, -33, 12), undefined)
  assert.equal(sample(tile(0, -1, 0), -31, 13), undefined)
  const distant = surveyPreview({ ...chart, axis: Float64Array.from(axis, (x) => x * 4) })
  assert.equal(distant(tile(2, -1, 0), -31, 13), undefined)
})

test('204 m warmup correction survives a sibling gap, partial retreat and immediate reversal', () => {
  const sample = surveyPreview(chart),
    track = transitions()
  const left = tile(6, -1, 0),
    right = tile(6, 0, 0)
  const kids = Array.from({ length: 4 }, (_, q) => tile(5, (q & 1) - 2, q >> 1))
  const coarse = [left, right],
    fine = [...kids, right]
  const x = -32,
    z = 64
  const apply = (cut, active) => {
    const t = cut === coarse ? left : kids[1]
    track.choose(cut, sample(active ? t : undefined, x, z))
  }
  const at = () => track.shown.get(right).heights[0]
  const boundary = () => {
    const rightH = track.shown.get(right).heights
    if (track.shown.has(left)) {
      const h = track.shown.get(left).heights
      for (let k = 0; k < side; k++) close(h[k * side + quads], rightH[k * side])
    } else
      for (const idx of [1, 3]) {
        const h = track.shown.get(kids[idx]).heights
        for (let k = 0; k < side; k++) {
          const row = (idx === 1 ? 0 : 32) + (k >> 1)
          const y = rightH[row * side]
          close(h[k * side + quads], k % 2 ? (y + rightH[(row + 1) * side]) / 2 - fall(512) / 4 : y)
        }
      }
  }
  apply(coarse, true)
  close(at(), 2046)
  assert.equal(track.shown.get(left).high, 2046)
  let max = 0
  for (const [cut, active, frames] of [
    [fine, true, 3],
    [coarse, false, 4],
    [fine, true, 3],
    [coarse, true, 60],
    [coarse, false, 60],
  ]) {
    for (let j = 0; j < frames; j++) {
      const old = at()
      apply(cut, active)
      close(old, at())
      track.advance(1 / 60)
      max = Math.max(max, Math.abs(old - at()))
      boundary()
    }
  }
  assert.ok(max < 24, 'unblended height step ' + max)
  assert.equal(track.moving, 0)
  assert.equal(track.shown.size, 2)
  close(at(), 1842)
  for (const t of [...kids, left, right])
    assert.ok(
      t.heights.every((h) => h === 1842),
      'mutated contact data',
    )
  track.dispose()
})
