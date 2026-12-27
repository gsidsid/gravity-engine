import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { residency } from '../src/sandbox/urban/placements.ts'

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
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { districts } = await import('../src/sandbox/urban/horizon.ts')
hooks.deregister()

function survey(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  scene.activeCamera.maxZ = 52000
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  return { root, streets, camera: scene.activeCamera }
}

test('whole districts agree with individual centre tests through chart rotation, height and zoom', t => {
  const { root, streets, camera } = survey(t)
  const plan = districts()
  for (let x = -50000; x < 50000; x += 1536)
    for (let z = -50000; z < 50000; z += 1536)
      plan.at(x, 120, z, 315, 525)
  let inside = 0, edge = 0, remote = 0
  for (let i = 0; i < 24; i++) {
    const angle = i * .8, x = 28000 * Math.cos(i), z = 31000 * Math.sin(i)
    const eye = { x, y: i * i * 27, z }
    root.rotation.y = angle
    root.position.set(-x * Math.cos(angle) - z * Math.sin(angle), -eye.y, x * Math.sin(angle) - z * Math.cos(angle))
    camera.rotation.set(i * .035, i * .4, -.13 * i)
    camera.fov = [.38, .88, 1.3][i % 3]
    assert(streets.begin(eye))
    for (const zone of plan.visible(eye, streets)) {
      if (!zone.whole) { edge++; continue }
      assert(zone.nearest > 1600)
      if (zone.nearest > 7300) remote++
      inside++
      for (const dx of [-769, 0, 769]) for (const dz of [-769, 0, 769]) {
        const u = zone.x + dx, v = zone.z + dz
        assert(Math.hypot(x - u, z - v) + 1e-7 >= zone.nearest)
        for (const h of [zone.low - 1, zone.high + 1]) assert(streets.visible(u, h, v, 0))
      }
    }
  }
  assert(inside > 1500 && edge > 500 && remote > 1200)
})

test('packed street changes keep callbacks in address order, including odd tails and cleared views', () => {
  for (const size of [0, 1, 2, 3, 4, 5, 11, 4097]) {
    const { seen, previous, finish } = residency(size)
    const old = new Uint8Array(size)
    for (let page = 0; page < 40; page++) {
      if (page % 7 === 0) { old.fill(0); previous.fill(0) }
      for (let i = 0; i < size; i++) seen[i] = page % 5 ? ((i + page) % 41 ? old[i] : i % 3) : (page + i) % 3
      const next = seen.slice(), expected = [], actual = []
      for (let i = 0; i < size; i++) if (old[i] && !next[i]) expected.push(-1 - i, old[i])
      for (let i = 0; i < size; i++) if (next[i] && next[i] !== old[i]) expected.push(i, next[i])
      finish((i, level) => actual.push(-1 - i, level), (i, level) => {
        assert.equal(previous[i], old[i])
        assert.equal(seen[i], next[i])
        actual.push(i, level)
      })
      assert.deepEqual(actual, expected)
      assert.deepEqual(previous, next)
      assert(!seen.some(Boolean))
      old.set(next)
    }
  }
})
