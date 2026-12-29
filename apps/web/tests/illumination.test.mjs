import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { faces, faceMask } from '../src/sandbox/illumination/bounds.ts'
import { installIllumination } from '../src/sandbox/illumination/index.ts'
import { stablePose } from '../src/sandbox/illumination/hull.ts'
import { placements } from '../src/sandbox/illumination/placements.ts'
import { project } from '../src/sandbox/illumination/shadow.ts'

const identity = Matrix.Identity()
const translation = (x, y = 0, z = 0) => Matrix.Translation(x, y, z)
function block(parent, x, scale = 0.01) {
  const m = translation(x)
  const size = new Vector3(scale, scale, scale)
  const center = Vector3.Zero()
  return {
    name: 'Bay wall',
    parent,
    isVisible: true,
    isEnabled: () => true,
    getRawBoundingInfo: () => ({
      boundingBox: { center, extendSize: size },
      boundingSphere: { center, radius: size.length() },
    }),
    getBoundingInfo: () => ({
      boundingSphere: { centerWorld: m.getTranslation(), radiusWorld: size.length() },
    }),
    computeWorldMatrix: () => m,
  }
}
function fixture() {
  const scissor = []
  const e = {
    onContextRestoredObservable: new Observable(),
    enableScissor(...box) {
      scissor.push(box)
    },
    disableScissor() {
      scissor.push('end')
    },
  }
  function target() {
    return {
      onBeforeBindObservable: new Observable(),
      onAfterRenderObservable: new Observable(),
      onClearObservable: new Observable(),
      onAfterUnbindObservable: new Observable(),
      getRenderWidth: () => 4096,
      getCustomRenderList: null,
      skips: 0,
      resetRefreshCounter() {
        ++this.skips
      },
      skipInitialClear: false,
    }
  }
  const camera = {}
  const cube = Object.assign(target(), { isCube: true, name: 'Forward observation' })
  const depth = target()
  const paint = new Observable()
  const generator = {
    usePercentageCloserFiltering: true,
    getShadowMap: () => depth,
    onAfterShadowMapRenderMeshObservable: paint,
  }
  const sun = {
    name: 'Sun',
    shadowEnabled: true,
    shadowFrustumSize: 6490,
    getShadowGenerator: () => generator,
  }
  const scene = {
    activeCamera: camera,
    useRightHandedSystem: true,
    onMeshRemovedObservable: new Observable(),
    onReadyObservable: new Observable(),
    onBeforeRenderObservable: new Observable(),
    onBeforeRenderingGroupObservable: new Observable(),
    onAfterDrawPhaseObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
    customRenderTargets: [cube],
    metadata: { gravityRadianceOrigin: Vector3.Zero() },
    getLightByName: (name = 'Sun') => (name === sun.name ? sun : null),
    getEngine: () => e,
    getMeshByName: () => null,
    getTransformMatrix: () => identity,
  }
  const control = installIllumination(scene, camera)
  const start = () => scene.onBeforeRenderObservable.notifyObservers(scene)
  const end = () => scene.onAfterRenderObservable.notifyObservers(scene)
  function render(list, skip) {
    start()
    const actual = depth.getCustomRenderList(0, list, list.length) ?? list
    depth.onClearObservable.notifyObservers(e)
    for (const m of actual) if (m !== skip) paint.notifyObservers(m)
    depth.onAfterUnbindObservable.notifyObservers(depth)
    end()
    return actual
  }
  return { start, end, scene, cube, depth, e, control, scissor, render, generator, sun }
}

