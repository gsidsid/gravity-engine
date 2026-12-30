import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { beds, harvest, row, wetSurvey } from './driftwood.ts'
import { emptySeat, grain } from '../simulation/survey.ts'
import { adopt, look, seen, sharpen } from '../view/detail.ts'
import { finish } from '../view/slices.ts'
import { trackFlight } from '../renderer/motionDetail.ts'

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

function fixture(t, data, speed = 0) {
  const engine = new NullEngine(), scene = new Scene(engine)
  trackFlight(scene, 0, [speed, 0, 0])
  const root = new TransformNode('Ground', scene)
  const tex = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene)
  const growing = createDeadwood(root, data, [], tex, [])
  let wood
  for (;;) {
    const previous = scene.meshes.length
    const r = growing.next()
    assert.ok(scene.meshes.length - previous <= 1)
    if (r.done) { wood = r.value; break }
  }
  t.after(() => { wood.dispose(); scene.dispose(); engine.dispose() })
  return { engine, scene, wood, far: scene.getMeshByName('Distant dead wood') }
}

test('wet surveys share the sixteen CPU shapes while each owns its GPU buffers and instances', (t) => {
  const first = fixture(t, marsh(6)), next = fixture(t, marsh(7))
  const near = scene => scene.meshes.filter(m => m.name.startsWith('Dead wood '))
  const a = near(first.scene), b = near(next.scene)
  assert.equal(a.length, 16)
  assert.equal(b.length, a.length)
  for (const [i, mesh] of a.entries()) {
    for (const key of ['position', 'normal', 'uv']) {
      const left = mesh.getVertexBuffer(key), right = b[i].getVertexBuffer(key)
      assert.equal(left.getData(), right.getData())
      assert.notEqual(left.getBuffer(), right.getBuffer())
    }
  }
  first.wood.update({ x: 0, y: 2, z: 0 })
  assert.ok(first.far.isEnabled())
  assert.equal(next.far.isEnabled(), false)
})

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

test('a fast high pass suspends hidden beds and a sudden stop restores the full wetland', t => {
  const land = marsh(19, 49, 16)
  const { engine, scene, wood, far } = fixture(t, land)
  const camera = new FreeCamera('pilot', Vector3.Zero(), scene)
  camera.setTarget(new Vector3(1, -.1, 0))
  engine.getDeltaTime = () => 40
  const speed = { x: 750, y: 0, z: 0 }
  let time = 0, samples = 0
  t.mock.method(performance, 'now', () => time += .5)
  const cover = land.seat.cover
  land.seat.cover = new Proxy(cover, { get(array, key) {
    samples++
    return Reflect.get(array, key, array)
  } })
  wood.update({ x: -180, y: 30000, z: 0 }, speed)
  assert.ok(samples > 0, 'initial view takes the ordinary conservative path')
  samples = 0
  for (let x = -150; x < 0; x += 30) wood.update({ x, y: 30000, z: 0 }, speed)
  assert.equal(samples, 0, 'no roots can cross the output pixel threshold')
  wood.update({ x: 0, y: 2, z: 0 }, speed)
  assert.ok(far.isEnabled(), 'a new contact bed must be ready on this frame')
  land.seat.cover = cover
  const still = { x: 0, y: 2, z: 0 }
  const full = fixture(t, marsh(19, 49, 16))
  const second = new FreeCamera('parked', Vector3.Zero(), full.scene)
  second.setTarget(new Vector3(1, -.1, 0))
  for (let i = 0; i < 80; i++) {
    wood.update(still)
    full.wood.update(still)
  }
  const counts = s => s.meshes.map(m => m.isEnabled() ? m.forcedInstanceCount : 0)
  assert.deepEqual(counts(scene), counts(full.scene))
})

