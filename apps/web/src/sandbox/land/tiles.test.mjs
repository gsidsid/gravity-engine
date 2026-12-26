import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { bed } from '../berths/foundations.ts'
import { cell, corners, decode, detail, quads, top } from './tile.ts'

// Only this browser module uses extensionless Vite imports.
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.endsWith('/land/tiles.ts')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('.') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { createTiles } = await import('./tiles.ts')
hooks.deregister()

const id = (k) => [k.level, k.x, k.z].join(':')
const parent = (k) => id({ level: k.level + 1, x: k.x >> 1, z: k.z >> 1 })

// Give each level a distinct elevation to expose any premature change of surface.
const packed = Array.from({ length: top + 1 }, (_, level) => {
  const n = (quads + 1) ** 2
  const bytes = new Uint8Array(12 + 32 * n)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, n, true)
  for (let i = 1; i < 3 + n; i++) view.setFloat32(4 * i, 180 + 8 * level, true)
  return bytes
})
const sample = (key) => decode(packed[key.level], key, () => 0)

function replay(t, cuts = [], ledger, terrain = sample) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('terrain', scene)
  const material = new StandardMaterial('terrain', scene)
  const requested = [],
    queue = []
  const tiles = createTiles(
    scene,
    root,
    material,
    (positions) => new Float32Array((2 * positions.length) / 3),
    (key) => {
      assert.ok(
        queue.every((k) => id(k) !== id(key)),
        'duplicate request for ' + id(key),
      )
      requested.push(key)
      queue.push(key)
      assert.ok(queue.length <= 8)
    },
    cuts,
    ledger,
  )
  const eye = new Vector3(32, 410, 96)
  const answer = (k) => {
    assert.ok(queue.includes(k))
    queue.splice(queue.indexOf(k), 1)
    tiles.receive(k, terrain(k))
    assert.equal(tiles.stats.waiting, queue.length)
  }
  function coverage() {
    // No gaps or overlaps, including after a large jump or a delayed sibling.
    const width = 2 << top
    const mask = new Uint8Array(width * width)
    for (const mesh of scene.meshes) {
      if (!mesh.isEnabled()) continue
      const [level, x, z] = mesh.name.slice('Ground '.length).split(':').map(Number)
      const w = 1 << level
      for (let j = 0; j < w; j++)
        for (let i = 0; i < w; i++) mask[(width / 2 + z * w + j) * width + width / 2 + x * w + i]++
    }
    assert.ok(mask.every((n) => n === 1))
  }
  t.after(() => {
    tiles.dispose()
    assert.equal(scene.meshes.length, 0)
    scene.dispose()
    engine.dispose()
  })
  return { eye, tiles, queue, answer, scene, requested, coverage, engine, root }
}

test('wait for all quadrants, keep each parent until its fourth child and ignore repeated replies', (t) => {
  const { eye, tiles, queue, answer, coverage } = replay(t)
  tiles.update(eye)
  const roots = queue.filter((k) => k.level === top)
  assert.equal(roots.length, 4)
  roots.slice(1).reverse().forEach(answer)
  tiles.receive(roots[1], sample(roots[1]))
  assert.equal(tiles.stats.waiting, queue.length)
  tiles.update(eye)
  assert.equal(tiles.stats.shown, 0, 'a partial world must not become visible')
  assert.equal(tiles.stats.covered, false)
  answer(roots[0])
  tiles.update(eye)
  assert.equal(tiles.stats.covered, true)
  assert.equal(tiles.stats.shown, 4)
  coverage()
  const group = queue.filter((k) => parent(k) === parent(queue[0]))
  assert.equal(group.length, 4)
  group.slice(1).reverse().forEach(answer)
  tiles.update(eye)
  assert.equal(tiles.stats.shown, 4)
  coverage()
  answer(group[0])
  tiles.update(eye)
  assert.equal(tiles.stats.shown, 7)
  coverage()
})

