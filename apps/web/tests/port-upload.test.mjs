import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { TerminalMaterial } = await import('../src/sandbox/port/exterior/material.ts')
const { Works, tile } = await import('../src/sandbox/port/kit.ts')
const { installWorks, uploadWorks, worksMesh } = await import('../src/sandbox/port/upload.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { finish } = await import('../src/sandbox/view/slices.ts')
const { uploadShell } = await import('../src/sandbox/vessel/upload.ts')
const { reliefs } = await import('../src/sandbox/port/relief.ts')
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { fixedBatch } = await import('../src/sandbox/port/fixedBatch.ts')
const { raiseAtOnce } = await import('../src/sandbox/port/raise.ts')
const { traction, writeDrive } = await import('../src/sandbox/motorpool/traction.ts')
const { concourse, concoursePlan } = await import('../src/sandbox/metropolis/concourse/index.ts')
hooks.deregister()

function setup(t) {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    root = new TransformNode('yard', scene)
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  const camera = new FreeCamera('inspection', new Vector3(200, 2, -10), scene)
  scene.activeCamera = camera
  camera.getViewMatrix(true)
  const uploads = [],
    writes = [],
    live = new WeakMap()
  const create = engine.createVertexBuffer.bind(engine)
  engine.createVertexBuffer = (data, ...rest) => {
    uploads.push(data.byteLength ?? data.length * 4)
    return create(data, ...rest)
  }
  const dynamic = engine.createDynamicVertexBuffer.bind(engine)
  engine.createDynamicVertexBuffer = (data, ...rest) => {
    const b = dynamic(data, ...rest)
    const bytes =
      typeof data === 'number'
        ? new Uint8Array(data)
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice()
    b.capacity = bytes.length
    live.set(b, bytes)
    return b
  }
  const update = engine.updateDynamicVertexBuffer.bind(engine)
  engine.updateDynamicVertexBuffer = (buffer, data, start = 0, length = data.byteLength) => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, length)
    live.get(buffer).set(bytes, start)
    writes.push(length)
    update(buffer, data, start, length)
  }
  return { scene, root, camera, uploads, writes, live }
}

function fixture() {
  const w = new Works()
  w.smallEquipment = true
  w.box(0x847062, [156.571, 1.414, -70.98], [131.231, 0.4, 11.1])
  w.articulated(-2.5, () => w.box(0x285693, [131, 3, 4], [1, 8, 1]), 0.4)
  w.face(tile.glazing, 110, 4, 10, 4, 5, 1)
  w.lamp([0, 2, 3], 0x991166, 8, 4)
  return w
}

test('a terminal publishes metric bounds, fitted glass and equipment tags together', (t) => {
  const { scene, root, uploads } = setup(t)
  const w = fixture(),
    positions = Float32Array.from(w.g.pos)
  const [start, end] = w.uniforms[0],
    [face] = w.faces
  const work = worksMesh(w, null, root, 'terminal')
  let step,
    premature = 0
  do {
    step = work.next()
    if (!step.done) premature += scene.meshes.length
  } while (!step.done)
  const mesh = step.value
  const channels = mesh.getVerticesDataKinds()
  const hash = createHash('sha256')
  for (const key of channels.slice().sort()) hash.update(mesh.getVerticesData(key))
  t.diagnostic(
    JSON.stringify({
      premature,
      calls: uploads.length,
      bytes: uploads.reduce((a, b) => a + b, 0),
      hash: hash.digest('hex'),
    }),
  )
  assert.deepEqual(mesh.getVerticesData('position'), positions)
  const uv = mesh.getVerticesData('uv')
  for (let i = 0; i < start; i++) assert.equal(uv[2 * i + 1], Math.fround(-1.8))
  for (let i = start; i < end; i++) assert.equal(uv[2 * i + 1], -2.5)
  assert.equal(mesh.getVerticesData('portFace')[4 * face.at + 2], tile.glazing)
  assert.equal(w.lamps.length, 1)
  assert.equal(w.g.pos.length, 0)
  assert(!mesh.isPickable)
  assert.equal(
    mesh.getBoundingInfo().boundingBox.maximum.x,
    Math.max(...positions.filter((_, i) => i % 3 === 0)),
  )
  assert.equal(uploads.length, channels.length)
  assert.equal(premature, 0)
})

