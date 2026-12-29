import assert from 'node:assert/strict'
import test from 'node:test'
import { project, transitions } from './morph.ts'
import { coarsened, corners, quads } from './tile.ts'

const count = (quads + 1) ** 2
const tile = (level, x, z) => ({ level, x, z, heights: new Float32Array(count).fill(140), low: 0, high: 300 })

test('each packed midpoint agrees with scalar rounding for every signed and unsigned pair', () => {
  const span = 4 * corners, side = quads + 1
  const normal = new Int8Array(span), pasture = new Uint8Array(span)
  const covers = { normal, pasture, arid: pasture, climate: pasture, state: pasture }
  // Non-overlapping horizontal pairs in the parent's first quadrant.
  // Populate all four channels to expose carries between adjacent bytes.
  const stride = 4 * (quads / 2) * (quads / 4)
  for (let base = 0; base < 65536; base += stride) {
    for (let i = 0; i < stride; i++) {
      const x = (i >> 2) % (quads / 4), z = Math.floor(i / quads)
      const k = 4 * (z * side + 2 * x) + (i & 3)
      normal[k] = pasture[k] = (base + i) >> 8
      normal[k + 4] = pasture[k + 4] = (base + i) & 255
    }
    const { farNormal, farPasture } = coarsened({ level: 0, x: 0, z: 0 }, covers, covers)
    for (let i = 0; i < stride; i++) {
      const x = (i >> 2) % (quads / 4), z = Math.floor(i / quads)
      const k = 4 * (z * side + 2 * x) + (i & 3)
      const j = 4 * (2 * z * side + 4 * x + 1) + (i & 3)
      assert.equal(farNormal[j], (normal[k] + normal[k + 4] + 1) >> 1)
      assert.equal(farPasture[j], (pasture[k] + pasture[k + 4] + 1) >> 1)
    }
  }
})

// Feed wall time to the renderer and the independently scheduled interval
// to the original scalar spring. Check the clock even on frames where every
// sample still rounds to its previous value, then compare all bits including -0.
function advance(track, seconds, elapsed = seconds, distanceStep = 0) {
  const expected = new Map()
  for (const [key, p] of track.shown) {
    const t = p.start ? p.age + elapsed : p.age
    const decay = Math.exp(-t * 19), a = (1 + t * 19) * decay, b = t * decay
    const h = p.end.slice()
    if (p.start && t < .8) for (let i = 0; i < count; i++) {
      const y = p.end[i] + a * (p.start[i] - p.end[i])
      h[i] = p.velocity ? y + b * p.velocity[i] : y
    }
    expected.set(key, { t, h })
  }
  track.advance(seconds, undefined, undefined, distanceStep)
  assert.equal(track.shown.size, expected.size)
  for (const [key, p] of track.shown) {
    const { t, h } = expected.get(key)
    assert.equal(p.age, t)
    assert.deepEqual(new Uint32Array(p.heights.buffer), new Uint32Array(h.buffer))
  }
}

test('a survey handoff can replace an edge, the interior or both during a live spring', () => {
  const track = transitions()
  const current = tile(0, -1, 0)
  current.heights[2] = 0
  track.choose([current])
  let first = .006
  for (const changed of [1, 4 * quads, 4 * quads + 1, count, 2]) {
    const prior = tile(0, -1, 0)
    prior.heights[2] = -0
    for (let i = 0; i < changed; i++) prior.heights[count - 1 - i] += (i % 5 + 1) * .8
    const original = prior.heights.slice()
    track.inherit(new Map([[prior, prior]]))
    // Each frame shares half its capped time with the next, even across
    // inheritance. The 125 ms stall supplies 25 ms now and 25 ms later.
    advance(track, .006, first)
    advance(track, .034, .020)
    advance(track, .125, .042)
    first = .028
    assert.deepEqual(prior.heights, original)
  }
  advance(track, 1 / 60, 1 / 30)
  for (let i = 1; i < 55; i++) advance(track, 1 / 60)
  assert.equal(track.moving, 0)
})

test('reversing a split keeps velocity even when a knot still rounds to its old height', () => {
  const track = transitions(), parent = tile(1, 0, 0)
  const children = [0, 1, 2, 3].map(i => {
    const child = tile(0, i & 1, i >> 1)
    child.heights = project(child, parent, parent.heights)
    child.heights[67] += .001
    child.heights[count - 1] += 4
    return child
  })
  track.choose([parent])
  track.choose(children)
  advance(track, .002)
  track.choose([parent])
  const p = track.shown.get(children[0])
  assert.equal(p.start[67], p.end[67])
  assert.ok(p.velocity[67] > 0)
  // The reversal transfers velocity and leaves the shared frame clock intact.
  advance(track, 1 / 60, .001 + 1 / 120)
  for (let i = 1; i < 4; i++) advance(track, 1 / 60)
  assert.ok(p.heights[67] > p.end[67])
  track.choose(children)
  advance(track, 1 / 30, .025)
  for (let i = 1; i < 30; i++) advance(track, 1 / 30)
  assert.equal(track.moving, 0)
})

test('a pause clears the carried interval and the travel floor applies only to its own frame', () => {
  const track = transitions(), target = tile(0, 0, 0), prior = tile(0, 0, 0)
  prior.heights[67] += 8
  for (let run = 0; run < 2; run++) {
    track.choose([target])
    track.inherit(new Map([[prior, prior]]))
    assert.equal(track.moving, 1)
    advance(track, .25, 1 / 30) // Start with half of 50 ms and half of a 60 Hz frame.
    advance(track, 0)
    advance(track, .008)
    advance(track, .012, .042, .042)
    advance(track, .008, .010) // Only 6 ms from the 12 ms frame carry over.
    advance(track, 0, .05, .125)
    track.dispose()
  }
})