test('slow workers and repeated changes of course cannot grow a trail of empty nodes', (t) => {
  const { tiles, queue, eye, scene, answer } = replay(t)
  for (let frame = 0; frame < 60; frame++) {
    eye.set(-25000 + ((frame * 7100) % 45000), 600, -20000 + ((frame * 17100) % 44000))
    tiles.update(eye)
  }
  assert.equal(queue.length, 8)
  assert.ok(tiles.stats.kept <= 640, 'retained ' + tiles.stats.kept + ' nodes for eight requests')
  assert.equal(scene.meshes.length, 0)
  // Only the roots are guaranteed to still be relevant on arrival.
  queue.slice().reverse().forEach(answer)
  tiles.update(eye)
  assert.equal(tiles.stats.covered, true)
  const late = queue[0]
  tiles.dispose()
  tiles.receive(late, sample(late))
  tiles.update(eye)
  assert.equal(scene.meshes.length, 0)
  assert.equal(tiles.stats.kept, 0)
  assert.equal(tiles.stats.gpuBytes, 0)
})

test('keep the old chart while the eye lacks its last sibling, then predict without moving the eye', (t) => {
  const { tiles, queue, requested, eye, answer, scene, coverage } = replay(t)
  const east = new Vector3(1, 0, 0)
  let held
  for (let frame = 0; frame < 180; frame++) {
    tiles.update(eye, undefined, east)
    held ??= queue.find((k) => id(k) === '0:1:1')
    const due = queue.filter((k) => k !== held)
    if (!due.length) break
    due.reverse().forEach(answer)
  }
  assert.ok(held)
  assert.equal(queue.length, 1)
  assert.equal(tiles.stats.covered, true)
  assert.equal(tiles.stats.focused, false)
  assert.equal(tiles.fine(eye.x, eye.z), false)
  assert.equal(tiles.displayedHeight(eye.x, eye.z), 188)
  coverage()
  answer(held)
  tiles.update(eye)
  assert.equal(tiles.stats.focused, true)
  assert.equal(tiles.displayedHeight(eye.x, eye.z), 180)
  assert.ok(tiles.complete)
  const front = requested.findIndex((k) => id(k) === '0:2:0')
  const back = requested.findIndex((k) => id(k) === '0:-3:0')
  assert.ok(front >= 0 && front < back, 'prioritize the half of the scene facing the camera')
  coverage()
  const resident = scene.meshes.length
  tiles.update(eye, east.scale(750))
  assert.ok(queue.length > 0 && queue.length <= 4, 'bounded prefetch before the next camera move')
  assert.ok(queue.every((k) => k.x > 0))
  const old = [...queue]
  tiles.update(eye, east.scale(-750))
  old.forEach(answer)
  assert.equal(scene.meshes.length, resident, 'stale predictions must not be uploaded')
  tiles.update(eye, east.scale(-750))
  assert.ok(queue.length > 0 && queue.every((k) => k.x < 0))
  coverage()
})

test('excavated vertices retain valid fade channels, and recovery restores the grid and footings', (t) => {
  const held = new Set()
  let writes = 0
  const ledger = {
    release: (n) => held.delete(n),
    show(drawn) {
      for (const n of drawn) {
        if (!held.has(n)) writes++
        held.add(n)
      }
    },
  }
  const { eye, tiles, queue, answer, scene, engine, coverage } = replay(
    t,
    [bed(250, 250, 100, 125)],
    ledger,
  )
  tiles.update(eye)
  queue.filter((k) => k.level === top).forEach(answer)
  tiles.update(eye)
  assert.equal(writes, 4)
  const mesh = scene.getMeshByName('Ground ' + top + ':0:0')
  assert.ok(mesh.getTotalVertices() > corners)
  const column = (kind) => mesh.getVertexBuffer(kind).getData()
  const state = column('farState')
  assert.equal(state.length, 4 * mesh.getTotalVertices())
  assert.deepEqual(column('farNormal'), column('normal'))
  assert.deepEqual(column('farPasture'), column('pasture'))
  assert.deepEqual(column('farArid'), column('arid'))
  for (let i = 0; i < state.length; i += 4) {
    assert.equal(state[i], column('climate')[i])
    assert.equal(state[i + 1], column('state')[i + 1])
    assert.equal(state[i + 2], column('state')[i + 2])
    assert.equal(state[i + 3], top)
  }
  const plain = scene.meshes.filter((m) => m !== mesh)
  const first = plain[0].geometry.getIndexBuffer()
  const excavated = mesh.geometry.getIndexBuffer()
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.equal(writes, 8)
  assert.equal(mesh.geometry.getIndexBuffer(), excavated)
  const second = plain[0].geometry.getIndexBuffer()
  assert.notEqual(first, second)
  assert.ok(plain.every((m) => m.geometry.getIndexBuffer() === second))
  coverage()
})

