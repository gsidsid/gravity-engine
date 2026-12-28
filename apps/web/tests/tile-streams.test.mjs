import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Geometry } from '@babylonjs/core/Meshes/geometry.js'
import { tileStreams } from './tile-streams.ts'
import { coarsened, corners } from '../src/sandbox/land/tile.ts'

function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine), live = new Map()
  const create = engine.createVertexBuffer.bind(engine)
  engine.createVertexBuffer = (data, ...args) => {
    const buffer = create(data, ...args)
    live.set(buffer, new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice())
    return buffer
  }
  const release = engine._releaseBuffer.bind(engine)
  engine._releaseBuffer = buffer => {
    assert.ok(live.delete(buffer), 'release each buffer once')
    return true
  }
  t.after(() => {
    engine._releaseBuffer = release
    scene.dispose()
    engine.dispose()
  })
  const shape = () => new Geometry('fields', scene)
  function check(mesh, fields) {
    for (const [key, source] of Object.entries(fields)) {
      const v = mesh.getVertexBuffer(key)
      assert.equal(v.byteStride, 4)
      assert.equal(v.normalized, true)
      assert.equal(v.type, source instanceof Int8Array ? 5120 : 5121)
      const expected = new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
      const offset = v.byteOffset, cpu = v.getData()
      assert.deepEqual(new Uint8Array(cpu.buffer, cpu.byteOffset + offset, source.length), expected, key)
      assert.deepEqual(live.get(v.getBuffer()).subarray(offset, offset + source.length), expected, key)
    }
  }
  return { ...tileStreams(engine, corners), shape, check, live }
}

const column = (value = 0) => new Uint8Array(4 * corners).fill(value)
const buffer = (shape, key) => shape.getVertexBuffer(key).getBuffer()

test('live constants are bounded, signed views share raw bytes, and a final skirt byte breaks sharing', t => {
  const { shape, bind, check, live } = setup(t)
  const a = shape(), b = shape()
  const fields = { normal: new Int8Array(corners * 4).fill(-1), arid: column(255),
    pasture: column(), earth: column(1), burnt: column(2), climate: column(3), state: column(4) }
  bind(a, fields, corners, true)
  assert.equal(live.size, 5)
  assert.equal(buffer(a,'normal'), buffer(a,'arid'))
  assert.equal(buffer(a,'climate'), buffer(a,'state'))
  assert.equal(live.get(buffer(a,'state')).length, 8 * corners)
  check(a, fields)
  const other = { normal: fields.normal.slice(), arid: fields.arid.slice(), pasture: column() }
  other.arid[4 * corners - 1] = 1
  bind(b, other, corners, true)
  assert.equal(buffer(a,'normal'), buffer(b,'normal'))
  assert.notEqual(buffer(a,'normal'), buffer(b,'arid'))
  a.dispose()
  assert.equal(live.size, 3)
  check(b, other)
  b.dispose()
  assert.equal(live.size, 0)
})

test('gapped near columns survive scratch reuse, late parent replacement and context restoration', t => {
  const { shape, bind, check, restore, live } = setup(t)
  function packet(i) {
    const storage = new ArrayBuffer(5 * corners * 4)
    const own = { normal:new Int8Array(storage,0,4*corners), pasture:new Uint8Array(storage,4*corners,4*corners),
      arid:new Uint8Array(storage,8*corners,4*corners), climate:new Uint8Array(storage,12*corners,4*corners),
      state:new Uint8Array(storage,16*corners,4*corners) }
    own.normal[0] = -i
    own.arid[19] = i
    own.climate[3] = 1
    own.state[2] = 22
    return own
  }
  const key = { level:-2, x:1, z:-1 }
  const a = shape(), b = shape(), own = packet(55), parent = packet(11)
  const early = coarsened(key, own)
  bind(a, own, corners, true)
  bind(a, early, corners, true, own)
  assert.equal(buffer(a,'normal'), buffer(a,'farNormal'))
  assert.equal(buffer(a,'pasture'), buffer(a,'farPasture'))
  assert.equal(a.getVertexBuffer('arid').byteOffset, a.getVertexBuffer('farArid').byteOffset)
  bind(b, parent, corners, true)
  check(a, { ...own, ...early })
  const far = coarsened(key, own, parent)
  bind(a, far, corners, true, own)
  assert.notEqual(buffer(a,'normal'), buffer(a,'farNormal'))
  assert.equal(buffer(a,'pasture'), buffer(a,'farPasture'))
  check(a, { ...own, ...far })
  const before = live.size
  live.clear()
  a._rebuild()
  b._rebuild()
  restore()
  assert.equal(live.size, before)
  check(a, { ...own, ...far })
  check(b, parent)
  b.dispose()
  check(a, { ...own, ...far })
  a.dispose()
  assert.equal(live.size, 0)
})

test('cut, misaligned and malformed inputs never become shared columns', t => {
  const { shape, bind, check, live } = setup(t)
  const a = shape(), b = shape(), c = shape()
  const fields = { arid: column(), pasture: column() }
  assert.throws(() => bind(a, { ...fields, state: column().subarray(1) }, corners, true))
  assert.equal(live.size, 0)
  bind(a, fields, corners, true)
  bind(b, fields, corners, false)
  assert.notEqual(buffer(a,'arid'), buffer(b,'arid'))
  assert.equal(live.get(buffer(b,'arid')).length, 8*corners)
  const odd = { arid: new Uint8Array(4*corners + 1).subarray(1), pasture: column() }
  bind(c, odd, corners, true)
  assert.notEqual(buffer(a,'arid'), buffer(c,'arid'))
  assert.equal(buffer(a,'arid'), buffer(c,'pasture'))
  check(b, fields)
  check(c, odd)
  for (const g of [a,b,c]) g.dispose()
  assert.equal(live.size, 0)
})
