import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { facesOf } from '../src/sandbox/light/rooms.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/\.(ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { drawStreet } = await import('../src/sandbox/view/streetModels.ts')
const { glaze } = await import('../src/sandbox/light/glass.ts')
hooks.deregister()

function building(t, theme, family, variant, level) {
  const engine = new NullEngine(), scene = new Scene(engine), root = new TransformNode('town', scene)
  t.after(() => { scene.dispose(); engine.dispose() })
  const streets = new Streets(root, { material: new StandardMaterial('metal', scene) })
  const design = { theme, family, variant, level }
  const model = streets.part('street wall ' + [family, variant, level].join('/'), g => drawStreet(g, design))
  model.street = design
  finish(streets.load(model))
  return model.mesh
}

test('installed walls reconstruct all seven inputs, including every non-glass vertex, before any transform', t => {
  for (const [theme, family, variant, level] of [
    ['alpine', 32, 0, 1], ['alpine', 25, 0, 1], ['ice', 32, 0, 1], ['badlands', 25, 0, 1],
    ['alpine', 32, 0, 2],
  ]) {
    const mesh = building(t, theme, family, variant, level)
    const ref = facesOf(mesh.getVerticesData('position'), mesh.getVerticesData('uv'))
    assert(ref.faces.length > 0)
    const faces = glaze(mesh)
    assert.equal(glaze(mesh), faces)
    assert.deepEqual(faces, ref.faces)
    assert.equal(mesh.isVerticesDataPresent('profilePane'), false)
    assert.equal(mesh.isVerticesDataPresent('pane'), false)
    assert.equal(mesh.isVerticesDataPresent('paneRise'), false)
    const packed = mesh.getVerticesData('wallPane')
    assert.equal(packed.length, ref.edges.length)
    for (let i = 0, j = 0; i < packed.length; i += 4, j += 3) {
      assert(ref.edges[i] === packed[i] && ref.edges[i + 1] === 0 &&
        ref.edges[i + 2] === packed[i + 2] && ref.edges[i + 3] === packed[i + 3])
      assert(ref.rises[j] === 0 && ref.rises[j + 1] === packed[i + 1] && ref.rises[j + 2] === 0)
    }
  }
})

test('a wall tag alone cannot compress a tilted, moving, incompletely tagged or unrelated surface', () => {
  const uv = [.76, .01, .99, .01, .99, .118, .76, .118]
  const position = [1, 5, -3, 7, 5, 1, 7, 1, 1, 1, 1, -3]
  const tilted = position.slice()
  tilted[9] += .001
  for (const [input, extra] of [
    [{ position: tilted, uv }],
    [{ position, uv, motorPhase: [] }],
    [{ position: [...position, 0, 0, 0], uv: [...uv, .76, .04] }],
    [{ position: [...position, 0, 0, 0], uv: [...uv, 0, -2.38] }],
    [{ position, uv }, { streetInstances: false }],
    [{ position, uv }, { streetWall: false }],
  ]) {
    const ref = facesOf(input.position, input.uv)
    const mesh = {
      name: 'Urban • street wall 32/0/1 • launch facilities',
      metadata: { streetInstances: true, streetWall: true, ...extra },
      getVerticesData: kind => input[kind],
      isVerticesDataPresent: kind => kind in input,
      setVerticesData: (kind, values) => { input[kind] = values },
    }
    assert.deepEqual(glaze(mesh), ref.faces)
    assert.equal(input.wallPane, undefined)
    assert.deepEqual(input.pane, ref.edges)
    assert.deepEqual(input.paneRise, ref.rises)
  }
})

test('the three rejected alpine designs retain their original glazing at both street tiers', t => {
  for (const [family, variant] of [[114, 0], [103, 1], [110, 1]]) {
    for (const level of [1, 2]) {
      const mesh = building(t, 'alpine', family, variant, level)
      const ref = facesOf(mesh.getVerticesData('position'), mesh.getVerticesData('uv'))
      assert.deepEqual(glaze(mesh), ref.faces)
      assert.equal(mesh.isVerticesDataPresent('wallPane'), false)
      assert.equal(mesh.isVerticesDataPresent('profilePane'), false)
      if (ref.faces.length) {
        assert.deepEqual(mesh.getVerticesData('pane'), ref.edges)
        assert.deepEqual(mesh.getVerticesData('paneRise'), ref.rises)
      } else {
        assert.equal(mesh.isVerticesDataPresent('pane'), false)
        assert.equal(mesh.isVerticesDataPresent('paneRise'), false)
      }
    }
  }
})
