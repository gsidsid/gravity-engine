import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { seaCover, submerged } from '../src/sandbox/visibility/seabed.ts'
import { coverage } from '../src/sandbox/visibility/tiles.ts'
import { gridTile, quads, top } from '../src/sandbox/land/tile.ts'
import { soilBytes } from '../src/sandbox/simulation/survey.ts'

const hook = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { createTiles } = await import('../src/sandbox/land/tiles.ts')
const { footings } = await import('../src/sandbox/land/footings.ts')
hook.deregister()

const grid = () => {
  const east = Float64Array.from({ length: 9 }, (_, i) => 300 * (i - 4))
  return { east, south: east, vertices: new Float32Array(4 * 81) }
}
function flight() {
  const camera = { globalPosition: new Vector3(32, 14, 4), renderPassId: 1, layerMask: 1 }
  const engine = { currentRenderPassId: 1 }
  const projection = Matrix.PerspectiveFovRH(.8, 16/9, .12, 50000, true)
  const scene = {
    activeCamera: camera, getActiveMeshes: () => ({ contains: m => m === sheet }),
    getRenderId: () => 3, getProjectionMatrix: () => projection, getEngine: () => engine,
  }
  const water = { isReadyForSubMesh: () => true }
  const sea = Matrix.Translation(0, -133, 0), land = Matrix.Translation(0, -145, 0)
  const sheet = {
    getWorldMatrix: () => sea, material: water, getScene: () => scene,
    layerMask: 1, isEnabled: () => true, isVisible: true, visibility: 1,
    getTotalIndices: () => 300, subMeshes: [{ indexCount: 300, effect: { isReady: () => true } }],
  }
  const ground = {
    root: { getWorldMatrix: () => land }, level: 12, below: () => 800, showing: () => true,
  }
  const long = new Uint8Array(4 * 128 ** 2).fill(128), middle = long.slice()
  const cover = seaCover(sheet, water, long, middle)
  cover.survey(grid(), 12, false)
  cover.bind(ground)
  const frame = { clearance: 133, waves: [[0, 1, .9, 60, 1]], offset: [0, 0] }
  const zero = { x: 0, y: 0, z: 0 }
  const update = (ice = zero, wash = 0) => cover.update(frame, .54, .85, ice, wash)
  update()
  // Include a very high adjacent mountain in the frustum bounds, as
  // happens at the seam of two different levels in the approach.
  function hidden(x = 0, z = 0, parent = ground.root) {
    const info = {
      boundingBox: { minimumWorld: new Vector3(x, -3500, z), maximumWorld: new Vector3(x+128, 1120, z+128) },
      terrainFloor: -1520,
    }
    const planes = Array(6).fill({ normal: new Vector3(), d: 1 })
    return coverage({ parent, getBoundingInfo: () => info }, planes, {}) < 0
  }
  return { camera, engine, projection, scene, sheet, water, sea, ground, frame, update, cover, hidden, long, middle }
}

test('only whole tiles inside the measured square and the live atlas can be hidden', () => {
  const { ground, cover, update, hidden } = flight()
  assert.ok(hidden(640, 640))
  assert.ok(!hidden(768, 0))
  assert.ok(!hidden(0, 0, {}))
  let scans = 0
  ground.below = () => { scans++; return 460 }
  update()
  assert.ok(hidden(256, 256))
  assert.ok(!hidden(384, 0))
  assert.equal(scans, 1)
  ground.showing = () => false
  assert.ok(!hidden())
  cover.bind()
  assert.ok(!hidden())
})

test('the survey, its inverse bins, the contact rim and a changing datum all protect shoals', () => {
  const { ground, cover, update, hidden } = flight()
  const shelf = grid()
  shelf.vertices[4 * (4 * 9 + 6)] = 11.97
  cover.survey(shelf, 12, false)
  update()
  assert.ok(!hidden())
  cover.bind(ground)
  update()
  assert.ok(hidden())
  // This tile reaches the cell to the west of the high knot.
  assert.ok(!hidden(256))
  const contact = grid()
  contact.vertices[4] = 2.1
  cover.survey(contact, 12, true)
  assert.ok(!hidden())
  update()
  assert.ok(!hidden())
  cover.survey(grid(), 13, true)
  update()
  assert.ok(!hidden())
  cover.survey(undefined, 12, true)
  update()
  assert.ok(hidden())
  cover.reset()
  assert.ok(!hidden())
})