test('only the lit shell can omit detail UVs, including after restoring its buffers', (t) => {
  const { scene, root, uploads } = setup(t)
  const metal = new TerminalMaterial(scene, {time:0, climate:0}, {}, {})
  const w = fixture()
  w.relief = { width: 2, height: 2, top: 1, bottom: -1 }
  const part = finish(prepareWorks(w))
  const mesh = installWorks(part, metal, root, 'lit')
  const expected = ['position', 'normal', 'color', 'uv', 'portFace']
  const verify = () => {
    assert.deepEqual(mesh.getVerticesDataKinds().sort(), [...expected].sort())
    for (const kind of expected)
      assert.deepEqual(mesh.getVerticesData(kind), kind === 'portFace' ? part.panel : part.data[kind])
    assert.equal(reliefs.has(mesh), false)
    assert.equal(uploads.length, expected.length)
  }
  verify()
  uploads.length = 0
  mesh.geometry._rebuild()
  scene.getEngine().onContextRestoredObservable.notifyObservers(scene.getEngine())
  verify()
  const compare = (m, survey = false) => {
    const other = installWorks(part, m, root, 'kept', survey)
    assert.deepEqual(other.getVerticesData('uv2'), part.data.uv2)
    for (const kind of expected)
      assert.deepEqual(other.getVerticesData(kind), mesh.getVerticesData(kind))
  }
  compare(metal, true)
  const other = new StandardMaterial(metal.name, scene)
  other.detailMap.isEnabled = true
  compare(other)
  other.detailMap.isEnabled = false
  compare(other)
  other.disableLighting = true
  compare(other)
})

test('hardware, transfer texture and optical glass keep their own channels', (t) => {
  const { scene, root } = setup(t)
  const craft = fixture()
  const hull = uploadShell(craft.g, 'hull', root, scene, null, 'plates')
  const fleet = uploadShell(fixture().g, 'fleet', root, scene, null, 'bounce')
  assert.deepEqual(hull.getVerticesData('color'), fleet.getVerticesData('color'))
  assert.equal(hull.getVerticesData('plate').length, craft.g.pos.length)
  assert(!fleet.isVerticesDataPresent('plate'))
  for (const kind of ['bent', 'transfer']) {
    assert.equal(fleet.getVerticesData(kind).length, craft.g.pos.length)
    assert(!hull.isVerticesDataPresent(kind))
  }
  assert(hull.getVerticesData('plate').every(value => value === 0))
  const wall = new Works()
  wall.box(0x918888, [0, 1, 0], [1, 2, 0.2])
  wall.relief = { width: 2, height: 2, top: 1, bottom: -1 }
  const mesh = uploadWorks(wall, null, root, 'survey')
  assert(reliefs.has(mesh))
  mesh.dispose()
  assert(!reliefs.has(mesh))
  const glass = new Works()
  glass.g.box([0x325486, 0.6, 75], [1, 1, 0], [2, 1, 0.1])
  const pane = uploadWorks(glass, null, root, 'optics')
  assert(pane.hasVertexAlpha)
  assert(pane.getVerticesData('color').every((n, i) => i % 4 !== 3 || n === Math.fround(0.32)))
  assert.equal(pane.getVerticesData('portFace')[2], 75)
})

test('paused, moving and replayed yard poses retain drive and lamp commands without duplicate writes', (t) => {
  const { scene, root, camera, writes, live } = setup(t)
  const yard = new Yard(new Works())
  const build = (w) => {
    w.box(0x331112, [0, 0, 0], [5, 2, 2])
    w.lamp([0, 1, 2])
  }
  const track = (time) => [time, 0, 0]
  const parked = () => [40, 0, 0]
  traction(track, 'tug', (time) => time)
  yard.motion('tug', build, track, parked)
  yard.detail('tug', build, 15)
  const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
  const base = scene.meshes.find((m) => m.name.startsWith('tug'))
  const gpu = (m, k) => m.getVertexBuffer(k).getBuffer()
  const read = (m, k) => new Float32Array(live.get(gpu(m, k)).buffer)
  function check(m, x, time) {
    assert.equal(read(m, 'world0')[12], x)
    const phase = new Float32Array(4),
      demand = new Float32Array(4)
    writeDrive(track, time, track(time), phase, 0, demand)
    assert.deepEqual(read(m, 'motorPhase').slice(0, 4), phase)
    assert.deepEqual(read(m, 'motorDemand').slice(0, 4), demand)
    assert.deepEqual(yard.movingLights.lamps[0].at, [x, 1, 2])
  }
  standing.update(0)
  writes.length = 0
  for (let i = 0; i < 120; i++) standing.update(0)
  const paused = writes.splice(0)
  t.diagnostic(
    '120 paused frames, ' + paused.length + ' writes, ' + paused.reduce((a, b) => a + b, 0) + ' bytes',
  )
  standing.update(9)
  check(base, 9, 9)
  camera.position.set(9, 1, 0)
  camera.getViewMatrix(true)
  standing.update(9)
  const close = scene.meshes.find((m) => m.name.includes(' • close'))
  assert.equal(base.thinInstanceCount, 1)
  assert.equal(close.thinInstanceCount, 1)
  assert.equal(read(base, 'world0')[12], 40)
  check(close, 9, 9)
  const previous = gpu(close, 'world0')
  close.getVertexBuffer('world0')._rebuild()
  assert.notEqual(gpu(close, 'world0'), previous)
  standing.update(9)
  check(close, 9, 9)
  camera.position.set(200, 1, 0)
  camera.getViewMatrix(true)
  standing.update(0)
  assert.equal(base.thinInstanceCount, 2)
  assert.equal(read(base, 'world0')[28], 40)
  check(base, 0, 0)
  assert.equal(paused.length, 0)
})

