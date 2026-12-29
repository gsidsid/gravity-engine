import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { soilBytes } from '../simulation/survey.ts'
import { across, below, slots, width } from './footing.ts'
import { transitions } from './morph.ts'
import { gridTile, quads, spacing } from './tile.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { footings } = await import('./footings.ts')
const { createTiles } = await import('./tiles.ts')
hooks.deregister()

const side = quads + 1
const count = side * side
const tile = (x, z = 0) => ({ level: 0, x, z, heights: new Float32Array(count).fill(180 + x) })

// Mirror the texture in its actual row order. Compare the entire slot as
// words so wrong strides, stale gaps, overwritten neighbours and -0 show up.
function atlas(t) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const words = new Uint32Array(width * below)
  const writes = []
  engine.updateTextureData = (_, data, x, y, w, h) => {
    if (y >= below) return
    assert.equal(data.length, w * h)
    assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= below)
    if (w > side) {
      assert.equal(x % side + y % side + w % side, 0)
      assert.equal(h, side)
    } else assert.ok(x % side + w <= side && y % side + h <= side)
    const source = new Uint32Array(data.buffer, data.byteOffset, data.length)
    for (let j = 0; j < h; j++) words.set(source.subarray(j * w, j * w + w), (y + j) * width + x)
    writes.push([x, y, w, h])
  }
  const ledger = footings(scene)
  function check(drawn) {
    const [x, y] = drawn.source
    const h = drawn.heights
    const expected = new Uint32Array(h.buffer, h.byteOffset, count)
    for (let j = 0; j < side; j++) {
      const at = (y + j) * width + x
      assert.deepEqual(words.subarray(at, at + side), expected.subarray(j * side, (j + 1) * side))
    }
  }
  t.after(() => {
    ledger.texture.dispose()
    scene.dispose()
    engine.dispose()
  })
  return { engine, scene, ledger, check, writes, words }
}

test('height runs stop at untouched slots, sparse seams and the next atlas row', (t) => {
  const { ledger, check, writes } = atlas(t)
  const tiles = Array.from({ length: across + 4 }, (_, i) => tile(i))
  ledger.show(tiles)
  assert.deepEqual(writes, [[0, 0, width, side], [0, side, 4 * side, side]])
  writes.length = 0
  for (const k of [across + 1, 3, 6, across - 1, 1, across, 5, 2]) {
    const n = tiles[k]
    n.heights = Float32Array.from(n.heights, (_, i) => i === k ? -0 : i * (k + 1) / 37)
    ledger.refresh(n, undefined, true)
  }
  assert.deepEqual(writes, [])
  tiles[4].heights[side] = 19.25
  ledger.refresh(tiles[4], Uint16Array.of(side), true)
  ledger.finishHeights()
  ledger.finishHeights()
  assert.deepEqual(writes, [
    [4 * side, 1, side, 1],
    [side, 0, 3 * side, side],
    [5 * side, 0, 2 * side, side],
    [width - side, 0, side, side],
    [0, side, 2 * side, side],
  ])
  for (const n of tiles) check(n)
})

test('neither explicit release nor eviction can replay a stale queued height', (t) => {
  const { ledger, check, writes } = atlas(t)
  const tiles = Array.from({ length: slots }, (_, i) => tile(i % across, Math.floor(i / across)))
  ledger.show(tiles)
  const a = tiles[0], b = tiles[1]
  writes.length = 0
  a.heights.fill(-500)
  b.heights.fill(-700)
  ledger.refresh(a, undefined, true)
  ledger.refresh(b, undefined, true)
  ledger.release(b)
  tiles[0] = tile(-11)
  tiles[1] = tile(-12)
  ledger.show(tiles)
  ledger.refresh(a, undefined, true)
  ledger.refresh(b, undefined, true)
  ledger.finishHeights()
  assert.deepEqual(writes, [[0, 0, 2 * side, side]])
  for (const n of tiles.slice(0, 3)) check(n)
})

test('height updates leave neighbouring slots and holes inside a sparse seam intact', (t) => {
  const { ledger, check, writes } = atlas(t)
  const tiles = Array.from({ length: 36 }, (_, i) => tile(i))
  ledger.show(tiles)
  const n = tiles[34]
  const [x, y] = n.source
  assert.ok(x > 0 && y > 0)
  function change(indices, rect) {
    writes.length = 0
    for (const i of indices) n.heights[i] = i === 0 ? -0 : -n.heights[i] - i / 8
    ledger.refresh(n, Uint16Array.from(indices))
    assert.deepEqual(writes, rect ? [rect] : [])
    for (const other of tiles) check(other)
  }
  change([])
  change([0, quads], [x, y, side, 1])
  change([7 * side, 8 * side + 22], [x, y + 7, side, 2])
  change([2 * side + quads, 37 * side + quads, count - 1], [x + quads, y + 2, 1, side - 2])
  change([0, 16 * side, quads * side], [x, y, 1, side])
  change([1, 55 * side + 4, count - 1], [x, y, side, side])
  ledger.release(n)
  tiles[34] = tile(-1)
  ledger.show(tiles)
  assert.deepEqual(tiles[34].source, [x, y])
  writes.length = 0
  ledger.refresh(n, Uint16Array.of(0))
  assert.deepEqual(writes, [])
  check(tiles[34])
})

