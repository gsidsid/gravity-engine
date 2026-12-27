import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { natives } from './natives.ts'
import { pack } from './pack.ts'
import { profiles, sproutQuads, tuft, tuftQuads } from './tuft.ts'
import { adopt, look, seen, sharpen } from '../view/detail.ts'
import { plantFrames } from './kinds.ts'
import { shows, stride } from './quads.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { stock, each, sizes, herbRange } = await import('./stock.ts')
hooks.deregister()

const world = 4101
const height = (species) => natives[species].genome.height_m
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1]

function measure({ data, quads, reach }) {
  const pos = new Float32Array(data), traits = new Uint8Array(data)
  let high = 0, foliage = 0, flowers = 0
  for (let q = 0; q < quads; q++) {
    const p = (v) => pos.subarray((4 * q + v) * stride / 4, (4 * q + v) * stride / 4 + 3)
    const base = p(0)
    const edge = (v) => Array.from(p(v), (x, k) => x - base[k])
    high = Math.max(high, ...[0, 1, 2, 3].map((v) => p(v)[1]))
    for (let i = 1; i <= 2; i++) {
      const [x, y, z] = edge(i), [a, b, c] = edge(i + 1)
      const area = 0.5 * Math.hypot(x * b - y * a, y * c - z * b, z * a - x * c)
      if (traits[q * 4 * stride + 12] % 32 === shows.flower) flowers += area
      else foliage += area
    }
  }
  return { high, reach, foliage, flowers }
}

test('tufts match the seven plant variants, including flowers above short stems', () => {
  for (const [species, { id, tree }] of natives.entries()) {
    if (tree || species < 8) continue
    const plants = Array.from({ length: each }, (_, n) => measure(pack({
      id: species * each + n, species, x: 90000 + 40 * n, z: 90000, height: height(species),
      fullness: 1, fine: false, slot: 0, quads: sizes[1].quads, world,
    })))
    const mid = (key) => median(plants.map((plant) => plant[key]))
    const h = mid('high'), r = mid('reach'), diagonal = Math.hypot(h, r)
    const reference = [h, r, mid('foliage') / diagonal ** 2, Math.sqrt(mid('flowers') / 8) / diagonal]
    assert.deepEqual(profiles[species], reference.map((x) => +x.toFixed(3)), id)
    const data = tuft(species)
    assert.equal(data.byteLength, tuftQuads * 4 * stride)
    const actual = measure({ data, quads: tuftQuads })
    assert.ok(actual.foliage > 0 && actual.high >= 0.95 * h && actual.high < 1.23 * h, id)
    assert.equal(actual.flowers > 0, profiles[species][3] > 0, id)
  }
})

test('the initial tuft survives late replies and yields only to ready forms', (t) => {
  const engine = new NullEngine(), scene = new Scene(engine)
  let frame = 97000
  scene.getFrameId = () => frame
  const pending = new Map(), writes = []
  const shelf = stock(scene, () => ({ setTexture() { return this }, setFloat() {} }), world, {
    ask(o, done) { pending.set(o.fine, () => done({ ...pack(o), ms: 1 })) },
  })
  t.after(() => { shelf.dispose(); scene.dispose(); engine.dispose() })
  engine.updateDynamicVertexBuffer = (_, list) => writes.push([...list])
  const species = natives.findIndex((s) => s.id === 'reed')
  const patch = new Float32Array([0, 0, 0, height(species), 0, 0, 0.42, species])
  const show = (distance, bed = false) => {
    writes.length = 0
    const count = shelf.show([patch], 0, 0, distance, height, bed ? new Set([patch]) : undefined)
    assert.deepEqual(shelf.meshes.map((m) => m.isEnabled()), count.map(Boolean))
    assert.equal(count[3], 0, 'distant survey has not arrived')
    return count.slice(0, 3)
  }
  assert.deepEqual(show(45), [0, 0, 0])
  assert.deepEqual(show(45, true), [0, 0, 1])
  assert.equal(pending.size, 0)
  assert.deepEqual(show(3), [0, 0, 1])
  assert.equal(pending.size, 2)
  assert.deepEqual(writes[0].slice(8, 11), [species, 0, 0])
  frame += 120
  assert.deepEqual(show(3), [0, 0, 1])
  pending.get(false)()
  assert.deepEqual(show(3), [0, 1, 1])
  assert.deepEqual(writes.map((w) => w.slice(9, 11)), [[0, frame + 1], [0, frame + 1]])
  assert.equal(shelf.refresh, false)
  frame += plantFrames
  assert.equal(shelf.refresh, true)
  assert.deepEqual(show(3), [0, 1, 0])
  pending.get(true)()
  assert.deepEqual(show(3), [1, 1, 0])
  assert.deepEqual(writes[0].slice(9, 11), writes[1].slice(9, 11))
  frame += plantFrames
  assert.deepEqual(show(3), [1, 0, 0])
  assert.equal(shelf.refresh, false)
  assert.deepEqual(show(21), [0, 1, 0])
  assert.deepEqual(show(32), [0, 1, 1])
  assert.deepEqual(show(40), [0, 0, 0])
})

test('seed heads follow the shared lens and survive turns without waiting for variants', (t) => {
  const previous = seen()
  const engine = new NullEngine(), scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = new FreeCamera('pilot', new Vector3(0, 0, 90), scene)
  const face = (d) => {
    camera.setTarget(new Vector3(0, 0, d))
    camera.getViewMatrix(true)
    camera.getProjectionMatrix(true)
    scene.updateTransformMatrix(true)
  }
  face(0)
  let frame = 110
  scene.getFrameId = () => frame
  const shelf = stock(scene, () => ({ setTexture() { return this }, setFloat() {} }), world, {
    ask() { assert.fail('the distant form should not call a worker') },
  })
  t.after(() => { shelf.dispose(); scene.dispose(); engine.dispose(); adopt(previous) })
  const species = natives.findIndex((s) => s.id === 'poppy')
  const [up, radius] = profiles[species]
  const root = 0.3 / Math.max(up, radius * 2)
  const flowers = [new Float32Array([0, 0, 0, root, 0, 0, 0.02, species])]
  const writes = []
  engine.updateDynamicVertexBuffer = (_, list) => writes.push([...list])
  const show = (z) => shelf.show([], 0, 0, z, height, undefined, { flowers, reeds: [] })
  look(0.8, 1080)
  sharpen(1 / 3)
  assert.deepEqual(show(90), [0, 0, 0, 0])
  sharpen(2 / 3)
  assert.ok(shelf.refresh && herbRange() >= 128)
  assert.deepEqual(show(90), [0, 0, 0, 1])
  assert.equal(writes[0][9], 110)
  assert.equal(shelf.meshes[3].getTotalIndices(), sproutQuads * 6)
  assert.ok(!shelf.refresh)
  face(180)
  assert.ok(shelf.refresh)
  assert.deepEqual(show(90), [0, 0, 0, 0])
  frame += 36
  face(0)
  assert.deepEqual(show(126), [0, 0, 0, 1])
  assert.equal(writes.at(-1)[9], 110, 'a turn must not restart the arrival')
  assert.deepEqual(show(133), [0, 0, 0, 0])
})
