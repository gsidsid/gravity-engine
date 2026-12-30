import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import '@babylonjs/core/Meshes/instancedMesh.js'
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
const { fittingCount, orderFittings, orderParts } = await import('../src/sandbox/visibility/islands.ts')
const { installVisibility } = await import('../src/sandbox/visibility/index.ts')
const { rigidFootprint } = await import('../src/sandbox/visibility/charts.ts')
const { GroundBounds } = await import('../src/sandbox/land/bounds.ts')
hooks.deregister()

test('authored fitting runs keep 32-bit winding, stagger equal parts and always round up', () => {
  const source = [0, 1, 2], fittings = []
  for (let i = 0; i < 31; i++) {
    const n = 65535 + i * 4
    const first = source.length
    source.push(n, n+1, n+2, n+2, n+1, n+3)
    fittings.push({ first, end: source.length, area: .5 })
  }
  source.push(3, 4, 5)
  const { ordered, bands } = orderFittings(66000, source, fittings)
  assert.ok(ordered instanceof Uint32Array)
  assert.deepEqual([...ordered.slice(0, 6)], [0, 1, 2, 3, 4, 5])
  assert.equal(fittingCount(bands, .5), source.length)
  assert.equal(fittingCount(bands, .7), 6)
  const middle = fittingCount(bands, .56)
  assert.ok(middle > 6 && middle < source.length)
  for (let i = 0; i < 80; i++) assert.equal(fittingCount(bands, i / 100) % 6, 0)
  for (let i = 6; i < ordered.length; i += 6) {
    const n = ordered[i]
    assert.deepEqual([...ordered.slice(i, i + 6)], [n, n+1, n+2, n+2, n+1, n+3])
  }
  assert.deepEqual(orderFittings(66000, source, fittings), { ordered, bands })
})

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

