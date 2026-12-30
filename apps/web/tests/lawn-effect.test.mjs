import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { TimingTools } from '@babylonjs/core/Misc/timingTools.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { lawn } = await import('../src/sandbox/genesis/lawn.ts')
hooks.deregister()

function fixture(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const texture = () => RawTexture.CreateRGBATexture(new Uint8Array(16), 2, 2, scene, false)
  const terrain = texture()
  function survey({ globe = true, woodland = true, seed = 7, atlas = terrain } = {}) {
    const root = new TransformNode('Basin', scene)
    const data = { theme: 'alpine', seed, axis: new Float64Array([-4096, 4096]), vertices: new Float32Array(16) }
    const common = {
      defines: ['#define BEND 5.000000e-7', ...(globe ? ['#define GLOBE'] : []), ...(woodland ? ['#define WOODLAND'] : [])],
      uniforms: ['world', 'worldViewProjection', 'cameraPosition'],
      samplers: [],
    }
    const grass = lawn(root, data, new Float32Array(16), common, texture(), new Vector3(0, 0, 128), atlas)
    return { root, grass, dispose() { root.dispose(); grass.dispose() } }
  }

  async function gap({ root, grass }, name = 'Lawn afar 4') {
    const mesh = new Mesh('Lawn field', scene)
    mesh.parent = root
    const material = grass.materials.find(m => m.name === name)
    // The NullEngine never uploads raw textures.
    for (const t of material.getActiveTextures()) t.getInternalTexture().isReady = true
    mesh.material = material
    mesh.setVerticesData('position', [-1, 0, 0, 1, 0, 0, 0, 1, 0])
    mesh.setIndices([0, 1, 2])
    mesh.forcedInstanceCount = name === 'Litter' ? 0 : 73
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh, part, mesh.hasThinInstances)
    const effect = part.effect
    assert.ok(effect, 'the draw-order pass still reads the effect on the individual submesh')
    mesh.dispose()
    // DrawWrapper schedules its release on the next endFrame.
    await new Promise(resolve => TimingTools.SetImmediate(resolve))
    engine.endFrame()
    assert.equal(scene.meshes.length, 0)
    return effect
  }
  return { engine, texture, survey, gap }
}

test('the next field uses the same shader after bare ground and survey replacement', async t => {
  const { survey, gap } = fixture(t)
  const first = survey()
  const field = await gap(first)
  assert.ok(!field.isDisposed)
  assert.equal(await gap(first, 'Lawn afar 0'), field)
  const incoming = survey()
  first.dispose()
  assert.equal(await gap(incoming), field)
  const near = await gap(incoming, 'Lawn 0'), litter = await gap(incoming, 'Litter')
  assert.notEqual(field, near)
  assert.notEqual(near, litter)
  assert.equal(await gap(incoming, 'Litter'), litter)
  const flat = survey({ globe: false })
  assert.equal(await gap(flat), field, 'unrelated terrain switches no longer split the program')
  const open = survey({ woodland: false }), other = await gap(open)
  assert.notEqual(field, other)
  assert.match(field.defines, /#define WOODLAND/)
  assert.doesNotMatch(other.defines, /#define WOODLAND/)
  open.dispose()
  flat.dispose()
  assert.equal(await gap(incoming), field)
  incoming.dispose()
  for (const effect of [field, other, near, litter]) assert.ok(effect.isDisposed)
})

test('aborting a survey before planting returns never pins programs across unrelated terrain', async t => {
  const { survey, gap, texture } = fixture(t)
  for (const properties of [{ atlas: texture() }, { seed: 23 }]) {
    const old = survey(), aborted = survey(), different = survey(properties)
    const effect = await gap(old)
    aborted.root.dispose()
    assert.ok(!effect.isDisposed)
    old.grass.dispose()
    assert.ok(effect.isDisposed)
    old.root.dispose()
    aborted.grass.dispose()
    different.dispose()
  }
})

test('a forced engine cache release permits recompilation and clean retirement', async t => {
  const { engine, survey, gap } = fixture(t)
  const current = survey()
  const first = await gap(current)
  // NullEngine overrides releaseEffects with a no-op.
  ThinEngine.prototype.releaseEffects.call(engine)
  assert.ok(first.isDisposed)
  const replacement = await gap(current)
  assert.notEqual(replacement, first)
  assert.equal(await gap(current), replacement)
  current.dispose()
  assert.ok(replacement.isDisposed)
})
