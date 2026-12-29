import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { installRidges } from '../src/sandbox/ridges/index.ts'
import { reconstruct, stride, channels } from '../src/sandbox/ridges/surface.ts'
import { selection } from '../src/sandbox/ridges/window.ts'

function survey(n = 33) {
  const N = n * n
  const position = new Float32Array(3 * N),
    normal = new Float32Array(3 * N)
  const uv = new Float32Array(2 * N),
    climate = new Float32Array(4 * N)
  const indices = new Uint32Array(6 * (n - 1) ** 2)
  const xy = (i) => {
    const u = i - (n - 1) / 2
    if (n === 289) return (u / 144) * (1550 + 19000 * (u / 144) ** 4)
    return u * 256
  }
  let next = 0
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * n + i,
        x = xy(i),
        z = xy(j)
      const flat = i >= 3 && i <= 6 && j >= 2 && j <= 5
      position.set([x, flat ? 180 : 990 + 0.167 * x + 124 * Math.sin(z * 0.0063 + x * 0.002), z], 3 * a)
      normal.set([-0.235, 0.85, 0.47], 3 * a)
      uv.set([(i + 0.5) / n, (j + 0.5) / n], 2 * a)
      climate.set([0.48, 0.37, 268 + x * 0.01, 0.12], 4 * a)
      if (i < n - 1 && j < n - 1) {
        indices.set([a, a + 1, a + n, a + n, a + 1, a + n + 1], next)
        next += 6
      }
    }
  return {
    indices,
    position,
    normal,
    uv,
    climate,
    pasture: climate.slice(),
    arid: climate.slice(),
    planted: new Uint8Array(N),
  }
}

test('subdivision is watertight and preserves survey coordinates, attributes, winding and area', () => {
  const src = survey()
  const snapshot = structuredClone(src)
  const { points, faces } = reconstruct(src)
  assert.deepEqual(src, snapshot)
  assert.ok(faces.length > src.indices.length)
  const edges = new Map(),
    N = points.length / stride
  let area = 0
  function edge(a, b) {
    const key = Math.min(a, b) * N + Math.max(a, b)
    edges.set(key, (edges.get(key) ?? 0) + 1)
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2]
    edge(a, b)
    edge(b, c)
    edge(c, a)
    const p = a * stride,
      q = b * stride,
      r = c * stride
    const cross =
      (points[q] - points[p]) * (points[r + 2] - points[p + 2]) -
      (points[r] - points[p]) * (points[q + 2] - points[p + 2])
    assert.ok(cross > 0)
    area += cross * 0.5
  }
  assert.equal(area, 8192 ** 2)
  for (const [key, count] of edges) {
    const a = Math.floor(key / N) * stride,
      b = (key % N) * stride
    const boundary = [0, 2].some(
      (i) => points[a + i] === points[b + i] && Math.abs(points[a + i]) === 4096,
    )
    assert.equal(count, boundary ? 1 : 2)
  }
  for (let k = 0; k < N; k++) {
    const i = k * stride
    assert.ok(Math.abs(points[i + 3] - 1) <= 32)
    assert.ok(Math.abs(points[i + 11] - (268 + 0.01 * points[i])) < 0.0001)
    if (k < src.position.length / 3)
      assert.deepEqual(points.subarray(i, i + 3), src.position.subarray(k * 3, k * 3 + 3))
  }
})

test('pin tree roots, flat grades and narrow cells, preserving the original contact diagonal', () => {
  const src = survey()
  const n = 33
  const roots = [31 * n + 30, 31 * n + 31, 32 * n + 30, 32 * n + 31]
  for (const k of roots) src.planted[k] = 1
  const { points, faces } = reconstruct(src)
  for (const k of [...roots, 3 * n + 4, 4 * n + 5, 16 * n + 16]) assert.equal(points[k * stride + 3], 1)
  assert.ok(
    faces.some((v, i) => v === roots[0] && faces[i + 1] === roots[1] && faces[i + 2] === roots[2]),
  )
  let deviations = 0
  for (let j = 0; j < points.length; j += stride) {
    const x = points[j] / 256 + 16,
      z = points[j + 2] / 256 + 16
    const col = Math.min(31, Math.floor(x)),
      row = Math.min(31, Math.floor(z))
    const u = x - col,
      v = z - row,
      a = row * n + col
    const h = (k) => src.position[3 * k + 1]
    const original =
      u + v <= 1
        ? h(a) * (1 - u - v) + h(a + 1) * u + h(a + n) * v
        : h(a + n + 1) * (u + v - 1) + h(a + 1) * (1 - v) + h(a + n) * (1 - u)
    assert.ok(Math.abs(original - points[j + 1]) < 0.001)
    if (points[j + 3] !== 1) deviations++
  }
  assert.ok(deviations > 100)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      src.position[(i + n * j) * 3] = (i - 16) * 16
      src.position[(i + n * j) * 3 + 2] = (j - 16) * 16
    }
  assert.equal(reconstruct(src), undefined)
})

