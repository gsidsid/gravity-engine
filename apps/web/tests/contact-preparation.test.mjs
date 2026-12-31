import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, contactCut } from '../src/sandbox/berths/foundations.ts'
import { contactFeed } from '../src/sandbox/land/contactGPU.ts'
import { contactFaces } from '../src/sandbox/land/contactFaces.ts'
import { prepareContact } from '../src/sandbox/land/contactPacket.ts'
import { refine } from '../src/sandbox/land/detail.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { contactDevice } from './contact-device.mjs'
import { chart, packet } from './contact-reference.mjs'

const data = chart()
function sparse(move = 0, offset = 0) {
  const d = packet(257, move, offset)
  for (let i = 0; i < 257*257; i++) {
    d.vertices[4*i+3] = 275
    d.biomes[8*i+1] = 0
    d.biomes[8*i+2] = 0
    d.biomes[8*i+3] = -0
    d.biomes[8*i+5] = .25
    d.biomes[8*i+6] = .125
    d.biomes[8*i+7] = .25
  }
  return d
}

function transfer(d) {
  const ready = prepareContact(d)
  assert(ready)
  const result = structuredClone(d, { transfer: [d.vertices.buffer, ready] })
  assert.equal(ready.byteLength, 0)
  assert.equal(d.vertices.byteLength, 0)
  return result
}
function same(actual, wanted, name) {
  const bytes = v => Buffer.from(v.buffer, v.byteOffset, v.byteLength)
  assert(bytes(actual).equals(bytes(wanted)), name)
}
function checkWords(d, words) {
  for (const [plane,base,stride] of [[d.vertices,0,4], [d.biomes,4,8], [d.soils,12,3]]) {
    const src = new Uint32Array(plane.buffer, plane.byteOffset, plane.byteLength/4)
    for (let c = base ? 0 : 1; c < stride; c++) {
      const start = words[base+c]
      for (let i = c, k = 0; i < src.length; i += stride, k++) {
        const out = words[start < 32 ? start : start+k]
        if (out !== src[i]) assert.fail('Contact word ' + (base+c) + ' at vertex ' + k)
      }
    }
  }
}

test('one transferred contact keeps all float bits, scalar heights and the current rim sampler', () => {
  let previous
  for (const [move, raw] of [[0,true], [8,false], [28,true], [-4,true]]) {
    const input = sparse(move)
    input.east[256] += 6.125
    input.south[0] -= 19.2
    if (move !== 8) {
      input.biomes.fill(-0)
      input.biomes[8*(128*257 + 128)] = 2**-149
      input.biomes[input.biomes.length-1] = .125
      input.soils.fill(0)
      input.soils[input.soils.length-1] = 1
    }
    const d = transfer(input)
    const calls = []
    function rim(x,z) { calls.push(x,z); return x > 64 ? undefined : x/3 - z/17 }
    const packed = refine(data, d, rim, previous, raw)
    const oldCalls = calls.splice(0)
    const fresh = refine(data, { ...d }, rim, undefined, raw)
    assert.deepEqual(calls, oldCalls)
    assert.equal(d.prepared, undefined)
    for (const name of ['position','heights','axis','indices','horizontal','vertical'])
      same(packed[name], fresh[name], name)
    const words = packed.material
    checkWords(d, words)
    assert(2*words.byteLength < 257*257*60)
    if (previous) assert.equal(packed.indices, previous.indices)
    previous = packed
  }
})

test('invalid packets still fail and a changed, bare, unaligned or reused survey takes the ordinary path', () => {
  for (const [field, message] of [['vertices', /detail height/], ['biomes', /surface coverage/]]) {
    const bad = sparse()
    bad[field][bad[field].length >> 1] = NaN
    const copy = transfer(bad)
    assert.throws(() => refine(data, copy), message)
    assert.equal(copy.prepared, undefined)
  }
  const clean = transfer(sparse())
  clean.biomes = clean.biomes.slice()
  clean.biomes[0] = -0
  assert.equal(refine(data, clean).material, undefined)
  const changed = transfer(sparse())
  changed.vertices[4*(128*257 + 128)] = Infinity
  assert.throws(() => refine(data, changed), /detail height/)
  assert.equal(changed.prepared, undefined)
  const twice = transfer(sparse())
  assert(refine(data, twice).material)
  twice.biomes[8*(128*257 + 128)] = NaN
  assert.throws(() => refine(data, twice), /surface coverage/)
  const outside = transfer(sparse())
  outside.east[0] = -300
  assert.throws(() => refine(data, outside), /base grid/)
  assert.equal(outside.prepared, undefined)
  const bare = sparse()
  delete bare.soils
  for (const source of [packet(33), bare, sparse(0, 1), packet(257)]) assert.equal(prepareContact(source), undefined)
})

