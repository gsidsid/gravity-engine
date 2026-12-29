import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, bindSurface } from '../src/sandbox/berths/foundations.ts'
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

function setup(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const mesh = new Mesh('Contact surface', scene)
  const data = { ...samples(3, 0, 256), theme: 'meadow', seed: 2026 }
  data.axis = data.east
  const base = grid(data)
  return { mesh, scene, build: (offset, prior, n = 33) => refine(data, base, samples(n, offset), undefined, prior) }
}

test('a released contact window keeps one grid without retaining its survey or a pit', t => {
  const { mesh, build } = setup(t)
  const cuts = [bed(0, 0, 4, 3)]
  const a = build(-90)
  bindSurface(mesh, a, cuts, true)
  const vertexBuffer = mesh.getVertexBuffer('position')
  const indexBuffer = mesh.geometry.getIndexBuffer()
  const spare = spareDetail(a, mesh.getIndices())
  mesh.setEnabled(false)
  assert.ok(spare)
  assert.equal('east' in spare, false)
  assert.equal('south' in spare, false)
  assert.equal('nested' in spare, false)
  assert.equal(spareDetail(undefined, mesh.getIndices()), undefined)
  const b = build(90, spare)
  assert.deepEqual(b, build(90))
  for (const key of Object.keys(spare)) assert.equal(a[key], b[key], key)
  bindSurface(mesh, b, cuts, true)
  mesh.setEnabled(true)
  assert.equal(mesh.getVertexBuffer('position'), vertexBuffer)
  assert.equal(mesh.geometry.getIndexBuffer(), indexBuffer)
  const c = build(0, spareDetail(b, mesh.getIndices()))
  bindSurface(mesh, c, cuts, true)
  assert.equal(spareDetail(c, mesh.getIndices()), undefined)
  assert.notEqual(mesh.geometry.getIndexBuffer(), indexBuffer)
  const small = build(15, spare, 17)
  assert.notEqual(small.position, spare.position)
  assert.deepEqual(small, build(15, undefined, 17))
})

test('zero material skips follow actual uploads through loss, transitions and negative zero', t => {
  const { mesh, scene, build } = setup(t)
  const control = new Mesh('Reference', scene)
  let latest = build(-95)
  bindSurface(mesh, latest, undefined, true)
  const uploads = {}
  const resident = {}
  for (const kind of mesh.getVerticesDataKinds()) {
    const buffer = mesh.getVertexBuffer(kind)
    const update = buffer.update.bind(buffer)
    resident[kind] = mesh.getVerticesData(kind).slice()
    buffer.update = data => {
      uploads[kind] = (uploads[kind] ?? 0) + 1
      if (kind === 'uv') {
        // Capture the actual upload rather than the mutable survey arrays.
        // All three streams must be addressable within this same stride.
        for (const [field, width, offset] of [['uv', 2, 0], ['normal', 3, 2], ['climate', 4, 5]]) {
          const part = mesh.getVertexBuffer(field)
          assert.equal(part.getBuffer(), buffer.getBuffer())
          assert.equal(part.byteStride, 36)
          assert.equal(part.byteOffset, offset * 4)
          assert.equal(part.getSize(), width)
          const values = new Float32Array(mesh.getTotalVertices() * width)
          for (let i = 0; i < values.length; i++) values[i] = data[Math.floor(i / width) * 9 + offset + i % width]
          resident[field] = values
        }
      } else resident[kind] = data.slice()
      update(data)
    }
  }
  let frame = 0
  function show(weight = 0) {
    const offset = frame++ * 11 - 60
    latest = build(offset, latest)
    latest.mineral[latest.mineral.length - 1] = weight
    latest.grass[3] = weight
    latest.burnt[1234] = weight
    // The shader can take raw, unfeathered heights at the patch boundary.
    latest.position[1] = 94 + offset
    latest.position[latest.position.length - 2] = -870 - offset
    latest.position[4] = 410 - offset
    bindSurface(mesh, latest, undefined, true)
    bindSurface(control, latest)
    for (const kind of mesh.getVerticesDataKinds())
      assert.deepEqual(resident[kind], control.getVerticesData(kind), kind)
    for (const corner of ['minimum', 'maximum']) {
      const expected = control.getBoundingInfo().boundingBox[corner].asArray()
      assert.deepEqual(mesh.getBoundingInfo().boundingBox[corner].asArray(), expected)
      assert.deepEqual(mesh.geometry.extend[corner].asArray(), expected)
    }
  }
  show()
  show()
  for (const kind of ['arid', 'pasture', 'burnt']) assert.ok((uploads[kind] ?? 0) <= 1)
  for (const value of [2 ** -149, -0, 1, 0]) {
    const before = uploads.burnt ?? 0
    show(value)
    for (const kind of ['arid', 'pasture', 'burnt']) assert.equal(uploads[kind], before + 1)
  }
  const before = uploads.burnt
  mesh.geometry._rebuild()
  show()
  assert.equal(uploads.burnt, before)
  show(0.375)
  assert.equal(uploads.burnt, before + 1)
  assert.equal(uploads.position, frame)
  assert.equal(uploads.uv, frame)
  assert.equal(uploads.normal, undefined)
  assert.equal(uploads.climate, undefined)
})

test('reversing after an expired packet and braking at a cut match a fresh grid', t => {
  const { mesh, scene, build } = setup(t)
  const reference = new Mesh('Fresh contact', scene)
  const cuts = [bed(-36, 0, 7, 11)]
  let current
  for (const x of [114, 185, 42, -70, -132, -61, -50, -44, -40, -38, -39, -70, -102, 85]) {
    const released = current && Math.abs(x - current.east[16]) >= 120
    if (released) mesh.setEnabled(false)
    if (x === -70) mesh.geometry._rebuild()
    const storage = released ? spareDetail(current, mesh.getIndices()) : current
    current = build(x, storage)
    bindSurface(mesh, current, cuts, true)
    mesh.setEnabled(true)
    bindSurface(reference, build(x), cuts)
    assert.deepEqual(mesh.getIndices(), reference.getIndices())
    for (const kind of mesh.getVerticesDataKinds())
      assert.deepEqual(mesh.getVerticesData(kind), reference.getVerticesData(kind), kind)
    assert.equal(mesh.getBoundingInfo().boundingSphere.radius, reference.getBoundingInfo().boundingSphere.radius)
  }
})