test('hidden tugs still move the beacons but do not sample steering until submitted', (t) => {
  const { scene, root, camera, live } = setup(t)
  const yard = new Yard(new Works())
  const samples = []
  const track = (time) => {
    samples.push(time)
    return [200 + time, 0, -490]
  }
  traction(track, 'tug', (time) => time * time)
  yard.motion('service tug', (w) => {
    w.box(0x888888, [0, 1, 0], [4, 2, 4])
    w.lamp([0, 2, 1])
  }, track)
  const service = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
  const mesh = scene.meshes.find(m => m.name.startsWith('service tug'))
  samples.length = 0
  service.update(20, true)
  assert.equal(mesh.thinInstanceCount, 0)
  assert.deepEqual(samples, [20])
  assert.deepEqual(yard.movingLights.lamps[0].at, [220, 2, -489])
  // An immediate turn and a reverse seek must publish the actual drive
  // at the new time, even if every intervening drawing was skipped.
  camera.rotation.y = Math.PI
  camera.getViewMatrix(true)
  service.update(2, true)
  assert.equal(mesh.thinInstanceCount, 1)
  const phase = new Float32Array(4), demand = new Float32Array(4)
  writeDrive(track, 2, track(2), phase, 0, demand)
  for (const [key, expected] of [['motorPhase', phase], ['motorDemand', demand]]) {
    const buffer = mesh.getVertexBuffer(key).getBuffer()
    assert.deepEqual(new Float32Array(live.get(buffer).buffer).slice(0, 4), expected)
  }
})

test('a restored visible matrix prefix cannot hide missing instances when the view widens', (t) => {
  const { scene, root, camera, writes, live } = setup(t)
  const yard = new Yard(new Works())
  const model = (w) => w.box(0x887766, [0, 1, 0], [2, 2, 2])
  yard.motion(
    'pair',
    model,
    (t) => [200 + t, 0, 0],
    () => [10, 0, 0],
  )
  yard.detail('pair', model, 15)
  const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
  const main = scene.meshes.find((m) => m.name.startsWith('pair'))
  const positions = () => new Float32Array(live.get(main.getVertexBuffer('world0').getBuffer()).buffer)
  camera.position.set(10, 1, 0)
  camera.getViewMatrix(true)
  standing.update(1)
  assert.equal(main.thinInstanceCount, 1)
  assert.equal(positions()[12], 201)
  main.getVertexBuffer('world0')._rebuild()
  // A rebuilt vertex buffer recovers its capacity but needs its visible prefix uploaded.
  assert.equal(positions()[12], 0)
  writes.length = 0
  standing.update(1)
  assert.equal(positions()[12], 201)
  assert.equal(positions()[28], 0)
  camera.position.set(80, 1, 0)
  camera.getViewMatrix(true)
  standing.update(1)
  assert.equal(main.thinInstanceCount, 2)
  assert.equal(positions()[12], 201)
  assert.equal(positions()[28], 10)
  assert.deepEqual(writes, [64, 128])
})

test('fixed city batches preserve slot order, re-upload only changed spans and recover wider views', t => {
  const { root, writes, live } = setup(t)
  const works = new Works()
  works.box(0x765432, [0, 0, 0], [4, 8, 2])
  const mesh = uploadWorks(works, null, root, 'houses')
  const source = new Float32Array(16 * 32)
  for (let i = 0; i < 32; i++) {
    const offset = i * 16
    source[offset] = source[offset + 5] = source[offset + 10] = source[offset + 15] = 1
    source[offset + 12] = i * 100 + 2
    source[offset + 14] = -i
  }
  const target = source.slice()
  const batch = fixedBatch(mesh, source, target, true)
  const publish = (selection, bytes, visible = selection.length) => {
    writes.length = 0
    for (let i = 0; i < selection.length; i++) batch.put(i * 16, selection[i] * 16)
    mesh.thinInstanceCount = visible
    batch.upload()
    assert.deepEqual(writes, bytes)
    const actual = live.get(mesh.getVertexBuffer('world0').getBuffer())
    assert.deepEqual(actual.subarray(0, visible * 64), new Uint8Array(target.buffer, 0, visible * 64))
    for (let i = 0; i < visible; i++) {
      const n = selection[i] * 16
      assert.deepEqual(target.subarray(i * 16, i * 16 + 16), source.subarray(n, n + 16))
    }
    if (visible) {
      const selected = selection.slice(0, visible)
      assert.equal(mesh.getBoundingInfo().minimum.x, 100 * Math.min(...selected))
      assert.equal(mesh.getBoundingInfo().maximum.x, 100 * Math.max(...selected) + 4)
    }
  }
  publish([0, 1, 2, 3, 4], [])
  publish([0, 1, 12, 3, 4], [64])
  publish([0, 1, 12], [])
  publish([0, 1, 12, 3, 4], [])
  publish([0, 2, 12, 9, 4], [192])
  publish([], [])
  mesh.getVertexBuffer('world0')._rebuild()
  publish([0, 2], [128])
  publish([0, 2, 12, 9, 4], [192])
  publish([0, 1, 2, 3, 4], [64], 2)
  publish([0, 1, 2, 3, 4], [192])
})