test('retain terrain on impact, exhaust, ice, storm surge, clipping or uncertain coverage', () => {
  for (const change of [
    f => f.frame.contact = { time: 0, speed: 140 },
    f => f.frame.waves[0][2] = 8,
    f => f.long[2] = 0,
    f => f.ground.below = () => 0,
    f => f.camera.globalPosition.y = -136,
    f => f.camera.globalPosition.y = -119,
    f => f.camera.globalPosition.y = 980,
    f => f.camera.globalPosition.x = 1000,
    f => f.water.clipPlane = {},
    f => f.scene.clipPlane6 = {},
    f => f.scene.metadata = { portCapture: true },
    f => f.engine.currentRenderPassId++,
    f => f.scene.getActiveMeshes = () => ({ contains: () => false }),
    f => f.sheet.subMeshes[0].indexCount = 0,
    f => f.sheet.getTotalIndices = () => 0,
    f => f.water.isReadyForSubMesh = () => false,
    f => f.sheet.isVisible = false,
    f => f.frame.offset = [400, 0],
    f => f.sea.m[13] += 3,
    f => f.projection.m[2] = .7,
  ]) {
    const f = flight()
    assert.ok(f.hidden())
    change(f)
    f.update()
    assert.ok(!f.hidden(), String(change))
  }
  const f = flight()
  f.update({ x: 0, y: .002, z: 0 })
  assert.ok(!f.hidden())
  f.update(undefined, 1)
  assert.ok(!f.hidden())
  f.update()
  assert.ok(f.hidden())
})

test('a crest can clear the eye without pretending there is an equal trough', () => {
  const f = flight()
  f.long[2] = 255
  f.middle[6] = 255
  f.long[10] = 77
  f.update()
  assert.ok(f.hidden())
  // Retain the same grid at the far edge, where depth separation fails.
  assert.ok(!f.hidden(-768, -768))
  f.camera.globalPosition.y = -103
  f.update()
  assert.ok(!f.hidden())
  f.camera.globalPosition.y = -100
  f.update()
  assert.ok(f.hidden())
  // A real low sample in either patch still invalidates the proof.
  f.middle[6] = 0
  f.update()
  assert.ok(!f.hidden())
  f.middle[6] = 128
  f.long[2] = 0
  f.update()
  assert.ok(!f.hidden())
})

test('a marginal depth separation remains visible even when the screen is completely wet', () => {
  const f = flight()
  // A large storm trough still fits in the 8 m budget. The near square
  // has ample depth precision, but the far corner cannot prove ordering.
  f.long[2] = 81
  f.camera.globalPosition.y = 80
  f.update()
  assert.ok(f.hidden())
  assert.ok(!f.hidden(-768, -768))
  // The same samples at low altitude separate in projected depth.
  f.camera.globalPosition.y = -88
  f.update()
  assert.ok(f.hidden(-768, -768))
})

test('rebinding a survey never borrows the previous water from a different chart', () => {
  const f = flight(), old = f.ground.root
  assert.ok(f.hidden())
  const next = { getWorldMatrix: old.getWorldMatrix }
  f.cover.survey(grid(), 12, false)
  f.cover.bind({ ...f.ground, root: next })
  assert.ok(!f.hidden(0, 0, next))
  f.update()
  assert.ok(!f.hidden(0, 0, old))
  assert.ok(f.hidden(0, 0, next))
  f.cover.survey(undefined, 14, true)
  f.update()
  assert.ok(!f.hidden(0, 0, next))
})

test('moving the camera across 400 m keeps the certified inner seabed hidden', () => {
  const f = flight()
  // The ship is still below the old cutoff. The chase camera rises past it.
  f.sea.setTranslationFromFloats(0, -390, 0)
  f.ground.root.getWorldMatrix().setTranslationFromFloats(0, -402, 0)
  f.frame.clearance = 390
  for (const height of [399.9, 400, 400.1, 445, 401, 399]) {
    f.camera.globalPosition.y = height - 390
    f.update()
    assert.ok(f.hidden(), 'depth margin at ' + height)
    assert.ok(!f.hidden(790, 0), 'outside the certified square')
  }
  f.frame.clearance = 510
  f.sea.setTranslationFromFloats(0, -510, 0)
  f.ground.root.getWorldMatrix().setTranslationFromFloats(0, -522, 0)
  f.camera.globalPosition.y = 32
  f.update()
  assert.ok(f.hidden())
  // The same shallow return is insufficient as eye depth grows.
  f.camera.globalPosition.y = 600
  f.update()
  assert.ok(!f.hidden())
  f.camera.globalPosition.y = 32
  f.ground.below = () => 0
  f.update()
  assert.ok(!f.hidden())
})

