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
import { survey as sunlight, tile } from '../src/sandbox/urban/daylight/plan.ts'
import { section } from '../src/sandbox/urban/galleries/section.ts'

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
    assert(Math.hypot(streets.vessel.x - x, streets.vessel.y - eye.y, streets.vessel.z - z) < .01)
    const local = plan.around(streets.vessel, 1640)
    assert(local.length >= 9 && local.length <= 16)
    assert(local.every(zone => Math.max(Math.abs(zone.x - x), Math.abs(zone.z - z)) < 1640 + 769))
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

test('a rolling light well visits exactly the original wards and galleries in survey order', () => {
  const plan = districts()
  const city = { wards: [], galleries: [], houses: [], walks: [], basins: [] }
  for (let i = 0; i < 1536; i++) {
    const x = i % 3 ? i * 397 % 3100 - 1550 : i * 2861 % 50000 - 25000
    const z = i % 3 ? i * 1597 % 3100 - 1550 : i * 2741 % 50000 - 25000
    const a = [x, z, 100, 80, 120, 100, 1, 0, 0, 0, 0, 0]
    const b = [x + 260, ...a.slice(1)]
    const row = city.wards.length
    city.wards.push(a, b)
    city.galleries.push([row, row + 1])
    plan.at(x, 120, z, 100, 0).streets.push(row)
    plan.at(b[0], 120, z, 100, 0).streets.push(row + 1)
    plan.gallery(i, a, section(a, b))
  }
  for (const field of [tile(3, 0, 0), tile(3, 1200, 4000), tile(16, 700, -980), tile(72, 600, 20)]) {
    const project = index => {
      const rows = []
      for (const _ of sunlight(city, [], field, (...box) => rows.push(box), undefined, index))
        plan.around({ x: -22000, z: 32000 }, 1640)
      return rows
    }
    assert.deepEqual(project(plan.catchment), project(undefined))
  }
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