test('right handed cube faces include edges and corners in adjacent directions', () => {
  const vectors = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, -1, 0],
    [0, 1, 0],
    [0, 0, -1],
    [0, 0, 1],
  ]
  for (const [i, v] of vectors.entries()) assert.equal(faces(...v, 0.01), 1 << i)
  assert.equal(faces(1, 1, 1, 0), 1 | 8 | 32)
  assert.equal(faces(1.01, 1, 0, 0.01), 1 | 8)
  assert.equal(faces(0, 0, 0, 5), 63)
  const m = block(null, 0)
  m.thinInstanceCount = 1
  const data = new Float32Array([...translation(42).m, ...translation(-42).m])
  m._thinInstanceDataStorage = { matrixData: data }
  assert.equal(faceMask(m, 0, 0, 0, 63), 1)
  m.thinInstanceCount = 2
  assert.equal(faceMask(m, 0, 0, 0, 63), 3)
  data[12] = 0
  data[14] = -24
  assert.equal(faceMask(m, 0, 0, 0, 63), 2 | 16)
  m.computeWorldMatrix().setTranslationFromFloats(100, 0, 0)
  assert.equal(faceMask(m, 100, 0, 0, 63), 2 | 16)
  assert.equal(faceMask(m, 0, 0, 0, 63), 1)
})

test('capture all directions at setup, preserve old faces between pair updates and refresh completely after a seek or restore', () => {
  const { start, end, scene, cube, e, control } = fixture()
  const list = Array.from({ length: 48 }, () => block(null, 0, 10))
  function paint(input) {
    start()
    cube.renderList = input
    cube.onBeforeBindObservable.notifyObservers(cube)
    let mask = 0
    for (let i = 0; i < 6; i++) {
      const bucket = cube.getCustomRenderList(i, input, input.length)
      if (!cube.skipInitialClear) mask |= 1 << i
      else assert.equal(bucket.length, 0)
      cube.onAfterRenderObservable.notifyObservers(i)
    }
    cube.onAfterUnbindObservable.notifyObservers(cube)
    end()
    assert.equal(cube.skipInitialClear, false)
    return mask
  }
  assert.equal(paint(list), 63)
  const next = list.slice()
  const masks = [paint(next), paint(next), paint(next)]
  assert.equal(
    masks.reduce((a, b) => a | b),
    63,
  )
  assert.equal(masks[0] & masks[1], 0)
  assert.equal(cube.skips, 2)
  // Babylon also traverses the target during isReadyForRendering.
  assert.equal(cube.getCustomRenderList(0, next, next.length), null)
  scene.metadata.gravityRadianceOrigin.x += 100
  assert.equal(paint(next), 63)
  e.onContextRestoredObservable.notifyObservers(e)
  assert.equal(paint(next), 63)
  const before = cube.skips
  scene.onReadyObservable.notifyObservers(scene)
  end()
  assert.equal(cube.skips, before + 1)
  assert.equal(paint(next), 63)
  scene.customRenderTargets = []
  start()
  end()
  assert.equal(cube.getCustomRenderList, null)
  control.dispose()
})

test('oblique projection encloses every corner including mirrored instance scale', () => {
  const m = Matrix.Scaling(3, 1, -2)
    .multiply(Matrix.RotationYawPitchRoll(0.29, -0.34, 1.7))
    .multiply(translation(0.2, -0.1, 0.7))
  const box = {},
    c = new Vector3(0.04, -0.18, 0.03),
    r = new Vector3(0.02, 0.11, 0.16)
  project(box, m.m, c, r, 2048)
  for (let i = 0; i < 8; i++) {
    const p = Vector3.TransformCoordinates(
      c.add(new Vector3(i & 1 ? r.x : -r.x, i & 2 ? r.y : -r.y, i & 4 ? r.z : -r.z)),
      m,
    )
    const x = (p.x + 1) * 2048,
      y = (p.y + 1) * 2048
    assert.ok(x >= box.x0 + 2 && x <= box.x1 - 2 && y >= box.y0 + 2 && y <= box.y1 - 2)
  }
})

