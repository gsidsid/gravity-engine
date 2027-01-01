// node --test tests/web-lifecycle.test.mjs
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Vector2 } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { footprints } from '../src/sandbox/light/footprints.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { openWeb, webOf } = await import('../src/sandbox/light/web.ts')
loader.deregister()

const pose = (x = 0) => Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1)
const paint = (_i, _index, out) => {
  out.r = out.g = out.b = 1
  out.glow = 1
}
const geom = { position: [0, 0, 0, 12, 0, 0, 0, 0, 18], index: [0, 1, 2] }
function rig(t, use) {
  const engine = new NullEngine(),
    scene = new Scene(engine),
    web = openWeb(scene, use)
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  const node = (name, parent = null, n = 1) => {
    const mesh = new TransformNode(name, scene)
    mesh.parent = parent
    mesh.getVerticesData = () => geom.position
    mesh.getIndices = () => Uint32Array.from({ length: n * 3 }, (_, i) => i % 3)
    return mesh
  }
  // Exercise the real RawTexture lifecycle. Record exactly which bytes would
  // reach a GPU from texture creation and subsequent subrectangle updates.
  const calls = { uploads: 0, writes: [], image: null }
  const create = engine.createRawTexture.bind(engine)
  engine.createRawTexture = (data, ...args) => {
    calls.uploads++
    calls.image = data.slice()
    return create(data, ...args)
  }
  const write = engine.updateTextureData.bind(engine)
  engine.updateTextureData = (texture, data, x, y, width, height, ...rest) => {
    assert.equal(data.length, 4 * width * height)
    assert(x >= 0 && x + width <= texture.width && y >= 0 && y + height <= texture.height)
    calls.writes.push([x, y, width, height])
    for (let row = 0; row < height; row++)
      calls.image.set(
        data.subarray(row * width * 4, (row + 1) * width * 4),
        4 * ((row + y) * texture.width + x),
      )
    write(texture, data, x, y, width, height, ...rest)
  }
  return { scene, engine, web, node, calls }
}

test('departing ports release fixed shapes, movers and lights without changing the ship identity', (t) => {
  const { web, scene, node, calls } = rig(t)
  const ship = node('craft')
  assert(!web.hasStatic)
  assert(!web.update())
  web.fix(ship, new Float32Array(0), paint)
  const drop = web.follow(ship, pose(2), () => 1, paint)
  assert(web.update(Infinity))
  const size = web.data.byteLength,
    root = web.root
  const id = web.nearestMover(2, 0, 0, 1, 20).id
  assert(web.ready && !web.hasStatic)
  // A packed address alone cannot establish a possible hit. A tree
  // without fixed placements encodes a count of zero in both leaves.
  const emptyRoot = () => {
    const at = web.root * 4
    for (const k of [3, 7]) {
      const ref = calls.image[at + k] + 65536 * calls.image[at + k + 8]
      assert(ref < 0)
      assert.equal((-ref - 1) & 7, 0)
    }
  }
  emptyRoot()
  for (let i = 0; i < 8; i++) {
    const port = node('port'),
      tower = node('tower', port, 1024),
      crane = node('crane', port)
    web.hide(port)
    web.fix(tower, pose(3), paint)
    crane.onDisposeObservable.addOnce(web.follow(crane, pose(4), () => 1, paint))
    for (const _ of web.prepare(port)) {
    }
    assert(!web.hasStatic)
    web.show(port)
    assert(web.hasStatic && !web.ready)
    assert(web.update(Infinity))
    assert(web.data.byteLength > size)
    assert.equal(web.triangles, 1026)
    assert.equal(web.moving, 2)
    assert.equal([...web.glowing()].length, 1)
    port.dispose()
    assert(!web.hasStatic && !web.ready)
    assert(web.update(Infinity))
    assert.equal(web.data.byteLength, size)
    assert.equal(web.shapes.size, 1)
    assert.equal(web.root, root)
    emptyRoot()
    assert.equal(web.triangles, 1)
    assert.equal(web.moving, 1)
    assert.equal([...web.glowing()].length, 0)
    assert.equal(web.nearestMover(2, 0, 0, 1, 20).id, id)
    assert.deepEqual(calls.image, web.data)
  }
  assert.equal(calls.uploads, 17)
  assert.deepEqual(calls.writes, [])
  drop()
  drop()
  assert(!web.update(Infinity))
  assert(!web.ready && !web.hasStatic)
  assert.equal(web.root, 0)
  assert.equal(web.triangles, 0)
  assert.equal(web.moving, 0)
  assert.equal(web.data.byteLength, 0)
  assert.equal(web.texture, undefined)
  web.dispose()
  assert.equal(webOf(scene), undefined)
})