test('a wide view only skips submerged terrain with clear water over the entire crossing', () => {
  function high() {
    const f = flight(), tile = { parent: f.ground.root, material: {} }
    f.frame.clearance = 5188
    f.sea.setTranslationFromFloats(0, -5188, 0)
    f.ground.root.getWorldMatrix().setTranslationFromFloats(0, -5200, 0)
    f.ground.bottom = () => -576
    f.ground.offshore = (west, north, east, south, ceiling, surveyed) =>
      west < -32768 && east > -22000 && north < -5000 && south > 0 && ceiling === 2 && surveyed === 1204
    const box = {
      maximum: new Vector3(0, .8, 0),
      minimumWorld: new Vector3(-32768, -7600, -5000),
      maximumWorld: new Vector3(-24576, -5199.2, 0),
    }
    const covered = () => submerged(tile, { boundingBox: box })
    f.update()
    assert.ok(covered())
    return { ...f, tile, box, covered }
  }
  for (const change of [
    f => f.ground.offshore = () => false,
    f => f.ground.bottom = () => NaN,
    f => f.ground.bottom = () => -6000,
    f => f.ground.showing = () => false,
    f => f.box.maximum.y = 2,
    f => f.box.minimumWorld.z = -36000,
    f => f.box.maximumWorld.x = -1350,
    f => f.camera.globalPosition.z = 1024,
    f => f.projection.m[14] = -.1,
    f => f.ground.root.getWorldMatrix().m[0] = .95,
    f => f.frame.waves[0][2] = 3.2,
    f => f.frame.ice = [0, 0, 0, .1],
    f => f.frame.clearance = 12500,
    f => f.tile.material.zOffset = -1,
    f => f.water.zOffsetUnits = 1,
    f => f.water.disableColorWrite = true,
    f => f.cover.survey(grid(), 12, true),
  ]) {
    const f = high()
    change(f)
    f.update()
    assert.ok(!f.covered(), String(change))
  }
  const f = high()
  f.cover.reset()
  assert.ok(!f.covered())
})

test('coastal flight tests the actual crossing outside the deep square, never the adjacent mountain', () => {
  function coast() {
    const f = flight()
    f.camera.minZ = 1.4
    f.projection.copyFrom(Matrix.PerspectiveFovRH(.8, 16/9, 1.4, 50000, true))
    f.ground.bottom = (mesh, ceiling) => ceiling === 2 ? -108 : NaN
    f.ground.offshore = (west, north, east, south, ceiling) =>
      west > 128 && north > 128 && east > 1152 && south > 896 && ceiling === 2
    f.update()
    return f
  }
  const f = coast()
  assert.ok(f.hidden(1024, 768))
  // At low altitude retain a contact square even when the tile itself
  // is clear. Only the swept crossing approaches these shoals.
  f.cover.survey(grid(), 12, true)
  f.update()
  assert.ok(!f.hidden(1024, 768))
  assert.ok(f.hidden(6400, 3328))
  f.cover.survey(undefined, 12, true)
  f.update()
  assert.ok(f.hidden(1024, 768))
  // High FFT troughs require the whole crossing beyond FFT support.
  f.long[2] = 0
  f.update()
  assert.ok(!f.hidden(1024, 768))
  assert.ok(f.hidden(6400, 3328))
  for (const change of [
    q => q.ground.offshore = () => false,
    q => q.ground.showing = () => false,
    q => q.ground.bottom = () => NaN,
    q => q.ground.bottom = () => 3,
    q => q.camera.globalPosition.y = -85,
    q => q.camera.globalPosition.x = 2400,
    q => q.camera.minZ = .12,
    q => q.frame.contact = { time: 0, speed: 140 },
    q => q.frame.waves[0][2] = 3.2,
    q => q.water.zOffset = 1,
    q => q.water.clipPlane = {},
    q => q.engine.currentRenderPassId++,
    q => q.projection.m[14] = -2,
    q => q.projection.m[12] = .01,
  ]) {
    const q = coast()
    assert.ok(q.hidden(1024, 768))
    change(q)
    q.update()
    assert.ok(!q.hidden(1024, 768), String(change))
  }
})

test('a raised chase camera can see the coast from well outside the contact square', () => {
  const f = flight()
  const passes = []
  f.camera.globalPosition.set(-1060, 845, 470)
  f.camera.minZ = 1.4
  f.frame.clearance = 875
  f.projection.copyFrom(Matrix.PerspectiveFovRH(.8, 16/9, 1.4, 50000, true))
  f.ground.bottom = (_, ceiling, pass) => {
    assert.equal(pass.ceiling, ceiling)
    assert.equal(pass.peak, ceiling)
    pass.peak = -250
    passes.push(pass)
    return -1240
  }
  f.ground.offshore = (...args) => {
    assert.equal(args[6], passes.at(-1))
    assert.equal(args[6].peak, -250)
    return true
  }
  f.update()
  assert.ok(f.hidden(-2048, 512))
  assert.ok(f.hidden(-2048, 640))
  assert.equal(passes[0], passes[1])
  assert.ok(!f.hidden(0, 0))
  f.scene.getRenderId = () => 4
  assert.ok(f.hidden(-2048, 512))
  assert.notEqual(passes[1], passes[2])
  f.cover.reset()
  assert.ok(!f.hidden(-2048, 512))
  f.cover.bind(f.ground)
  f.update()
  assert.ok(f.hidden(-2048, 512))
  assert.notEqual(passes[2], passes[3])
})

