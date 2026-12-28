import test from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { contactAtlas, insets, span } from '../src/sandbox/land/footing.ts'
import { groundFaces } from '../src/sandbox/illumination/bounds.ts'
import { contactRows, rowRange } from '../src/sandbox/illumination/contactRows.ts'
import { capture } from '../src/sandbox/illumination/probe.ts'

const stride = 256 * 6, full = stride * 256
const axis = Float64Array.from({ length: 257 }, (_, i) => {
  const r = Math.abs(i - 128)
  return Math.sign(i - 128) * (r <= 48 ? r / 4 : r <= 80 ? r / 2 - 12 :
    r <= 100 ? r - 52 : r <= 116 ? r * 2 - 152 : r * 4 - 384)
})

test('each row that could intersect a face is kept intact, including seams and displaced heights', () => {
  for (const [x,y,z] of [[0,0,0],[2.5,25,-20],[-155,-56,150],[128,128,-128],[-250,90,-21]]) {
    for (const bounds of [undefined,{low:-2,high:3},{low:-50,high:40}]) {
      const { low, high } = bounds ?? { low: -Infinity, high: Infinity }
      for (let f = 0; f < 6; f++) {
        const { start, count } = rowRange(f,x,y,z,axis,axis,bounds)
        assert.equal(start % stride, 0)
        assert.equal(count % stride, 0)
        assert.ok(start >= 0 && count >= 0 && start + count <= full)
        for (let j = 0; j < 256; j++) {
          const mask = groundFaces(-128-x,low-y,axis[j]-z,128-x,high-y,axis[j+1]-z)
          if (mask & (1 << f)) assert.ok(start <= j * stride && j * stride < start + count)
        }
      }
    }
  }
})

test('height envelope follows live signed inset labels, coarse tiles, morphs and slot replacement', () => {
  const map = new Float32Array(span * span), fine = insets(span), atlas = contactAtlas(map, fine)
  const range = () => atlas.range(-128, -128)
  const tiles = []
  for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) {
    const t = { x, z, level: -2, heights: new Float32Array(65 * 65).fill(3*z + x) }
    fine.add(t, tiles.length)
    atlas.update(tiles.length, t)
    tiles.push(t)
  }
  for (const [key, page] of fine.parents) map[key] = -1 - page
  assert.deepEqual(range(), { low: -4, high: 4 })
  const corner = tiles.at(-1)
  corner.heights[0] = 90
  assert.deepEqual(range(), { low: -4, high: 4 }) // still showing the previous upload
  atlas.update(8, corner)
  assert.deepEqual(range(), { low: -4, high: 90 })
  corner.heights[0] = NaN
  atlas.update(8, corner)
  assert.equal(range(), undefined)
  corner.heights[0] = 2
  corner.x = 2
  atlas.update(8, corner)
  assert.equal(range(), undefined)
  atlas.update(8)
  assert.equal(range(), undefined)
  const coarse = { x: 0, z: 0, level: 0, heights: new Float32Array(65 * 65).fill(12) }
  atlas.update(8, coarse)
  map[(span + 1) * span / 2] = 9
  assert.deepEqual(range(), { low: -4, high: 12 })
  map[(span + 1) * span / 2] = 0
  assert.equal(range(), undefined)
})

test('probe trims only the uncut nested patch and restores the full draw after each face', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const eye = new Vector3(8,20,-13)
  scene.metadata = { gravityRadianceOrigin: eye }
  const mesh = new Mesh('Contact surface', scene)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('Contact ecology', scene)
  const position = new Float32Array(257 * 257 * 3), indices = new Uint32Array(full)
  for (let j = 0; j <= 256; j++) for (let i = 0; i <= 256; i++) {
    const k = i + j * 257
    position.set([axis[i],Math.sin(i+j),axis[j]], k*3)
    if (j < 256 && i < 256) indices.set([k,k+1,k+257,k+257,k+1,k+258], j*stride+i*6)
  }
  mesh.setVerticesData('position',position,true,3)
  mesh.setIndices(indices)
  mesh.position.set(8,0,-13)
  mesh.computeWorldMatrix(true)
  let bounds = {low:-3, high:2}
  const shape = { east:axis, south:axis, position, indices, shore:false, range: () => bounds }
  mesh.metadata = { contactRows: shape }
  const target = {
    renderList: [mesh], onBeforeBindObservable: new Observable(), onAfterRenderObservable: new Observable(),
    onAfterUnbindObservable: new Observable(), resetRefreshCounter() {},
  }
  const dispose = capture(scene, target, () => true, { draw: () => true, restore() {} })
  function draw() {
    const sub = mesh.subMeshes[0], counts = []
    target.onBeforeBindObservable.notifyObservers(target)
    for (let face = 0; face < 6; face++) {
      const list = target.getCustomRenderList(face, target.renderList, 1)
      counts.push(list.includes(mesh) ? sub.indexCount : 0)
      target.onAfterRenderObservable.notifyObservers(face)
      assert.equal(sub.indexStart, 0)
      assert.equal(sub.indexCount, mesh.getTotalIndices())
    }
    target.onAfterUnbindObservable.notifyObservers(target)
    return counts
  }
  const a = draw()
  assert.equal(a[3], 0)
  assert.ok(a[2] > 0 && a[2] < full && a[4] < full / 2 && a[4] === a[5])
  bounds = { low:-3, high:60 }
  assert.ok(draw()[3] > 0)
  bounds = undefined
  const b = draw()
  assert.equal(b[2], full)
  assert.equal(b[3], full)
  assert.ok(b[4] > a[4] && b[4] < full)
  shape.shore = true
  bounds = { low:-3, high:2 }
  assert.equal(contactRows(mesh, eye, new Vector3(0,2500,0)), undefined)
  assert.ok(contactRows(mesh, eye, eye))
  shape.shore = false
  scene.forceWireframe = true
  assert.equal(contactRows(mesh, eye), undefined)
  scene.forceWireframe = false
  mesh.setIndices(indices.slice())
  assert.deepEqual(draw(), Array(6).fill(full))
  mesh.setIndices(indices.subarray(0, full-6))
  assert.deepEqual(draw(), Array(6).fill(full-6))
  dispose()
  scene.dispose()
  engine.dispose()
})
