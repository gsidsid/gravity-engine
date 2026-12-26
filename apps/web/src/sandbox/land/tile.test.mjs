import { reading } from './reading.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { curve, fall } from './curve.ts'
import { corners, decode, quads, skirt, tileIndices, woodland } from './tile.ts'
import { elevation } from './field.ts'
import { ridges } from './ridges.ts'

const side = quads + 1
/** A tile as the contact lattice sends it, for a plane that rises to the east. */
function packed(rise = 1) {
  const n = side * side
  const bytes = new Uint8Array(12 + 32 * n),
    view = new DataView(bytes.buffer)
  view.setUint32(0, n, true)
  view.setFloat32(4, 100, true)
  view.setFloat32(8, 100 + rise * quads, true)
  for (let k = 0; k < n; k++) {
    view.setFloat32(12 + 4 * k, 100 + rise * (k % side), true)
    bytes[12 + 8 * n + 8 * k + 1] = 255
    view.setInt8(12 + 4 * n + 4 * k + 3, (k % side) - 32)
    bytes[12 + 20 * n + 4 * k + 2] = k % 251
    for (let c = 0; c < 8; c++) bytes[12 + 24 * n + 8 * k + c] = 10 * c + (k % 7)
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

test('a bare crest rounds between untouched anchors, never leaving an open edge', () => {
  const d = decode(packed(0), { level: 0, x: -1, z: 3 }, () => 0)
  // packed() marks every cell with a different amount of fallen rock.
  // Expose the bedrock first, then test the same summit under debris.
  d.shape.fill(0)
  assert.equal(ridges(d), undefined)
  const peak = 29 * side + 27
  // An isolated crest and alternating slopes exercise transitions from
  // zero to three subdivided sides, including along the tile boundary.
  for (let i = 0; i < side * side; i++) {
    d.normal.set([Math.round(67 * Math.sin(i)), 90, Math.round(67 * Math.cos(i)), 127], 4 * i)
    d.climate[4 * i + 1] = 255
  }
  d.normal.set([-48, 120, 0, 127], 4 * peak)
  d.normal.set([48, 120, 0, 127], 4 * (peak + 1))
  const r = ridges(d)
  assert.ok(r.count > corners)
  assert.deepEqual(r.position.subarray(0, 3 * corners), d.position)
  for (const name of ['normal', 'climate', 'arid', 'pasture', 'earth', 'state']) {
    assert.equal(r[name].length, r.count * 4)
    assert.deepEqual(r[name].subarray(0, 4 * corners), d[name])
  }
  const uv = r.coordinates(new Float32Array(2 * r.count))
  let rounded = false
  for (let k = corners; k < r.count; k++) {
    const x = r.position[3 * k],
      y = r.position[3 * k + 1],
      z = r.position[3 * k + 2]
    assert.ok(x > -512 && x < 0 && z > 1536 && z < 2048)
    assert.ok(y > 100 && y <= 100 + r.maximum)
    assert.ok(Math.abs(y - uv[k * 3 + 2] - 100) < 1e-5)
    if (x === d.position[3 * peak] + 4 && z === d.position[3 * peak + 2]) {
      rounded = true
      assert.ok(Math.abs(y - 100.8) < 1e-5)
    }
  }
  assert.ok(rounded)
  const edges = new Map()
  for (let k = 0; k < r.indices.length; k += 3) {
    for (let i = 0; i < 3; i++) {
      const a = r.indices[k + i],
        b = r.indices[k + ((i + 1) % 3)]
      assert.notEqual(a, b)
      const key = Math.min(a, b) * 65536 + Math.max(a, b)
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1))
    }
  }
  const rim = [...edges].filter(([, n]) => n !== 0)
  assert.equal(rim.length, quads * 4)
  assert.ok(rim.every(([key]) => Math.floor(key / 65536) >= side * side && key % 65536 < corners))
  // Debris at either opposite tip protects the triangles sharing this edge.
  for (const tip of [peak + side, peak + 1 - side]) {
    d.shape[4 * tip + 2] = 255
    const covered = ridges(d)
    for (let k = corners; k < covered.count; k++) {
      const x = covered.position[3 * k], z = covered.position[3 * k + 2]
      assert.ok(x !== d.position[3 * peak] + 4 || z !== d.position[3 * peak + 2])
    }
    d.shape[4 * tip + 2] = 0
  }
  d.shape.fill(255)
  assert.equal(ridges(d), undefined, 'do not lift the ground through a field of fallen rock')
  d.shape.fill(0)
  for (let i = 0; i < side * side; i++) d.climate[4 * i + 3] = 255
  assert.equal(ridges(d), undefined)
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
  assert.deepEqual([...d.earth.slice(4 * 9, 4 * 10)], [2, 12, 22, 32])
  assert.deepEqual([...d.state.slice(4 * 9, 4 * 10)], [42, 52, 62, 72])
  assert.throws(() => decode(packed().subarray(0, 100), key, () => 0))
  assert.throws(() => decode(new Uint8Array(12 + 24 * side * side), key, () => 0))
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

test('woods close over their share of the land and leave the rest open', () => {
  const woods = woodland({ theme: 'meadow', seed: 7 })
  for (const share of [0.1, 0.3, 0.6]) {
    let dense = 0,
      thin = 0
    for (let j = 0; j < 100; j++)
      for (let i = 0; i < 100; i++) {
        const w = woods(97 * i, 97 * j, 300, 1, 0.5, 0, share)
        if (w > 0.8) dense++
        else if (w > 0.2) thin++
      }
    assert.ok(Math.abs((dense + thin / 2) / 1e4 - share) < 0.07, `${dense} and ${thin} for ${share}`)
    assert.ok(thin < 1.1 * dense + 300, `${thin} thin places by ${dense} dense ones`)
  }
  assert.equal(woods(97, 97, 300, 1, 0.5, 0, 0.02), 0)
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

test('what grows asks the even grid, not a far vertex of the survey', () => {
  // The survey knows three vertices to a side, all on bare rock.
  const axis = Float64Array.of(-100, 0, 100)
  const vertices = Float32Array.from({ length: 36 }, (_, k) => [50, 0.2, 1, 290][k % 4])
  const biomes = Float32Array.from({ length: 72 }, (_, k) => Number(k % 8 === 7))
  const ground = [102, 0, 160, 0, 0, 255, 0, 0, 0, 0, 0, 0, 51, 0, 0, 0, 255, 0, 0, 0]
  const seat = {
    step: 16,
    heights: new Float32Array(25).fill(10),
    cover: Uint8Array.from({ length: 500 }, (_, k) => ground[k % 20]),
  }
  const read = reading({ theme: 'alpine', seed: 1, axis, vertices, biomes, seat })
  assert.ok(read.go(5, -9))
  assert.deepEqual([read.moist(), read.rock(), read.kelvin()], [0.4, 0, 280])
  assert.deepEqual([read.cover(1), read.cover(7)], [1, 0])
  assert.deepEqual([read.iron(), read.depth(), read.pan(), read.yearly()], [0.2, 0, 1, 200])
  assert.ok(read.go(60, 0))
  assert.deepEqual([read.rock(), read.cover(1), read.cover(7)], [1, 0, 1])
  // Beyond the survey its rim is read, not the place that was asked before.
  read.go(5, -9)
  assert.ok(!read.go(120, 0))
  assert.deepEqual([read.rock(), read.cover(7)], [1, 1])
})

test('a port world keeps trees off its roads', () => {
  const road = {
    a: [4600, 1500],
    b: [1900, 1500],
    half: 9.84,
    endHalf: 9.84,
    offset: -2700,
    deck: [300, 300],
  }
  const count = (roads) => {
    const woods = woodland({ theme: 'alpine', seed: 7, port: true, roads })
    let wooded = 0
    for (let x = 1900; x < 4700; x += 20)
      for (let z = -2000; z < 3000; z += 20) wooded += woods(x, z, 300, 1, 0.8, 0, 1) > 0
    return wooded
  }
  const free = count([]),
    served = count([road])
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
