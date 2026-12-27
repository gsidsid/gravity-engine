import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { beds, harvest, row, wetSurvey } from './driftwood.ts'
import { emptySeat, grain } from '../simulation/survey.ts'
import { adopt, look, seen } from '../view/detail.ts'
import { finish } from '../view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createDeadwood } = await import('./deadwood.ts')
hooks.deregister()

function marsh(seed, side = 3, step = 4) {
  const seat = { step, ...emptySeat(side ** 2) }
  for (let k = 0; k < seat.cover.length; k += grain) {
    seat.cover[k + 2] = 200
    seat.cover[k + 5] = 255
    for (const channel of [3, 24, 25, 26]) seat.cover[k + channel] = 64
  }
  return {
    seed, theme: 'marsh', sea: -3, seat,
    axis: Float64Array.from({ length: side }, (_, i) => (i - (side - 1) / 2) * step),
    vertices: new Float32Array(), biomes: new Float32Array(),
  }
}

function fixture(t, data) {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('Ground', scene)
  const tex = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene)
  const wood = finish(createDeadwood(root, data, { defines: [], uniforms: [], samplers: [] }, tex, [], true))
  t.after(() => { wood.dispose(); scene.dispose(); engine.dispose() })
  return { engine, scene, wood, far: scene.getMeshByName('Distant dead wood') }
}

test('wet strips reject dry, frozen and deep water, retaining interpolated shorelines', () => {
  const data = marsh(6), { cover } = data.seat
  for (const high of [25, 185]) {
    for (let k = 0; k < cover.length; k += grain)
      for (const c of [3, 24, 25, 26]) cover[k + c] = high
    assert.equal(finish(beds(data)).length, 0)
  }
  cover[24] = 1
  assert.equal(finish(beds(data)).length, 1)
  for (let k = 0; k < cover.length; k += grain) cover[k + 2] = 152
  assert.equal(finish(beds(data)).length, 0)
})

test('contact and worker retain the original seeded rows and never duplicate a block edge', () => {
  const data = marsh(6)
  assert.deepEqual(harvest(data)(finish(beds(data))[0]), Float32Array.of(
    -2.7717654705047607, -0.02, -0.06081311032176018, 4.403494834899902, 0.9486774802207947,
    0.26901954412460327, 0.49493223428726196, 0.28762662410736084, 11,
  ))
  const wide = marsh(6, 33, 16), rows = new Set()
  const local = harvest(wide), remote = harvest(wetSurvey(wide))
  for (const bed of finish(beds(wide))) {
    const list = local(bed)
    assert.deepEqual(remote(bed), list)
    for (let k = 0; k < list.length; k += row) {
      const key = list[k] + ' ' + list[k + 2]
      assert.ok(!rows.has(key))
      rows.add(key)
    }
  }
  assert.ok(rows.size > 1000)
})

test('one instanced trunk draw survives 170 m, responds to zoom and retires at altitude', (t) => {
  const original = seen()
  t.after(() => adopt(original))
  look(0.85, 1080)
  const { engine, scene, wood, far } = fixture(t, marsh(6))
  const full = scene.getMeshByName('Dead wood snag 3')
  wood.update({ x: 0, y: 2, z: 0 })
  assert.ok(full.isEnabled())
  assert.equal(far.getTotalVertices(), 4)
  const near = full.getVertexBuffer('stand').getData(), flat = far.getVertexBuffer('stand').getData()
  assert.deepEqual(near.slice(0, 10), flat.slice(0, 10))
  let writes = 0
  engine.updateDynamicVertexBuffer = () => { writes++ }
  for (let i = 1; i < 20; i++) wood.update({ x: i, y: 2, z: 0 })
  assert.equal(writes, 0)
  wood.update({ x: 0, y: 230, z: 0 })
  assert.equal(full.isEnabled(), false)
  assert.equal(far.isEnabled(), true)
  look(0.08, 1080)
  wood.update({ x: 0, y: 230, z: 0 })
  assert.equal(full.isEnabled(), true, 'a new lens can resolve the bark again without moving')
  look(0.85, 1080)
  wood.update({ x: 0, y: 4100, z: 0 })
  assert.equal(scene.meshes.some((mesh) => mesh.isEnabled()), false)
})

test('a failed worker yields to bounded local work and its late packets cannot replace contact', (t) => {
  const prior = globalThis.Worker, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  let lane, stops = 0
  globalThis.Worker = class {
    constructor() { lane = this }
    postMessage(data, transfer) { this.message = structuredClone(data, { transfer }) }
    terminate() { stops++ }
  }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hardwareConcurrency: 8 } })
  t.after(() => {
    if (prior === undefined) delete globalThis.Worker
    else globalThis.Worker = prior
    if (navigator) Object.defineProperty(globalThis, 'navigator', navigator)
    else delete globalThis.navigator
  })
  const data = marsh(6, 49, 16), { wood, far } = fixture(t, data)
  const eye = { x: 0, y: 2, z: 0 }
  wood.update(eye)
  assert.ok(far.isEnabled())
  const first = far.forcedInstanceCount
  assert.deepEqual(lane.message.data.seat.cover, data.seat.cover)
  assert.ok(data.seat.heights.byteLength > 0)
  lane.onerror()
  assert.equal(stops, 1)
  const stale = () => lane.onmessage({ data: [{ i: -1, plants: new Float32Array(row) }] })
  stale()
  for (let i = 0; i < 100; i++) wood.update(eye)
  assert.ok(far.forcedInstanceCount > first)
  wood.dispose()
  stale()
  assert.equal(stops, 1)
})
