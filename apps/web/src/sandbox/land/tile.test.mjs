import assert from 'node:assert/strict'
import test from 'node:test'
import { curve, fall } from './curve.ts'
import { corners, decode, quads, skirt, tileIndices, woodland } from './tile.ts'
import { elevation } from './field.ts'

const side = quads + 1
/** A tile as the contact lattice sends it, for a plane that rises to the east. */
function packed(rise = 1) {
  const n = side * side
  const bytes = new Uint8Array(12 + 24 * n),
    view = new DataView(bytes.buffer)
  view.setUint32(0, n, true)
  view.setFloat32(4, 100, true)
  view.setFloat32(8, 100 + rise * quads, true)
  for (let k = 0; k < n; k++) {
    view.setFloat32(12 + 4 * k, 100 + rise * (k % side), true)
    bytes[12 + 8 * n + 8 * k + 1] = 255
    view.setInt8(12 + 4 * n + 4 * k + 3, (k % side) - 32)
    bytes[12 + 20 * n + 4 * k + 2] = k % 251
  }
  return bytes
}

test('every tile index is used and the skirt closes around the rim', () => {
  const index = tileIndices()
  assert.equal(Math.max(...index), corners - 1)
  assert.equal(new Set(index).size, corners)
  // Each edge of a closed fence is shared, except the ones along its foot.
  const edges = new Map()
  for (let t = 0; t < index.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = index[t + e],
        b = index[t + ((e + 1) % 3)]
      const key = Math.min(a, b) * 65536 + Math.max(a, b)
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  const open = [...edges].filter(([, count]) => count === 1)
  assert.equal(open.length, 4 * quads)
  assert.ok(open.every(([key]) => Math.floor(key / 65536) >= side * side))
})

test('a tile keeps the contact heights and hangs its skirt below them', () => {
  const key = { level: 1, x: -1, z: 2 }
  const d = decode(packed(), key, () => 0.5)
  assert.equal(d.position[0], -quads * 16)
  assert.equal(d.position[2], 2 * quads * 16)
  for (let k = 0; k < side * side; k++) assert.equal(d.position[3 * k + 1], 100 + (k % side))
  for (let k = side * side; k < corners; k++) assert.ok(d.position[3 * k + 1] >= d.low - 1e-3)
  assert.equal(d.climate[3], 127)
  assert.deepEqual([d.crest[0], d.crest[side - 1], d.crest.length], [-32, 32, side * side])
  assert.deepEqual([d.shape[2], d.shape[4 * 9 + 2], d.shape.length], [0, 9, 4 * side * side])
  assert.throws(() => decode(packed().subarray(0, 100), key, () => 0))
  assert.throws(() => decode(new Uint8Array(12 + 20 * side * side), key, () => 0))
})

test('trees keep off steep ground, high ground and graded sites', () => {
  const woods = woodland({ theme: 'alpine', seed: 7, port: true })
  let open = 0
  for (let i = 0; i < 400; i++) {
    const x = 3000 + 37 * i,
      z = 41 * i - 8000
    open += woods(x, z, 300, 1, 0.8, 0, 1)
    assert.equal(woods(x, z, 300, 0.6, 0.8, 0, 1), 0)
    assert.equal(woods(x, z, 1900, 1, 0.8, 0, 1), 0)
  }
  assert.ok(open > 40)
  assert.equal(woods(100, 100, 300, 1, 1, 0, 1), 0)
})

test('plants stand on the even grid and on the survey beyond it', () => {
  const heights = Float32Array.from({ length: 25 }, (_, k) => 10 + (k % 5))
  const axis = Float64Array.of(-100, 0, 100)
  const vertices = Float32Array.from({ length: 36 }, (_, k) => (k % 4 ? 0 : 50))
  const data = { theme: 'alpine', seed: 1, axis, vertices, seat: { step: 16, heights } }
  assert.equal(elevation(data, 0, 0), 12)
  assert.equal(elevation(data, 8, 5), 12.5)
  assert.equal(elevation(data, 60, 0), 50)
})

test('a port world with districts keeps trees off its roads', () => {
  const axis = Float64Array.of(-20544, 0, 20544)
  const vertices = Float32Array.from({ length: 36 }, (_, k) => (k % 4 ? 0 : 300))
  const district = {
    x: 5000,
    z: 1500,
    halfX: 200,
    halfZ: 200,
    base: 300,
    kind: 'cargo',
    seed: 1,
    blocks: [],
  }
  const site = { theme: 'alpine', seed: 7, port: true, axis, vertices }
  const count = (districts) => {
    const woods = woodland({ ...site, districts })
    let wooded = 0
    for (let x = 1900; x < 4700; x += 20)
      for (let z = -2000; z < 3000; z += 20) wooded += woods(x, z, 300, 1, 0.8, 0, 1) > 0
    return wooded
  }
  const free = count([]),
    served = count([district])
  assert.ok(served > 0 && served < free)
})

test('far ground falls away with the planet, in the shader as in the formula', () => {
  const radius = 6_371_000
  for (const far of [100, 4550, 20_000, 32_000]) {
    // The exact place of level ground seen from a ship over the site.
    const exact = radius - (radius * radius) / Math.hypot(radius, far)
    assert.ok(Math.abs(fall(far) - exact) < 0.01, `${far}: ${fall(far)} for ${exact}`)
  }
  const factor = Number(curve.match(/\*([\d.e+-]+);/)[1])
  assert.ok(Math.abs(factor * 20_000 ** 2 - fall(20_000)) < 1e-3)
  // Plants reach 4.55 km. There the bend is under a pixel of a 1080 line view.
  assert.ok(fall(4550) < (4550 * 0.75) / 1080)
})

test('a skirt reaches past the worst step between two levels', () => {
  const { position } = decode(packed(), { level: 3, x: 0, z: 0 }, () => 0)
  const down = position[1] - position[3 * side * side + 1]
  assert.ok(Math.abs(down - skirt * 64) < 1e-3 && skirt > 3.96)
})
