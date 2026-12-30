import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { finish } from '../view/slices.ts'
import { wallsOf } from '../light/facades.ts'
import { distant, wallStreams } from './distant.ts'

test('the shell writes flat, roof and ring coordinates directly in GPU order', () => {
  const shell = {
    pos: [3, 1, 0, 7, 5, 0, 8, 9, 1, 4, 9, 4, 1, -2, 3, 1, 6, 3, 0, 0, 0],
    norm: [0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0],
    flats: [[0, 2], [2, 2]],
    rounds: [{ first: 4, end: 6, at: [-2, 1, 4], radius: 3 }],
  }
  assert.deepEqual(wallsOf(shell, .5), new Float32Array([
    2, 1, 5, -2, 0, 2, 1, 5, 2, 0,
    0, 9, 9, 3, 0, 0, 9, 9, 3, 0,
    -1.5, -2, 6, -1, 2, -1.5, -2, 6, -1, 2,
    0, 0, 0, 0, 0,
  ]))
})

test('facade spans and centers remain paired in a single binding across district forms', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const near = new Mesh('wall', scene)
    near.setVerticesData('position', [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0])
    near.setVerticesData('normal', [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
    near.setIndices([0, 1, 2, 0, 2, 3])
    const span = new Float32Array([1, 2, 3, 4, 5, 6, -7, 8, 9, 10, 11, 12])
    const at = new Float32Array([3, -1, 6, -4, 9, 7, 12, -10])
    const wall = new Float32Array([
      1, 2, 3, 3, -1, 4, 5, 6, 6, -4, -7, 8, 9, 9, 7, 10, 11, 12, 12, -10,
    ])
    wallStreams(near, wall)
    assert.equal(near.getVertexBuffer('wallSpan').getData(), wall)
    assert.deepEqual([...near.getVerticesData('wallSpan')], [...span])
    assert.deepEqual([...near.getVerticesData('wallAt')], [...at])
    const far = finish(distant(near, [1, 1, 1], 0.25))
    const rail = new Mesh('rail', scene)
    rail.setVerticesData('position', [0, 0, 0, 1, 0, 0, 1, 1, 0])
    wallStreams(rail)
    assert.deepEqual(rail.getVertexBuffer('wallSpan').getData(), new Float32Array(15))
    for (const mesh of [near, far, rail]) {
      const a = mesh.getVertexBuffer('wallSpan'), b = mesh.getVertexBuffer('wallAt')
      assert.equal(a.getBuffer(), b.getBuffer())
      assert.equal(a.byteStride, 20)
      assert.equal(b.byteStride, 20)
      assert.equal(a.byteOffset, 0)
      assert.equal(b.byteOffset, 12)
      if (mesh === rail) continue
      const spans = mesh.getVerticesData('wallSpan'), centers = mesh.getVerticesData('wallAt')
      assert.ok(centers.length >= 6)
      for (let i = 0; i < centers.length / 2; i++) {
        assert.equal(centers[2 * i], spans[3 * i + 2])
        assert.equal(centers[2 * i + 1], -spans[3 * i])
      }
    }
  } finally {
    engine.dispose()
  }
})