test('a translated port retains the atlas and repaints both sides of a moving shadow with the structure behind it', () => {
  const { scene, e, render, scissor, control, depth } = fixture()
  const world = translation(0)
  const root = { getWorldMatrix: () => world }
  const far = block(root, -0.8),
    old = block(root, 0),
    next = block(root, 0.18),
    ship = block({}, 0)
  const list = [far, old, next, ship]
  assert.deepEqual(render(list), list)
  assert.equal(scissor.length, 0)
  world.setTranslationFromFloats(0.1, 0, 0)
  // A rebase moves all attached meshes together with their parent.
  for (const m of [far, old, next]) {
    const position = m.computeWorldMatrix()
    position.setTranslationFromFloats(position.m[12] + 0.1, 0, 0)
  }
  scene.getTransformMatrix = () => translation(-0.1)
  ship.computeWorldMatrix().setTranslationFromFloats(0.28, 0, 0)
  assert.deepEqual(render(list), [old, next, ship])
  assert.ok(scissor[0][0] < 2048 && scissor[0][0] + scissor[0][2] > 1.18 * 2048)
  assert.ok(scissor[0][2] < 500 && scissor[0][3] < 70)
  assert.equal(scissor[1], 'end')
  // A missing draw during shader warm-up requires a full retry.
  render(list, ship)
  assert.deepEqual(render(list), list)
  assert.deepEqual(render(list), [next, ship])
  scene.getTransformMatrix = () => Matrix.RotationY(0.1)
  assert.deepEqual(render(list), list)
  e.onContextRestoredObservable.notifyObservers(e)
  assert.deepEqual(render(list), list)
  assert.deepEqual(render(list.slice(0, 3)), list.slice(0, 3))
  assert.deepEqual(render(list.slice(0, 3)), [])
  control.dispose()
  assert.equal(depth.getCustomRenderList, null)
})

test('only changed shutters expand the scissor, and unchanged frames never clear the cached map', () => {
  const { render, depth, scissor, control } = fixture()
  const root = { getWorldMatrix: () => identity }
  const far = block(root, -0.8),
    left = block(root, -0.18),
    right = block(root, 0.18)
  const door = block(root, 0)
  door.metadata = { movingRoof: true }
  door.thinInstanceCount = 2
  const data = new Float32Array([...translation(-0.8).m, ...translation(-0.18).m])
  door._thinInstanceDataStorage = { matrixData: data }
  const list = [far, left, right, door]
  let clears = 0
  depth.onClearObservable.add(() => ++clears)
  assert.deepEqual(render(list), list)
  assert.deepEqual(render(list), [])
  assert.equal(clears, 1)
  data[16 + 12] = 0.18
  assert.deepEqual(render(list), [left, right, door])
  assert.equal(clears, 2)
  assert.ok(scissor[0][0] > 1600 && scissor[0][2] < 800)
  assert.equal(scissor.at(-1), 'end')
  control.dispose()
})

test('other render targets keep their render lists, clear policies and original owner', () => {
  const { scene, cube, depth, start, end, control } = fixture()
  const existing = () => []
  depth.getCustomRenderList = existing
  cube.onClearObservable.add(() => {})
  start()
  assert.equal(cube.getCustomRenderList, null)
  assert.equal(depth.getCustomRenderList, existing)
  end()
  scene.customRenderTargets = []
  start()
  end()
  control.dispose()
  assert.equal(depth.getCustomRenderList, existing)
  assert.equal(cube.skips, 0)
})

test('non-casting vertex-alpha windows permit static reuse while an unpainted solid retries', () => {
  const { render, scissor, control } = fixture()
  const root = { getWorldMatrix: () => identity }
  const glass = block(root, -0.7)
  glass.material = { needAlphaBlendingForMesh: (m) => m === glass }
  const ship = block({}, 0)
  const list = [glass, ship]
  assert.deepEqual(render(list, glass), list)
  assert.deepEqual(render(list), [ship])
  assert.equal(scissor.at(-1), 'end')
  render(list, ship)
  assert.deepEqual(render(list, glass), list)
  control.dispose()
})

