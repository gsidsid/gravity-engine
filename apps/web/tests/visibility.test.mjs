import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { orderParts } = await import('../src/sandbox/visibility/islands.ts')
const { installVisibility } = await import('../src/sandbox/visibility/index.ts')
hooks.deregister()

// Two flat-shaded sheets meet on duplicated edge positions. A separate
// fitting and an even smaller lit marker have their own vertices.
test('cull a complete fitting and preserve seams, the largest form and lamp', () => {
  const p = [
    0, 0, 0, 3, 0, 0, 3, 4, 0, 3, 4, 0, 0, 4, 0, 0, 0, 0, 4, 0, 0, 4.1, 0, 0, 4, 0.1, 0, 5, 0, 0, 5.08,
    0, 0, 5, 0.08, 0,
  ]
  const i = [6, 7, 8, 0, 1, 2, 9, 10, 11, 3, 4, 5]
  const uv = new Float32Array(24)
  uv[19] = -13
  const parts = orderParts(p, i, uv)
  assert.equal(parts.count(0), 12)
  assert.equal(parts.count(0.01), 9)
  assert.equal(parts.count(500), 9)
  assert.deepEqual([...parts.ordered.slice(-3)], [6, 7, 8])
  assert.deepEqual(
    [...parts.ordered].sort((a, b) => a - b),
    i.toSorted((a, b) => a - b),
  )
  assert.equal(orderParts(p, [0, 1, 12], uv), undefined)
  assert.equal(orderParts(p, [0, 1, 1.5], uv), undefined)
  assert.equal(orderParts(p, [0, 1], uv), undefined)
  p[0] = Infinity
  assert.equal(orderParts(p, i, uv), undefined)
})

test('reverse merges and duplicate seams preserve every triangle in its original winding', () => {
  const positions = [0, 0, 0, 1, 0, 0, 1, 1, 0]
  const indices = [0, 1, 2]
  for (let k = 1; k < 42; k++) {
    const i = positions.length / 3
    positions.push(k + 1, 0, 0, k, 0, 0, k + 1, 1, 0)
    indices.push(i, i + 1, i + 2)
  }
  const parts = orderParts(positions, indices, new Float32Array((positions.length / 3) * 2))
  assert.equal(parts.count(1000), indices.length)
  assert.deepEqual([...parts.ordered], indices)
})

test('a thin handrail remains when a shorter strip of identical area disappears', () => {
  const positions = [
    0, 0, 0, 5, 0, 0, 5, 5, 0, 0, 1, 0, 3, 1, 0, 3, 1.001, 0, 1, 2, 0, 1.1, 2, 0, 1.1, 2.03, 0,
  ]
  const parts = orderParts(positions, [0, 1, 2, 6, 7, 8, 3, 4, 5], new Float32Array(18))
  assert.equal(parts.count(0.01), 6)
  assert.deepEqual([...parts.ordered.slice(3, 6)], [3, 4, 5])
})

function batch(scene) {
  const mesh = new Mesh('Test rig • launch facilities', scene)
  mesh.metadata = { gravityMobile: true }
  const p = [],
    indices = []
  // A rigid shell, plus enough small parts to warrant a reduced draw.
  for (let j = 0; j < 401; j++) {
    const x = (j % 20) * 0.25,
      z = Math.floor(j / 20) * 0.25,
      width = j ? 0.036 : 5
    p.push(x, 0, z, x + width, 0, z, x, width, z)
    indices.push(3 * j, 3 * j + 1, 3 * j + 2)
  }
  mesh.setVerticesData('position', new Float32Array(p))
  mesh.setVerticesData('uv', new Float32Array((p.length / 3) * 2))
  mesh.setIndices(indices)
  const matrices = new Float32Array(32)
  Matrix.Translation(0, 0, -1700).copyToArray(matrices, 0)
  Matrix.Translation(0, 0, -2400).copyToArray(matrices, 16)
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
  mesh.computeWorldMatrix(true)
  return { mesh, matrices, indices }
}

