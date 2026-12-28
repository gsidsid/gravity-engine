import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, bindSurface } from '../berths/foundations.ts'
import { soilBytes } from '../simulation/survey.ts'
import { refine } from './detail.ts'
import { grid, triangle } from './field.ts'

function sample(n, offset, step = 1) {
  const east = Float64Array.from({ length: n }, (_, i) => offset + (i - (n - 1) / 2) * step)
  const south = Float64Array.from(east, x => x - offset)
  const vertices = new Float32Array(4 * n * n)
  const biomes = new Float32Array(8 * n * n)
  const soils = new Uint8Array(soilBytes * n * n)
  for (let k = 0; k < n * n; k++) {
    vertices.set([offset + k / n, 0.37, 0.5, 288], k * 4)
    biomes.set([0.3, 0.5, 0.2, 0, 0.4, 0.6, 0, 0], k * 8)
    for (let c = 0; c < soilBytes; c++) soils[k * soilBytes + c] = k + offset + c
  }
  return { east, south, vertices, biomes, soils }
}

function measurements() {
  const data = { ...sample(3, 0, 128), theme: 'meadow', seed: 700 }
  data.axis = data.east
  return { data, base: grid(data) }
}

test('a moving contact window refills the same grid, including tiny biome weights and soil bytes', () => {
  const { data, base } = measurements()
  const a = refine(data, base, sample(33, 0))
  const input = sample(33, 64)
  const k = 16 * 33 + 16
  input.biomes[8 * k] = 2 ** -56
  const b = refine(data, base, input, () => -3, a)
  for (const key of ['indices', 'position', 'normal', 'climate', 'grass', 'mineral', 'earth', 'state',
    'burnt', 'uv', 'heights']) assert.equal(b[key], a[key], key)
  const coarse = triangle(base.grass, 3, 4, 0.5, 0, 0)
  assert.equal(b.grass[4 * k], Math.fround(coarse + (input.biomes[8 * k] - coarse)))
  assert.equal(b.heights[k], input.vertices[k * 4])
  assert.equal(b.heights[0], -3)
  assert.equal(b.burnt[4 * k + 3], Math.fround(input.soils[k * soilBytes + 11] / 255))
  assert.deepEqual(b, refine(data, base, input, () => -3))
  const resized = refine(data, base, sample(17, 15), undefined, b)
  assert.notEqual(resized.indices, a.indices)
  assert.deepEqual(resized, refine(data, base, sample(17, 15)))
  input.biomes[8 * k + 3] = NaN
  assert.throws(() => refine(data, base, input), /Invalid near surface coverage/)
})

test('contact uploads keep bounds, buffers and restored data through open ground and excavations', t => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const moving = new Mesh('Contact surface', scene)
  const control = new Mesh('Static excavation', scene)
  const { data, base } = measurements()
  const cuts = [bed(0, 0, 4.75, 2.4), bed(6.5, 1.5, 1, 2)]
  let prior, last
  for (const offset of [-90, -53, 0, 3, 48, 77]) {
    const next = refine(data, base, sample(33, offset), undefined, prior)
    bindSurface(moving, next, cuts, true)
    bindSurface(control, next, cuts)
    assert.deepEqual(moving.getIndices(), control.getIndices())
    const current = moving.geometry.getIndexBuffer()
    if (offset === -53 || offset === 77) assert.equal(current, last)
    else assert.notEqual(current, last)
    assert.equal(moving.isVertexBufferUpdatable('position'), Math.abs(offset) > 30)
    const box = moving.getBoundingInfo().boundingBox
    assert.equal(box.minimum.x, offset - 16)
    assert.equal(box.maximum.x, offset + 16)
    assert.deepEqual(moving.geometry.extend.minimum.asArray(), box.minimum.asArray())
    assert.deepEqual(moving.geometry.extend.maximum.asArray(), box.maximum.asArray())
    if (offset === -53 || offset === 3) {
      moving.geometry._rebuild()
      assert.notEqual(moving.geometry.getIndexBuffer(), current)
    }
    for (const kind of control.getVerticesDataKinds())
      assert.deepEqual(moving.getVerticesData(kind), control.getVerticesData(kind), kind)
    prior = next
    last = moving.geometry.getIndexBuffer()
  }
})