test('a complete tile cover can surrender one atlas slot without losing any land', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const engine = new NullEngine()
  engine.updateTextureData = () => {}
  const scene = new Scene(engine)
  const root = new TransformNode('land', scene)
  const material = new StandardMaterial('terrain', scene)
  const ledger = footings(scene, false)
  let drawn = []
  const queue = []
  const tiles = createTiles(scene, root, material, p => new Float32Array(2*p.length/3),
    k => queue.push(k), [], { ...ledger, show(all) { drawn = all; ledger.show(all) } })
  t.after(() => { tiles.dispose(); scene.dispose(); engine.dispose() })
  const eye = new Vector3(20, 150, 30)
  tiles.update(eye)
  assert.equal(tiles.below(0, 0, 800, 2), 0)
  const count = (quads + 1) ** 2
  const bytes = new Uint8Array(12 + (24 + soilBytes) * count)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, count, true)
  // The range can include a high stitched neighbour while all current
  // atlas values lie deep. The callback may only read the live values.
  view.setFloat32(4, -18, true)
  view.setFloat32(8, 800, true)
  for (const key of queue.filter(k => k.level === top)) tiles.receive(key, gridTile(bytes, key, () => 0))
  tiles.update(eye)
  assert.equal(drawn.length, 4)
  const original = scene.meshes.map(m => m.getTotalIndices())
  assert.ok(scene.meshes.some(m => tiles.showing(m)))
  assert.equal(tiles.below(0, 0, 800, 2), 800)
  const t0 = drawn[0]
  const offshore = () => tiles.offshore(-32767, -32767, 32767, 32767, 2, Infinity)
  assert.ok(offshore())
  assert.ok(!tiles.offshore(32000, 0, 33000, 70, 2, Infinity))
  assert.ok(tiles.offshore(32000, 0, 33000, 70, 2, 20484))
  const mesh = scene.meshes.find(m => tiles.showing(m))
  assert.equal(tiles.bottom(mesh, 2), -4.5 * 512)
  const pass = { ceiling: 2, peak: 2 }
  const check = token => tiles.offshore(-32767, -32767, 32767, 32767, 2, Infinity, token)
  for (const m of scene.meshes.filter(m => tiles.showing(m))) {
    assert.equal(tiles.bottom(m, 2, pass), -4.5 * 512)
    assert.equal(pass.peak, 0)
  }
  assert.ok(check(pass))
  t0.heights[47] = 2.25
  assert.ok(!offshore())
  assert.ok(!check({ ...pass }))
  assert.ok(!tiles.offshore(-32767, -32767, 32767, 32767, 1, Infinity, pass))
  const source = t0.source
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert.notEqual(t0.source, source)
  assert.ok(!check(pass))
  const x = t0.x * 32768 + 47 * 512, z = t0.z * 32768
  assert.ok(!tiles.offshore(x + 500, z + 2, x + 510, z + 3, 2, Infinity))
  assert.ok(tiles.offshore(x + 518, z + 2, x + 528, z + 3, 2, Infinity))
  assert.equal(tiles.below(0, 0, 800, 2), 0)
  t0.heights[47] = 0
  assert.equal(tiles.below(0, 0, 800, 2), 800)

  // Even if one camera pass is interrupted by a survey handoff, a spring
  // writing the same Float32Array has to revoke its earlier proof.
  const prior = new Map()
  for (const [n, p] of tiles.handoff.shown)
    prior.set(n, { ...p, heights: p.heights.slice().fill(-10) })
  tiles.handoff.inherit({ shown: prior })
  const moving = t0.heights, interrupted = { ceiling: -9.9, peak: 0 }
  for (const m of scene.meshes.filter(m => tiles.showing(m))) {
    tiles.bottom(m, interrupted.ceiling, interrupted)
    assert.equal(interrupted.peak, -10)
  }
  const deep = () => tiles.offshore(-32767, -32767, 32767, 32767, interrupted.ceiling, Infinity, interrupted)
  assert.ok(deep())
  now += 40
  tiles.update(eye)
  assert.equal(moving, t0.heights)
  assert.ok(moving[47] > interrupted.ceiling)
  assert.ok(!deep())

  for (const m of scene.meshes.filter(m => tiles.showing(m))) tiles.bottom(m, 2, pass)
  ledger.release(t0)
  assert.ok(!check(pass))
  assert.ok(!offshore())
  assert.equal(tiles.below(0, 0, 800, 2), 0)
  assert.deepEqual(scene.meshes.map(m => m.getTotalIndices()), original)
})
