import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed, bindSurface } from '../berths/foundations.ts'
import { finish } from '../view/slices.ts'
import { grid } from './field.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { floorLayers, stands } = await import('./stands.ts')
const { createDeadwood } = await import('./deadwood.ts')
hooks.deregister()

function fixture(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('Land', scene)
  t.after(() => { scene.dispose(); engine.dispose() })
  const axis = Float64Array.of(-16, 0, 16)
  const vertices = new Float32Array(9 * 4)
  const biomes = new Float32Array(9 * 8)
  for (let i = 0; i < 9; i++) {
    vertices.set([180, 0.65, 0.17, 283], i * 4)
    biomes.set([0.47, 0.39, 0.12, 0.02, 0, 0, 0, 0], i * 8)
  }
  const data = { axis, vertices, biomes, seed: 444, theme: 'meadow' }
  return { scene, root, data, source: grid(data) }
}

test('survey and repeated contact patches cut only their own grid before upload', (t) => {
  const { scene, root, source } = fixture(t)
  const packed = new Mesh('Already cut tile', scene)
  packed.parent = root
  packed.getVerticesData = () => assert.fail('must not unpack streamed grids')
  const cuts = [bed(0, 0, 6, 4)]
  for (const name of ['Geological surface', 'Contact surface']) {
    const mesh = new Mesh(name, scene)
    mesh.parent = root
    for (let i = 0; i < 2; i++) {
      bindSurface(mesh, source, cuts)
      const positions = mesh.getVerticesData('position'), indices = mesh.getIndices()
      assert.ok(positions.length > source.position.length)
      let area = 0
      for (let k = 0; k < indices.length; k += 3) {
        const [i, j, l] = indices.slice(k, k + 3).map(n => 3 * n)
        area += Math.abs((positions[j] - positions[i]) * (positions[l + 2] - positions[i + 2]) -
          (positions[l] - positions[i]) * (positions[j + 2] - positions[i + 2])) / 2
      }
      assert.ok(Math.abs(area - (32 * 32 - 12 * 8)) < 0.001)
      for (const attr of mesh.getVerticesDataKinds())
        assert.equal(mesh.getVerticesData(attr).length, positions.length / 3 * mesh.getVertexBuffer(attr).getSize())
      bindSurface(mesh, source)
      assert.deepEqual(mesh.getIndices(), source.indices)
    }
  }
})

test('dedicated lawn and nursery replace only their own floor geometry, preserving shader layer IDs', () => {
  const layers = (lawn, grown) => [...floorLayers(lawn, grown)].map(([key, , id]) => [key, id])
  const turf = [['near', 9], ['far', 10]]
  const debris = ['debris', 13]
  const litter = [['bracken', 11], ['roots', 12], debris, ['heath', 14], ['shoots', 15]]
  assert.deepEqual(layers(false, false), [...turf, ...litter])
  assert.deepEqual(layers(true, false), litter)
  assert.deepEqual(layers(false, true), [...turf, debris])
  assert.deepEqual(layers(true, true), [debris])
})

test('empty woody patches skip tree cards but retain flowers, grasses, ground shade and logs', (t) => {
  const { scene, root, data, source } = fixture(t)
  const texture = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene)
  const common = { defines: [], uniforms: [], samplers: [] }
  const plants = finish(stands(root, { ...data, sea: 600 }, source.climate, texture, common))
  assert.equal(plants.patches.length, 0)
  assert.equal(plants.cover.getSize().width, 1)
  assert.equal(plants.fastLight, undefined)
  for (const name of ['Canopy', 'Branch layers', 'Understory', 'Spruce']) assert.equal(scene.getMeshByName(name), null)
  for (const name of ['Sward', 'Grass blades', 'Wildflower colonies']) assert.ok(scene.getMeshByName(name))
  plants.cover.update = () => assert.fail('empty shade must not upload again')
  plants.shade(0, 1, 0)
  const growing = createDeadwood(root, data, common, texture, [x => x, z => z], false)
  let previous = scene.meshes.length, count = 0
  for (;;) {
    const r = growing.next()
    const delta = scene.meshes.length - previous
    assert.ok(delta <= 1)
    count += delta
    previous += delta
    if (r.done) { r.value.dispose(); break }
  }
  assert.equal(count, 16)
  plants.dispose()
})
