import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { finish } from '../src/sandbox/view/slices.ts'
import { Placements } from '../src/sandbox/urban/placements.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Streets, place } = await import('../src/sandbox/urban/batches.ts')
const { facades } = await import('../src/sandbox/urban/facades.ts')
const { silhouette } = await import('../src/sandbox/urban/horizon.ts')
hooks.deregister()

function setup(t) {
  const engine = new NullEngine(), scene = new Scene(engine), root = new TransformNode('urban', scene)
  const material = new StandardMaterial('port', scene), entry = { share: .475 }
  const streets = new Streets(root, { material }, undefined, entry)
  const metal = { pluginManager: { getPlugin: name => name === 'PortMetal' } }
  Object.defineProperty(engine, 'version', { value: 2 })
  Object.assign(engine.getCaps(), { textureFloat: true, maxVertexTextureImageUnits: 16, maxTextureSize: 8192 })
  let disposed = 0
  const book = { dispose() { disposed++ } }
  t.mock.method(RawTexture, 'CreateRGBATexture', (pixels, width, height) => {
    Object.assign(book, { pixels, width, height })
    return book
  })
  t.after(() => { scene.dispose(); engine.dispose() })
  return { root, engine, streets, entry, metal, book, disposed: () => disposed }
}

test('only the deferred WebGL2 terminal can pull the surveyed skyline', t => {
  const { root, engine, metal } = setup(t)
  assert.equal(facades(root, {}), undefined)
  assert.ok(facades(root, metal))
  engine.getCaps().maxVertexTextureImageUnits = 0
  assert.equal(facades(root, metal), undefined)
})

test('the three shared silhouettes keep positions, UVs, baked paint, lighting profiles and entry masks', t => {
  const { root, engine, streets, entry, metal, book, disposed } = setup(t)
  const count = 1031, types = 12, templates = new Uint16Array(count)
  const matrices = new Float32Array(count * 16), slots = new Uint32Array(count), horizon = []
  const profiles = [], drawings = [], models = []
  for (let i = 0; i < count; i++) {
    templates[i] = i % types
    place(matrices, i * 16, i, 2, -i, Math.cos(i), Math.sin(i))
  }
  const shared = facades(root, metal, templates, matrices, slots, horizon)
  for (let type = 0; type < types; type++) {
    const tiers = 1 + type % 3
    const roofs = Array.from({ length: tiers }, (_, i) =>
      ({ x: i, z: i + 1, end: 18 - i, front: 17 - i, base: i * 12, top: (i + 1) * 12 }))
    const model = streets.part('distant ' + type, g => {
      silhouette(g, 'ice', 16 + type, 0, 25 + type, 23, 39, profiles[type] = [], new Uint8Array(), roofs)
    })
    models.push(model)
    horizon[type] = new Placements(model, matrices, slots)
    model.combine = part => {
      drawings.push(part)
      return shared.collect(model, type, part)
    }
  }
  finish(streets.prepare())
  let probes = 0
  for (const { mesh } of models) if (mesh) t.mock.method(mesh, 'isReady', (whole, copies) => {
    assert.equal(mesh.metadata.cityShapes, book)
    assert.equal(mesh.hasThinInstances, true)
    assert.equal(whole && copies, true)
    probes++
    return false // Asynchronous compile must not block the builder.
  })
  shared.publish()
  assert.equal(probes, 1)
  assert.equal(models[0].mesh.hasThinInstances, false)
  assert.equal(new Set(horizon).size, 3)
  assert.equal(models.filter(m => m.mesh).length, 3)
  const { pixels, width, height } = book
  assert.equal(height, types)
  for (const [row, { data }] of drawings.entries()) {
    const { mesh } = models[row % 3]
    assert.equal(profiles[row].length, row % 3 + 1)
    assert.equal(mesh.metadata.cityShapes, book)
    assert.equal(mesh.metadata.cityEntry, entry)
    assert.equal(mesh.metadata.gravityMobile, true)
    assert.equal(mesh.metadata.skipRadiance, true)
    assert.deepEqual([...mesh.getIndices()], [...data.indices])
    assert.deepEqual(mesh.getVerticesData('normal'), data.normal)
    assert.deepEqual(mesh.getVerticesData('portFace'), drawings[row].panel)
    const start = row * 4 * width
    for (let i = 0; i < data.position.length / 3; i++) {
      const p = start + i * 8
      assert.deepEqual(pixels.subarray(p, p + 3), data.position.subarray(i * 3, i * 3 + 3))
      assert.deepEqual(pixels.subarray(p + 4, p + 7), data.color.subarray(i * 4, i * 4 + 3))
      assert.equal(pixels[p + 3], data.uv[i * 2])
      assert.equal(pixels[p + 7], data.uv[i * 2 + 1])
      const secondary = start + 4 * (width * 2 / 3 + i)
      assert.deepEqual(pixels.subarray(secondary, secondary + 2), data.uv2.subarray(i * 2, i * 2 + 2))
    }
  }
  const check = present => {
    for (let i = 0; i < count; i++) horizon[templates[i]].set(i, present(i))
    streets.end()
    for (let i = 0; i < count; i++) {
      assert.equal(slots[i] > 0, present(i))
      if (!present(i)) continue
      const model = models[templates[i] % 3]
      assert.equal(model.data[(slots[i] - 1) * 16 + 12], i)
      assert.equal(model.mesh._userThinInstanceBuffersStorage.data.cityDrawing[slots[i] - 1], templates[i])
    }
  }
  check(i => i % 3 !== 2)
  check(i => i % 7 > 1)
  check(() => true)
  engine.onContextRestoredObservable.notifyObservers(engine)
  check(i => i % 2 === 0)
  check(() => false)
  check(i => i % 5 === 0)
  root.dispose()
  assert.equal(disposed(), 1)
})

test('a new stock, winding or lamp cannot disappear into a shared draw', t => {
  const { root, streets, metal } = setup(t)
  const shared = facades(root, metal, [], [], [], [])
  const models = []
  for (let type = 0; type < 4; type++) {
    const model = streets.part('custom ' + type, g =>
      silhouette(g, 'badlands', 17, 0, 20, 20, 20, [], new Uint8Array(),
        [{ x: 1, z: 2, end: 15, front: 17, base: 0, top: 20 }]))
    model.combine = part => {
      if (type === 1) part.panel[2] = 70
      if (type === 2) part.data.indices.reverse()
      if (type === 3) part.lamps.push({ at: [0, 0, 0], size: 2, color: 0xffffff })
      return shared.collect(model, type, part)
    }
    models.push(model)
  }
  finish(streets.prepare())
  shared.publish()
  assert.ok(models[0].mesh.metadata.cityShapes)
  for (const model of models.slice(1)) assert.equal(model.mesh.metadata.cityShapes, undefined)
})