test('sun direction drift and hidden solids invalidate the entire projection', () => {
  const { render, scene, control } = fixture()
  const root = { getWorldMatrix: () => identity }
  const near = block(root, -0.7),
    far = block(root, 0.7),
    list = [near, far]
  assert.deepEqual(render(list), list)
  assert.deepEqual(render(list), [])
  scene.getTransformMatrix = () => Matrix.RotationY(0.0000001)
  assert.deepEqual(render(list), list)
  assert.deepEqual(render(list), [])
  far.isVisible = false
  assert.deepEqual(render(list, far), list)
  assert.deepEqual(render(list, far), [])
  far.isVisible = true
  assert.deepEqual(render(list), list)
  control.dispose()
})

test('unsupported placement data, other cameras and small maps fall back to ordinary draws', () => {
  const { render, start, end, scene, depth, cube, control } = fixture()
  const root = { getWorldMatrix: () => identity }
  const frames = block(root, 0)
  frames.thinInstanceCount = 2
  frames.hasThinInstances = true
  frames._thinInstanceDataStorage = { matrixData: new Float32Array(16) }
  const list = [frames]
  assert.equal(faceMask(frames, 0, 0, 0, 63), 63)
  assert.equal(render(list), list)
  assert.equal(render(list), list)
  frames._thinInstanceDataStorage.matrixData = new Float32Array([...identity.m, ...identity.m])
  assert.equal(render(list), list)
  assert.deepEqual(render(list), [])
  const camera = scene.activeCamera
  scene.activeCamera = {}
  start()
  assert.equal(cube.getCustomRenderList(0, list, 1), null)
  assert.equal(depth.getCustomRenderList(0, list, 1), null)
  end()
  scene.activeCamera = camera
  scene.getLightByName().shadowFrustumSize = 502
  start()
  assert.equal(depth.getCustomRenderList, null)
  end()
  control.dispose()
})

test('a moving eye shares a terrain-relative viewpoint across all three pairs and retains the last request', () => {
  const { start, end, scene, cube, control } = fixture()
  const ground = { parent: { getWorldMatrix: () => translation(root) } }
  scene.getMeshByName = () => ground
  const position = scene.metadata.gravityRadianceOrigin
  const list = Array.from({ length: 48 }, () => block(null, 0, 100))
  const queued = list.slice()
  let root = 0
  function frame(input, x, shift, expected) {
    start()
    position.x = x
    root = shift
    cube.renderList = input
    cube.onBeforeBindObservable.notifyObservers(cube)
    // Match the owner that centres the sky during onBeforeBind.
    assert.equal(position.x - root, expected)
    let mask = 0
    for (let face = 0; face < 6; face++) {
      cube.getCustomRenderList(face, input, input.length)
      if (!cube.skipInitialClear) mask |= 1 << face
      cube.onAfterRenderObservable.notifyObservers(face)
    }
    cube.onAfterUnbindObservable.notifyObservers(cube)
    assert.equal(position.x, x)
    end()
    return mask
  }
  assert.equal(frame(list, 0, 0, 0), 63)
  assert.equal(frame(list, 8, 1, 7), 3)
  assert.equal(frame(queued, 20, 2, 7), 48)
  assert.equal(frame(queued, 20, 3, 7), 12)
  assert.equal(cube.skips, 3)
  assert.equal(frame(queued, 20, 4, 16), 3)
  assert.equal(frame(queued, 20, 5, 16), 48)
  assert.equal(frame(queued, 20, 6, 16), 12)
  assert.equal(cube.skips, 5)
  assert.equal(frame(queued, 20, 7, 13), 3)
  assert.equal(frame(queued, 20, 135, -115), 63)
  control.dispose()
})

