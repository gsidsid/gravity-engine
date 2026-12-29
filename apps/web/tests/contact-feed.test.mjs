import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { contactDevice } from './contact-device.mjs'
import { contactFeed } from '../src/sandbox/land/contactGPU.ts'
import { bed, contactCut } from '../src/sandbox/berths/foundations.ts'
import { refine, spareDetail } from '../src/sandbox/land/detail.ts'
import { grid } from '../src/sandbox/land/field.ts'
import { soilBytes } from '../src/sandbox/simulation/survey.ts'

function samples(n, x, step = 1) {
  const east = Float64Array.from({ length: n }, (_, i) => x + step * (i - (n - 1) / 2))
  const south = Float64Array.from(east, value => value - x)
  const vertices = new Float32Array(n * n * 4)
  const biomes = new Float32Array(n * n * 8)
  const soils = new Uint8Array(n * n * soilBytes)
  for (let k = 0; k < n * n; k++) {
    vertices.set([x + k / 7, 0.5, 0.2, 290], 4 * k)
    soils[soilBytes * k] = k
  }
  return { east, south, vertices, biomes, soils }
}

async function setup(t, cuts) {

  const engine = new NullEngine()
  const scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const recorder = await contactDevice(t,engine)
  const mesh = new Mesh('Contact surface', scene)
  const data = { ...samples(3, 0, 256), theme: 'meadow', seed: 2026 }
  data.axis = data.east
  const base = grid(data)
  const feed = contactFeed(mesh, base, cuts)
  t.after(() => feed.dispose())
  return {
    mesh, scene, recorder, feed,
    build: (offset, prior, n = 33) => refine(data, samples(n, offset), undefined, prior),
    draw(patch) { feed.upload(patch, false); recorder.submit() },
  }
}

test('a released contact window keeps one grid without retaining its survey or a pit', async t => {
  const { mesh, build, draw } = await setup(t,[bed(0,0,4,3)])
  const a = build(-90)
  draw(a)
  const vertexBuffer = mesh.getVertexBuffer('position')
  const indexBuffer = mesh.geometry.getIndexBuffer()
  const spare = spareDetail(a, mesh.getIndices())
  mesh.setEnabled(false)
  assert.ok(spare)
  assert.equal('detail' in spare, false)
  assert.equal('east' in spare, false)
  assert.equal('south' in spare, false)
  assert.equal('nested' in spare, false)
  assert.equal(spareDetail(undefined, mesh.getIndices()), undefined)
  const b = build(90, spare)
  assert.deepEqual(b, build(90))
  for (const key of Object.keys(spare)) assert.equal(a[key], b[key], key)
  draw(b)
  mesh.setEnabled(true)
  assert.equal(mesh.getVertexBuffer('position'), vertexBuffer)
  assert.equal(mesh.geometry.getIndexBuffer(), indexBuffer)
  const c = build(0, spareDetail(b, mesh.getIndices()))
  draw(c)
  assert.equal(spareDetail(c, mesh.getIndices()), undefined)
  assert.notEqual(mesh.geometry.getIndexBuffer(), indexBuffer)
  const small = build(15, spare, 17)
  assert.notEqual(small.position, spare.position)
  assert.deepEqual(small, build(15, undefined, 17))
})

test('one resident output follows packet replacements including tiny and signed zero weights', async t => {
  const { mesh, build, draw, recorder } = await setup(t)
  let patch = build(-95)
  draw(patch)
  const initial = recorder.calls.at(-1).buffers
  const attrs = ['normal','uv','climate','pasture','arid','earth','state','burnt']
  for (let i = 0; i < attrs.length; i++) {
    const vertex = mesh.getVertexBuffer(attrs[i])
    assert.equal(vertex.getBuffer().underlyingResource,initial[4])
    assert.equal(vertex.byteStride,128)
    assert.equal(vertex.byteOffset,16*i)
    assert.equal(vertex.getSize(),i === 0 ? 3 : i === 1 ? 2 : 4)
  }
  for (const value of [0, 2**-149, -0, .375, 1, 0]) {
    patch = build(-40,patch)
    const { biomes } = patch.detail
    biomes[biomes.length-1] = value
    patch.position[1] = -870
    patch.position[4] = 410
    draw(patch)
    const { buffers } = recorder.calls.at(-1)
    assert.equal(buffers[4],initial[4])
    const words = new Float32Array(buffers[1].bytes.buffer)
    assert.equal(words[12*33*33-1],Math.fround(value))
    const box = mesh.getBoundingInfo().boundingBox
    assert.equal(box.minimum.y,-870)
    assert.equal(box.maximum.y,410)
  }
  assert.equal(recorder.writes.filter(w => w.buffer === initial[0]).length,6)
  mesh.geometry._rebuild()
  draw(patch)
  assert.equal(mesh.getVertexBuffer('normal').getBuffer().underlyingResource,recorder.calls.at(-1).buffers[4])
})

test('two contact updates before submit never reuse a queue write destination', async t => {
  const { mesh, build, feed, recorder } = await setup(t)
  const a = build(-71)
  feed.upload(a,false)
  const previous = recorder.calls.at(-1).buffers
  const before = mesh.getVertexBuffer('position')
  const b = build(73,a)
  feed.upload(b,false)
  const current = recorder.calls.at(-1).buffers
  assert.equal(previous[0],current[0])
  for (let i = 1; i <= 4; i++) assert.notEqual(previous[i],current[i])
  assert.notEqual(mesh.getVertexBuffer('position'),before)
  assert.equal(new Float32Array(previous[1].bytes.buffer)[0],-71)
  assert.equal(new Float32Array(current[1].bytes.buffer)[0],73)
})

test('reversing after an expired packet and braking at a cut match a fresh grid', async t => {
  const cuts = [bed(-36, 0, 7, 11)]
  const { mesh, build, draw } = await setup(t,cuts)
  let current
  for (const x of [114, 185, 42, -70, -132, -61, -50, -44, -40, -38, -39, -70, -102, 85]) {
    const released = current && Math.abs(x - current.east[16]) >= 120
    if (released) mesh.setEnabled(false)
    const storage = released ? spareDetail(current, mesh.getIndices()) : current
    current = build(x, storage)
    draw(current)
    mesh.setEnabled(true)
    const fresh = build(x)
    const clipped = contactCut(fresh.position, fresh.indices, cuts)
    assert.deepEqual(mesh.getIndices(), clipped?.indices ?? fresh.indices)
    assert.deepEqual(mesh.getVerticesData('position'), clipped?.columns.position ?? fresh.position)
    assert.equal(mesh.getBoundingInfo().boundingBox.minimum.x,x-16)
    assert.equal(mesh.getBoundingInfo().boundingBox.maximum.x,x+16)
  }
})