test('active candidates honor live ancestors, visibility, scene order and same-frame camera changes', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const camera = new FreeCamera('one', Vector3.Zero(), scene)
  const other = new FreeCamera('two', Vector3.Zero(), scene)
  scene.activeCamera = camera
  const parent = new Mesh('block', scene)
  const child = new Mesh('wing', scene)
  child.parent = parent
  const hidden = new Mesh('instance source', scene)
  hidden.isVisible = false
  const draw = names => assert.deepEqual(scene.getActiveMeshCandidates().data.map(m => m.name), names)
  const original = scene.getActiveMeshCandidates
  const renderer = installVisibility(scene, camera)
  try {
    parent.setEnabled(false)
    draw(['instance source'])
    scene.activeCamera = other
    parent.setEnabled(true)
    draw(['block', 'wing', 'instance source'])
    child.setEnabled(false)
    draw(['block', 'instance source'])
    assert.deepEqual(scene.meshes.map(m => m.name), ['block', 'wing', 'instance source'])
    assert.equal(scene.getMeshByName('wing'), child)
    child.setEnabled(true)
    child.dispose()
    draw(['block', 'instance source'])
    renderer.dispose()
    assert.equal(scene.getActiveMeshCandidates, original)
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('only dormant published batches leave camera candidates, with no extra frame on wakeup', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const camera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const probe = new FreeCamera('probe', Vector3.Zero(), scene)
  scene.activeCamera = camera
  const { mesh } = batch(scene)
  const renderer = installVisibility(scene, camera)
  const selected = () => scene.getActiveMeshCandidates().data.includes(mesh)
  try {
    assert.ok(selected())
    mesh.isVisible = false
    assert.ok(!selected(), 'a hidden tier may retain its previous matrices')
    assert.ok(mesh.isEnabled())
    assert.equal(scene.getMeshByName(mesh.name), mesh)
    mesh.thinInstanceCount = 0
    assert.ok(!selected())
    scene.activeCamera = probe
    mesh.thinInstanceCount = 1
    mesh.isVisible = true
    assert.ok(selected())
    mesh.isVisible = false
    mesh.actionManager = {}
    assert.ok(selected(), 'intersection manager')
    mesh.actionManager = null
    const instance = mesh.createInstance('independent copy')
    assert.ok(selected(), 'regular instances need the source even if it is hidden')
    instance.dispose()
    assert.ok(!selected())
    renderer.dispose()
    assert.ok(selected())
  } finally {
    renderer.dispose()
    scene.dispose()
    engine.dispose()
  }
})

function chart(t, air) {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  const scene = new Scene(engine), root = new TransformNode('chart', scene)
  const camera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const other = new FreeCamera('scout', Vector3.Zero(), scene)
  const material = new StandardMaterial('terminal', scene)
  material.terminalSurface = true
  const visited = []
  const geometry = () => {
    const mesh = new Mesh('stock', scene)
    mesh.material = material
    mesh.parent = root
    mesh.setVerticesData('position', [-1, -1, 0, 1, -1, 0, 0, 1, 0])
    mesh.setIndices([0, 1, 2])
    const ready = mesh.isReady.bind(mesh)
    mesh.isReady = (...args) => { visited.push(mesh); return ready(...args) }
    return mesh
  }
  const renderer = installVisibility(scene, camera, { air })
  const evaluate = (view = camera, pass = view.renderPassId) => {
    scene.activeCamera = view
    scene.incrementRenderId()
    scene.setTransformMatrix(view.getViewMatrix(true), view.getProjectionMatrix(true))
    engine.currentRenderPassId = pass
    visited.length = 0
    scene._evaluateActiveMeshes()
    return visited.length
  }
  t.after(() => { renderer.dispose(); scene.dispose(); engine.dispose() })
  return { scene, camera, other, root, geometry, evaluate }
}

test('dense air applies to the live pilot only and a high tracking camera immediately restores the view', t => {
  const air = { haze: [1, .9, .15, 0], overview: 0 }
  const { scene, camera, other, geometry, evaluate } = chart(t, air)
  const mesh = geometry(), poses = new Float32Array(16 * 80)
  rigidFootprint(mesh)
  mesh.alwaysSelectAsActiveMesh = true
  for (let i = 0; i < 80; i++) Matrix.Translation(i, 0, 760).copyToArray(poses, 16 * i)
  mesh.thinInstanceSetBuffer('matrix', poses, 16, false)
  assert.equal(evaluate(), 0)
  assert.equal(evaluate(other), 1)
  assert.equal(evaluate(camera, other.renderPassId), 1)
  air.overview = .001
  assert.equal(evaluate(), 1)
  air.overview = 0
  assert.equal(evaluate(), 0)
  air.haze[2] = 70
  assert.equal(evaluate(), 1)
  air.haze[2] = .15
  Matrix.Translation(0, 0, 230).copyToArray(poses, 16 * 79)
  assert.equal(evaluate(), 1, 'retain an entire batch for even its last visible row')
  assert.equal(mesh.thinInstanceCount, 80)
  assert.equal(scene.getActiveMeshCandidates().data[0], mesh)
})

test('an extra lamp placement behind the pilot remains in the survey, never in the primary draw', t => {
  const { scene, camera, other, root, geometry, evaluate } = chart(t)
  const mesh = geometry(), poses = new Float32Array(32)
  rigidFootprint(mesh)
  mesh.alwaysSelectAsActiveMesh = true
  Matrix.Translation(25, 0, 80).copyToArray(poses, 0)
  Matrix.Translation(0, 0, -120).copyToArray(poses, 16)
  mesh.thinInstanceSetBuffer('matrix', poses, 16, false)
  camera.fov = .09
  assert.equal(evaluate(), 0, 'neither pose should even ask the material for readiness')
  assert.equal(scene.getActiveMeshes().length, 0)
  assert.equal(scene.getActiveMeshCandidates().data[0], mesh, 'independent shadow list')
  assert.equal(mesh.thinInstanceCount, 2)
  assert.equal(evaluate(other), 1)
  assert.equal(evaluate(camera, other.renderPassId), 1, 'independent render pass')
  scene.metadata = { portCapture: true }
  assert.equal(evaluate(), 1)
  scene.metadata = {}
  scene.activeCameras = [camera]
  assert.equal(evaluate(), 1)
  scene.activeCameras = null
  camera.fov = 1
  assert.equal(evaluate(), 1)
  camera.fov = .09
  assert.equal(evaluate(), 0)
  root.position.x = -25
  assert.equal(evaluate(), 1, 'chart rebase')
  root.position.x = 0
  root.rotation.y = Math.PI
  assert.equal(evaluate(), 1, 'other side of the same chart')
  root.rotation.y = 0
  assert.equal(evaluate(), 0)
  poses[30] = 12
  mesh.thinInstanceBufferUpdated('matrix')
  assert.equal(evaluate(), 1, 'same-tick placement edit')
  mesh.thinInstanceCount = 1
  assert.equal(evaluate(), 0, 'inactive tail')
  camera.fov = .8
  camera.maxZ = 64000
  const depth = 28000
  const edge = depth / Math.abs(camera.getProjectionMatrix(true).m[0])
  const pixel = 2 * edge / scene.getEngine().getRenderWidth(true)
  poses[14] = depth
  poses[12] = edge + .45 * pixel
  mesh.thinInstanceBufferUpdated('matrix')
  assert.equal(evaluate(), 1, 'the following temporal sample can still cover the edge pixel')
  poses[12] = edge + 2 * pixel
  mesh.thinInstanceBufferUpdated('matrix')
  assert.equal(evaluate(), 0)
  root.scaling.setAll(1e-6)
  assert.equal(evaluate(), 1, 'hidden rehearsal')
})

test('translated terrain uses the same curved survey and lens before and after mesh evaluation', t => {
  const { scene, camera, root, geometry, evaluate } = chart(t)
  const mesh = geometry()
  const bounds = new GroundBounds(mesh, { x: 0, z: 0, size: 512 }, -20, 30)
  mesh.setBoundingInfo(bounds)
  let hidden = 0
  for (let i = 0; i < 90; i++) {
    camera.fov = [.05, .37, 1.4][i % 3]
    camera.position.set(i % 12 - 6, 0, 0)
    root.position.set(830 * Math.cos(i), 25 - i, 1200 * Math.sin(i))
    const count = evaluate()
    mesh.computeWorldMatrix(true)
    assert.equal(count, +bounds.isInFrustum(scene.frustumPlanes))
    assert.equal(count, scene.getActiveMeshes().length)
    if (!count) hidden++
  }
  assert.ok(hidden > 20 && hidden < 85)
  root.position.set(0, 0, -800)
  assert.equal(evaluate(), 0)
  mesh.position.z = 1600
  assert.equal(evaluate(), 1, 'transformed child leaves the chart path')
  assert.equal(scene.getActiveMeshes().length, 1)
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
// Observe the same buffer binding API used by the WebGPU renderer.
function captureEngine() {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  const calls = [],
    uploads = [],
    bindings = [],
    released = []
  const tracked = new Set()
  const release = engine._releaseBuffer.bind(engine)
  engine.bindBuffers = (vertices, index, effect, override) => {
    const resource = Object.values(override)[0].getBuffer()
    tracked.add(resource)
    bindings.push({ vertices, index, effect, override, resource })
  }
  engine._releaseBuffer = buffer => {
    if (tracked.delete(buffer)) released.push(buffer)
    return release(buffer)
  }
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
    assert.equal(uploads.length, 1)
    const { override, resource } = bindings[0]
    for (const [kind, stream] of Object.entries(override)) {
      assert.equal(stream.getBuffer(), resource)
      assert.equal(stream.byteStride, mesh.getVertexBuffer(kind).byteStride)
    }
    assert.equal(override.motorPhase.byteOffset, 11 * 16 * 4)
    assert.equal(override.motorDemand.byteOffset, 11 * 20 * 4)
    assert.deepEqual(active.slice(11 * 16, 11 * 16 + 4), phase.slice(4, 8))
    assert.deepEqual(active.slice(11 * 20, 11 * 20 + 4), demand.slice(4, 8))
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
    assert.deepEqual(released, [bindings[0].resource])
    Matrix.Translation(0, 0, -200).copyToArray(data, 16)
    Matrix.Translation(0, 0, 32).copyToArray(data, 80)
    phase[20] = 99
    begin()
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(uploads.at(-1)[14], 32)
    assert.equal(uploads.at(-1)[11 * 16], 99)
    assert.equal(bindings.length, 2)
    renderer.dispose()
    assert.equal(mesh.thinInstanceCount, 12)
    assert.equal(mesh.getIndices(), indices)
    assert.notEqual(bindings[0].resource, bindings[1].resource)
    assert.deepEqual(released, bindings.map(b => b.resource))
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
      assert.equal(uploads.at(-1)[16 * i + 12], 2 * i + 1)
      assert.equal(uploads.at(-1)[16 * 6 + 4 * i], stamp[4 * (2 * i + 1)])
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
    for (let i = 0; i < 6; i++) assert.equal(uploads.at(-1)[16 * 6 + 4 * i], stamp[8 * i])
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
  const { engine, scene, camera, uploads, bindings } = captureEngine()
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
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    renderer.restore()
    assert.equal(mesh.thinInstanceCount, 12)
    renderer.draw(Matrix.Identity(), 1)
    assert.equal(mesh.thinInstanceCount, 8)
    assert.equal(uploads.at(-1)[14], 200)
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    // Both draws belong to one submission. The forward upload must not
    // overwrite the rear camera's selection before the GPU consumes it.
    assert.notEqual(bindings[0].resource, bindings[1].resource)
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