const extent = { minimum: new Vector3(-12, -4, -8), maximum: new Vector3(12, 4, 8) }
const bias = (0.49 * 34) / (768 * 80)
test('the ship light bounds translation, rotation and depth change at the furthest point', () => {
  const stable = (m) => stablePose(identity, m, extent, 768, bias)
  assert.equal(stable(translation(0.0001)), true)
  assert.equal(stable(translation(-0.0002)), false)
  assert.equal(stable(translation(0, 0, bias * 0.12)), true)
  assert.equal(stable(translation(0, 0, -bias * 0.13)), false)
  assert.equal(stable(Matrix.RotationZ(0.000012)), true)
  assert.equal(stable(Matrix.RotationZ(0.000014)), false)
  assert.equal(stable(Matrix.RotationZ(0.000012).multiply(translation(0, -0.00003))), false)
})

test('the hull cache accumulates motion and retries incomplete, animated and restored depth passes', () => {
  const { render, depth, sun, generator, e, control } = fixture()
  sun.name = 'KESTREL • depth'
  sun.shadowFrustumSize = 34
  generator.bias = bias
  depth.getRenderWidth = () => 768
  const root = { name: 'KESTREL' }
  const hull = Object.assign(block(root, 0), {
    geometry: { extend: extent },
    subMeshes: [{ indexCount: 384 }],
    isVertexBufferUpdatable: () => false,
  })
  const gear = {
    ...hull,
    name: 'Kestrel • landing trucks',
    geometry: { extend: extent },
    isVertexBufferUpdatable: () => true,
  }
  const list = [hull, gear]
  let clears = 0
  depth.onClearObservable.add(() => ++clears)
  assert.equal(render(list, gear), list)
  assert.equal(render(list), list)
  hull.computeWorldMatrix().setTranslationFromFloats(0.0001, 0, 0)
  assert.deepEqual(render(list), [])
  assert.equal(clears, 2)
  hull.computeWorldMatrix().setTranslationFromFloats(0.0002, 0, 0)
  assert.equal(render(list), list)
  assert.deepEqual(render(list), [])
  gear.geometry.extend = { ...extent }
  assert.equal(render(list), list)
  assert.deepEqual(render(list), [])
  e.onContextRestoredObservable.notifyObservers(e)
  assert.equal(render(list), list)
  assert.deepEqual(render(list), [])
  gear.name = 'moving payload'
  assert.equal(render(list), list)
  assert.equal(render(list), list)
  control.dispose()
  assert.equal(depth.getCustomRenderList, null)
})