test('a fast crossing avoids bulk harvest, then a stop restores the same beds without a camera move', t => {
  const { wood, scene, far } = fixture(t, marsh(55, 49, 16), 300)
  const idle = fixture(t, marsh(55, 49, 16))
  const eye = { x: 64, y: 4, z: 64 }
  let time = 0
  t.mock.method(performance, 'now', () => time += .5)
  wood.update(eye)
  assert.ok(far.isEnabled())
  const first = far.forcedInstanceCount
  for (let i = 0; i < 60; i++) {
    wood.update(eye)
    idle.wood.update(eye)
  }
  assert.equal(far.forcedInstanceCount, first, 'no background refill while passing')
  assert.ok(first < idle.far.forcedInstanceCount)
  trackFlight(scene, .25, [0, 0, 0])
  for (let i = 0; i < 60; i++) wood.update(eye)
  const counts = s => s.meshes.map(m => m.isEnabled() ? m.forcedInstanceCount : 0)
  assert.deepEqual(counts(scene), counts(idle.scene))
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
  wood.update({ ...eye, y: 420 })
  assert.ok(!far.isEnabled(), 'a high flyover must leave distant generation to the worker')
  const areas = finish(beds(data))
  assert.deepEqual(lane.message.beds, Float64Array.from(areas.flatMap((b) => [b.x, b.z, b.half])))
  lane.onmessage({ data: [{ i: areas.length - 1, plants: new Float32Array() }] })
  assert.equal(stops, 0, 'the last bed in survey order may be the first reply')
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
  const blocked = fixture(t, marsh(6, 49, 16), 300)
  const previous = lane
  blocked.wood.update(eye)
  assert.equal(lane, previous, 'fast launch should not start a bulk worker')
  const crossing = fixture(t, marsh(6, 49, 16))
  crossing.wood.update(eye)
  assert.notEqual(lane, previous)
  trackFlight(crossing.scene, .5, [300, 0, 0])
  crossing.wood.update(eye)
  assert.equal(stops, 2, 'acceleration cancels the active worker')
  lane.onmessage({ data: [{ i: -1, plants: new Float32Array(row) }] })
  assert.ok(crossing.far.isEnabled(), 'keep the trees already on screen')
})

test('wet beds keep roots and age at a survey handoff, including the trailing edge but not a chain of old charts', (t) => {
  const prior = globalThis.Worker, navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const lanes = []
  globalThis.Worker = class {
    postMessage(data, transfer) { this.message = structuredClone(data, { transfer }); lanes.push(this) }
    terminate() {}
    finish() {
      const { beds, data } = this.message, grow = harvest(data)
      this.onmessage({ data: Array.from({ length: beds.length / 3 }, (_, i) => ({
        i, plants: grow({ x: beds[3 * i], z: beds[3 * i + 1], half: beds[3 * i + 2] }),
      })) })
    }
  }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hardwareConcurrency: 8 } })
  const engine = new NullEngine(), scene = new Scene(engine), terrain = {}
  const tex = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene)
  let frame = 4
  scene.getFrameId = () => frame
  t.after(() => {
    scene.dispose(); engine.dispose()
    if (prior === undefined) delete globalThis.Worker
    else globalThis.Worker = prior
    if (navigator) Object.defineProperty(globalThis, 'navigator', navigator)
    else delete globalThis.navigator
  })
  const eye = { x: 0, y: 175, z: 0 } // never generated by the synchronous 96 m contact pass
  function survey(x, z, seed = 6) {
    const root = new TransformNode('Basin', scene)
    terrain.owner ??= root
    const data = marsh(seed, 49, 16)
    data.at = [x, z]
    data.south = data.axis.map(v => v + z)
    data.axis = data.axis.map(v => v + x)
    const coordinate = data.at.map(at => v => (Math.max(0, Math.min(48, (v - at) / 16 + 24)) + .5) / 49)
    const wood = finish(createDeadwood(root, data, [], tex, coordinate, terrain))
    t.after(() => wood.dispose())
    const far = root.getChildMeshes().find(mesh => mesh.name === 'Distant dead wood')
    const rows = () => far.getVertexBuffer('stand').getData().slice(0, far.forcedInstanceCount * 18)
    return { root, update: () => wood.update(eye), wood, coordinate, far, rows }
  }
  const first = survey(0, 0)
  // The replacement starts out of range. It will be over these very
  // beds before its first picture, as on a rapid descent or reversal.
  eye.x = 8000
  first.update()
  assert.equal(lanes[0].message.beds.length / 3, 36)
  lanes[0].finish()
  const incoming = survey(256, 128)
  eye.x = 0
  first.update()
  const original = first.rows()
  assert.ok(original.length > 1000 * 18)
  frame += 24
  incoming.update()
  assert.equal(lanes[1].message.beds.length / 3, 16, 'the 20 common beds are not generated again')
  const kept = incoming.rows()
  assert.equal(kept.length, original.length)
  for (let i = 0; i < kept.length; i += 18) {
    assert.equal(kept[i + 9], 4, 'an established trunk must not restart a 12-frame fade')
    assert.equal(kept[i + 5], Math.fround(incoming.coordinate[0](kept[i])))
    assert.equal(kept[i + 6], Math.fround(incoming.coordinate[1](kept[i + 2])))
    kept[i + 5] = original[i + 5]
    kept[i + 6] = original[i + 6]
  }
  assert.deepEqual(kept, original)
  // Before presentation, even an aborted replacement must leave the old owner intact.
  const aborted = survey(0, 0)
  aborted.update()
  assert.equal(lanes.length, 2)
  assert.deepEqual(first.rows(), original)
  aborted.wood.dispose()
  terrain.owner = incoming.root
  first.wood.dispose()
  incoming.update()
  lanes[1].finish()
  incoming.update()
  const next = survey(256, 128)
  next.update()
  assert.equal(lanes.length, 2, 'all beds of a held chart were completed')
  const again = next.rows()
  for (let i = 0; i < again.length; i += 18) {
    assert.ok(again[i] >= -128 && again[i + 2] >= -256, 'a retired edge was republished')
  }
  const changed = survey(256, 128, 19)
  changed.update()
  assert.equal(lanes[2].message.beds.length / 3, 36)
  assert.equal(changed.far.isEnabled(), false, 'an unrelated world must wait for its own rows')
  terrain.owner = changed.root
  changed.update()
  const ahead = survey(256, 128, 19)
  ahead.update()
  lanes[3].finish()
  frame += 4
  lanes[2].finish()
  terrain.owner = ahead.root
  changed.wood.dispose()
  ahead.update()
  const crossed = ahead.rows()
  assert.ok(crossed.length)
  for (let i = 9; i < crossed.length; i += 18) {
    assert.equal(crossed[i], frame, 'a hidden survey finishing first cannot advance the visible one’s fade')
  }
})