test('hidden roots prepare independently, transfer unfinished jobs and discard abandoned work', (t) => {
  const { web, node } = rig(t)
  let painted = 0
  const site = node('site'),
    sky = node('sky', site),
    left = node('left', site)
  web.hide(site)
  web.hide(sky)
  web.fix(left, pose(), () => painted++)
  web.fix(node('right', site), pose(), () => painted++)
  web.fix(node('skyline', sky), pose(), () => painted++)
  const pending = web.prepare(site)
  assert.equal(pending.next().done, false)
  assert.equal(painted, 1)
  left.dispose()
  web.show(site)
  assert(pending.next().done)
  assert(!web.update(0))
  assert(web.update(Infinity))
  assert.equal(painted, 2)
  assert.equal(web.triangles, 1)
  for (const _ of web.prepare(sky)) {
  }
  assert.equal(painted, 3)
  sky.dispose()
  web.show(sky)
  assert.equal(web.hidden.size, 0)
  assert.equal(web.triangles, 1)
  const other = node('cancel before build')
  web.fix(other, pose(), () => assert.fail('disposed job was built'))
  other.dispose()
  assert(web.ready)
  assert(web.update(Infinity))
  site.dispose()
  assert(!web.update(Infinity))
})

test('a pending city batch keeps the last valid roof, shadows and moving ship', (t) => {
  const { web, node, calls } = rig(t)
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const ship = node('ship')
  const matrix = pose(2)
  web.follow(ship, matrix, () => 1, paint)
  const roof = node('old roof')
  web.fix(roof, pose(6), paint)
  assert(web.update(Infinity))
  const committed = web.texture
  const root = web.root
  const finish = (...args) => {
    paint(...args)
    now += 2
  }
  const gone = node('abandoned block')
  web.fix(gone, pose(13), finish)
  web.fix(node('new tower'), pose(8), finish)
  matrix[12] = 3
  assert(!web.update(1))
  assert(web.usable && !web.ready && web.hasStatic)
  assert.equal(web.texture, committed)
  assert.equal(web.root, root)
  assert.equal(web.triangles, 2)
  assert.equal(calls.uploads, 1)
  assert.ok(calls.writes.length > 0, 'the ship still moves in the active texture')
  gone.dispose()
  assert(web.update(Infinity))
  assert(web.ready && web.usable)
  assert.equal(web.triangles, 3)
  assert.notEqual(web.texture, committed)
  assert.equal(calls.uploads, 2)
  // An explicitly retired roof must not continue to shadow empty ground.
  roof.dispose()
  assert(!web.usable)
  assert(web.update(Infinity))
  assert(web.usable && web.ready)
  assert.equal(web.triangles, 2)
})

test('late fragments enter together and can retire while waiting for their batch', (t) => {
  const { web, node, calls } = rig(t)
  let clock = 0
  t.mock.method(performance, 'now', () => clock)
  const body = node('ship')
  const cancel = web.follow(
    body,
    pose(),
    () => 1,
    () => {
      clock += 5
    },
    geom,
  )
  const drop = web.follow(body, pose(10), () => 1, paint, geom)
  assert(!web.update())
  assert.equal(calls.uploads, 0)
  cancel()
  assert(web.update())
  assert.equal(web.triangles, 1)
  assert.equal(web.moving, 1)
  assert.equal(calls.uploads, 1)
  drop()
  assert(!web.update())
})