test('a rounded sparse spring keeps time and wakes on the first changed height', () => {
  const n = tile(0)
  const source = tile(0)
  source.heights[7] += 1
  const track = transitions()
  track.choose([n])
  track.inherit(new Map([[source, source]]))
  track.changed.clear()
  track.advance(1e-6)
  const patch = track.shown.get(n)
  assert.equal(patch.age, 1e-6)
  assert.deepEqual(patch.sparse, Uint16Array.of(7))
  assert.equal(track.changed.size, 0)
  track.advance(.025)
  assert.ok(track.changed.has(n))
  assert.ok(patch.heights[7] < source.heights[7])
  // A handoff while this edge moves replaces, rather than combines, seams.
  const next = tile(0)
  next.heights[count - 2] += 3
  track.inherit(new Map([[next, next]]))
  assert.equal(patch.sparse, undefined)
  track.advance(.025)
  assert.deepEqual(patch.sparse, Uint16Array.of(count - 2))
  for (let i = 0; i < 20; i++) track.advance(.05)
  assert.equal(track.moving, 0)
  assert.deepEqual(patch.heights, n.heights)
})

test('a rounded dense step still finds motion in the last group or the final vertex', () => {
  for (let last = count - 5; last < count; last++) {
    const n = tile(0)
    const source = tile(0)
    // More than a perimeter differs, but all except the last difference
    // stay on their original float32 knot during the first visible step.
    source.heights.fill(180 + 2 ** -16, 0, 4 * quads)
    source.heights[last] += 1
    const track = transitions()
    track.choose([n])
    track.inherit(new Map([[source, source]]))
    track.changed.clear()
    track.advance(1e-6)
    const p = track.shown.get(n)
    assert.equal(p.sparse, undefined)
    assert.equal(track.changed.size, 0)
    track.advance(.025)
    assert.ok(track.changed.has(n))
    const expected = source.heights.slice()
    expected[last] = 180 + (1 + p.age * 19) * Math.exp(-p.age * 19)
    assert.deepEqual(p.heights, expected)
  }
})

function relief(k) {
  const bytes = new Uint8Array(12 + (24 + soilBytes) * count)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, count, true)
  view.setFloat32(4, 130, true)
  view.setFloat32(8, 230, true)
  for (let i = 0; i < count; i++) {
    const east = (k.x * quads + i % side) * spacing(k.level)
    const south = (k.z * quads + Math.floor(i / side)) * spacing(k.level)
    const h = 180 + 42 * Math.sin((east + south / 2) / 120) * Math.cos(south / 240)
    view.setFloat32(12 + 4 * i, h, true)
  }
  return gridTile(bytes, k, () => 0)
}

test('during a reversal and context restoration the complete atlas follows every drawn triangle', (t) => {
  const { scene, engine, ledger, words, writes, check } = atlas(t)
  const root = new TransformNode('terrain', scene)
  const material = new StandardMaterial('terrain', scene)
  const queue = []
  const tiles = createTiles(scene, root, material, p => new Float32Array(p.length / 3 * 2), k => queue.push(k), [], ledger)
  const eye = new Vector3(310, 1250, 130)
  const gaze = new Vector3(1, 0, 0)
  let time = 0, checks = 0
  t.mock.method(performance, 'now', () => time)
  for (let frame = 0; frame < 42; frame++) {
    const velocity = new Vector3(frame < 19 ? 2140 : -2140, 0, 0)
    time += 40
    eye.x += velocity.x * .04
    root.position.x = -eye.x
    root.position.z = -eye.z
    tiles.update(eye, velocity, gaze)
    if (frame === 22) {
      assert.ok(tiles.stats.moving)
      words.fill(0xffffffff)
      engine.onContextRestoredObservable.notifyObservers(engine)
    }
    for (const [n, p] of tiles.handoff.shown) {
      assert.equal(n.drawn.heights, p.heights)
      check(n.drawn)
      checks++
    }
    for (const key of queue.splice(0, 5).reverse()) tiles.receive(key, relief(key))
  }
  assert.ok(checks > 1000)
  assert.ok(writes.some(([, , w, h]) => w < side || h < side))
  tiles.dispose()
})