test('a rolling camera keeps every in-frame trunk through turns and travel inside the reuse margin', (t) => {
  const saved = seen()
  t.after(() => adopt(saved))
  look(0.8, 1080)
  sharpen(2 / 3)
  const { engine, scene, wood, far } = fixture(t, marsh(17, 33, 16))
  const arrays = new Map(), create = engine.createDynamicVertexBuffer.bind(engine)
  engine.createDynamicVertexBuffer = (data, ...args) => {
    const buffer = create(data, ...args)
    arrays.set(buffer, data.slice())
    return buffer
  }
  engine.updateDynamicVertexBuffer = (buffer, data, offset = 0) => arrays.get(buffer).set(data, offset / 4)
  const roots = () => {
    const list = arrays.get(far.getVertexBuffer('stand').getBuffer())
    const rows = new Map()
    for (let i = 0; i < far.forcedInstanceCount * 18; i += 18) {
      if (list[i + 8] < 0) continue
      rows.set(list[i] + ' ' + list[i + 2], Vector3.FromArray(list, i))
    }
    return rows
  }
  // First ask without a view. These roots include every heading.
  const start = new Vector3(0, 20, 0)
  for (let i = 0; i < 100; i++) wood.update(start)
  const all = roots()
  assert.ok(all.size > 1000)
  const camera = new FreeCamera('pilot', start.clone(), scene)
  camera.fov = 0.8
  let comparisons = 0, least = all.size
  for (let i = 0; i < 30; i++) {
    const phi = i * 0.063 + (i >= 15 ? Math.PI : 0)
    camera.position.set(Math.sin(i / 5) * 19, 20, 3 * Math.cos(i / 3))
    camera.setTarget(new Vector3(100 * Math.sin(phi), 0, 100 * Math.cos(phi)))
    camera.rotation.z = Math.sin(phi) * 0.6
    wood.update(camera.position)
    const matrix = camera.getTransformationMatrix()
    const active = roots()
    least = Math.min(least, active.size)
    for (const [key, foot] of all) {
      const q = Vector3.TransformCoordinates(foot, matrix)
      if (q.z < 0 || q.z > 1 || Math.max(Math.abs(q.x), Math.abs(q.y)) >= 1) continue
      assert.ok(active.has(key), 'missing visible root on draw ' + i + ': ' + key)
      comparisons++
    }
  }
  assert.ok(comparisons > 5000)
  assert.ok(least < all.size * 0.55)
})