test('paused frames skip records, BVHs and uploads, including after a RawTexture restore', (t) => {
  const { web, node, engine, calls } = rig(t)
  const parent = node('ship'),
    first = node('A', parent),
    second = node('B', parent)
  const matrix = pose(2)
  let a = 1
  web.follow(first, matrix, () => a, paint)
  web.follow(second, matrix, () => 1 - a, paint)
  const records = t.mock.method(web, 'record')
  const boxes = t.mock.method(web.liveBox, 'subarray')
  assert(web.update(Infinity))
  const [root] = web.rootsOf(parent)
  assert.equal(calls.uploads, 1)
  assert.deepEqual(calls.writes, [])
  const actor = 2048 * 4 * 4
  assert.equal(calls.image[actor + 12], root)
  assert.equal(calls.image[actor + 3], -2)
  for (let i = 0; i < 120; i++) assert(web.update())
  assert.equal(records.mock.callCount(), 1)
  assert.equal(boxes.mock.callCount(), 1)
  assert.equal(calls.writes.length, 0)
  a = 0
  assert(web.update())
  assert.notEqual(calls.image[actor + 12], root)
  assert.deepEqual(calls.writes.splice(0), [
    [0, 0, 4, 1],
    [0, 4, 4, 1],
  ])
  matrix[12] = 7
  matrix[0] = 2
  assert(web.update())
  assert.equal(calls.image[actor + 3], -3.5)
  assert.equal(calls.image[actor], 0.5)
  assert.deepEqual(calls.writes.splice(0), [
    [0, 0, 4, 1],
    [0, 4, 4, 1],
  ])
  assert.deepEqual(calls.image, web.data)

  let clear = true
  const gone = () => clear
  web.thin(second, gone)
  const triangle = 4 * (calls.image[actor + 12] + 4)
  assert.equal(calls.image[triangle + 4], 0)
  web.thin(second, () => true)
  assert.equal(calls.writes.length, 1)
  assert.equal(calls.writes[0][2], 3)
  const before = calls.image.slice()
  const internal = web.texture.getInternalTexture()
  assert.equal(internal._bufferView, web.data)
  internal._rebuild()
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert(web.update())
  assert.equal(calls.uploads, 2)
  assert.equal(calls.writes.length, 1)
  assert.deepEqual(calls.image, before)
  assert.equal(boxes.mock.callCount(), 3)
  web.thin(second, gone)
  clear = false
  web.thin(second, gone)
  web.thin(second)
  assert.equal(calls.image[triangle + 4], 12)
  assert.equal(calls.writes.length, 2)
  assert.deepEqual(calls.image, web.data)
})

test('mover capacity protects shape rows and reactivating a slot reads the current pose', (t) => {
  const { web, node, calls } = rig(t)
  const matrices = new Float32Array(2049 * 16)
  for (let i = 0; i < 2049; i++) matrices.set(pose(i), i * 16)
  let n = 2049
  web.follow(node('fleet'), matrices, () => n, paint)
  assert(web.update(Infinity))
  assert.equal(web.moving, 2048)
  const solids = calls.image.slice(8 * 2048 * 4)
  matrices[2048 * 16 + 12] = -100
  web.update()
  assert.deepEqual(calls.writes, [])
  matrices[2047 * 16 + 12] = -20
  web.update()
  assert.equal(calls.writes.length, 2)
  assert.deepEqual(calls.image.slice(8 * 2048 * 4), solids)
  assert.deepEqual(calls.image, web.data)
  n = 0
  web.update()
  assert.equal(web.moving, 0)
  matrices[12] = -5
  n = 1
  web.update()
  assert.equal(web.moving, 1)
  assert.equal(calls.image[2048 * 4 * 4 + 3], 5)
  assert.deepEqual(calls.image, web.data)
})

