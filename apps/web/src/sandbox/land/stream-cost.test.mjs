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

// Use the original scalar spring as an independent oracle. Compare bits,
// including signed zeros, at every sample on every exposed frame.
function advance(track, dt) {
  const expected = new Map()
  for (const [key, p] of track.shown) {
    const t = p.age + Math.min(dt, .05)
    const decay = Math.exp(-t * 19), a = (1 + t * 19) * decay, b = t * decay
    const h = p.end.slice()
    if (p.start && t < .8) for (let i = 0; i < count; i++) {
      const y = p.end[i] + a * (p.start[i] - p.end[i])
      h[i] = p.velocity ? y + b * p.velocity[i] : y
    }
    expected.set(key, h)
  }
  track.advance(dt)
  for (const [key, p] of track.shown)
    assert.deepEqual(new Uint32Array(p.heights.buffer), new Uint32Array(expected.get(key).buffer))
}

test('a survey handoff can replace an edge, the interior or both during a live spring', () => {
  const track = transitions()
  const current = tile(0, -1, 0)
  current.heights[2] = 0
  track.choose([current])
  for (const changed of [1, 4 * quads, 4 * quads + 1, count, 2]) {
    const prior = tile(0, -1, 0)
    prior.heights[2] = -0
    for (let i = 0; i < changed; i++) prior.heights[count - 1 - i] += (i % 5 + 1) * .8
    const original = prior.heights.slice()
    track.inherit(new Map([[prior, prior]]))
    for (const dt of [.006, .034, .125]) advance(track, dt)
    assert.deepEqual(prior.heights, original)
  }
  for (let i = 0; i < 55; i++) advance(track, 1 / 60)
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
  for (let i = 0; i < 4; i++) advance(track, 1 / 60)
  assert.ok(p.heights[67] > p.end[67])
  track.choose(children)
  for (let i = 0; i < 30; i++) advance(track, 1 / 30)
  assert.equal(track.moving, 0)
})
