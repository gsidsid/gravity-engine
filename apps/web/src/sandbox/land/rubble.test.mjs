import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { rubbleShader, shadeShader } from './rubble.wgsl.ts'
import { cell, quads } from './tile.ts'
import { least, offSite, row, side, smallest, split, stride, top, unpackRubble } from './rubble.ts'

/** Stones of two triangles each. The first `casting` of them cast a shade. */
function packed(places, casting) {
  const n = places.length,
    bytes = new Uint8Array(48 + n * (row * 4 + 4 * stride + 24)),
    view = new DataView(bytes.buffer)
  ;[4 * n, 6 * n, n].forEach((v, i) => view.setUint32(4 * i, v, true))
  view.setFloat32(12, -2, true)
  view.setFloat32(16, 5, true)
  view.setUint32(20, 6 * casting, true)
  ;[1000, 50, -300].forEach((v, i) => view.setFloat64(24 + 8 * i, v, true))
  const list = 48 + n * (row * 4 + 4 * stride)
  places.forEach(([x, z, width], k) => {
    const at = 48 + k * row * 4
    view.setFloat32(at, x, true)
    view.setFloat32(at + 8, z, true)
    view.setFloat32(at + 44, width, true)
    view.setFloat32(at + 72, 6 * k, true)
    view.setFloat32(at + 76, 6, true)
    ;[0, 1, 2, 0, 2, 3].forEach((v, i) => view.setUint32(list + 24 * k + 4 * i, 4 * k + v, true))
  })
  return bytes
}

test('Rust cuts tiles with the same constants', () => {
  const rust = readFileSync(new URL('../../../../worker/src/planet/stones.rs', import.meta.url), 'utf8')
  const value = (name) => Number(rust.match(new RegExp(`const ${name}: \\w+ = ([\\d.]+);`))[1])
  assert.deepEqual(
    [value('TILE_M'), value('TOP'), value('LEAST_M'), value('ROW')],
    [side, top, least, row],
  )
})

test('a stone that is refused takes its triangles and its shade with it', () => {
  const bytes = packed(
    [
      [1, 1, 3],
      [2, 2, 2],
      [3, 3, 1],
    ],
    2,
  )
  const all = unpackRubble(bytes)
  assert.deepEqual(
    [all.origin, all.low, all.high, all.indices.length, all.casting],
    [[1000, 50, -300], -2, 5, 18, 12],
  )
  const some = unpackRubble(bytes, (x, z, width) => !(x === 1002 && z === -298 && width === 2))
  assert.deepEqual([...some.indices], [0, 1, 2, 0, 2, 3, 8, 9, 10, 8, 10, 11])
  assert.equal(some.casting, 6)
  assert.deepEqual([...some.ranges], [0, 6, 0, 0, 6, 6])
  assert.throws(() => unpackRubble(bytes.slice(0, -4)))
})

test('standalone stone packets transfer once, filters and borrowed packets stay isolated', () => {
  const bytes = packed(
    [
      [1, 1, 3],
      [2, 2, 2],
    ],
    1,
  )
  const data = unpackRubble(bytes)
  assert.equal(data.stones.buffer, bytes.buffer)
  assert.equal(data.vertices.buffer, bytes.buffer)
  assert.equal(data.indices.buffer, bytes.buffer)
  const some = unpackRubble(bytes, (x) => x !== 1001)
  assert.notEqual(some.stones.buffer, bytes.buffer)
  assert.deepEqual([...some.indices], [4, 5, 6, 4, 6, 7])
  assert.deepEqual([...data.indices], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
  const borrowed = new Uint8Array(bytes.length + 9)
  borrowed.set(bytes, 3)
  const copy = unpackRubble(borrowed.subarray(3, 3 + bytes.length))
  assert.notEqual(copy.stones.buffer, borrowed.buffer)
  assert.deepEqual(copy, data)
  const transfer = [
    ...new Set([data.stones.buffer, data.vertices.buffer, data.indices.buffer, data.ranges.buffer]),
  ]
  assert.equal(transfer.length, 2)
  const sent = structuredClone(data, { transfer })
  assert.equal(bytes.byteLength, 0)
  assert.deepEqual(sent, copy)
})

test('a stone has sunk away before a coarser tile leaves it out', () => {
  for (const detail of split)
    for (let level = 0; level < top; level++) {
      // The coarser tile starts at this distance, and lacks stones up to this width.
      const near = detail * side * 2 ** (level + 1),
        lacks = least * 2 ** (level + 1)
      assert.ok(lacks / near <= smallest(detail) * (1 + 1e-12))
    }
})

test('no stone lies on the port', () => {
  assert.equal(offSite({ theme: 'alpine', seed: 7, port: false }), undefined)
  const clear = offSite({ theme: 'alpine', seed: 7, port: true })
  assert.equal(clear(0, 0, 0.2), false)
  assert.equal(clear(9000, 9000, 0.2), true)
})

test('stones and their shade bend down with far ground', () => {
  // The ground is drawn lower the farther it is from the ship, 5 m at 8 km.
  for (const { vertexSource } of [rubbleShader, shadeShader]) {
    assert.match(vertexSource, /fall\(\(uniforms.world\*vec4f\(s.foot,1.\)\).xz\)/)
    assert.match(vertexSource, /worldViewProjection\*vec4f\(p - s.sunk,1.\)/)
    assert.match(vertexSource, /dot\(world,world\)\*uniforms.curvature/)
  }
})

test('a tile of stones never reaches over two ground tiles', () => {
  // Stones wait for the finest ground at the middle of their tile, so all of
  // the tile must lie on that one piece of ground.
  assert.equal(side * 2 ** top, quads * cell)
})

test('the light stage takes over the stones', () => {
  const lit = rubbleShader.fragmentSource
  for (const target of [0,1,2,3]) assert.ok(lit.includes('fragmentOutputs.fragData' + target))
  assert.ok(lit.includes('leafSurface(n,pigment'))
  assert.doesNotMatch(lit, /haze\(/)
})