test('a streamed district only uploads the changed tail and invalidates a reused roof address', (t) => {
  const { web, node, calls } = rig(t)
  // Large enough to exercise the production allocator instead of the
  // compact, tiny-scene path. The tests observe actual uploaded bytes.
  const matte = (_i, _index, out) => { out.r = out.g = out.b = .6 }
  const hill = node('permanent concourse', null, 26000)
  web.fix(hill, pose(0), matte)
  const craft = node('ship')
  const poseA = pose(81)
  const depart = web.follow(craft, poseA, () => 1, matte)
  assert(web.update(Infinity))
  const original = web.texture, base = web.data, revision = web.staticRevision
  const id = web.nearestMover(81, 0, 0, 1, 20).id
  let block = node('district', null, 32)
  web.fix(block, pose(10), matte)
  web.thin(craft, () => true)
  assert(web.update(Infinity))
  assert.equal(web.data, base)
  assert.equal(web.texture, original)
  assert.equal(web.staticRevision, revision + 1)
  const address = web.root
  assert.deepEqual(calls.image, web.data)
  assert.equal(calls.uploads, 1)
  assert(calls.writes.reduce((v,[,,w,h]) => v + w*h*16, 0) < web.data.byteLength / 8)

  // Different material and pose, identical sizes. A numeric root or GL
  // object alone cannot be used as a generation counter.
  block.dispose()
  block = node('replacement district', null, 32)
  web.fix(block, pose(35), paint)
  web.thin(craft)
  assert(web.update(Infinity))
  assert.equal(web.texture, original)
  assert.equal(web.root, address)
  assert.equal(web.staticRevision, revision + 2)
  assert.deepEqual(calls.image, web.data)
  assert.equal(web.nearestMover(81, 0, 0, 1, 20).id, id)

  // A vehicle can arrive without rebuilding all stationary snow and light.
  const car = web.follow(node('rover'), pose(38), () => 1, matte)
  assert(web.update(Infinity))
  assert.equal(web.staticRevision, revision + 2)
  assert.equal(web.moving, 2)
  assert.deepEqual(calls.image, web.data)
  car()
  depart()
  hill.dispose()
  assert(web.update(Infinity))
  assert(web.data.byteLength < base.byteLength / 8)
  assert.notEqual(web.texture, original)
  assert.deepEqual(calls.image, web.data)
})
test('a dry flight needs neither a hull tree nor a placeholder texture for launch', (t) => {
  const { web, node, calls } = rig(t, 'survey')
  const ship = node('ship'), hull = node('Kestrel', ship)
  let reads = 0
  hull.getVerticesData = () => { reads++; return geom.position }
  const vanish = web.follow(hull, pose(), () => 1, paint)
  const cancel = web.follow(node('drone'), pose(), () => 1, paint)
  cancel()
  web.requestCoats(ship, false, true)
  web.stageForLaunch(Infinity)
  assert(web.update(Infinity, true))
  assert(web.complete && !web.usable)
  assert.equal(reads + calls.uploads + web.triangles, 0)
  vanish()
  web.requestCoats(ship, true, true)
  assert(web.update(Infinity) && !web.texture)
  assert.equal(reads, 0)
})

