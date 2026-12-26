import test from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { tileIndices, decode, quads, corners } from '../src/sandbox/land/tile.ts'
import { capture } from '../src/sandbox/illumination/probe.ts'

test('cube seams retain every visible tile triangle, including skirts, without changing camera ranges', () => {
  const engine = new NullEngine()
  engine.getCaps().vertexArrayObject = true
  Object.defineProperty(engine, 'version', { value: 2 })
  const scene = new Scene(engine)
  const eye = new Vector3(256, -18, 256)
  scene.metadata = { gravityRadianceOrigin: eye }
  const source = tileIndices()
  const n = (quads + 1) ** 2
  const bytes = new Uint8Array(12 + 24 * n)
  new DataView(bytes.buffer).setUint32(0, n, true)
  const { position } = decode(bytes, { level: 0, x: 0, z: 0 }, () => 0)
  const mesh = new Mesh('Ground 0:0:0', scene)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('Mountain ecology', scene)
  const effect = {}
  mesh.material.getEffect = () => effect
  mesh.setVerticesData('position', position)
  mesh.geometry.setIndexBuffer(engine.createIndexBuffer(source), corners, source.length, false)
  const target = {
    renderList: [mesh],
    onBeforeBindObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
    onAfterUnbindObservable: new Observable(),
    resetRefreshCounter() {},
  }
  let uploads = 0,
    records = 0,
    released = 0,
    bound
  engine.createIndexBuffer = (data) => ({ data, id: ++uploads })
  engine.recordVertexArrayObject = () => ({ id: ++records })
  engine.releaseVertexArrayObject = () => {
    released++
  }
  engine.bindVertexArrayObject = (_, index) => {
    bound = index.data
  }
  const dispose = capture(scene, target, () => true, { draw: () => true, restore() {} })

  function verify(reduce = true) {
    const sub = mesh.subMeshes[0]
    const original = mesh.geometry.getIndexBuffer()
    target.onBeforeBindObservable.notifyObservers(target)
    let submitted = 0
    for (let face = 0; face < 6; face++) {
      const list = target.getCustomRenderList(face, target.renderList, 1)
      bound = undefined
      if (list.length) mesh.onBeforeDrawObservable.notifyObservers(mesh)
      const actual = bound ?? source
      const seen = new Set()
      const triangle = (buffer, k) => (buffer[k] * corners + buffer[k + 1]) * corners + buffer[k + 2]
      if (list.length) {
        submitted += sub.indexCount
        for (let k = sub.indexStart; k < sub.indexStart + sub.indexCount; k += 3)
          seen.add(triangle(actual, k))
        assert.equal(seen.size * 3, sub.indexCount)
      }
      for (let k = 0; k < source.length; k += 3) {
        if (seen.delete(triangle(source, k))) continue
        assert.ok(reduce && face !== 2 && face !== 3)
        // All three vertices of every rejected triangle must lie outside
        // the same side plane. Checking vertices independently misses edges.
        let left = true,
          right = true
        for (let j = k; j < k + 3; j++) {
          const x = position[3 * source[j]] + mesh.position.x - eye.x
          const z = position[3 * source[j] + 2] + mesh.position.z - eye.z
          const f = face === 0 ? x : face === 1 ? -x : face === 4 ? -z : z
          const side = face < 2 ? z : x
          left &&= f < side
          right &&= f < -side
        }
        assert.ok(left || right, 'visible triangle dropped')
      }
      assert.equal(seen.size, 0)
      target.onAfterRenderObservable.notifyObservers(face)
      assert.equal(sub.indexStart, 0)
      assert.equal(sub.indexCount, source.length)
      assert.equal(mesh.geometry.getIndexBuffer(), original)
    }
    target.onAfterUnbindObservable.notifyObservers(target)
    bound = undefined
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(bound, undefined)
    if (reduce) assert.ok(submitted < source.length * 4.25)
  }
  try {
    verify()
    for (const dx of [133.7, -152, 255.5, -256]) {
      mesh.position.set(dx, 0, -dx * 0.8)
      mesh.computeWorldMatrix(true)
      verify()
    }
    assert.equal(uploads, 1)
    assert.equal(records, 1)
    mesh.position.setAll(0)
    mesh.computeWorldMatrix(true)
    scene.forceWireframe = true
    verify(false)
    scene.forceWireframe = false
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(released, 0)
    verify()
    assert.equal(uploads, 2)
    assert.equal(records, 2)
    // An excavated tile uses CPU indices even if its count happens to match.
    mesh.setIndices(source)
    assert.equal(mesh.getIndices(), source)
    verify(false)
    scene.removeMesh(mesh)
    assert.equal(released, 1)
    mesh.dispose()
  } finally {
    dispose()
    scene.dispose()
    engine.dispose()
  }
})
