import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { contactRows } from '../src/sandbox/illumination/contact.ts'

const perRow = 6 * 256, full = 256 * perRow
function fixture() {
  const positions = new Float32Array(3 * 257 * 257)
  const z = i => 12512 + Math.sign(i - 128) * Math.max(
    .25 * Math.abs(i - 128), Math.abs(i - 128) - 48, 4 * Math.abs(i - 128) - 384)
  for (let i = 0; i <= 256; ++i) positions[3 * 257 * i + 2] = z(i)
  const transform = Matrix.Translation(38000, -70, -12512)
  const part = { indexStart: 0, indexCount: full }
  const mesh = {
    subMeshes: [part], material: { name: 'Contact ecology', fillMode: 0 },
    metadata: { probeBelow: () => true }, position: new Vector3(),
    isVertexBufferUpdatable: () => true, getTotalIndices: () => full, getTotalVertices: () => 257 ** 2,
    getVerticesData: () => positions, getWorldMatrix: () => transform,
    getBoundingInfo: () => ({ boundingBox: {
      minimum: new Vector3(-38128,-20,z(0)), maximum: new Vector3(-37872,7,z(256)),
    } }),
  }
  return { mesh, part, z: i => z(i) - 12512 }
}

// All vertices of one excluded row must be outside a common face plane,
// including the rim spanning the two height sources. The most extreme
// points of this rectangular prism cover every triangle and interpolation.
function planes(face, x, y, z) {
  const depth = [x,-x,-y,y,-z,z][face]
  const a = face < 2 ? y : x, b = face >= 4 ? y : z
  return [depth,depth+a,depth-a,depth+b,depth-b]
}

test('contact rows preserve every reflected triangle through turns, rebases and shoreline displacement', () => {
  const { mesh, part, z } = fixture(), clip = contactRows()
  let clipped = 0, queries = 0
  const eye = new Vector3(), camera = new Vector3()
  for (let trial = 0; trial < 80; ++trial) {
    eye.set(135 * Math.cos(trial), 170 * Math.sin(trial * .7), 130 * Math.sin(trial))
    camera.set(190 * Math.cos(trial * .3), 180 * Math.sin(trial), 95 * Math.cos(trial))
    const live = trial % 3 !== 0
    let top = 1e5
    mesh.metadata.probeBelow = (west, north, east, south, ceiling, extent) => {
      ++queries
      assert.deepEqual([west,north,east,south,extent], [-38129,12383,-37871,12641,Infinity])
      if (live) top = ceiling - 70
      return live
    }
    for (let face = 0; face < 6; ++face) {
      const visible = clip.draw(mesh, face, eye, camera)
      const first = part.indexStart / perRow, end = first + part.indexCount / perRow
      assert.ok(Number.isInteger(first) && first >= 0 && end <= 256 && Number.isInteger(end))
      const c = planes(face, camera.x-eye.x, camera.y-eye.y, camera.z-eye.z)
      for (let j = 0; j < 256; ++j) {
        if (visible && j >= first && j < end) continue
        ++clipped
        const maximum = Array(5).fill(-Infinity)
        for (const x of [-128,128]) for (const y of [-1e5,top]) for (const at of [z(j),z(j+1)]) {
          const side = planes(face, x - eye.x, y - eye.y, at - eye.z)
          for (let p = 0; p < 5; ++p) maximum[p] = Math.max(maximum[p], side[p])
        }
        // Moving vertices away from the main camera cannot cross this
        // separating plane at any nonnegative displacement.
        assert.ok(maximum.some((v,p) => v < 0 && v < c[p]), [trial,face,j])
      }
      clip.restore()
      assert.deepEqual(part, { indexStart: 0, indexCount: full })
    }
    clip.reset()
  }
  assert.equal(queries, 80)
  assert.ok(clipped > 256 * 80)
})

test('contact cuts fall back on excavations and foreign meshes and always release the camera range', () => {
  const { mesh, part } = fixture(), clip = contactRows(), eye = new Vector3()
  assert.equal(clip.draw(mesh, 3, eye, eye), false)
  assert.equal(clip.draw(mesh, 5, eye, eye), true)
  assert.ok(part.indexStart > 0)
  clip.reset()
  assert.deepEqual(part, { indexStart: 0, indexCount: full })
  for (const changed of [
    { metadata: {} }, { isVertexBufferUpdatable: () => false }, { hasInstances: true },
    { getWorldMatrix: () => Matrix.RotationX(.2) }, { position: new Vector3(1,0,0) },
    { getTotalIndices: () => full - 3 }, { material: { name: 'different' } },
  ]) {
    for (const face of [3,5]) assert.equal(clip.draw({ ...mesh, ...changed }, face, eye, eye), true)
    assert.deepEqual(part, { indexStart: 0, indexCount: full })
  }
})