test('different offscreen frusta compact independently and restore placement buffers and draw ranges', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
  const { Scene } = await import('@babylonjs/core/scene.js')
  const { CreateBox } = await import('@babylonjs/core/Meshes/Builders/boxBuilder.js')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  await import('@babylonjs/core/Meshes/thinInstanceMesh.js')
  const engine = new NullEngine()
  Object.defineProperty(engine, 'isNDCHalfZRange', { value: true })
  const uploads = [], streams = new Set()
  let released = 0
  const release = engine._releaseBuffer.bind(engine)
  engine._releaseBuffer = buffer => {
    if (streams.delete(buffer)) ++released
    return release(buffer)
  }
  engine.updateDynamicVertexBuffer = (buffer, data, _offset, length) => {
    streams.add(buffer)
    uploads.push(data.slice(0, length / 4))
  }
  const scene = new Scene(engine)
  scene.setTransformMatrix(identity, identity)
  const prefix = placements(scene)
  try {
    const mesh = CreateBox('bay', { size: 1 }, scene)
    mesh.isPickable = false
    mesh.material = new StandardMaterial('door', scene)
    const data = new Float32Array(800 * 16)
    for (let i = 0; i < 800; i++) translation(i === 3 ? 0 : 100).copyToArray(data, i * 16)
    mesh.thinInstanceSetBuffer('matrix', data, 16, false)
    mesh.computeWorldMatrix(true)
    const source = mesh.getVertexBuffer('world0')
    assert.ok(prefix.draw(mesh, identity))
    assert.equal(mesh.thinInstanceCount, 1)
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(uploads.at(-1)[12], 0)
    assert.equal(mesh.getVertexBuffer('world0'), source)
    prefix.restore()
    assert.equal(mesh.thinInstanceCount, 800)
    assert.equal(mesh._thinInstanceDataStorage.matrixData, data)
    assert.ok(prefix.draw(mesh, translation(-100)))
    assert.equal(mesh.thinInstanceCount, 799)
    assert.equal(uploads.at(-1)[12], 100)
    assert.equal(streams.size, 2, 'the first view still refers to its queued buffer')
    prefix.restore()
    assert.equal(prefix.draw(mesh, translation(300)), false)
    assert.equal(mesh.subMeshes[0].indexCount, 0)
    prefix.restore()
    assert.equal(mesh.subMeshes[0].indexCount, 36)
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(released, 2)
    assert.equal(streams.size, 0)
    scene.needsPreviousWorldMatrices = true
    assert.ok(prefix.draw(mesh, identity))
    assert.equal(mesh.thinInstanceCount, 800)
    prefix.restore()
    scene.needsPreviousWorldMatrices = false
    assert.ok(prefix.draw(mesh, identity))
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(mesh.thinInstanceCount, 1)
    scene.removeMesh(mesh)
    assert.equal(mesh.thinInstanceCount, 800)
    assert.equal(released, 3)
    assert.equal(streams.size, 0)
    mesh.dispose()
  } finally {
    prefix.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('terrain face streams retain every potentially visible triangle, share guard bands and restore after a lost context', async () => {
  const { terrain } = await import('../src/sandbox/illumination/terrain.ts')
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine.js')
  const { Scene } = await import('@babylonjs/core/scene.js')
  const { Mesh } = await import('@babylonjs/core/Meshes/mesh.js')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const engine = new NullEngine()
  Object.defineProperty(engine, 'isNDCHalfZRange', { value: true })
  const scene = new Scene(engine)
  const eye = new Vector3(0, 250, 0)
  const mesh = new Mesh('Geological surface', scene)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('Mountain ecology', scene)
  mesh.material.getEffect = () => ({})
  const n = 113
  const points = new Float32Array(3 * n * n)
  const src = new Uint32Array(6 * (n - 1) * (n - 1))
  let offset = 0
  for (let j = 0; j < n; j++)
    for (let k = 0; k < n; k++) {
      const v = j * n + k
      points.set([(k - 56) * 95, Math.sin(j * 0.2) * 80, (j - 56) * 95], v * 3)
      if (k + 1 < n && j + 1 < n) {
        src.set([v, v + 1, v + n, v + n, v + 1, v + n + 1], offset)
        offset += 6
      }
    }
  mesh.setVerticesData('position', points)
  mesh.setIndices(src)
  mesh.computeWorldMatrix(true)
  let uploads = 0,
    released = 0,
    bound
  const dispose = engine._releaseBuffer
  const streams = new Set()
  engine.createIndexBuffer = (data) => {
    uploads++
    assert.equal(data.length, src.length)
    return { draw: data.slice(), capacity: data.length }
  }
  engine.updateDynamicIndexBuffer = (buffer, data) => {
    uploads++
    assert.ok(data.length <= buffer.capacity)
    buffer.draw = data.slice()
  }
  engine.bindBuffers = (_, index) => {
    streams.add(index)
    bound = index.draw
  }
  engine._releaseBuffer = function (buffer) {
    if (!buffer.draw) return dispose.call(this, buffer)
    released++
    return true
  }
  const stream = terrain(mesh)
  assert.ok(stream)
  const sub = mesh.subMeshes[0]
  function draw(face) {
    bound = undefined
    const visible = stream.draw(face, eye)
    if (visible) mesh.onBeforeDrawObservable.notifyObservers(mesh)
    const actual = visible ? (bound?.subarray(0, sub.indexCount) ?? src) : []
    if (visible) assert.equal(sub.indexCount, actual.length)
    stream.restore()
    assert.equal(sub.indexCount, src.length)
    assert.equal(mesh.getIndices(), src)
    return actual
  }
  try {
    assert.equal(draw(0), src)
    for (let i = 0; i < 18; i++) draw(i % 6)
    const verify = () => {
      let total = 0
      for (let f = 0; f < 6; f++) {
        const actual = draw(f)
        total += actual.length
        let next = 0
        for (let k = 0; k < src.length; k += 3) {
          if (
            next < actual.length &&
            actual[next] === src[k] &&
            actual[next + 1] === src[k + 1] &&
            actual[next + 2] === src[k + 2]
          ) {
            next += 3
            continue
          }
          // Each omitted triangle must be wholly outside this 90° face.
          const side = [0, 1, 2].map((i) => {
            const v = src[k + i] * 3
            const x = points[v] - eye.x,
              y = points[v + 1] - eye.y,
              z = points[v + 2] - eye.z
            const forward = [x, -x, -y, y, -z, z][f]
            const a = f < 2 ? y : x,
              b = f >= 4 ? y : z
            return [forward - a, forward + a, forward - b, forward + b]
          })
          if (![0, 1, 2, 3].some((axis) => side.every((p) => p[axis] < 0)))
            assert.fail('clipped a visible triangle')
        }
        assert.equal(next, actual.length)
      }
      assert.ok(total < src.length * 3.5)
    }
    verify()
    assert.equal(streams.size, 6, 'each queued cube face needs separate storage')
    const first = uploads
    eye.x = 95
    verify()
    assert.equal(uploads, first)
    eye.x = 190
    verify()
    assert.ok(uploads > first)
    scene.forceWireframe = true
    assert.equal(draw(0), src)
    scene.forceWireframe = false
    mesh.scaling.x = 2
    mesh.computeWorldMatrix(true)
    assert.equal(draw(0), src)
    mesh.scaling.x = 1
    mesh.computeWorldMatrix(true)
    // Leave a camera-owned range intact even when it shares this mesh.
    sub.indexStart = 3
    sub.indexCount -= 3
    assert.ok(stream.draw(0, eye))
    stream.restore()
    assert.equal(sub.indexStart, 3)
    assert.equal(sub.indexCount, src.length - 3)
    sub.indexStart = 0
    sub.indexCount = src.length
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(released, 0)
    const lost = uploads
    verify()
    assert.ok(uploads > lost)
    stream.draw(0, eye)
    stream.dispose()
    assert.equal(released, uploads - lost)
    assert.equal(sub.indexCount, src.length)
  } finally {
    stream.dispose()
    scene.dispose()
    engine.dispose()
  }
})

test('the inactive cube finishes one anchored view through fast continuous travel before publication', () => {
  const { start, end, scene, cube, control } = fixture()
  const eye = scene.metadata.gravityRadianceOrigin
  const field = {origin:Vector3.Zero(),instant:true,pending:false}
  cube.metadata = {observation:field}
  let x=0
  const ground={parent:{getWorldMatrix:()=>translation(-x)}}
  scene.getMeshByName=()=>ground
  const list=Array.from({length:48},()=>block(null,0,100))
  function draw(travel){
    x=travel
    start()
    cube.renderList=list
    cube.onBeforeBindObservable.notifyObservers(cube)
    const anchor=field.origin.x+x
    let mask=0
    for(let i=0;i<6;i++){
      cube.getCustomRenderList(i,list,list.length)
      if(!cube.skipInitialClear)mask|=1<<i
      cube.onAfterRenderObservable.notifyObservers(i)
    }
    cube.onAfterUnbindObservable.notifyObservers(cube)
    end()
    assert.equal(eye.x,0)
    assert.equal(field.origin.x,0)
    return [mask,field.pending,anchor]
  }
  assert.deepEqual(draw(0),[63,false,0])
  field.instant=false
  assert.deepEqual(draw(138),[3,true,138])
  assert.deepEqual(draw(165),[48,true,138])
  assert.deepEqual(draw(199),[12,false,138])
  assert.deepEqual(draw(301),[3,true,301])
  field.instant=true
  assert.deepEqual(draw(1600),[63,false,1600])
  control.dispose()
})