test('a changed bit on the last vertex can retire a previously compact survey', () => {
  const d = sparse()
  assert(prepareContact(d))
  d.biomes[d.biomes.length - 5] = 0 // the remaining samples are negative zero
  assert.equal(prepareContact(d), undefined)
  assert.equal(d.prepared, undefined)
  assert.equal(refine(data, d).material, undefined)
})

test('restoring a split rim before submission leaves the packed surface intact', async t => {
  const engine = new NullEngine(), scene = new Scene(engine), mesh = new Mesh('contact', scene)
  const recorder = await contactDevice(t, engine)
  const feed = contactFeed(mesh, grid(data)), faces = contactFaces()
  t.after(() => { feed.dispose(); scene.dispose(); engine.dispose() })
  const d = transfer(sparse()), patch = refine(data, d, () => 92, undefined, true)
  const material = patch.material
  feed.upload(patch, faces.write(patch, 0), faces.splits)
  const a = recorder.calls[0].buffers
  assert(faces.splits.length > 0)
  assert(faces.restore(patch))
  feed.upload(patch, true)
  const b = recorder.calls.at(-1).buffers
  assert.equal(a[0], b[0])
  for (let i = 1; i <= 4; i++) assert.notEqual(a[i], b[i])
  same(a[1].bytes.subarray(0, material.byteLength), material, 'prior survey')
  same(b[1].bytes, new Uint8Array(d.vertices.buffer), 'restored survey')
  assert.equal(new Float32Array(a[2].bytes.buffer)[2], 2)
  assert.equal(new Float32Array(b[2].bytes.buffer)[2], 1)
})

test('moving pits retain the material allocation across different split counts and fresh full uploads', async t => {
  const engine = new NullEngine(), scene = new Scene(engine), mesh = new Mesh('contact', scene)
  const recorder = await contactDevice(t, engine)
  const cuts = [bed(0,0,7.67,4.125), bed(2.25,-1,4.4,5.75,.8)]
  const feed = contactFeed(mesh, grid(data), cuts)
  t.after(() => { feed.dispose(); scene.dispose(); engine.dispose() })
  const counts = new Set()
  let high, output
  for (const x of [0, 4, 12, 30, -16, 0]) {
    const d = transfer(sparse(x))
    high = refine(data, d, undefined, high, true)
    const cut = contactCut(high.position, high.indices, cuts)
    const positions = cut?.columns.position ?? high.position
    const count = positions.length/3
    counts.add(count)
    const packed = high.material
    recorder.calls.length = 0
    feed.upload(high, false)
    const buffers = recorder.calls[0].buffers
    output ??= buffers[4]
    assert.equal(buffers[4], output)
    assert.equal(mesh.getTotalVertices(), count)
    same(mesh.getIndices(), cut?.indices ?? high.indices, 'excavated indices')
    same(mesh.getVerticesData('position'), positions, 'excavated vertices')
    same(buffers[1].bytes.subarray(0,packed.byteLength), packed, 'material')
    assert.equal(new Float32Array(buffers[2].bytes.buffer)[2], 2)
    assert.equal(high.axis[2], 1)
    assert.equal(high.material, undefined)
    recorder.submit()
    recorder.calls.length = 0
    feed.upload(high, false)
    const again = recorder.calls[0].buffers
    assert.equal(again[4], output)
    assert.equal(new Float32Array(again[2].bytes.buffer)[2], 1)
    same(again[1].bytes, new Uint8Array(d.vertices.buffer), 'full survey')
    recorder.submit()
  }
  assert(counts.size > 3)
})