test('conservative pages include all visible samples under camera turns and reuse stable ranges', () => {
  const terrain = reconstruct(survey()),
    select = selection(terrain)
  const planes = (direction) =>
    Frustum.GetPlanes(
      Matrix.LookAtLH(
        new Vector3(0, 1000, 0),
        new Vector3(direction, 1000, 0.5),
        Vector3.Up(),
      ).multiply(Matrix.PerspectiveFovLH(0.75, 1.8, 1, 12000)),
    )
  for (const dir of [1, -1, 1]) {
    const p = planes(dir)
    const range = select(p)
    assert.ok(range.length > 0 && range.length < terrain.faces.length)
    assert.equal(select(planes(dir + 0.00001)), range)
    const submitted = new Set(range)
    const { points } = terrain
    for (let j = 0; j < points.length; j += stride) {
      const v = new Vector3(points[j], points[j + 1] + points[j + 3] - 1, points[j + 2])
      if (p.every((plane) => plane.dotCoordinate(v) >= 0)) assert.ok(submitted.has(j / stride))
    }
  }
})

test('invalid surveys and corrupt terrain indices never replace the canonical mesh', () => {
  const src = survey()
  assert.equal(reconstruct({ ...src, normal: new Float32Array(4) }), undefined)
  const broken = src.indices.slice()
  broken[0] = 0xffffffff
  assert.equal(reconstruct({ ...src, indices: broken }), undefined)
  src.uv[0] = NaN
  assert.equal(reconstruct(src), undefined)
})

test('ridge buffers restore the original range after the camera and release only live handles', () => {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 })
  Object.defineProperty(engine, 'isNDCHalfZRange', { value: true })
  const scene = new Scene(engine)
  const camera = new FreeCamera('eye', new Vector3(0, 1000, 0), scene)
  camera.setTarget(new Vector3(0, 1000, 1000))
  camera.maxZ = 24000
  scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
  const mesh = new Mesh('Geological surface', scene)
  const source = survey(289)
  for (const kind of channels)
    mesh.setVerticesData(
      kind,
      source[kind],
      false,
      kind === 'uv' ? 2 : kind === 'position' || kind === 'normal' ? 3 : 4,
    )
  mesh.setIndices(source.indices)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('Mountain ecology', scene)
  const effect = {}
  mesh.material.getEffect = () => effect
  const sub = mesh.subMeshes[0],
    original = mesh.getIndices(),
    position = mesh.getVertexBuffer('position')
  const old = globalThis.Worker
  let publish
  globalThis.Worker = class {
    postMessage(survey) {
      publish = () => this.onmessage({ data: reconstruct(survey) })
    }
    terminate() {}
  }
  const binds = [],
    released = []
  engine.createIndexBuffer = (indices) => ({ capacity: indices.length })
  engine.updateDynamicIndexBuffer = (index, selected) => {
    assert.ok(selected.length <= index.capacity)
    index.count = selected.length
  }
  engine.bindBuffers = (attributes, index, shader) => {
    assert.equal(shader, effect)
    assert.equal(index.count, sub.indexCount)
    binds.push({ attributes, index })
  }
  const release = engine._releaseBuffer.bind(engine)
  engine._releaseBuffer = buffer => {
    if (!buffer.count) return release(buffer)
    released.push(buffer)
    return true
  }
  const before = () => scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
  const after = () => scene.onAfterDrawPhaseObservable.notifyObservers(scene)
  const render = () => mesh.onBeforeDrawObservable.notifyObservers(mesh)
  const installed = installRidges(scene, camera)
  try {
    before()
    render()
    after()
    assert.equal(binds.length, 0)
    publish()
    render()
    assert.equal(binds.length, 0)
    before()
    assert.notEqual(sub.indexCount, original.length)
    render()
    assert.equal(binds.at(-1).attributes.position.getSize(), 4)
    assert.equal(mesh.getVertexBuffer('position'), position)
    assert.equal(mesh.getIndices(), original)
    after()
    render()
    assert.equal(binds.length, 1)
    assert.equal(sub.indexCount, original.length)
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(released.length, 0)
    before()
    render()
    assert.equal(binds.length, 2)
    assert.notEqual(binds[1].index, binds[0].index)
    assert.notEqual(binds[1].attributes.position, binds[0].attributes.position)
    installed.dispose()
    assert.equal(sub.indexCount, original.length)
    assert.deepEqual(released, [binds[1].index])
  } finally {
    if (old === undefined) delete globalThis.Worker
    else globalThis.Worker = old
    installed.dispose()
    scene.dispose()
    engine.dispose()
  }
})
