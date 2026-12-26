import test from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { tileIndices, decode, quads, corners } from '../src/sandbox/land/tile.ts'
import { groundIndex } from '../src/sandbox/land/bands.ts'
import { ridges } from '../src/sandbox/land/ridges.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { capture } from '../src/sandbox/illumination/probe.ts'
import { tiles } from '../src/sandbox/illumination/tiles.ts'

for (const subdivide of [false, true])
  test(`camera and cube cuts retain visible ${subdivide ? 'ridge' : 'tile'} triangles, skirts and independent draw ranges`, () => {
    const engine = new NullEngine()
    engine.getCaps().vertexArrayObject = true
    Object.defineProperty(engine, 'version', { value: 2 })
    const scene = new Scene(engine)
    const eye = new Vector3(256, -18, 256)
    scene.metadata = { gravityRadianceOrigin: eye }

    const n = (quads + 1) ** 2
    const bytes = new Uint8Array(12 + 32 * n)
    new DataView(bytes.buffer).setUint32(0, n, true)
    const d = decode(bytes, { level: 0, x: 0, z: 0 }, () => 0)
    if (subdivide) {
      for (let i = 0; i < n; i++) {
        d.climate[4 * i + 1] = 255
        d.normal[4 * i] = Math.round(80 * Math.sin(i))
        d.normal[4 * i + 1] = 100
        d.normal[4 * i + 2] = Math.round(64 * Math.cos(i))
        d.normal[4 * i + 3] = 118
      }
    }
    const detail = ridges(d)
    assert.equal(!!detail, subdivide)
    const position = detail?.position ?? d.position
    const count = detail?.count ?? corners
    const source = detail?.indices ?? tileIndices()
    let uploads = 0
    engine.createIndexBuffer = (data) => ({ data, id: ++uploads, references: 1 })
    const mesh = new Mesh('Ground 0:0:0', scene)
    mesh.isPickable = false
    mesh.material = new StandardMaterial('Mountain ecology', scene)
    const effect = {}
    mesh.material.getEffect = () => effect
    mesh.setVerticesData('position', position)
    mesh.geometry.setIndexBuffer(
      groundIndex(engine, source, detail?.lengths),
      count,
      source.length,
      false,
    )
    const target = {
      renderList: [mesh],
      onBeforeBindObservable: new Observable(),
      onAfterRenderObservable: new Observable(),
      onAfterUnbindObservable: new Observable(),
      resetRefreshCounter() {},
    }
    const drawn = () => mesh.geometry.getIndexBuffer().data
    engine.recordVertexArrayObject = () => assert.fail('Clip ranges must reuse the mesh binding')
    const camera = new FreeCamera('ship', Vector3.Zero(), scene)
    const streamed = tiles(scene, camera)
    const dispose = capture(scene, target, () => true, { draw: () => true, restore() {} }, streamed)
    const triangle = (buffer, k) => (buffer[k] * count + buffer[k + 1]) * count + buffer[k + 2]

    function verify(reduce = true) {
      const sub = mesh.subMeshes[0]
      const original = mesh.geometry.getIndexBuffer()
      target.onBeforeBindObservable.notifyObservers(target)
      let submitted = 0
      for (let face = 0; face < 6; face++) {
        // The same view matrices as the six right-handed probe faces.
        const direction = [Vector3.Right(), Vector3.Left(), Vector3.Down(), Vector3.Up(),
          Vector3.Forward(true), Vector3.Backward(true)][face]
        const view = Matrix.LookAtRH(eye, eye.add(direction), Vector3.Up())
        scene.setTransformMatrix(view, Matrix.PerspectiveFovRH(Math.PI / 2, 1, .1, 52000))
        const list = target.getCustomRenderList(face, target.renderList, 1)
        if (list.length) mesh.onBeforeDrawObservable.notifyObservers(mesh)
        const actual = drawn()
        const seen = new Set()
        if (list.length) {
          submitted += sub.indexCount
          for (let k = sub.indexStart; k < sub.indexStart + sub.indexCount; k += 3)
            seen.add(triangle(actual, k))
          assert.equal(seen.size * 3, sub.indexCount)
        }
        for (let k = 0; k < source.length; k += 3) {
          if (seen.delete(triangle(source, k))) continue
          assert.ok(reduce)
          // All three vertices must be outside the same plane. Test the
          // projected geometry independently of the band selection math.
          let mask = 0x3c
          for (let j = k; j < k + 3; j++) {
            const p = Vector3.FromArray(position, 3 * source[j]).add(mesh.position)
            p.y -= fall(Math.hypot(p.x, p.z))
            for (let f = 2; f < 6; f++)
              if (scene.frustumPlanes[f].dotCoordinate(p) >= 0) mask &= ~(1 << f)
          }
          assert.ok(mask, 'visible triangle dropped on face ' + face)
        }
        assert.equal(seen.size, 0)
        target.onAfterRenderObservable.notifyObservers(face)
        assert.equal(sub.indexStart, 0)
        assert.equal(sub.indexCount, source.length)
        assert.equal(mesh.geometry.getIndexBuffer(), original)
      }
      target.onAfterUnbindObservable.notifyObservers(target)
      mesh.onBeforeDrawObservable.notifyObservers(mesh)
      if (reduce) assert.ok(submitted < source.length * 3.1, 'cube submits ' + submitted / source.length + ' tiles')
    }
    function cameraDraw(x, z, manager = scene.renderingManager) {
      mesh.position.set(x, -70, z)
      mesh.computeWorldMatrix(true)
      const sub = mesh.subMeshes[0]
      const lens = Matrix.PerspectiveFovRH(0.77, 1.6, 0.2, 52000)
      scene.setTransformMatrix(Matrix.Identity(), lens)
      scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
      // The temporal sample is chosen after visibility and before group zero.
      const sample = lens.clone()
      sample.addAtIndex(8, 0.9 / 899)
      sample.addAtIndex(9, -0.8 / 506)
      scene.setTransformMatrix(Matrix.Identity(), sample)
      scene.onBeforeRenderingGroupObservable.notifyObservers({ camera, renderingManager: manager }, 1)
      let actual
      engine.drawElementsType = (_, start, count) => {
        assert.equal(actual, undefined)
        actual = drawn().subarray(start, start + count)
      }
      mesh._draw(sub, 0)
      scene.onAfterDrawPhaseObservable.notifyObservers(scene)
      assert.equal(sub.indexStart, 0)
      assert.equal(sub.indexCount, source.length)
      // Each missing triangle lies outside one common side plane, even
      // after the vertex shader lowers its corners to match the planet.
      const mask = new Uint8Array(count)
      for (let i = 0; i < count; i++) {
        const point = Vector3.FromArray(position, 3 * i).add(mesh.position)
        point.y -= fall(Math.hypot(point.x, point.z))
        for (let f = 2; f < 6; f++)
          if (scene.frustumPlanes[f].dotCoordinate(point) < 0) mask[i] |= 1 << f
      }
      const seen = new Set()
      for (let i = 0; i < actual.length; i += 3) seen.add(triangle(actual, i))
      assert.equal(seen.size * 3, actual.length)
      for (let i = 0; i < source.length; i += 3)
        if (!seen.delete(triangle(source, i)))
          assert.ok(mask[source[i]] & mask[source[i + 1]] & mask[source[i + 2]])
      assert.equal(seen.size, 0)
      return actual.length
    }
    try {
      verify()
      for (const dx of [133.7, -152, 255.5, -256]) {
        mesh.position.set(dx, 0, -dx * 0.8)
        mesh.computeWorldMatrix(true)
        verify()
      }
      scene.getActiveMeshes().push(mesh)
      assert.equal(cameraDraw(200, -660, {}), source.length)
      for (const [x, z] of [
        [200, -660],
        [-690, -650],
        [2050, -3700],
        [-9200, -14000],
      ]) {
        const count = cameraDraw(x, z)
        assert.ok(count > 0 && count < source.length)
      }
      assert.equal(cameraDraw(1800, -300), 0)
      assert.equal(uploads, 1)
      mesh.position.setAll(0)
      mesh.computeWorldMatrix(true)
      scene.forceWireframe = true
      verify(false)
      scene.forceWireframe = false
      engine.onContextRestoredObservable.notifyObservers(engine)
      verify()
      assert.equal(uploads, 1)
      // An excavated tile uses CPU indices even if its count happens to match.
      mesh.setIndices(source)
      assert.equal(mesh.getIndices(), source)
      verify(false)
      assert.equal(cameraDraw(200, -660), source.length)
      scene.removeMesh(mesh)
      mesh.dispose()
    } finally {
      dispose()
      streamed.dispose()
      scene.dispose()
      engine.dispose()
    }
  })