test('parallel charts retain static poses, exclude cutouts and keep haze without building a ray texture', t => {
  const { web, node, calls } = rig(t, 'survey')
  const parent = node('streets'), mesh = node('lamp', parent, 3)
  mesh.getIndices = () => [0, 1, 2, 0, 2, 1, 1, 2, 0]
  const poses = pose(7)
  web.hide(parent)
  web.aboveSeaLevel(parent, 20)
  web.fix(mesh, poses, (t, index, out) => {
    if (t === 1) { paint(t, index, out); out.clear = true }
  })
  poses.fill(0)
  for (const _ of web.prepare(parent)) { /* hidden */ }
  assert(!web.hasStatic && !web.usable)
  web.show(parent)
  assert(web.update(Infinity) && web.hasStatic && web.complete && web.usable)
  assert.equal(web.root, -1)
  assert.equal(calls.uploads + calls.writes.length, 0)
  const [shape] = web.surveySource().drawings
  assert.deepEqual([...shape.index], [0, 1, 2, 1, 2, 0])
  assert.deepEqual([...shape.matrices.slice(12)], [7, -20, 0, 1])
  assert.equal([...web.glowing()].length, 1)
  web.requestCoats(node('ship'), false, true)
  assert(web.complete && web.usable && web.surveySource().drawings.has(shape))
  web.stageForLaunch(Infinity)
  mesh.dispose()
  assert(web.update(Infinity) && !web.hasStatic && !web.usable)
  assert.equal(calls.uploads + calls.writes.length + web.triangles, 0)
})

test('fixed snow limits follow the original vertex stream through transformed instances and replacements', t => {
  const { web, scene, node } = rig(t, 'survey')
  const root = node('street'), mesh = new Mesh('plinth', scene)
  mesh.parent = root
  root.position.set(3000, 70, -9000)
  mesh.rotation.y = 1.13
  mesh.scaling.set(1.5, 2, .7)
  web.aboveSeaLevel(root, 70)
  const positions = Float32Array.of(-17, 2, 4, 12, 4, -6, 3, 8, 8, 5, 33, -10)
  mesh.setVerticesData('position', positions)
  mesh.setIndices([0, 1, 2]) // include even the unused fourth vertex in the box
  mesh.thinInstanceSetBuffer('matrix', pose(2500), 16, true)
  mesh.computeWorldMatrix(true)
  const placements = Float32Array.of(
    0, 0, -2, 0, 0, 3, 0, 0, -1, 0, 0, 0, 412, 67, 190, 1,
    -4, 2, 1, 0, .2, 2, 1, 0, -2, 1, 3, 0, -650, 3, -20, 1,
  )
  web.fix(mesh, placements, paint)
  assert(web.update(Infinity))
  const [first] = web.surveySource().drawings
  assert.deepEqual(first.limits, [-17, 2, -10, 12, 33, 8])
  assert.equal(first.matrices[13], -3)
  const reference = footprints({ ...first, limits: undefined })
  assert.deepEqual(footprints(first), reference)
  // Replacing the position buffer must not move a published drawing.
  mesh.setVerticesData('position', positions.map(x => 2 * x))
  web.fix(mesh, placements, paint)
  assert(web.update(Infinity))
  const [, second] = web.surveySource().drawings
  assert.deepEqual(second.limits, [-34, 4, -20, 24, 66, 16])
  assert.deepEqual(footprints(second), footprints({ ...second, limits: undefined }))
  assert.deepEqual(footprints(first), reference)
  mesh.dispose()
  assert(web.update(Infinity) && !web.hasStatic)
})

test('mutable, padded, manual and substituted survey streams still measure their actual positions', t => {
  const { web, scene } = rig(t, 'survey')
  for (const kind of ['mutable', 'padded', 'manual', 'substituted']) {
    const mesh = new Mesh(kind, scene)
    mesh.setVerticesData('position', Float32Array.from(geom.position), kind === 'mutable')
    mesh.setIndices(geom.index)
    if (kind === 'padded') mesh.geometry.boundingBias = new Vector2(.25, 30)
    if (kind === 'manual') mesh.geometry.useBoundingInfoFromGeometry = true
    if (kind === 'substituted') mesh.getVerticesData = () => geom.position.map(x => x + 40)
    web.fix(mesh, pose(), paint)
    assert(web.update(Infinity))
    const [shape] = web.surveySource().drawings
    assert.equal(shape.limits, undefined, kind)
    const before = footprints(shape)
    if (kind === 'mutable') {
      shape.position[0] = -500
      assert.notDeepEqual(footprints(shape), before)
    }
    mesh.dispose()
    web.update(Infinity)
  }
})

