// node --test tests/haze-motion.test.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { Haze } = await import('../src/sandbox/light/haze.ts')
const { EMBER } = await import('../src/sandbox/light/embers.ts')
loader.deregister()

function rig(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  // Exercise the same survey, grouping, source selection and texture uploads
  // as a moving flight. Only the final GPU draw is absent.
  engine._gl = { createVertexArray: () => ({}), deleteVertexArray() {} }
  const make = engine.createEffect
  engine.createEffect = () => ({ isReady: () => true, dispose() {} })
  const haze = new Haze(scene, engine, { ready: true, usable: true, staticRevision: 1, root: 1, *glowing() {} })
  engine.createEffect = make
  const material = new StandardMaterial('Apron • approach optics', scene)
  t.after(() => {
    haze.dispose()
    scene.dispose()
    engine.dispose()
  })
  function lamp(parent, x, moving = false) {
    const mesh = new Mesh('marker', scene)
    mesh.material = material
    mesh.parent = parent
    mesh.position.set(x, 2, 7)
    mesh.setVerticesData('position', new Float32Array(12), moving, 3)
    mesh.setVerticesData('color', new Float32Array(12).fill(1), false, 3)
    mesh.setVerticesData('uv', Float32Array.from({ length: 16 }, (_, i) => +(i % 4 === 2)), false, 4)
    return mesh
  }
  // Even the largest survey time budget now advances by exactly one yield.
  let clock = performance.now()
  t.mock.method(performance, 'now', () => (clock += 120))
  function frame(site) {
    site.position.x += 460
    site.position.y += 35
    site.rotation.y += Math.PI / 7
    haze.prepare(site, site.position)
  }
  function finish(site) {
    for (let i = 0; i < 20 && !haze.active; i++) frame(site)
    assert(haze.active)
  }
  return { haze, lamp, frame, finish, site: () => new TransformNode('port', scene) }
}

function markers(table) {
  return Array.from({ length: table.count }, (_, i) => {
    const p = table.data.subarray(i * EMBER, i * EMBER + 3)
    return Array.from(p, x => Math.round(x * 100) / 100)
  }).sort((a, b) => a[0] - b[0])
}

test('static and moving lamps surveyed on separate frames share site coordinates through a turn', (t) => {
  const { haze, site, lamp, finish } = rig(t)
  const port = site()
  lamp(port, 10)
  lamp(port, 32)
  lamp(port, 54, true)
  finish(port)
  assert.deepEqual(markers(haze.still.core), [[10, 2, 7], [32, 2, 7]])
  assert.deepEqual(markers(haze.live), [[54, 2, 7]])
})

test('changing ports stops the previous survey immediately and preserves approach sprites until ready', (t) => {
  const { haze, site, lamp, frame, finish } = rig(t)
  const origin = site(), arrival = site()
  const a = lamp(origin, 10)
  finish(origin)
  assert(!a.isVisible)
  origin.setEnabled(false)
  const b = lamp(arrival, 70)
  frame(arrival)
  assert(!haze.active)
  assert(a.isVisible && b.isVisible)
  finish(arrival)
  assert.deepEqual(markers(haze.still.core), [[70, 2, 7]])
  assert(!b.isVisible)
  arrival.setEnabled(false)
  origin.setEnabled(true)
  frame(origin)
  assert(!haze.active)
  finish(origin)
  assert.deepEqual(markers(haze.still.core), [[10, 2, 7]])
})
