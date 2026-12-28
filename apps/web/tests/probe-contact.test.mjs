import test from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, bindSurface } from '../src/sandbox/berths/foundations.ts'
import { contactRange, contactRanges } from '../src/sandbox/illumination/contact.ts'
import { capture } from '../src/sandbox/illumination/probe.ts'
import { tiles } from '../src/sandbox/illumination/tiles.ts'
import { refine } from '../src/sandbox/land/detail.ts'
import { grid } from '../src/sandbox/land/field.ts'

const axis = Float64Array.from({ length: 257 }, (_, i) => {
  const n = Math.abs(i - 128)
  return Math.sign(i - 128) * (n <= 48 ? n / 4 : n <= 80 ? 12 + (n - 48) / 2 :
    n <= 100 ? 28 + n - 80 : n <= 116 ? 48 + 2 * (n - 100) : 80 + 4 * (n - 116))
})
const base = {
  axis: new Float64Array([-256, 0, 256]), theme: 'meadow', seed: 1,
  vertices: new Float32Array(9 * 4), biomes: new Float32Array(9 * 8),
}
const patch = refine(base, grid(base), {
  east: axis, south: axis, vertices: new Float32Array(257 * 257 * 4),
})

test('four contact wedges preserve source order and reject only quads beyond a common side plane', () => {
  const { buffer, ranges } = contactRanges({ createIndexBuffer: data => data })
  assert.ok(buffer instanceof Uint32Array)
  let next = 0
  for (const face of [0, 1, 4, 5]) {
    const { start, count } = ranges[face]
    assert.equal(start, next)
    assert.equal(count / 3, 43460)
    next += count
    let k = start
    for (let i = 0; i < patch.indices.length; i += 6) {
      if (k < next && buffer[k] === patch.indices[i]) {
        for (let j = i; j < i + 6; j++) assert.equal(buffer[k++], patch.indices[j])
        continue
      }
      let left = true, right = true
      for (let j = i; j < i + 6; j++) {
        const a = 3 * patch.indices[j], x = patch.position[a], z = patch.position[a + 2]
        const forward = face === 0 ? x : face === 1 ? -x : face === 4 ? -z : z
        const lateral = face < 2 ? z : x
        left &&= forward + 8 < lateral
        right &&= forward + 8 < -lateral
      }
      assert.ok(left || right)
    }
    assert.equal(k, next)
  }
  assert.equal(buffer.length, next)
  assert.equal(6 * patch.indices.length / 3 - (next + 2 * patch.indices.length) / 3, 350448)
})

function fixture(t) {
  const engine = new NullEngine()
  engine.getCaps().vertexArrayObject = true
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  const camera = new FreeCamera('ship', Vector3.Zero(), scene)
  const mesh = new Mesh('Contact surface', scene)
  mesh.isPickable = false
  mesh.material = new ShaderMaterial('Contact ecology', scene, 'ground', { defines: [] })
  bindSurface(mesh, patch, undefined, true)
  mesh.computeWorldMatrix(true)
  t.after(() => { scene.dispose(); engine.dispose() })
  return { scene, engine, camera, mesh }
}

test('the anchored eye, translated patch and shore camera each preserve a metre of overlap', t => {
  const { mesh, camera } = fixture(t)
  mesh.position.set(115, 90, -107)
  mesh.computeWorldMatrix(true)
  const eye = mesh.position.clone()
  for (const face of [2, 3]) assert.equal(contactRange(mesh, face, eye), false)
  for (const face of [0, 1, 4, 5]) {
    const lateral = face < 2 ? 'z' : 'x'
    for (const sign of [-1, 1]) {
      eye.copyFrom(mesh.position)
      eye[lateral] += sign * 7
      assert.equal(contactRange(mesh, face, eye), true)
      eye[lateral] += sign * .001
      assert.equal(contactRange(mesh, face, eye), false)
    }
  }
  eye.copyFrom(mesh.position)
  camera.position.copyFrom(eye)
  camera.position.x -= 20
  camera.getViewMatrix(true)
  assert.equal(contactRange(mesh, 0, eye), true)
  mesh.material.options.defines.push('#define SHORE 0.000')
  assert.equal(contactRange(mesh, 0, eye), false)
  assert.equal(contactRange(mesh, 1, eye), true)
  eye.x += 8
  assert.equal(contactRange(mesh, 1, eye), false)
})

