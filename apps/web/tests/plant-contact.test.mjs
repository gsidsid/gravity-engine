import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { grid } from '../src/sandbox/land/field.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { stands } = await import('../src/sandbox/land/stands.ts')
hooks.deregister()

test('moving plant shadows clear once over the sea and return intact across a shoreline and restore', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  scene.activeCamera = new FreeCamera('Pilot', new Vector3(0, 195, 0), scene)
  scene.activeCamera.getViewMatrix(true)
  const root = new TransformNode('Shore', scene)
  const axis = Float64Array.of(-256, -128, -48, 0, 48, 128, 256)
  const vertices = new Float32Array(4 * axis.length ** 2)
  const biomes = new Float32Array(8 * axis.length ** 2)
  for (let i = 0; i < axis.length ** 2; i++) {
    vertices.set([axis[i % axis.length] < 0 ? 173 : 186, 0.65, 0.17, 283], 4 * i)
    biomes.set([0.47, 0.39, 0.12, 0.02, 0, 0, 0, 0], 8 * i)
  }
  const data = { axis, vertices, biomes, seed: 444, theme: 'meadow', sea: 180 }
  const relief = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene)
  const common = { defines: ['#define WOODLAND', '#define MEADOW', '#define SHORE 180.00'], uniforms: [], samplers: [] }
  const plants = finish(stands(root, data, grid(data).climate, relief, common))
  assert.equal(plants.adopt(), true)
  // Only pigment and illumination flags affect the shader. All species share
  // one material, and the three grass meshes have the same uniform layer.
  function shared(names) {
    const meshes = names.map(name => scene.getMeshByName(name))
    const material = meshes[0].material
    assert.equal(material.options.shaderLanguage, ShaderLanguage.WGSL)
    assert.deepEqual(material.options.defines, ['#define WOODLAND', '#define MEADOW'])
    for (const mesh of meshes) {
      assert.equal(mesh.material, material)
      assert.equal(mesh.getVertexBuffer('profile').getSize(), 4)
    }
    return material
  }
  const trees = shared(['Spruce', 'Fir', 'Larch', 'Aspen', 'Juniper', 'Sagebrush'])
  const grass = shared(['Sward', 'Close tussocks', 'Grass blades'])
  assert.notEqual(trees, grass)
  assert.equal(new Set(plants.materials).size, plants.materials.length)
  // A turn can drop the next survey between two species while the old
  // one is still on screen. The height ledger is borrowed from live land.
  const pending = new TransformNode('Next shore', scene)
  const textures = new Set(scene.textures), materials = new Set(scene.materials)
  const work = stands(pending, data, grid(data).climate, relief, common, relief)
  while (!pending.getChildMeshes().some(m => m.name === 'Spruce')) assert.equal(work.next().done, false)
  assert.ok(scene.textures.length > textures.size && scene.materials.length > materials.size)
  pending.dispose()
  assert.equal(scene.textures.length, textures.size)
  assert.ok(scene.textures.every(t => textures.has(t)))
  assert.equal(scene.materials.length, materials.size)
  assert.ok(scene.materials.every(m => materials.has(m)))
  const update = t.mock.method(plants.shadows, 'update')
  function move(x, uploads) {
    root.position.x = -x
    for (let frame = 0; frame < 300 && (!plants.focus.w || plants.focus.x !== x); frame++) plants.update()
    assert.equal(plants.focus.w, 1)
    assert.equal(plants.focus.x, x)
    assert.equal(update.mock.callCount(), uploads)
    return update.mock.calls.at(-1)?.arguments[0]
  }
  move(-144, 0)
  move(-136, 0)
  const first = move(120, 1).slice()
  assert.ok(first.some((v, i) => v && i % 2 === 0))
  assert.ok(first.some((v, i) => v && i % 2 === 1))
  assert.notDeepEqual(move(128, 2), first)
  assert.ok(!move(-120, 3).some(Boolean))
  const staging = move(-112, 3)
  // A restore can re-read the CPU staging buffer during an unfinished stamp.
  staging[staging.length - 1] = 1
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.ok(!move(-104, 4).some(Boolean))
  move(-96, 4)
  assert.deepEqual(move(120, 5), first)
  const before = engine.onContextRestoredObservable.observers.length
  root.dispose()
  assert.ok(engine.onContextRestoredObservable.observers.length < before)
  assert.ok(scene.textures.includes(plants.cover), 'the terrain owns a published survey until explicit retirement')
  plants.dispose()
  assert.ok(!scene.textures.includes(plants.cover))
})