test('an approaching snowy site reuses the roof and sunlight draws without waking parked craft', t => {
  const { web, node } = rig(t, 'survey')
  const parent = node('port'), hull = node('ship')
  web.requestCoats(hull, false, false)
  let painted = 0
  web.hide(parent)
  web.fix(node('roof', parent), pose(), () => { painted++ })
  web.follow(node('van', parent), pose(), () => 1, () => assert.fail('parked van'))
  for (const _ of web.prepare(parent)) { /* hidden */ }
  web.show(parent)
  assert(web.update(Infinity) && web.complete && web.surveySource().drawings.size === 1 && !web.texture)
  assert.equal(painted, 1)
  parent.dispose()
  web.requestCoats(hull, false, false)
  web.fix(node('warm roof'), pose(), paint)
  assert(web.update(Infinity) && web.surveySource().drawings.size === 1)
})

test('a thaw cannot split a hidden site across two incomplete survey sources', t => {
  const { web, node } = rig(t, 'survey')
  const parent = node('port'), ship = node('ship')
  web.hide(parent)
  web.requestCoats(ship, false, true)
  web.fix(node('hangar', parent), pose(), paint)
  for (const _ of web.prepare(parent)) { /* hidden */ }
  web.requestCoats(ship, false, false)
  web.fix(node('terminal', parent), pose(3), paint)
  web.show(parent)
  assert(web.update(Infinity) && web.complete && web.surveySource().drawings.size === 2 && !web.texture)
  assert.equal(web.triangles, 2)
  assert.equal([...web.glowing()].length, 2)
})

test('snow wakes a hull and a parked craft separately, without publishing a moving ray tree', (t) => {
  const { web, node, calls } = rig(t, 'survey')
  const ship = node('ship'), hull = node('Kestrel', ship), vehicle = node('shuttle')
  const body = pose(), shuttle = pose(3)
  web.fix(node('roof'), pose(), paint)
  const drop = web.follow(hull, body, () => 1, paint)
  const leave = web.follow(vehicle, shuttle, () => 1, paint)
  assert(web.update(Infinity) && web.usable)
  const roof = web.staticRevision
  assert.equal(web.triangles, 1)
  assert(!web.rootsOf(ship))
  assert(!web.nearestMover(0, 0, 0, 9, 100))
  web.thin(hull, () => true)
  web.requestCoats(ship, true, false)
  assert(!web.complete)
  assert(web.update(Infinity))
  assert.equal(web.triangles, 2)
  const roots = web.rootsOf(ship)
  assert(roots[0] > 0)
  assert(!web.nearestMover(0, 0, 0, 9, 100))
  const cut = calls.writes.length
  web.thin(hull)
  assert(calls.writes.length > cut)
  web.requestCoats(ship, true, true)
  assert(web.update(Infinity))
  assert(web.texture && web.surveySource().drawings.size === 1 && web.root === -1)
  assert.equal(web.triangles, 3)
  assert.equal(web.staticRevision, roof)
  assert.equal(web.moving, 0)
  const uploads = calls.uploads + calls.writes.length
  for (let i = 0; i < 8; i++) {
    shuttle[12] += 1
    body[13] += 1
    web.requestCoats(ship, true, true)
    assert(web.update(Infinity))
    assert.equal(web.nearestMover(0, 0, 0, 9, 100).matrix[12], shuttle[12])
  }
  assert.equal(calls.uploads + calls.writes.length, uploads)
  drop()
  leave()
  assert(web.update(Infinity))
  assert.equal(web.triangles, 1)
  assert.equal(web.staticRevision, roof)
})