test('contact falls back on excavations, changed surveys, different topology and nontranslations', t => {
  const { scene, mesh } = fixture(t)
  const eligible = () => contactRange(mesh, 0, Vector3.Zero())
  assert.equal(eligible(), true)
  scene.forceWireframe = true
  assert.equal(eligible(), false)
  scene.forceWireframe = false
  mesh.scaling.y = 2
  mesh.computeWorldMatrix(true)
  assert.equal(eligible(), false)
  mesh.scaling.y = 1
  mesh.computeWorldMatrix(true)
  bindSurface(mesh, patch, [bed(0, 0, 5, 6)], true)
  assert.equal(eligible(), false)
  bindSurface(mesh, patch, undefined, true)
  assert.equal(eligible(), true)
  const position = patch.position.slice()
  for (let row = 0; row < 257; row++) position[3 * (257 * row + 123)] += .125
  bindSurface(mesh, { ...patch, position }, undefined, true)
  assert.equal(eligible(), false)
  bindSurface(mesh, patch, undefined, true)
  assert.equal(eligible(), true)
  const bent = patch.position.slice()
  bent[3 * (257 * 231 + 117)] += 37
  bindSurface(mesh, { ...patch, position: bent }, undefined, true)
  assert.equal(eligible(), false)
  bindSurface(mesh, patch, undefined, true)
  const wrong = patch.indices.slice()
  wrong[87456]++
  mesh.setIndices(wrong)
  assert.equal(eligible(), false)
})

test('probe draws reuse one contact buffer and restore the main mesh after faces and context loss', t => {
  const { scene, mesh, engine, camera } = fixture(t)
  scene.metadata = { gravityRadianceOrigin: Vector3.Zero() }
  const target = {
    renderList: [mesh],
    onBeforeBindObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
    onAfterUnbindObservable: new Observable(),
    resetRefreshCounter() {},
  }
  const effect = {}
  mesh.material.getEffect = () => effect
  let uploads = 0, records = 0, bound
  engine.createIndexBuffer = data => ({ data, id: ++uploads })
  engine.recordVertexArrayObject = () => ({ id: ++records })
  engine.bindVertexArrayObject = (_, index) => { bound = index.data }
  engine.releaseVertexArrayObject = () => {}
  const streamed = tiles(scene, camera)
  const dispose = capture(scene, target, () => true, { draw: () => true, restore() {} }, streamed)
  const original = mesh.geometry.getIndexBuffer()
  const sub = mesh.subMeshes[0]
  function verify() {
    target.onBeforeBindObservable.notifyObservers(target)
    let submitted = 0
    for (let face = 0; face < 6; face++) {
      assert.equal(target.getCustomRenderList(face, target.renderList, 1)[0], mesh)
      bound = undefined
      mesh.onBeforeDrawObservable.notifyObservers(mesh)
      assert.equal(!!bound, face !== 2 && face !== 3)
      submitted += sub.indexCount / 3
      target.onAfterRenderObservable.notifyObservers(face)
      assert.equal(sub.indexStart, 0)
      assert.equal(sub.indexCount, patch.indices.length)
      assert.equal(mesh.geometry.getIndexBuffer(), original)
    }
    target.onAfterUnbindObservable.notifyObservers(target)
    assert.equal(submitted, 435984)
    bound = undefined
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(bound, undefined)
  }
  try {
    verify()
    verify()
    assert.deepEqual([uploads, records], [1, 1])
    engine.onContextRestoredObservable.notifyObservers(engine)
    verify()
    assert.deepEqual([uploads, records], [2, 2])
  } finally {
    dispose()
    streamed.dispose()
  }
})