test('lamps change while the draw matrix and wheel phase stay fixed', (t) => {
  const { scene, root, writes, live } = setup(t)
  const yard = new Yard(new Works())
  const track = () => [0, 0, 0]
  traction(track, 'tug', (t) => (t < 0.5 ? 0 : 2 * (t - 1)))
  yard.motion('parked', (w) => w.box(0x555555, [0, 0, 0], [4, 2, 2]), track)
  const standing = raiseAtOnce(yard, root, { material: null, apron: null, street: null })
  const rig = scene.meshes.find((m) => m.name.startsWith('parked'))
  const read = (kind) => new Float32Array(live.get(rig.getVertexBuffer(kind).getBuffer()).buffer)
  standing.update(0)
  const held = read('motorDemand')[3]
  const prior = read('motorPhase').slice()
  writes.length = 0
  standing.update(1)
  assert.deepEqual(read('motorPhase'), prior)
  assert.notEqual(read('motorDemand')[3], held)
  assert.deepEqual(writes, [16])
  standing.update(2)
  assert.notDeepEqual(read('motorPhase'), prior)
  assert(writes.every((length) => length === 16))
})

// Match the camera sequence and sites in concourse.test.mjs. Count calls and
// bytes at the engine boundary, independent of host load and GPU timings.
for (const level of ['near', 'far']) {
  test(level + ' stations preserve every visible pose when switching detail', (t) => {
    const { scene, root, camera, uploads, writes, live } = setup(t)
    const yard = new Yard(new Works()),
      material = new StandardMaterial('concourse', scene)
    const designs = Object.keys(concoursePlan)
    const sites = Array.from({ length: level === 'far' ? 120 : 2 }, (_, i) => ({
      x: 430 * i,
      z: 206 * i,
      turn: i * 0.43,
      design: designs[i % 2],
      seed: i,
      base: 0,
      links: [true, true],
    }))
    concourse(yard, sites, level)
    const standing = raiseAtOnce(yard, root, { material, apron: material, street: material })
    const hash = createHash('sha256')
    for (const point of [
      [20, 14, 14],
      [-24, 17, -15],
      [12, 1200, 6],
      [22, 13, 16],
    ]) {
      camera.position.set(...point)
      camera.getViewMatrix(true)
      standing.update(3, true)
      for (const mesh of root.getChildMeshes()) {
        hash.update(mesh.name + ' ' + mesh.isVisible + ' ' + mesh.thinInstanceCount)
        for (const kind of [
          'position',
          'normal',
          'color',
          'uv',
          'uv2',
          'portFace',
          'bent',
          'transfer',
        ]) {
          const channel = mesh.getVerticesData(kind)
          if (channel) hash.update(channel)
        }
        if (!mesh.thinInstanceCount) continue
        const matrices = mesh._thinInstanceDataStorage.matrixData.subarray(
          0,
          16 * mesh.thinInstanceCount,
        )
        hash.update(matrices)
        const submitted = live.get(mesh.getVertexBuffer('world0').getBuffer())
        if (submitted)
          assert.deepEqual(
            submitted.subarray(0, matrices.byteLength),
            new Uint8Array(matrices.buffer, matrices.byteOffset, matrices.byteLength),
          )
      }
    }
    const movement = writes.splice(0)
    for (let frame = 0; frame < 120; frame++) standing.update(3, true)
    t.diagnostic(
      JSON.stringify({
        meshes: scene.meshes.length,
        staticUploads: uploads.length,
        staticBytes: uploads.reduce((a, b) => a + b, 0),
        movingUpdates: movement.length,
        pausedUpdates: writes.length,
        hash: hash.digest('hex'),
      }),
    )
    assert.equal(writes.length, 0)
  })
}