test('workers refill off-frame without letting an immediate cache exhaust the entire queue', (t) => {
  const { eye, tiles, queue, answer, requested } = replay(t)
  tiles.update(eye)
  assert.equal(queue.length, 8)
  for (let i = 0; i < 32 && queue.length; i++) answer(queue[0])
  assert.equal(requested.length, 16)
  assert.equal(queue.length, 0)
  assert.ok(!tiles.complete)
  tiles.update(eye)
  assert.equal(queue.length, 8)
})

test('late parent replaces the fade buffers and disposal explicitly releases every vertex buffer', (t) => {
  const { tiles, eye, queue, answer, engine } = replay(t)
  const allocated = new Set()
  const create = engine.createVertexBuffer.bind(engine)
  const release = engine._releaseBuffer.bind(engine)
  engine.createVertexBuffer = (...args) => {
    const buffer = create(...args)
    allocated.add(buffer)
    return buffer
  }
  engine._releaseBuffer = (buffer) => {
    allocated.delete(buffer)
    return release(buffer)
  }
  tiles.update(eye)
  const child = queue.find((k) => k.level === top - 1)
  answer(child)
  assert.equal(allocated.size, 12)
  answer(queue.find((k) => id(k) === parent(child)))
  assert.equal(allocated.size, 24, 'the four temporary parent attributes must be released')
  tiles.dispose()
  assert.equal(allocated.size, 0)
})

test('1,200 m/s approach, steep descent and reversal keep full coverage within the residency target', (t) => {
  // A flat site isolates scheduling from procedural generation. Give the
  // workers twelve completions per 100 ms view update, including refills.
  const { eye, tiles, queue, answer, requested, root, coverage } = replay(t, [], undefined, (k) =>
    decode(packed[0], k, () => 0),
  )
  let near = 0,
    predictedDuringLoad = 0,
    peakBytes = 0
  const velocity = new Vector3(),
    gaze = new Vector3()
  for (let frame = 0; frame <= 180; frame++) {
    const time = frame * 0.1
    eye.set(
      time <= 12 ? -11000 + time * 1200 : 3400 - (time - 12) * 1200,
      Math.max(230, 9120 - 1100 * time),
      160,
    )
    root.position.copyFrom(eye).scaleInPlace(-1)
    velocity.set(time < 12 ? 1200 : -1200, eye.y > 230 ? -1100 : 0, 0)
    gaze.set(time < 12 ? 1 : -1, -0.25, 0)
    tiles.update(eye, velocity, gaze)
    const { gpuBytes, prefetch, wanted } = tiles.stats
    peakBytes = Math.max(peakBytes, gpuBytes)
    if (frame > 0) coverage()
    if (prefetch && wanted > 8) predictedDuringLoad++
    assert.ok(prefetch <= 4)
    if (eye.y < 180 + detail * quads * cell * 2) {
      near++
      assert.ok(tiles.fine(eye.x, eye.z), 'missing contact lattice at ' + time + ' s')
    }
    for (let i = 0; i < 12 && queue.length; i++) answer(queue[0])
  }
  assert.ok(near > 100)
  assert.ok(predictedDuringLoad > 0)
  assert.ok(peakBytes <= 160 * 1024 * 1024)
  t.diagnostic(
    `${requested.length} requests, ${near} close frames, ${peakBytes} peak terrain buffer bytes`,
  )
})