test('read live instance matrices only for the main draw, restore before probes and dispose cleanly', () => {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = new FreeCamera('eye', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(0, 0, -1))
  camera.maxZ = 52000
  scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
  scene.activeCamera = camera
  const { mesh, matrices, indices } = batch(scene)
  const close = batch(scene)
  close.mesh.name = 'Test rig • close • launch facilities'
  const originalCount = indices.length
  const renderer = installVisibility(scene, camera)
  const count = () => mesh.subMeshes[0].indexCount
  const begin = () => scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
  const end = () => scene.onAfterDrawPhaseObservable.notifyObservers(scene)
  try {
    assert.equal(count(), originalCount)
    begin()
    assert.equal(count(), 3)
    assert.equal(close.mesh.subMeshes[0].indexCount, originalCount)
    end()
    assert.equal(count(), originalCount)
    Matrix.Translation(0, 0, -30).copyToArray(matrices, 16)
    mesh.thinInstanceBufferUpdated('matrix')
    begin()
    assert.equal(count(), originalCount)
    end()
    // The post-process may be quarter resolution. Area decisions still
    // use the full output, independent of the current render target.
    engine.getRenderWidth = (screen) => (screen ? 1280 : 320)
    engine.getRenderHeight = (screen) => (screen ? 720 : 181)
    const projection = camera.getProjectionMatrix
    camera.getProjectionMatrix = () => assert.fail('draw phase rebuilt the restored lens')
    Matrix.Translation(0, 0, -95).copyToArray(matrices, 16)
    mesh.thinInstanceBufferUpdated('matrix')
    begin()
    assert.equal(count(), originalCount)
    end()
    camera.getProjectionMatrix = projection
    mesh.thinInstanceCount = 1
    begin()
    assert.equal(count(), 3)
    end()
    scene.activeCameras = [camera]
    begin()
    assert.equal(count(), originalCount)
    end()
    scene.activeCameras = null
    camera.mode = FreeCamera.ORTHOGRAPHIC_CAMERA
    begin()
    assert.equal(count(), originalCount)
    end()
    camera.mode = FreeCamera.PERSPECTIVE_CAMERA
    begin()
    assert.equal(count(), 3)
    renderer.dispose()
    assert.equal(count(), originalCount)
    assert.equal(mesh.getIndices(), indices)
    begin()
    assert.equal(count(), originalCount)
    end()
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('opaque occluders precede terrain and sky, while the default order is restored on disposal', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const camera = new FreeCamera('eye', Vector3.Zero(), scene)
  let compare
  scene.setRenderingOrder = (group, ordering) => {
    assert.equal(group, 0)
    compare = ordering
  }
  const renderer = installVisibility(scene, camera)
  try {
    const groups = [
      'sky',
      'Geological surface',
      'Ground 1:3:-2',
      'Contact surface',
      'Apron • landing surface',
      'Yard • pavement',
      'Terminal',
      'ship',
      'other',
    ]
    const entries = groups.map((name, uniqueId) => ({
      getMesh: () => ({
        name,
        material: {
          name:
            name === 'Terminal'
              ? 'Terminal • shell and glazing'
              : name.startsWith('Ground ')
                ? 'Mountain ecology'
                : name,
          uniqueId,
        },
      }),
    }))
    assert.deepEqual(
      entries.toSorted(compare).map((x) => x.getMesh().name),
      [
        'ship',
        'other',
        'Terminal',
        'Yard • pavement',
        'Apron • landing surface',
        'Contact surface',
        'Geological surface',
        'Ground 1:3:-2',
        'sky',
      ],
    )
    renderer.dispose()
    assert.equal(compare, undefined)
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('handle post-load meshes and remove temporary draw state if the port unloads', async () => {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  const scene = new Scene(engine)
  const camera = new FreeCamera('eye', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(0, 0, 1))
  scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
  const renderer = installVisibility(scene, camera)
  const begin = () => scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
  const end = () => scene.onAfterDrawPhaseObservable.notifyObservers(scene)
  const added = (mesh) =>
    new Promise((resolve) => {
      const observer = scene.onNewMeshAddedObservable.add((candidate) => {
        if (candidate === mesh) {
          observer.remove()
          resolve()
        }
      })
    })
  try {
    const live = batch(scene)
    const old = batch(scene)
    scene.removeMesh(old.mesh)
    // Babylon notifies after the application finishes setting metadata,
    // which can also be after the route has already been unloaded.
    await added(old.mesh)
    begin()
    assert.equal(live.mesh.subMeshes[0].indexCount, 3)
    assert.equal(old.mesh.getIndices(), old.indices)
    assert.equal(old.mesh.subMeshes[0].indexCount, old.indices.length)
    scene.removeMesh(live.mesh)
    assert.equal(live.mesh.getIndices(), live.indices)
    assert.equal(live.mesh.subMeshes[0].indexCount, live.indices.length)
    end()
    scene.addMesh(live.mesh)
    await added(live.mesh)
    begin()
    assert.equal(live.mesh.subMeshes[0].indexCount, 3)
    live.mesh.dispose()
    end()
    old.mesh.dispose()
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

// Record Babylon's attribute overrides and indexed submissions without a GPU.
// NullEngine supplies the same camera, instance and draw-range state as WebGL.
function captureEngine() {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  engine.getCaps().vertexArrayObject = true
  const calls = [],
    uploads = [],
    bindings = [],
    released = []
  engine.recordVertexArrayObject = (_vertices, _index, _effect, override) => ({ override })
  engine.bindVertexArrayObject = (vao) => bindings.push(vao)
  engine.releaseVertexArrayObject = (vao) => released.push(vao)
  engine.drawElementsType = (...args) => calls.push(args)
  engine.updateDynamicVertexBuffer = (_buffer, data, _offset, length) =>
    uploads.push(data.slice(0, length / 4))
  const scene = new Scene(engine)
  const camera = new FreeCamera('eye', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(0, 0, 1))
  camera.maxZ = 52000
  scene.activeCamera = camera
  scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
  const begin = () => scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
  const end = () => scene.onAfterDrawPhaseObservable.notifyObservers(scene)
  return { engine, scene, camera, calls, uploads, bindings, released, begin, end }
}

test('one shared silhouette and one near-only draw retain moving attributes and never replace source buffers', async () => {
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const { engine, scene, camera, calls, uploads, bindings, released, begin, end } = captureEngine()
  const { mesh, indices } = batch(scene)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('rig', scene)
  const data = new Float32Array(16 * 12)
  for (let j = 0; j < 12; j++)
    Matrix.Translation(0, 0, j === 1 ? 35 : j === 5 ? -230 : 1800 + j).copyToArray(data, 16 * j)
  const phase = Float32Array.from({ length: 48 }, (_, i) => i + 0.5)
  const demand = Float32Array.from({ length: 48 }, (_, i) => i + 100.25)
  mesh.thinInstanceSetBuffer('matrix', data, 16, false)
  mesh.thinInstanceSetBuffer('motorPhase', phase, 4, false)
  mesh.thinInstanceSetBuffer('motorDemand', demand, 4, false)
  const source = mesh.getVertexBuffer('world0')
  const renderer = installVisibility(scene, camera)
  try {
    const sub = mesh.subMeshes[0]
    begin()
    assert.equal(mesh.thinInstanceCount, 1)
    assert.equal(sub.indexStart, 3)
    assert.equal(sub.indexCount, indices.length - 3)
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.deepEqual(calls, [[0, 0, 3, 11]])
    const active = uploads.at(-1)
    assert.equal(active.length, 24 * 11)
    assert.equal(active[14], 35)
    assert.deepEqual([...active.slice(16, 24)], [...phase.slice(4, 8), ...demand.slice(4, 8)])
    assert.equal(bindings[0].override.motorDemand.byteStride, 24 * 4)
    assert.equal(mesh.getVertexBuffer('world0'), source)
    end()
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(bindings.length, 1)
    assert.equal(mesh.thinInstanceCount, 12)
    assert.equal(sub.indexStart, 0)
    assert.equal(sub.indexCount, indices.length)
    assert.equal(mesh._thinInstanceDataStorage.matrixData, data)
    assert.equal(mesh._userThinInstanceBuffersStorage.data.motorPhase, phase)
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(released.length, 0)
    Matrix.Translation(0, 0, -200).copyToArray(data, 16)
    Matrix.Translation(0, 0, 32).copyToArray(data, 80)
    phase[20] = 99
    begin()
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(uploads.at(-1)[14], 32)
    assert.equal(uploads.at(-1)[16], 99)
    assert.equal(bindings.length, 2)
    renderer.dispose()
    assert.equal(mesh.thinInstanceCount, 12)
    assert.equal(mesh.getIndices(), indices)
    assert.equal(released.length, 1)
    assert.equal(released[0], bindings[1])
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('static pages preserve canopy records, refresh on streaming and restore full draws', async () => {
  const { Buffer } = await import('@babylonjs/core/Buffers/buffer.js')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const { engine, scene, camera, uploads, begin, end } = captureEngine()
  const mesh = new Mesh('Canopy', scene)
  mesh.metadata = { skipRadiance: true }
  mesh.isPickable = false
  mesh.material = new StandardMaterial('forest', scene)
  mesh.setVerticesData('position', [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0])
  mesh.setIndices([0, 1, 2, 1, 2, 3])
  const streams = []
  function plant(flip) {
    const records = new Float32Array(3600 * 8)
    for (let i = 0; i < 3600; i++)
      records.set([0, 0, i < 1800 === flip ? 500 : -500, 4, 0.25, 0.5, i, 1], 8 * i)
    const stream = new Buffer(engine, records, false, 8, false, true)
    streams.push(stream)
    mesh.setVerticesBuffer(stream.createVertexBuffer('origin', 0, 4, 8, true))
    mesh.setVerticesBuffer(stream.createVertexBuffer('detail', 4, 4, 8, true))
    mesh.forcedInstanceCount = 3600
    mesh.computeWorldMatrix(true)
    return records
  }
  const first = plant(false)
  const renderer = installVisibility(scene, camera)
  try {
    begin()
    assert.equal(mesh.forcedInstanceCount, 1800)
    assert.deepEqual(uploads.at(-1), first.slice(1800 * 8))
    end()
    assert.equal(mesh.forcedInstanceCount, 3600)
    const n = uploads.length
    begin()
    end()
    assert.equal(uploads.length, n)
    const next = plant(true)
    begin()
    assert.equal(mesh.forcedInstanceCount, 1800)
    assert.deepEqual(uploads.at(-1), next.slice(0, 1800 * 8))
    end()
    assert.equal(mesh.getVertexBuffer('origin').getData(), next)
  } finally {
    renderer.dispose()
    for (const stream of streams) stream.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('district stamps follow each visible matrix and immutable placements upload only on a visibility change', async () => {
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const { engine, scene, camera, uploads, begin, end } = captureEngine()
  const { mesh, indices } = batch(scene)
  mesh.name = 'District equipment 0 mass'
  mesh.metadata = { skipRadiance: true }
  mesh.isPickable = false
  mesh.material = new StandardMaterial('Industrial finishes', scene)
  const data = new Float32Array(16 * 12)
  const stamp = Float32Array.from({ length: 48 }, (_, i) => i + 0.5)
  for (let j = 0; j < 12; j++) Matrix.Translation(j, 0, j % 2 ? 300 : -300).copyToArray(data, j * 16)
  mesh.thinInstanceSetBuffer('matrix', data, 16, true)
  mesh.thinInstanceSetBuffer('stamp', stamp, 4, true)
  const renderer = installVisibility(scene, camera)
  const point = (x, z) => {
    camera.setTarget(new Vector3(x, 0, z))
    scene.setTransformMatrix(camera.getViewMatrix(true), camera.getProjectionMatrix(true))
  }
  try {
    begin()
    assert.equal(mesh.thinInstanceCount, 6)
    for (let i = 0; i < 6; i++) {
      assert.equal(uploads.at(-1)[20 * i + 12], 2 * i + 1)
      assert.equal(uploads.at(-1)[20 * i + 16], stamp[4 * (2 * i + 1)])
    }
    end()
    const before = uploads.length
    begin()
    end()
    assert.equal(uploads.length, before)
    point(1, 0)
    begin()
    assert.equal(mesh.subMeshes[0].indexCount, 0)
    end()
    assert.equal(mesh.subMeshes[0].indexCount, indices.length)
    point(0, -1)
    begin()
    assert.equal(mesh.thinInstanceCount, 6)
    for (let i = 0; i < 6; i++) assert.equal(uploads.at(-1)[20 * i + 16], stamp[8 * i])
    end()
    assert.equal(mesh.thinInstanceCount, 12)
    assert.equal(mesh._thinInstanceDataStorage.matrixData, data)
    assert.equal(mesh._userThinInstanceBuffersStorage.data.stamp, stamp)
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('retain 32-bit winding and luminous atlas components on very dense fleet models', () => {
  const n = 65542
  const p = new Float32Array(n * 3)
  const uv = new Float32Array(n * 2)
  p.set([0, 0, 0, 3, 0, 0, 0, 3, 0])
  p.set([5, 0, 0, 5.01, 0, 0, 5, 0.01, 0, 6, 0, 0, 6.01, 0, 0, 6, 0.01, 0], 65536 * 3)
  uv.set([0.125, 0.4375], 65536 * 2)
  const ids = [65539, 65540, 65541, 0, 1, 2, 65536, 65537, 65538]
  const parts = orderParts(p, ids, uv)
  assert.ok(parts.ordered instanceof Uint32Array)
  assert.deepEqual([...parts.ordered], [0, 1, 2, 65536, 65537, 65538, 65539, 65540, 65541])
  assert.equal(parts.count(1), 6)
})

test('a renderer with its own draw order and instance-ID foliage retains both', () => {
  const { engine, scene, camera } = captureEngine()
  const previous = scene.setRenderingOrder
  const orders = []
  scene.setRenderingOrder = (...args) => orders.push(args)
  const mesh = new Mesh('Canopy', scene)
  mesh.isPickable = false
  mesh.metadata = { skipRadiance: true }
  mesh.setVerticesData('position', [0, 0, 0, 1, 0, 0, 0, 1, 0])
  mesh.setIndices([0, 1, 2])
  const renderer = installVisibility(scene, camera, { order: false, ground: false })
  try {
    assert.equal(mesh.onBeforeDrawObservable.hasObservers(), false)
    renderer.dispose()
    assert.deepEqual(orders, [])
  } finally {
    renderer.dispose()
    scene.setRenderingOrder = previous
    scene.dispose()
    engine.dispose()
  }
})

test('an offscreen pass can specify an independent frustum and restore before the next pass', async () => {
  const { instanceBatch } = await import('../src/sandbox/visibility/instances.ts')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const { engine, scene, camera, uploads } = captureEngine()
  const { mesh } = batch(scene)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('fleet', scene)
  const placements = new Float32Array(16 * 12)
  for (let i = 0; i < 12; i++)
    Matrix.Translation(0, 0, i < 4 ? -200 : 200).copyToArray(placements, 16 * i)
  mesh.thinInstanceSetBuffer('matrix', placements, 16, true)
  const renderer = instanceBatch(mesh)
  try {
    const rear = Matrix.LookAtLH(Vector3.Zero(), new Vector3(0, 0, -1), Vector3.Up()).multiply(
      camera.getProjectionMatrix(),
    )
    renderer.draw(Matrix.Identity(), 1, rear)
    assert.equal(mesh.thinInstanceCount, 4)
    assert.equal(uploads.at(-1)[14], -200)
    renderer.restore()
    assert.equal(mesh.thinInstanceCount, 12)
    renderer.draw(Matrix.Identity(), 1)
    assert.equal(mesh.thinInstanceCount, 8)
    assert.equal(uploads.at(-1)[14], 200)
    renderer.dispose()
    assert.equal(mesh.thinInstanceCount, 12)
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('a sequence of small camera steps eventually invalidates a static selection', async () => {
  const { stableFrustum } = await import('../src/sandbox/visibility/frustum.ts')
  const { Frustum } = await import('@babylonjs/core/Maths/math.frustum.js')
  const f = stableFrustum(100)
  const planes = Frustum.GetPlanes(Matrix.Identity())
  assert.equal(f.unchanged(planes), false)
  for (let i = 1; i <= 4; i++) {
    planes[0].d += 0.2
    assert.equal(f.unchanged(planes), true)
  }
  planes[0].d += 0.3
  assert.equal(f.unchanged(planes), false)
  planes[0].normal.x += 0.012
  assert.equal(f.unchanged(planes), false)
})

async function understory(t, options) {
  const { Buffer } = await import('@babylonjs/core/Buffers/buffer.js')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const { engine, camera, scene, begin, end, uploads, bindings, calls } = captureEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  scene.useRightHandedSystem = true
  camera.getViewMatrix = () => scene.getViewMatrix()
  const mesh = new Mesh('Understory', scene)
  mesh.material = new StandardMaterial('Understory', scene)
  const program = {}
  mesh.material.getEffect = () => program
  mesh.metadata = { skipRadiance: true }
  mesh.isPickable = false
  mesh.setVerticesData(
    'position',
    [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, -0.5, 0, 1, 0.5, 0, 1, 0.5, 1, 1, -0.5, 1, 1],
  )
  mesh.setIndices([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
  const sub = mesh.subMeshes[0]
  const visibility = installVisibility(scene, camera, options)
  let buffer
  function plant(records) {
    buffer?.dispose()
    buffer = new Buffer(engine, records, false, 8, false, true)
    mesh.setVerticesBuffer(buffer.createVertexBuffer('origin', 0, 4, 8, true))
    mesh.setVerticesBuffer(buffer.createVertexBuffer('detail', 4, 4, 8, true))
    mesh.forcedInstanceCount = records.length / 8
    mesh.computeWorldMatrix(true)
  }
  function draw(
    view = Matrix.Identity(),
    lens = Matrix.PerspectiveFovRH(Math.PI / 2, 1, 0.2, 52000),
    pass = 'main',
  ) {
    const count = mesh.forcedInstanceCount,
      source = mesh.getVertexBuffer('origin').getData()
    const before = bindings.length
    camera.globalPosition.copyFrom(view.clone().invert().getTranslation())
    engine.currentRenderPassId = camera.renderPassId
    if (pass !== 'shadow') begin()
    if (pass === 'probe') engine.currentRenderPassId++
    // The final projection only becomes available after the draw phase begins.
    scene.setTransformMatrix(view, lens)
    mesh._draw(sub, 0)
    if (pass !== 'shadow') end()
    assert.equal(mesh.forcedInstanceCount, count)
    assert.equal(sub.indexCount, 12)
    assert.equal(mesh.getVertexBuffer('origin').getData(), source)
    const [, , indices, n] = calls.at(-1)
    const output = bindings.length > before ? uploads.at(-1) : source
    if (indices) assert.equal(n * 8, output.length)
    return indices ? output : []
  }
  t.after(() => {
    visibility.dispose()
    buffer?.dispose()
    scene.dispose()
    engine.dispose()
  })
  return { mesh, engine, plant, draw, uploads, scene }
}

test('understory keeps wind margins, reuses unchanged pages and restores independent passes', async (t) => {
  const { mesh, engine, plant, draw, uploads, scene } = await understory(t)
  const block = (x, z, n = 240) =>
    Array.from({ length: n }, (_, i) => [x, 5000 - i, z, 0.72, i, 0, i / n, 8]).flat()
  const front = block(0, -174),
    back = block(0, 120),
    edge = block(105, -100, 245)
  const data = new Float32Array([
    ...front,
    ...back,
    ...block(0, -220),
    ...block(122, -24),
    ...block(-122, -24),
    ...edge,
  ])
  plant(data)
  const expected = new Float32Array([...front, ...edge])
  assert.deepEqual(draw(), expected)
  assert.deepEqual(draw(Matrix.Translation(0, 0, 0.1)), expected)
  assert.equal(uploads.length, 1)
  for (const pass of ['shadow', 'probe']) assert.equal(draw(undefined, undefined, pass), data)
  scene._mirroredCameraPosition = Vector3.Zero()
  assert.equal(draw(), data)
  scene._mirroredCameraPosition = null
  mesh.scaling.x = -1
  mesh.computeWorldMatrix(true)
  assert.equal(draw(), data)
  mesh.scaling.x = 1
  mesh.computeWorldMatrix(true)
  assert.deepEqual(draw(Matrix.RotationY(Math.PI)), new Float32Array(back))
  assert.equal(draw(Matrix.Translation(0, 0, -500)).length, 0)
  assert.equal(draw(undefined, undefined, 'shadow'), data)
  assert.deepEqual(draw(), expected)
  engine.onContextRestoredObservable.notifyObservers(engine)
  const old = uploads.length
  assert.deepEqual(draw(), expected)
  assert.equal(uploads.length, old + 1)
  const next = data.slice()
  next[4] = 0.75
  plant(next)
  assert.equal(draw()[4], 0.75)
  assert.equal(draw(undefined, undefined, 'shadow'), next)
})

test('understory tracks cumulative travel even looking straight down and leaves other renderers alone', async (t) => {
  const data = new Float32Array(8 * 1440)
  for (let j = 0; j < data.length; j += 8) data.set([0, 0, -192, 0.34, 0, 0, 0.5, 5], j)
  const { plant, draw, uploads } = await understory(t)
  plant(data)
  const down = (z) => Matrix.LookAtRH(new Vector3(0, 3, z), new Vector3(0, 0, z), new Vector3(0, 0, 1))
  assert.equal(draw(down(0)).length, 0)
  for (let i = 1; i < 20; i++) draw(down(-i))
  assert.equal(draw(down(-20)), data)
  assert.equal(uploads.length, 0)
  const custom = await understory(t, { order: false, ground: false })
  custom.plant(data)
  assert.equal(custom.draw(down(0)), data)
})

test('jittered, rolled and rebased views retain every understory card that can reach the screen at any height', async (t) => {
  const { mesh, plant, draw } = await understory(t)
  const data = new Float32Array(96 * 24 * 8)
  for (let k = 0; k < data.length; k += 8) {
    const i = k / 8,
      a = (Math.floor(i / 24) * Math.PI) / 48
    const r = 130 + (i % 24) / 4
    data.set(
      [
        20120 + Math.cos(a) * r,
        2000 * Math.sin(i),
        -18926 + Math.sin(a) * r,
        0.07 + (i % 24) * 0.029,
        i,
        0,
        (i % 37) / 37,
        i % 2 ? 5 : 9,
      ],
      k,
    )
  }
  mesh.position.set(-20120, -1600, 18926)
  plant(data)
  // Independently intersect the Y intervals satisfying -w <= X,Y <= w.
  function visible(m, x, z) {
    let low = -Infinity,
      high = Infinity
    for (let j = 0; j < 2; j++)
      for (const s of [-1, 1]) {
        const a = m[7] + s * m[j + 4]
        const b = (m[3] + s * m[j]) * x + (m[11] + s * m[j + 8]) * z + m[15] + s * m[j + 12]
        if (a > 0) low = Math.max(low, -b / a)
        else if (a < 0) high = Math.min(high, -b / a)
        else if (b < 0) return false
      }
    return low <= high
  }
  for (let i = 0; i < 10; i++) {
    const eye = new Vector3(1.2 * i, 15, 2 * i),
      nose = new Vector3(-0.8, -0.18 * i, 0.6)
    const view = Matrix.LookAtRH(eye, eye.add(nose), new Vector3(0.1, 1, -0.25))
    const lens = Matrix.PerspectiveFovRH(0.75 - 0.02 * i, 1.75, 0.2, 52000)
    lens.addAtIndex(8, 0.001 * (i % 2 ? 1 : -1))
    lens.addAtIndex(9, -0.003)
    const packed = draw(view, lens)
    const ids = new Set()
    for (let j = 0; j < packed.length; j += 8) ids.add(packed[j + 4])
    assert.ok(ids.size && ids.size < data.length / 8)
    const m = view.multiply(lens).m
    for (let k = 0; k < data.length; k += 8) {
      if (ids.has(k / 8)) continue
      const r = 6 * data[k + 3]
      for (const u of [-r, 0, r])
        for (const v of [-r, 0, r])
          assert.ok(!visible(m, data[k] + mesh.position.x + u, data[k + 2] + mesh.position.z + v))
    }
  }
})

async function terminal(t, poses, first = 0, triangles = poses ? 840 : 9000, alternatives) {
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const { scene, camera, engine, calls, begin, end, bindings, released } = captureEngine()
  Object.defineProperty(engine, 'version', { value: 2 })
  scene.useRightHandedSystem = true
  const state = engine.depthCullingState
  state.cull = true
  state.cullFace = 0x0405
  state.frontFace = 0x0900
  camera.getViewMatrix = () => scene.getViewMatrix()
  const lens = (angle = 0.7) =>
    scene.setTransformMatrix(Matrix.Identity(), Matrix.PerspectiveFovRH(angle, 1.7, 0.1, 52000))
  lens()
  const mesh = new Mesh('Test • launch facilities', scene)
  mesh.material = new StandardMaterial('Terminal • shell and glazing', scene)
  const program = {}
  mesh.material.getEffect = () => program
  mesh.isPickable = false
  const p = new Float32Array((first + 3) * 3)
  p.set([0, 0, 0, 1, 0, 0, 0, 1, 0], first * 3)
  mesh.setVerticesData('position', p)
  mesh.setVerticesData('uv', new Float32Array((first + 3) * 2))
  const indices = new Uint32Array(3 * triangles)
  for (let k = 0; k < indices.length; k += 6)
    indices.set([first, first + 1, first + 2, first, first + 2, first + 1], k)
  mesh.setIndices(indices)
  if (poses) mesh.thinInstanceSetBuffer('matrix', poses, 16, !alternatives)
  else mesh.position.z = -320
  if (alternatives) {
    const { fixedAlternatives } = await import('../src/sandbox/visibility/facing.ts')
    mesh.metadata = {gravityMobile:true}
    fixedAlternatives.set(mesh, alternatives)
  }
  mesh.computeWorldMatrix(true)
  const sub = mesh.subMeshes[0]
  const changes = [],
    freed = []
  const release = engine._releaseBuffer.bind(engine)
  engine.createIndexBuffer = (data) => {
    changes.push(data.slice())
    return { custom: true }
  }
  engine.updateDynamicIndexBuffer = (_, data) => changes.push(data.slice())
  engine._releaseBuffer = (buffer) => {
    if (!buffer.custom) return release(buffer)
    freed.push(buffer)
    return true
  }
  const visibility = installVisibility(scene, camera)
  function draw(main = true, remove = false) {
    if (main) begin()
    const before = calls.length
    mesh._draw(sub, 0, mesh.thinInstanceCount || 1)
    assert.equal(calls.length, before + 1)
    if (remove) scene.removeMesh(mesh)
    if (main) end()
    assert.equal(sub.indexCount, indices.length)
    assert.equal(mesh.getIndices(), indices)
    assert.equal(mesh.thinInstanceCount, poses ? poses.length / 16 : 0)
    return calls.at(-1).slice(2)
  }
  t.after(() => {
    visibility.dispose()
    mesh.dispose()
    scene.dispose()
    engine.dispose()
  })
  return { engine, mesh, draw, changes, freed, released, bindings, state, lens, calls }
}

test('fixed shell stages a 32-bit camera index list and immediately falls back across a rebase', async (t) => {
  const { mesh, engine, draw, changes, bindings, state, freed, released } = await terminal(
    t,
    null,
    65535,
  )
  const full = [27000, 1],
    half = [13500, 1]
  assert.deepEqual(draw(), full)
  assert.deepEqual(draw(), half)
  assert.ok(changes[0] instanceof Uint32Array)
  assert.deepEqual([...changes[0].slice(0, 3)], [65535, 65537, 65536])
  mesh.position.z += 70
  mesh.computeWorldMatrix(true)
  assert.deepEqual(draw(), half)
  assert.equal(changes.length, 1)
  const old = bindings.length
  assert.deepEqual(draw(false), full)
  assert.equal(bindings.length, old)
  state.frontFace = 0x0901
  assert.deepEqual(draw(), full)
  state.frontFace = 0x0900
  state.cull = false
  assert.deepEqual(draw(), full)
  state.cull = true
  const scene = mesh.getScene()
  scene.needsPreviousWorldMatrices = true
  assert.deepEqual(draw(), full)
  scene.needsPreviousWorldMatrices = false
  scene.getProjectionMatrix().m[3] = 0.25
  assert.deepEqual(draw(), full)
  scene.getProjectionMatrix().m[3] = 0
  assert.deepEqual(draw(), half)
  mesh.scaling.x = -1
  mesh.computeWorldMatrix(true)
  assert.deepEqual(draw(), full)
  mesh.scaling.x = 1
  mesh.position.z = 320
  mesh.computeWorldMatrix(true)
  assert.deepEqual(draw(), full)
  assert.deepEqual(draw(), half)
  assert.deepEqual([...changes[1].slice(0, 3)], [65535, 65536, 65537])
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.deepEqual(draw(), full)
  assert.deepEqual(draw(true, true), half)
  assert.equal(changes.length, 3)
  assert.equal(released.length, 1)
  assert.equal(freed.length, 1)
})

test('a Range-sized shell stays filtered across repeated eye-box crossings on approach', async (t) => {
  const triangles = 86718
  const { mesh, draw, changes } = await terminal(t, null, 0, triangles)
  const full = [3 * triangles, 1],
    half = [(3 * triangles) / 2, 1]
  mesh.position.z = -780
  mesh.computeWorldMatrix(true)
  // The shared limit of 8192 triangles leaves the first ten frames unfiltered.
  for (let k = 0; k < 10; k++) assert.deepEqual(draw(), full)
  assert.deepEqual(draw(), half)
  for (let frame = 1; frame <= 120; frame++) {
    mesh.position.z = -780 + 3.2 * frame
    mesh.computeWorldMatrix(true)
    assert.deepEqual(draw(), half, 'frame ' + frame)
    if (frame % 20 === 0) assert.deepEqual(draw(false), full)
  }
  // At most one extra GPU upload per 72 m of straight flight.
  assert.ok(changes.length > 1 && changes.length <= 6)
  for (const data of changes) assert.deepEqual([...data.slice(0, 3)], [0, 2, 1])
})

test('crossing the plane of a shell replaces the previous subset with both windings', async (t) => {
  const { mesh, draw, changes } = await terminal(t, null)
  const full = [27000, 1],
    half = [13500, 1]
  function at(z) {
    mesh.position.z = z
    mesh.computeWorldMatrix(true)
    return draw()
  }
  assert.deepEqual(at(-100), full)
  assert.deepEqual(at(-100), half)
  assert.deepEqual(at(-50), half)
  assert.deepEqual(at(-45), half)
  assert.deepEqual(at(-20), full)
  assert.deepEqual(at(10), full)
  assert.deepEqual(at(70), full)
  assert.deepEqual(at(110), half)
  assert.deepEqual([...changes.at(-1).slice(0, 3)], [0, 1, 2])
})

test('a prepared camera index list never survives a teleport or a lost context', async (t) => {
  const { mesh, engine, draw, changes } = await terminal(t, null)
  const full = [27000, 1],
    half = [13500, 1]
  function move(z) {
    mesh.position.z = z
    mesh.computeWorldMatrix(true)
  }
  assert.deepEqual(draw(), full)
  assert.deepEqual(draw(), half)
  move(-271)
  assert.deepEqual(draw(), half)
  assert.deepEqual(draw(), half)
  assert.equal(changes.length, 1)
  // Cross both boxes in one tick. Only the opposite winding survives now.
  move(320)
  assert.deepEqual(draw(), full)
  assert.deepEqual(draw(), half)
  assert.deepEqual([...changes.at(-1).slice(0, 3)], [0, 1, 2])
  move(271)
  assert.deepEqual(draw(), half)
  assert.deepEqual(draw(), half)
  engine.onContextRestoredObservable.notifyObservers(engine)
  move(240)
  assert.deepEqual(draw(), full)
  assert.deepEqual(draw(), half)
  assert.deepEqual([...changes.at(-1).slice(0, 3)], [0, 1, 2])
})

test('fixed terminal placements share an index list across compact and complete instance draws', async (t) => {
  const poses = new Float32Array(64)
  for (let i = 0; i < 4; i++)
    Matrix.Scaling(1.8, 0.7, 1.3)
      .multiply(Matrix.RotationY(i * 0.05))
      .multiply(Matrix.Translation(i === 3 ? 320 : i * 8, 0, -300))
      .copyToArray(poses, i * 16)
  const { draw, bindings, changes, lens } = await terminal(t, poses)
  assert.deepEqual(draw(), [1260, 3])
  assert.ok(bindings.at(-1).override.world0)
  assert.deepEqual(draw(false), [2520, 4])
  lens(1.4)
  assert.deepEqual(draw(), [1260, 4])
  assert.equal(bindings.at(-1).override, undefined)
  assert.equal(changes.length, 1)
})

test('the probe and shadow stream keeps both windings on placements outside the forward view', async (t) => {
  const { placements } = await import('../src/sandbox/illumination/placements.ts')
  const poses = new Float32Array(12 * 16)
  for (let i = 0; i < 12; i++) Matrix.Translation(i < 5 ? 480 : 0, 0, -300).copyToArray(poses, i * 16)
  const { mesh, draw, calls } = await terminal(t, poses)
  const source = placements(mesh.getScene())
  const far = Matrix.OrthoOffCenterRH(448, 512, -32, 32, 1, 500)
  try {
    assert.deepEqual(draw(), [1260, 7])
    assert.equal(source.draw(mesh, far), true)
    mesh._draw(mesh.subMeshes[0], 0, mesh.thinInstanceCount)
    assert.deepEqual(calls.at(-1).slice(2), [2520, 5])
    source.restore()
    assert.deepEqual(draw(false), [2520, 12])
    assert.deepEqual(draw(), [1260, 7])
  } finally {
    source.dispose()
  }
})

test('one oppositely facing or mirrored placement keeps the complete prototype', async (t) => {
  for (const transform of [Matrix.RotationY(Math.PI), Matrix.Scaling(-1, 1, 1)]) {
    const poses = new Float32Array(64)
    for (let i = 0; i < 4; i++)
      (i === 3 ? transform : Matrix.Identity())
        .multiply(Matrix.Translation(i * 5, 0, -300))
        .copyToArray(poses, 16 * i)
    const { draw, changes } = await terminal(t, poses)
    assert.deepEqual(draw(), [2520, 4])
    assert.equal(changes.length, 0)
  }
})

test('a repacked close batch keeps every face needed by any of its fixed placements', async (t) => {
  const { fixedAlternatives } = await import('../src/sandbox/visibility/facing.ts')
  const live = new Float32Array(64)
  for (let i=0;i<4;i++) Matrix.Translation(i*8,0,-300).copyToArray(live,16*i)
  const {mesh,draw} = await terminal(t,live,0,840,live.slice())
  assert.deepEqual(draw(),[1260,4])
  assert.deepEqual(draw(false),[2520,4])
  fixedAlternatives.delete(mesh)
  assert.deepEqual(draw(),[2520,4])
  const mixed = live.slice()
  Matrix.RotationY(Math.PI).multiply(Matrix.Translation(3,0,-300)).copyToArray(mixed,48)
  // The filtering decision includes the opposite-facing placement even
  // when that placement currently belongs to the other detail level.
  const other = await terminal(t,live.slice(),0,840,mixed)
  assert.deepEqual(other.draw(),[2520,4])
})
