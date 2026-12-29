// node --test tests/haze-motion.test.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !/\.(ts|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { Haze } = await import('../src/sandbox/light/haze.ts')
const { EMBER, Hearth } = await import('../src/sandbox/light/embers.ts')
loader.deregister()

function rig(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  // Exercise the same survey, grouping, source selection and texture uploads
  // as a moving flight. Only the final GPU draw is absent.
  const compile = t.mock.method(EffectWrapper.prototype, 'updateEffect', function () {
    this.effect = { getEngine: () => engine, isReady: () => true, dispose() {} }
  })
  const haze = new Haze(scene, engine, { ready: true, usable: true, staticRevision: 1, root: 1, *glowing() {} })
  compile.mock.restore()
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


test('light selection keeps the finest fitting groups, order and energy across fast turns', () => {
  const list = []
  for (let i = 0; i < 1247; ++i)
    list.push(i % 19 * 12, i % 43 * 4, i % 79 * 6, i + 1, .8, .5, .4, 1, 1, 0, 0, i % 4)
  const survey = Hearth.from(list)
  let next
  do { next = survey.next() } while (!next.done)
  const hearth = next.value
  const out = new Float32Array(1247 * EMBER)
  const reference = (eye, fine, limit) => {
    for (let angle = fine; ; angle *= 1.6) {
      const stack = [hearth.root], selected = []
      while (stack.length) {
        const { kids, ember:e, reach } = stack.pop()
        const distance = Math.hypot(e[0]-eye[0],e[1]-eye[1],e[2]-eye[2])
        if (kids && reach > angle * Math.max(1, distance - reach)) stack.push(...kids)
        else selected.push(...e)
      }
      if (selected.length <= limit * EMBER) return new Float32Array(selected)
    }
  }
  for (const fine of [.0015, .03])
    for (const limit of [409, 17, 1, 1247, 33])
      for (const eye of [[0,0,0],[100,150,10],[46000,2000,-2000],[230,27,6],[0,0,0]]) {
        const count = hearth.pick(eye, fine, out, limit)
        assert.deepEqual(out.slice(0,count*EMBER),reference(eye,fine,limit))
      }
  assert.equal(hearth.pick([0,0,0], .03, out, 0), 0)
})
