import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { soilBytes } from '../simulation/survey.ts'
import { bed, excavate } from '../berths/foundations.ts'
import { gridTile, tileIndices } from './tile.ts'
import { coverage as reach } from '../visibility/tiles.ts'
import { Plane } from '@babylonjs/core/Maths/math.plane.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { surveyAxis } from './footing.ts'
import { packedFields } from './tileFields.ts'
import { firstView, skyline } from './departure.ts'
import { supported } from './nearby.ts'
import { row, side, stride } from './rubble.ts'
import { cell, corners, decode, detail, quads, top, surveyLevel } from './tile.ts'


// Inspect shader-visible bytes, including normalized signed channels.
function field(mesh, kind) {
  const vertex = mesh.getVertexBuffer(kind), data = vertex.getData()
  const signed = kind === 'normal' || kind === 'farNormal'
  assert.ok(vertex.byteStride >= 4 && vertex.byteStride % 4 === 0)
  assert.ok(vertex.byteOffset + 4 <= vertex.byteStride)
  assert.equal(vertex.type, signed ? 5120 : 5121)
  assert.equal(vertex.normalized, true)
  const Column = signed ? Int8Array : Uint8Array
  const out = new Column(mesh.getTotalVertices() * 4)
  for (let i = 0; i < mesh.getTotalVertices(); i++) {
    const offset = data.byteOffset + vertex.byteOffset + i * vertex.byteStride
    out.set(new Column(data.buffer, offset, 4), 4 * i)
  }
  return out
}

test('worker views reach the GPU in one packet and old or clipped views preserve signs', () => {
  const bytes = new ArrayBuffer(19)
  const a = new Int8Array(bytes, 2, 8), b = new Uint8Array(bytes, 10, 8)
  a[0] = -127
  a[4] = -128
  b[0] = 253
  b[7] = 248
  const raw = packedFields([a,b], 2)
  assert.notEqual(raw.buffer, bytes)
  assert.equal(raw.byteOffset, 0)
  assert.deepEqual(raw, Uint8Array.of(129,0,0,0,253,0,0,0,128,0,0,0,0,0,0,248))
  assert.deepEqual(packedFields([a,b.slice()], 2), raw)
  assert.throws(() => packedFields([a,b], 1))
})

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
const { createBoulders } = await import('./boulders.ts')
hooks.deregister()

test('stones refill between frames and a high pan preserves the previous close meshes', (t) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('Ground', scene)
  const read = VertexBuffer.prototype.getFloatData
  let expanded = 0
  t.mock.method(VertexBuffer.prototype, 'getFloatData', function (...args) {
    if (this.getKind() === 'position' && this.type === VertexBuffer.UNSIGNED_SHORT) expanded++
    return read.apply(this, args)
  })
  const allocated = new Set()
  const create = engine.createVertexBuffer.bind(engine)
  engine.createVertexBuffer = (...args) => {
    const buffer = create(...args)
    allocated.add(buffer)
    return buffer
  }
  const release = engine._releaseBuffer.bind(engine)
  engine._releaseBuffer = (buffer) => {
    if (allocated.has(buffer) && --buffer.references === 0) {
      allocated.delete(buffer)
      return true
    }
    return release(buffer)
  }
  const pending = []
  let fine = false
  const rocks = createBoulders(
    root,
    { defines: [], uniforms: [], samplers: [] },
    new Vector4(),
    [() => 0, () => 0],
    () => fine,
    (key) => {
      const size = side * 2 ** key.level
      for (const i of [key.x, key.z]) assert.ok(i * size >= -20_000 && i * size < 19_900)
      assert.ok(pending.length < 3)
      pending.push(key)
    },
  )
  t.after(() => {
    rocks.dispose()
    scene.dispose()
    engine.dispose()
  })
  const receive = (key) =>
    rocks.receive(key, {
      low: 120,
      high: 121,
      origin: [0, 120, 0],
      stones: new Float32Array(row),
      vertices: new Uint8Array(3 * stride),
      indices: Uint32Array.of(0, 1, 2),
      ranges: Uint32Array.of(0, 3),
      casting: 3,
    })
  const eye = new Vector3(4, 123, -4)
  const update = () => rocks.update(eye, 0.001)
  const fill = () => {
    update()
    for (let i = 0; !rocks.complete && i < 120; i++) {
      for (const key of pending.splice(0).reverse()) receive(key)
      update()
    }
    assert.ok(rocks.complete)
  }
  const active = () => scene.meshes.filter((m) => m.isEnabled())
  update()
  const first = pending.shift()
  receive(first)
  receive(first)
  assert.equal(pending.length, 3)
  assert.equal(rocks.stats.waiting, 3)
  fill()
  assert.equal(expanded, 0, 'packed positions must stay packed when fitting bounds')
  for (const mesh of active()) {
    assert.ok(mesh.geometry.useBoundingInfoFromGeometry)
    assert.equal(mesh.getBoundingInfo().maximum.y, 121)
  }
  assert.equal(active().length, 0)
  fine = true
  update()
  const close = active()
  assert.ok(close.length > 0)
  assert.ok(allocated.size > 0)
  eye.set(8004, 1512, -7804)
  fill()
  eye.set(4, 123, -4)
  update()
  assert.equal(pending.length, 0)
  assert.deepEqual(active(), close)

  // The westernmost 8 m cell has an unsupported parent. Keep its valid stones.
  eye.set(-19996, 123, 19896)
  fill()
  assert.ok(active().some((m) => m.metadata.node.level === 0 && m.metadata.node.x * side === -20_000))
  for (let i = 0; i < 50; i++) {
    eye.set(((i * 4171) % 35800) - 17000, 123, ((i * 3123) % 36500) - 17200)
    update()
  }
  assert.ok(rocks.stats.kept < 620, 'abandoned placeholders must not accumulate')
  assert.equal(pending.length, 3)
  rocks.dispose()
  assert.equal(allocated.size, 0, 'all interleaved stone buffers must be released')
  pending.forEach(receive)
  update()
  assert.equal(rocks.stats.waiting, 0)
  assert.equal(rocks.stats.kept, 0)
  assert.equal(allocated.size, 0)
})

const id = (k) => [k.level, k.x, k.z].join(':')
const parent = (k) => id({ level: k.level + 1, x: k.x >> 1, z: k.z >> 1 })

// Give each level a distinct elevation to expose any premature change of surface.
const packed = Array.from({ length: surveyLevel(true) + 1 }, (_, level) => {
  const n = (quads + 1) ** 2
  const bytes = new Uint8Array(12 + (24 + soilBytes) * n)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, n, true)
  for (let i = 1; i < 3 + n; i++) view.setFloat32(4 * i, 180 + 8 * level, true)
  return bytes
})
const sample = (key) => decode(packed[key.level], key, () => 0)

function replay(t, cuts = [], ledger, terrain = sample, survey, lens) {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('terrain', scene)
  const material = new StandardMaterial('terrain', scene)
  if (ledger === 'atlas' || ledger === 'mapped') {
    engine.updateTextureData = () => {}
    ledger = footings(scene, survey?.port, ledger === 'mapped' ? surveyAxis(survey.axis) : undefined)
  }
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
    survey,
    undefined,
    lens,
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
    const width = 2 << surveyLevel(survey?.port)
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

test('streamed heights survive clipped, legacy and shared meshes and retain the relief marker', (t) => {
  const site = {axis:new Float64Array([-20480,0,20480]),vertices:new Float32Array(36)}
  for (const ledger of [undefined,'atlas','mapped']) for (const cut of [false,true]) {
    const cuts = cut ? [bed(433.75,611.25,187.5,297.75,19.5)] : []
    const packets=new Map()
    const read=k=>{
      const data=gridTile(packed[k.level],k,()=>0)
      packets.set(id(k),data)
      return data
    }
    const {eye,tiles,queue,answer,scene}=replay(t,cuts,ledger,read,site)
    tiles.update(eye)
    const key=queue.find(k=>k.level===top&&k.x===0&&k.z===0)
    answer(key)
    const mesh=scene.getMeshByName('Ground '+id(key)),packet=packets.get(id(key))
    assert.ok(mesh.geometry.useBoundingInfoFromGeometry)
    assert.equal(mesh.geometry._boundingInfo, mesh.getBoundingInfo())
    if (cut) assert.ok(mesh.getTotalVertices()>corners)
    if (!ledger&&!cut) assert.deepEqual(mesh.getVerticesData('position'),sample(key).position)
    if (ledger&&!cut) {
      const {heights,drawn,two,four,eight}=mesh.metadata.relief
      assert.equal(heights,packet.heights)
      assert.equal(drawn.heights,heights)
      assert.deepEqual({two,four,eight},packet.loss)
    }
    assert.equal(packet.position,undefined)
  }
})

test('launch readiness follows the mesh drawn under the lens before distant work settles', (t) => {
  const floor = key => decode(packed[Math.max(0, key.level)], key, () => 0)
  for (const [height, required] of [[236, 2], [560, 4], [1020, 8]]) {
    const { tiles, eye, queue, answer } = replay(t, [], 'atlas', floor, undefined, () => .002)
    eye.y = height
    for (let i = 0; i < 128; i++) {
      tiles.update(eye)
      const s = tiles.stats
      assert.equal(s.lensReady, s.focused && s.metres <= required)
      if (s.lensReady) break
      for (const key of queue.slice(0, 4)) answer(key)
    }
    assert.equal(tiles.stats.metres, required)
    assert.ok(tiles.stats.lensReady)
    assert.ok(!tiles.stats.settled)
  }
})

test('a 180-line lens keeps the diagonal 4 m support for the 2 m family under the camera', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const grain = 2 * Math.tan(.75 / 2) / 180 / (2 / 3)
  const { tiles, eye, root, queue, answer } =
    replay(t, [], 'atlas', key => decode(packed[0], key, () => 0), undefined, () => grain)
  const settle = (x, height) => {
    eye.set(x, 180 + height, 96)
    root.position.copyFrom(eye).scaleInPlace(-1)
    for (let i = 0; i < 160; i++) {
      now += 80
      tiles.update(eye)
      if (tiles.complete && tiles.stats.settled && !tiles.stats.moving) break
      for (const key of queue.slice()) answer(key)
    }
    assert.ok(tiles.complete && tiles.stats.settled && tiles.stats.lensReady, JSON.stringify(tiles.stats))
    const shown = [...tiles.handoff.shown.keys()]
    return (x, z) => shown.find(n => Math.floor(x / n.size) === n.x && Math.floor(z / n.size) === n.z)?.level
  }
  // This 8 m neighbour starts 221 m away, beyond the 203 m split.
  // Its corner touches the requested 2 m family at (-1024, 0).
  let level = settle(-824.65, 36)
  assert.equal(level(-824.65, 96), -2)
  assert.equal(level(-1025, -1), -1)
  assert.equal(level(-511, -1), 0)
  // The eye on a 256 m boundary belongs to the positive side.
  level = settle(-768, 36)
  assert.equal(level(-768, 96), -2)
  assert.equal(level(-511, -1), -1)
  assert.equal(level(-1025, -1), 0)
  // Above the 2 m threshold no additional split is needed.
  level = settle(-768, 150)
  assert.equal(level(-768, 96), -1)
  assert.equal(level(-511, -1), 0)
})

test('the first exposed picture starts at rest and subsequent changes still ease', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const { tiles, eye, engine, queue, answer, coverage } = replay(t)
  const canvas = { dataset: { launch: 'preparing' } }
  engine.getRenderingCanvas = () => canvas
  eye.set(256, 410, 256)
  for (let frame = 0; frame < 128; frame++) {
    now += 3
    tiles.update(eye)
    if (tiles.stats.lensReady) break
    for (const key of queue.slice()) answer(key)
  }
  assert.ok(tiles.stats.lensReady)
  assert.equal(tiles.stats.moving, 0)
  assert.equal(tiles.displayedHeight(eye.x, eye.z), 180)
  coverage()
  delete canvas.dataset.launch
  now += 40
  tiles.update(eye)
  assert.equal(tiles.displayedHeight(eye.x, eye.z), 180)
  eye.y = 2400
  for (let frame = 0; frame < 30 && !tiles.stats.moving; frame++) {
    now += 16
    tiles.update(eye)
    for (const key of queue.slice()) answer(key)
  }
  assert.ok(tiles.stats.moving)
  now += 32
  tiles.update(eye)
  const y = tiles.displayedHeight(eye.x, eye.z)
  assert.ok(y > 180 && y < 188, `daylight retreat moved directly to ${y}`)
  coverage()
})

test('a low port pass keeps the 2 m family through a diagonal with one reply per frame', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const site = { port: true, axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36) }
  const { tiles, eye, root, queue, answer, requested } =
    replay(t, [], 'mapped', k => gridTile(packed[0], k, () => 0), site, () => .00164)
  const gaze = new Vector3(.923416, -.274212, .268534).normalize()
  const speed = new Vector3(160 * Math.cos(.283), 0, 160 * Math.sin(.283))
  const draw = velocity => {
    now += 100
    root.position.set(-eye.x - 56.9, 14.5 - eye.y, -eye.z - 16.55)
    tiles.update(eye, velocity, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  // Same 7 km camera cut as the low-street flight, on a level surface
  // 150 m below the camera to isolate support ordering from relief.
  eye.set(-1856.9, 330, 143.45)
  for (let frame = 0; frame < 140; frame++) {
    draw()
    if (tiles.complete) break
    for (const key of queue.slice()) answer(key)
  }
  assert.ok(tiles.stats.lensReady)
  const start = requested.length
  for (let frame = -45; frame <= 120; frame++) {
    eye.set(1792.8945, 330, 6307.2054).addInPlace(speed.scale(Math.max(frame, 0) / 30))
    draw(speed)
    assert.ok(tiles.stats.covered)
    // Crossing z=6400 exposes a diagonal which in turn needs the
    // 8 m siblings at (2,14) through (3,15), behind the camera.
    if (frame >= 45) {
      assert.equal(tiles.stats.metres, 2, 'coarse port grid at ' + frame)
      assert.ok(tiles.stats.lensReady)
    }
    if (queue.length) answer(queue[0])
  }
  const keys = requested.slice(start).map(id)
  assert.ok(keys.includes('0:2:14'))
  assert.equal(new Set(keys).size, keys.length)
})

test('a delayed first turn retains both 2 m families at the approaching diagonal', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const floor = key => decode(packed[Math.max(0, key.level)], key, () => 0)
  const { tiles, eye, root, queue, answer } = replay(t, [], 'atlas', floor, undefined, () => .002)
  eye.set(-604, 215, -2480)
  const draw = velocity => {
    root.position.copyFrom(eye).scaleInPlace(-1)
    tiles.update(eye, velocity)
  }
  for (let i = 0; i < 100; i++) {
    now += 16
    draw()
    if (tiles.stats.lensReady) break
    for (const key of queue.slice()) answer(key)
  }
  assert.ok(tiles.stats.lensReady)
  // A 535 m/s forest departure crosses 914 m and then the x=-768 m
  // boundary. The first heading alone would miss the second family.
  eye.set(-605, 216, -2482)
  draw(new Vector3(-62, 312, -430))
  let completed = 0
  while (queue.length) {
    now += 18
    answer(queue[0])
    assert.ok(++completed <= 32)
  }
  now += 1250
  for (const [x,z] of [[-764,-3373],[-771,-3403]]) {
    eye.set(x,350,z)
    draw(new Vector3(-109,130,-504))
    assert.equal(tiles.stats.metres,2)
    assert.ok(tiles.stats.lensReady)
  }
})

test('a banking descent holds the next 4 m and 2 m grids through a worker pause', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const floor = k => decode(packed[0], k, () => 0)
  for (const metres of [4, 2]) {
    const { tiles, eye, root, queue, answer } = replay(t, [], 'atlas', floor, undefined, () => .002)
    const split = 180 + 128 * metres
    const speed = 490, rate = .17
    function bank(seconds) {
      const a = rate * seconds
      eye.set(20 + speed * Math.sin(a) / rate,
        split + 160 - 16 * seconds - 44 * seconds ** 2,
        32 + speed * (1 - Math.cos(a)) / rate)
      root.position.copyFrom(eye).scaleInPlace(-1)
      tiles.update(eye, new Vector3(speed * Math.cos(a), -16 - 88 * seconds, speed * Math.sin(a)))
    }
    for (let frame = 0; frame < 48; frame++) {
      now += 16
      bank(0)
      for (const k of queue.slice()) answer(k)
    }
    // The last packet arrives a second before we cross the split.
    // Extra samples must stay hidden until the normal close range.
    for (let frame = 1; frame <= 40; frame++) {
      now += 50
      if (frame <= 14) for (const k of queue.slice(0, 3)) answer(k)
      bank(frame / 20)
      const s = tiles.stats
      assert.ok(s.covered && s.gpuBytes <= 160 * 1024 * 1024)
      if (frame <= 12) assert.ok(s.metres > metres, 'premature split at ' + frame)
      if (eye.y <= split) assert.equal(s.metres, metres, 'coarse grid at ' + frame)
    }
  }
})

test('a low departure can turn across the second 2 m family during an interrupted survey', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const floor = k => decode(packed[0], k, () => 0)
  const { tiles, eye, root, queue, answer } = replay(t, [], 'atlas', floor, undefined, () => .002)
  const draw = velocity => {
    root.position.set(36 - eye.x, 16 - eye.y, -40 - eye.z)
    tiles.update(eye, velocity, new Vector3(-.6, -.2, .75))
  }
  eye.set(-604, 215, -2480)
  for (let i = 0; i < 30; i++) {
    now += 16
    draw(new Vector3(3, -.6, 0))
    for (let n = 0; n < 8 && queue.length; n++) answer(queue[0])
  }
  assert.ok(tiles.stats.lensReady)
  // Reserve releases on the first input. Pause replies for a third of a
  // second while the new survey starts, then take 24 packets per second.
  const course = new Vector3(-80, 0, -529)
  for (let frame = 1; frame <= 40; frame++) {
    now += 1000 / 24
    for (let n = 0; n < (frame === 1 ? 7 : frame <= 8 ? 0 : 1) && queue.length; n++) answer(queue[0])
    eye.x += course.x/24
    eye.z += course.z/24
    eye.y = Math.min(336, eye.y + 14)
    draw(course)
    assert.equal(tiles.stats.metres, 2, 'coarse camera grid at ' + frame)
    assert.ok(tiles.stats.covered && tiles.stats.lensReady)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
})

function forestDeparture(t, grain, initial) {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = { axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36) }
  const { eye, tiles, root, engine, answer, queue } =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => grain)
  const canvas = { dataset: { launch: 'preparing' } }
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  const gaze = new Vector3(-.63, -.33, .71).normalize()
  const draw = velocity => {
    root.position.set(36 - eye.x, 16 - eye.y, -40 - eye.z)
    tiles.update(eye, velocity, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  eye.set(-604, 215, -2480)
  const idle = new Vector3(3, -.6, 0)
  for (let paid = 0; paid < initial;) {
    now += 16
    draw(idle)
    assert.ok(queue.length)
    for (let i = 0; i < 8 && paid < initial && queue.length; i++, paid++) answer(queue[0])
  }
  delete canvas.dataset.launch
  draw(idle)
  assert.ok(tiles.stats.lensReady)
  const start = now
  return ([ms,x,height,z,count,vx,vy,vz]) => {
    now = start + ms
    for (let i = 0; i < count; i++) answer(queue[0])
    eye.set(x, 180 + height, z)
    draw(new Vector3(vx, vy, vz))
    assert.equal(tiles.stats.metres, 2, 'missed the 2 m grid at ' + ms)
    assert.ok(tiles.stats.lensReady && tiles.stats.covered)
    assert.equal(queue.length, 8, 'every worker can refill once the pilot moves')
    return tiles
  }
}

test('the first kilometre of a cold treetop bank can fly entirely on resident ground', t => {
  const draw = forestDeparture(t, .00112, 312)
  // A recorded climb with the chase camera facing back across the
  // course. Withhold every worker reply during the first two seconds.
  for (const pose of [
    [20,-606,40,-2490,0,-62,313,-430], [230,-619,99,-2580,0,-67,313,-429],
    [450,-635,156,-2682,0,-85,24,-528], [590,-648,156,-2756,0,-93,1,-527],
    [770,-664,157,-2847,0,-98,1,-526], [940,-681,157,-2940,0,-101,1,-525],
    [1120,-698,158,-3031,0,-106,1,-524], [1250,-713,158,-3102,0,-109,1,-524],
    [1380,-727,158,-3168,0,-112,1,-523], [1580,-750,160,-3272,0,-117,34,-521],
    [1690,-763,178,-3331,0,-119,170,-493], [1780,-773,191,-3373,0,-122,174,-491],
    [1920,-790,214,-3441,0,-124,182,-488], [2000,-801,228,-3484,0,-127,187,-485],
  ]) draw(pose)
})

test('a cold forest departure can bank out of view with only one slow family in flight', t => {
  // Rounded eye, height above ground, packet quotas and flight velocity
  // from a 535 m/s forest climb. The camera looks across the course.
  // Its incremental displacement is different from the ship velocity
  // used by the terrain predictor, particularly during the first bank.
  const draw = forestDeparture(t, .00181, 244)
  for (const pose of [
    [43,-606,43,-2491,2,-62,313,-430], [133,-609,60,-2514,3,-64,313,-429],
    [202,-615,88,-2553,1,-67,313,-429], [280,-620,108,-2580,0,-68,313,-429],
    [339,-625,131,-2612,1,-71,313,-428], [423,-630,152,-2645,0,-86,173,-499],
    [474,-636,156,-2680,0,-93,2,-527], [514,-641,156,-2707,1,-95,3,-526],
    [586,-645,156,-2730,0,-98,4,-526], [636,-652,156,-2766,1,-101,4,-525],
    [689,-659,156,-2798,1,-105,3,-525], [753,-663,156,-2821,0,-106,3,-524],
    [798,-670,156,-2853,1,-110,3,-524], [835,-675,156,-2876,1,-111,3,-523],
    [892,-679,156,-2896,0,-113,3,-523], [943,-686,156,-2927,1,-116,3,-522],
    [1002,-693,156,-2960,1,-120,3,-521], [1050,-699,156,-2984,1,-123,3,-521],
    [1105,-704,156,-3006,0,-125,2,-520], [1148,-712,156,-3037,1,-129,2,-519],
    [1189,-717,156,-3058,1,-131,2,-519], [1245,-724,156,-3087,1,-134,2,-518],
    [1318,-731,162,-3112,0,-131,175,-488], [1367,-740,174,-3145,1,-134,177,-487],
    [1418,-747,183,-3170,1,-136,178,-486], [1484,-754,192,-3195,0,-140,179,-485],
    [1541,-765,205,-3232,1,-143,179,-483], [1580,-771,213,-3253,1,-145,178,-483],
    [1627,-777,220,-3273,1,-150,177,-482], [1670,-783,228,-3293,1,-152,176,-482],
    [1710,-790,236,-3315,1,-154,175,-482], [1758,-797,243,-3335,1,-156,174,-481],
    [1813,-806,253,-3362,1,-160,171,-481],
  ]) {
    const tiles = draw(pose), ms = pose[0]
    // This point sits just to the side of the reticle, 450–500 m
    // from the eye. The ship is travelling away from it. Check the
    // mesh actually being drawn, including through the 2 m handoffs.
    if (ms >= 943 && ms <= 1245) {
      const flank = [...tiles.handoff.shown.keys()].find(n =>
        Math.floor(-1088 / n.size) === n.x && Math.floor(-2784 / n.size) === n.z)
      assert.ok(flank && flank.level <= -1, 'coarse forest flank at ' + ms)
    }
  }
})

test('a cold turn across the third forest grid needs all four siblings by the crossing frame', t => {
  // 535 m/s departure with only 17 replies before crossing z = -3072.
  // The eighteenth arrives 78 ms later. Test every pose around the crossing.
  const draw = forestDeparture(t, .00121, 241)
  for (const pose of [
    [33,-605,39,-2485,2,-62,313,-430], [99,-607,51,-2502,1,-63,313,-430],
    [179,-613,78,-2539,1,-64,313,-429], [277,-620,112,-2586,1,-66,313,-429],
    [420,-630,154,-2649,1,-80,168,-502], [469,-635,156,-2679,1,-86,2,-528],
    [632,-649,156,-2764,1,-91,4,-527], [656,-652,156,-2780,1,-91,3,-527],
    [770,-662,156,-2836,1,-94,3,-527], [832,-669,156,-2875,1,-96,3,-526],
    [976,-682,156,-2947,1,-100,3,-526], [1022,-687,156,-2972,1,-102,2,-525],
    [1038,-689,156,-2984,1,-102,2,-525], [1156,-700,156,-3041,1,-105,2,-525],
    [1183,-704,156,-3059,1,-106,2,-524], [1245,-710,156,-3089,1,-107,2,-524],
    [1278,-712,156,-3100,0,-108,2,-524], [1323,-719,156,-3130,1,-110,2,-524],
  ]) draw(pose)
})

test('a wilderness launch reserves only visible ground inside the survey', () => {
  const eye = {x: 905, y: 285, z: 1518}
  const plan = (gaze, height = 105, sample = () => 180, at = eye) =>
    firstView(at, gaze, height, 512, sample)
  const forward = new Vector3(.237, -.382, -.893).normalize()
  const groups = plan(forward)
  assert.ok(groups.length > 0 && groups.length <= 10)
  assert.equal(new Set(groups.map(id)).size, groups.length)
  assert.ok(groups.some(p => p.level === -1) && groups.some(p => p.level === 0))
  assert.equal(plan(forward, 550).length, 0)
  assert.equal(plan(new Vector3(0, 1, 0)).length, 0)
  assert.equal(plan(new Vector3(.2, .98, 0)).length, 0)
  assert.equal(plan(forward, 105, () => 10000).length, 0)
  for (const n of plan(forward, 105, () => 180, {...eye, z:-32700}))
    assert.ok(supported(n.level, n.x, n.z, false))
  // A 35 m high chase that banks away from the initial view. The
  // contact ring cannot reach the hillside on the left by itself.
  const forest = {x:-604, y:215, z:-2480}
  const gaze = new Vector3(-.63, -.33, .71).normalize()
  const low = plan(gaze, 35, () => 180, forest)
  const before = low.filter(n => n.level === 0).length
  skyline(low, forest, gaze, 35, 512)
  assert.ok(low.some(n => n.level === 0 && n.x === -3 && n.z === -7))
  assert.ok(low.some(n => n.level === -1 && n.x === -4 && n.z === -12))
  for (const z of [-3,-4]) assert.ok(low.some(n => n.level === 1 && n.x === -3 && n.z === z))
  assert.ok(low.filter(n => n.level === 0).length <= before + 2)
  assert.equal(new Set(low.map(id)).size, low.length)
})

test('the contact disk is ready for an immediate turn away from the opening 4 m view', () => {
  const eye = {x:-1799, y:641, z:100}
  for (const gaze of [new Vector3(-.017, -.217, .976), new Vector3(.892, -.194, .408)]) {
    const plan = firstView(eye, gaze, 461, 512, () => 180)
    skyline(plan, eye, gaze, 461, 512)
    const near = plan.filter(n => n.level === 0)
    assert.deepEqual(near.map(n => [n.x, n.z]).sort(), [[-4,-1],[-4,0]])
  }
})

function coldCorner(t, start, bearing, velocity, budget, spare = 0, terrain = packed[0]) {
  let now = 1000, paid = 0
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36)}
  const {eye, tiles, root, queue, answer, engine} =
    replay(t, [], 'mapped', k => decode(terrain, k, () => 0), survey, () => .00112)
  const canvas = {dataset:{launch:'preparing'}}
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  eye.set(...start)
  const gaze = new Vector3(...bearing).normalize()
  const draw = (v, dt) => {
    now += dt
    root.position.set(36 - eye.x, 16 - eye.y, -40 - eye.z)
    tiles.update(eye, v, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  for (let i = 0; i < 64; i++) {
    draw(velocity, 16)
    if (tiles.stats.lensReady && !tiles.stats.departureMissing) break
    for (const key of queue.slice()) {
      answer(key)
      paid++
    }
  }
  assert.ok(tiles.stats.lensReady && !tiles.stats.departureMissing)
  assert.ok(paid <= budget, 'unbounded departure ' + paid)
  for (let i = 0; i < spare; i++) {
    assert.ok(queue.length && queue.length <= 2)
    answer(queue[0])
    draw(velocity, 16)
    assert.ok(tiles.stats.lensReady && !tiles.stats.departureMissing)
  }
  const check = (x, z, step) => {
    const patch = [...tiles.handoff.shown.keys()].find(n =>
      Math.floor(x / n.size) === n.x && Math.floor(z / n.size) === n.z)
    assert.ok(patch && cell * 2 ** patch.level <= step, 'coarse bank at ' + [x,z,patch?.level])
  }
  delete canvas.dataset.launch
  return {eye, queue, answer, draw, check, tiles}
}

test('a high hover fills the visible ridge before the guessed departure route', t => {
  const still = Vector3.Zero()
  const {queue, answer, draw, check} =
    coldCorner(t, [48,835,14], [-.907,-.332,-.26], still, 96)
  // Match the first Badlands sweep with at most eight replies per turn.
  // Only count the families that can actually be drawn together.
  for (let turn = 0; turn < 16; turn++) {
    for (let i = 0; i < 8 && queue.length; i++) answer(queue[0])
    draw(still, 45)
  }
  check(-850,-200,8)
  check(-2250,-900,16)
  check(-6600,-1900,32)
  check(-10000,-2800,64)
})

test('a lower hover keeps the 4 m reserve for a sudden cross-track launch', t => {
  const still = Vector3.Zero()
  const {eye, queue, answer, draw, check} =
    coldCorner(t, [48,555,14], [-.907,-.332,-.26], still, 224)
  // One reply per frame as the ship accelerates to 4x across several
  // parent grids, perpendicular to the original view.
  const side = new Vector3(590,0,-2057)
  for (let frame = -8; frame < 30; frame++) {
    if (queue.length) answer(queue[0])
    if (frame >= 0) eye.addInPlace(side.scale(.03))
    draw(frame < 0 ? still : side, 30)
    check(eye.x, eye.z, 4)
  }
})

test('a close turn around a coarse corner keeps the opposite 8 m bank visible', t => {
  const {eye, queue, answer, draw, check} =
    coldCorner(t, [-1799,641,100], [-.017,-.217,.976], new Vector3(94,-6,-8), 212)
  const velocity = new Vector3(-77,2,-529)
  for (let i = 1; i <= 35; ++i) {
    eye.addInPlace(velocity.scale(.025))
    if (i % 2 === 0 && queue.length) answer(queue[0])
    draw(velocity, 25)
  }
  check(-800,250,8)
})

test('from a standstill under trees, both sides of the first corner and the skyline are resident', t => {
  const {eye, draw, check} =
    coldCorner(t, [36,196,-40], [-.629,-.326,.706], Vector3.Zero(), 280)
  check(-100,-100,2)
  // Turn away from the camera and cross the next 2 m corner with
  // no worker responses after the panel hands over to the pilot.
  // Allow the farther meshes time for their ordinary LOD morphs.
  for (let i = 1; i <= 10; ++i) {
    eye.set(36 - 3.7*i, 196 + 13.9*i, -40 - 24.4*i)
    draw(new Vector3(-80,0,-525), 47)
  }
  check(-100,-300,2)
  check(100,-300,2)
  check(-1200,-1200,8)
  check(-3200,-200,16)
  check(-6000,200,32)
  check(-12500,400,64)
})

test('a shared 8 m shoulder at rest leaves a complete family ahead of the first turn', () => {
  const eye = {x:1, y:397, z:1}
  const gaze = new Vector3(0, -.28, -.96)
  const families = stopped => firstView(eye, gaze, 217, 512, () => 180, false, stopped)
    .filter(n => n.level === 1).map(n => [n.x, n.z])
  // The left bearing already covers the centre here. Use the remaining
  // slot along the original course, within the same three-family limit.
  assert.deepEqual(families(true), [[0,-3],[0,-2],[-1,-2]])
  assert.deepEqual(families(false), [[0,-3],[1,-3],[-2,-3]])
})

test('a stopped chase covers the 8 m crossing before launch and the flank as it turns', t => {
  const {eye, queue, answer, draw, check} =
    coldCorner(t, [-42,397,-24], [.832,-.28,.48], Vector3.Zero(), 232)
  // At 217 m clearance the launch forecast used to put these slots
  // a kilometre beyond the split, leaving 16 m ground in the centre.
  // Check the displayed mesh at handover, before the next reply.
  check(1300, 760, 8)
  check(eye.x, eye.z, 2)
  // The pilot can head away from the opening view. Check the direct
  // chain as well as both visible families under sparse replies.
  const motion = new Vector3(-78,0,-529)
  for (let i = 0; i < 20; ++i) {
    eye.addInPlace(motion.scale(1/30))
    if (queue.length) answer(queue[0])
    draw(motion, 1000/30)
    check(eye.x, eye.z, 2)
    check(1300, 760, 8)
    check(750, 1350, 8)
  }
})

test('accelerating through a 2 m family keeps the supporting 4 m tiles under the lens', t => {
  // A 150° heading at 77 m clearance crosses the southern half of
  // (0,1) just as new speculative families crowd out its western edge.
  const {eye,queue,draw,answer,check} =
    coldCorner(t, [-24.28,257,-42.06], [.481,-.271,.834], Vector3.Zero(), 280, 20)
  for (let frame = 0; frame <= 140; frame++) {
    const u = Math.max(0, Math.min(1, (frame - 60) / 75))
    const speed = 535 * u * u * (3 - 2 * u)
    const velocity = new Vector3(speed / 2,0,speed * Math.sqrt(.75))
    eye.addInPlace(velocity.scale(1 / 30))
    for (const k of queue.slice()) answer(k)
    draw(velocity, 40)
    check(eye.x,eye.z,2)
  }
})

test('the low chase view resolves the 4 m shoulder before banking across the departure course', t => {
  const {eye, draw, check} =
    coldCorner(t, [-689,211,-2440], [.963,-.271,0], new Vector3(3,-.6,0), 324)
  // A 535 m/s turn into the adjoining strip while replies are delayed.
  // Check the actual ground to the side of the reticle.
  for (let i = 1; i <= 25; ++i) {
    eye.set(-689 - 4 * i, 211 + Math.min(125, 16 * i), -2440 - 25 * i)
    draw(new Vector3(-101,0,-525), 49)
    if (i >= 20) check(-420,-3110,4)
  }
})

test('a chase facing back along a 535 m/s turn keeps the near 4 m slope beside the flight line', t => {
  // Half-second chords of the forest bank at 152 m clearance. The
  // flight turns west while the lens keeps looking east. Only one
  // completion per frame is available to both sides of the chase.
  const path = [[-3195,-6019],[-3442,-6049],[-3715,-6049],[-3974,-6016],
    [-4235,-5951],[-4491,-5850],[-4714,-5728]]
  const {eye,queue,draw,answer,check} =
    coldCorner(t, [-3195,332,-6019], [.963,-.271,0], new Vector3(3,-.6,0), 380)
  const rate = 36
  for (let i=1; i<=rate*3; i++) {
    const leg = Math.floor((i-1)*2/rate), u = i*2/rate-leg
    const [x,z] = path[leg], [east,south] = path[leg+1]
    eye.set(x+(east-x)*u,332,z+(south-z)*u)
    if (queue.length) answer(queue[0])
    draw(new Vector3((east-x)*2,0,(south-z)*2),1000/rate)
    if (i>=2.5*rate) check(-4272,-5580,4)
  }
})

test('cross-track views share the 2 m queue with the next crossing through a zoom and three reversals', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36)}
  const {eye, tiles, root, queue, answer, engine, scene} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .0016)
  const canvas = {width: 1280, height: 720, dataset: {launch: 'preparing'}}
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  const camera = new FreeCamera('lens', Vector3.Zero(), scene)
  camera.fov = .73
  const velocity = new Vector3(0, 0, 535)
  const offset = i => {
    const side = i < 80 || i >= 130 && i < 165 ? 1 : -1
    const zoom = Math.max(0, 1 - Math.abs(i - 112) / 15)
    return new Vector3(-side * (48 + zoom * 880), 12 + zoom * 650, 0)
  }
  const pitch = (x, z) => {
    const patch = [...tiles.handoff.shown.keys()].find(t =>
      Math.floor(x / t.size) === t.x && Math.floor(z / t.size) === t.z)
    assert.ok(patch)
    return cell * 2 ** patch.level
  }
  let late = 0
  for (let i = -52; i < 195; i++) {
    if (!i) delete canvas.dataset.launch
    const arm = offset(i), gaze = arm.negate().normalize()
    const ship = new Vector3(-102, 225, -2500 + 535 * Math.max(0, i) / 30)
    root.position.copyFrom(ship).scaleInPlace(-1)
    eye.copyFrom(ship).addInPlace(arm)
    const path = i >= 97 && i <= 127 ? [.15, .3, .5, .75].map(seconds =>
      ({eye: offset(i + 30 * seconds), seconds})) : undefined
    now += 33
    // Three worker replies per two frames, including the zoom.
    const replies = i < 0 ? 8 : 1 + i % 2
    for (let k = 0; k < replies && queue.length; k++) answer(queue[0])
    tiles.update(eye, i < 0 ? Vector3.Zero() : velocity, gaze, path)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
    if (i < 0) continue
    if (arm.y > 12) {
      // Follow the centre ray to the flat survey 180 m above datum.
      const d = (180 - eye.y) / gaze.y
      assert.ok(pitch(eye.x + d * gaze.x, eye.z) <= (d < 256 ? 2 : d < 512 ? 4 : 8))
    } else {
      assert.equal(pitch(eye.x, eye.z), 2)
      assert.equal(pitch(eye.x, eye.z + .25 * velocity.z), 2, 'off-camera crossing at ' + i)
      if (pitch(eye.x - Math.sign(arm.x) * 190, eye.z) > 2) late++
    }
  }
  assert.ok(late <= 1, late + ' frames late on the visible slope')
})

test('four spare replies after a stationary launch fill the 4 m shoulder before the first turn', t => {
  const {eye, draw, check} =
    coldCorner(t, [36,196,-40], [-.629,-.326,.706], Vector3.Zero(), 280, 4)
  for (let i = 1; i <= 18; ++i) {
    eye.set(36 - i * 6, 196 + i * 8, -40 - i * 32)
    draw(new Vector3(-98,0,-526), 61)
  }
  check(-530,-560,4)
})

test('a parked chase leaves room for the first 2 m family after the panel clears', t => {
  // Island, 48 m above the waves, 278° heading. The lens starts behind
  // the craft and crosses x=-256 m after 18 frames at 535 m/s. Model
  // pressure with one worker reply every two frames, including at rest.
  const stopped = Vector3.Zero()
  const {eye, queue, answer, draw, check} =
    coldCorner(t, [50.13,251.3,7.05], [-.955,-.265,-.134], stopped, 240, 12)
  const velocity = new Vector3(-529.79,0,-74.46)
  for (let frame = -23; frame <= 30; frame++) {
    if (frame % 2 === 0 && frame !== 0 && queue.length) answer(queue[0])
    if (frame > 0) eye.addInPlace(velocity.scale(1/30))
    draw(frame < 0 ? stopped : velocity, 25)
    check(eye.x,eye.z,2)
  }
})

test('a stationary release leaves room for the first bearing across a 1 km corner', t => {
  const {eye, queue, answer, draw, check} =
    coldCorner(t, [36,196,-40], [-.629,-.326,.706], Vector3.Zero(), 280)
  draw(Vector3.Zero(), 16)
  assert.ok(queue.length <= 2, 'release consumed the slots for the first measured heading')
  // At 535 m/s the first bank reaches the next 8 m parent with only
  // 19 worker replies. Reproduce the available packets and the climb
  // above a flat survey, keeping the original lens clearance.
  let last = 0
  for (const [ms, x, y, z, replies, vx, vy, vz] of [
    [12,35,200,-45,0,-62,313,-430], [171,25,249,-114,2,-65,313,-429],
    [411,9,323,-216,1,-70,313,-428], [479,3,336,-248,0,-87,17,-528],
    [556,-3,336,-289,1,-90,1,-527], [658,-13,336,-343,1,-93,6,-527],
    [767,-23,336,-400,1,-96,3,-526], [823,-28,336,-430,1,-98,-1,-526],
    [1017,-48,336,-531,1,-104,2,-525], [1118,-59,336,-584,1,-108,6,-524],
    [1202,-68,336,-629,1,-110,0,-524], [1276,-76,336,-667,1,-113,3,-523],
    [1406,-91,336,-735,1,-117,3,-522], [1460,-97,336,-764,1,-119,3,-522],
    [1606,-115,336,-839,1,-124,3,-520], [1648,-120,339,-861,1,-123,111,-509],
    [1848,-145,371,-959,2,-126,171,-491], [1894,-151,379,-982,1,-128,173,-490],
    [2015,-166,399,-1041,1,-131,176,-488],
  ]) {
    for (let i = 0; i < replies; ++i) answer(queue[0])
    eye.set(x,y,z)
    draw(new Vector3(vx,vy,vz), ms - last)
    check(x,z,2)
    last = ms
  }
})

test('a cold marsh departure holds the first two close bands through the bank', t => {
  let now = 1000, paid = 0, gated = false
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36)}
  const {eye, tiles, root, engine, answer, queue} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .00112)
  const canvas = {dataset:{launch:'preparing'}}
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  const gaze = new Vector3(.237, -.382, -.893).normalize()
  const draw = v => {
    root.position.set(-eye.x - 11, 16 - eye.y, 41 - eye.z)
    tiles.update(eye, v, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  eye.set(905, 285, 1518)
  for (let i = 0; i < 90; i++) {
    now += 16
    draw(new Vector3(56, -3.5, -4))
    assert.ok(tiles.stats.departureMissing <= 40)
    if (tiles.stats.lensReady) {
      if (!tiles.stats.departureMissing) break
      gated = true
    }
    for (const k of queue.slice()) {
      answer(k)
      paid++
    }
  }
  assert.ok(gated && tiles.stats.lensReady && !tiles.stats.departureMissing)
  assert.ok(paid <= 264, 'too much launch work: ' + paid)
  delete canvas.dataset.launch
  // Check both halves and the intervening diagonal. The outer samples
  // lie beyond the contact lattice, still inside the visible chart.
  const checkHorizon = () => {
    for (const [x,z,step] of [
      [-1295,-6052,32],[-4060,-13981,64],[-3889,-23387,128],
      [5000,-5700,32],[7400,-11800,64],[18800,-20700,128],
    ]) {
      const mesh = [...tiles.handoff.shown.keys()].find(n =>
        Math.floor(x / n.size) === n.x && Math.floor(z / n.size) === n.z)
      assert.ok(mesh && cell * 2 ** mesh.level <= step, 'coarse skyline at ' + [x,z])
    }
  }
  for (const z of [960, 1400]) {
    const flank = [...tiles.handoff.shown.keys()].find(n =>
      Math.floor(1140 / n.size) === n.x && Math.floor(z / n.size) === n.z)
    assert.ok(flank && flank.level <= -1, 'coarse ground at the first marsh turn ' + z)
  }
  const start = now
  // Measured eye, ground clearance and packet counts during a 535 m/s
  // departure. The fourth 2 m sibling must be drawn before the bank.
  for (const [ms,x,h,z,count,vx,vy,vz] of [
    [150,897,144,1464,3,-66,294,-442], [378,882,156,1361,1,-84,-4,-528],
    [512,869,156,1285,1,-88,-1,-528], [543,865,156,1260,1,-89,0,-528],
    [644,855,156,1205,1,-91,-5,-527], [797,842,156,1129,1,-96,-1,-526],
    [1026,820,159,1012,2,-100,104,-515], [1098,814,166,979,0,-101,110,-514],
    [1171,803,177,927,2,-104,119,-511], [1331,787,197,849,1,-108,133,-507],
    [1348,784,200,836,1,-108,135,-506], [1444,775,212,793,0,-110,140,-504],
    [1495,769,220,765,1,-112,145,-503], [1520,766,224,753,1,-113,147,-502],
    [1572,760,231,728,1,-113,149,-501], [1623,754,239,701,1,-115,153,-500],
    [1738,741,257,643,2,-118,158,-497], [1798,733,268,610,0,-119,162,-496],
    [1833,729,274,593,0,-120,163,-495], [1944,715,293,537,2,-124,169,-492],
    [2006,707,303,508,2,-126,171,-491],
  ]) {
    now = start + ms
    for (let i = 0; i < count; i++) answer(queue[0])
    eye.set(x, 180 + h, z)
    draw(new Vector3(vx, vy, vz))
    if (ms <= 1500) checkHorizon()
    assert.ok(tiles.stats.covered && tiles.stats.lensReady && tiles.stats.metres <= (h <= 256 ? 2 : 4),
      'coarse camera at ' + ms + ': ' + tiles.stats.metres)
  }
})

test('the 4 m mesh on the side of a 535 m/s marsh turn is ready before it fills the lens', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36)}
  const {eye, tiles, root, queue, answer} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .00112)
  const gaze = new Vector3(.237,-.382,-.893).normalize()
  const draw = seconds => {
    // The chase looks across a turn of radius 2.4 km. One reply per
    // frame has to cover both the curved route and the other bank.
    const arc = seconds * 535 / 2400
    eye.set(-2465 - 2400*Math.sin(arc), 336 + Math.max(0,seconds-1.8)*135, -2678 + 2400*(1-Math.cos(arc)))
    root.position.set(-eye.x - 11, 16 - eye.y, 41 - eye.z)
    tiles.update(eye, new Vector3(-535*Math.cos(arc), seconds > 1.8 ? 135 : 0, 535*Math.sin(arc)), gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  for (let i = 0; i < 32; ++i) {
    now += 16
    draw(0)
    for (const k of queue.slice()) answer(k)
  }
  for (let i = 1; i <= 85; ++i) {
    now += 1000 / 30
    if (queue.length) answer(queue[0])
    draw(i / 30)
    assert.ok(tiles.stats.focused && tiles.stats.lensReady)
    if (i >= 56 && i <= 78) {
      const bank = [...tiles.handoff.shown.keys()].find(n =>
        Math.floor(-3660 / n.size) === n.x && Math.floor(-2840 / n.size) === n.z)
      assert.ok(bank && bank.level <= -1, 'coarse marsh bank at frame ' + i)
    }
  }
})

test('a relief crossing in a climb brings its complete contact chain before the first bank', () => {
  const eye = {x:-11, y:243, z:41}, gaze = {x:.237, y:-.382, z:-.893}
  const over = height => firstView(eye, gaze, 120, 512,
    (x,z) => x < 0 && z < -2200 ? height : 123, true)
  const ridge = over(1200), valley = over(500)
  assert.ok(!valley.some(n => n.level < 0 && n.z < -8))
  assert.ok(ridge.some(n => n.level < 0 && n.x === -3 && n.z === -14))
  assert.ok(ridge.some(n => n.level < 0 && n.x === -2 && n.z === -13))
  assert.ok(ridge.some(n => n.level < 0 && n.x === -1 && n.z === -1))
  for (const n of ridge.filter(n => n.level < 0 && n.z < -8)) {
    const parent = ridge.find(p => p.level === 0 && p.x === n.x >> 1 && p.z === n.z >> 1)
    assert.ok(parent && ridge.indexOf(parent) < ridge.indexOf(n))
  }
  assert.ok(ridge.filter(n => n.level < 0).length <= 12)
  skyline(ridge, eye, gaze, 120, 512, true)
  // A glance straight ahead between both banks crosses the centre
  // column of the 4, 8 and 16 m bands. Both sides of the skyline
  // straddle the grid origin even before a heading is known.
  for (const level of [0,1,2])
    assert.ok(ridge.some(n => n.level === level && n.x === 0 && n.z === -3))
  for (const level of [4,5]) for (const x of [-1,0])
    assert.ok(ridge.some(n => n.level === level && n.x === x && n.z === -2))
  assert.equal(new Set(ridge.map(id)).size, ridge.length)
})

test('a vertical departure covers a fast first bank without a measured heading', t => {
  let now = 1000, paid = 0
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices:new Float32Array(36)}
  const {eye, tiles, root, engine, answer, queue} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .00112)
  const canvas = {dataset:{launch:'preparing'}}
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  const gaze = new Vector3(.237, -.382, -.893).normalize()
  const draw = v => {
    root.position.set(-eye.x - 11, 16 - eye.y, 41 - eye.z)
    tiles.update(eye, v, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  eye.set(-11, 298, 41)
  const onPlain = firstView(eye, gaze, 118, 512, () => 0, true)
  const onRidge = firstView(eye, gaze, 118, 512, () => 180, true)
  assert.ok(onRidge.length > onPlain.length)
  assert.ok(onRidge.some(n => n.x < 0 && n.level < 0) && onRidge.some(n => n.x > 0 && n.level < 0))
  for (const plan of [onPlain, onRidge]) {
    skyline(plan, eye, gaze, 118, 512, true)
    for (const x of [-1,0])
      assert.ok(plan.some(n => n.level === 3 && n.x === x && n.z === -3))
    for (const n of plan.filter(n => n.level <= 0))
      assert.ok(plan.some(p => p.level === n.level + 1 && p.x === (n.x >> 1) && p.z === (n.z >> 1)))
  }
  for (const z of [-2,-4]) assert.ok(onPlain.some(n => n.level === 1 && !n.x && n.z === z))
  for (let i = 0; i < 90; i++) {
    now += 16
    draw(new Vector3(0,-9,0))
    if (tiles.stats.lensReady && !tiles.stats.departureMissing) break
    for (const k of queue.slice()) {
      answer(k)
      paid++
    }
  }
  assert.ok(tiles.stats.lensReady && !tiles.stats.departureMissing)
  assert.ok(paid <= 280, 'excessive launch work: ' + paid)
  delete canvas.dataset.launch
  // The first 2.5 km of the coastal climb at 2,140 m/s. Preserve the
  // 8 m focus, even through the dry intervals between worker results.
  for (let i=1; i<=60; i++) {
    const time = i / 50
    now += 20
    if (i % 4 === 0 && queue.length) answer(queue[0])
    eye.set(-11 - 310*time - 40*time*time, 298 + 220*time*time, 41 - 2100*time)
    draw(new Vector3(-310 - 80*time, 440*time, -2100))
    assert.ok(tiles.stats.covered && tiles.stats.focused && tiles.stats.metres <= 8,
      'coarse shore at ' + time + ': ' + tiles.stats.metres)
  }
})

test('a vertical start uses spare replies to cover a long first frame without delaying control', t => {
  let now = 1000, paid = 0
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices:new Float32Array(36)}
  const {eye, tiles, root, engine, answer, queue} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .00112)
  const canvas = {dataset:{launch:'preparing'}}
  t.mock.method(engine, 'getRenderingCanvas', () => canvas)
  const gaze = new Vector3(.237, -.382, -.893).normalize()
  const draw = velocity => {
    root.position.set(-eye.x - 11, 16 - eye.y, 41 - eye.z)
    tiles.update(eye, velocity, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  eye.set(-11, 298, 41)
  for (let i = 0; i < 64; ++i) {
    now += 16
    draw(new Vector3(0,-9,0))
    if (tiles.stats.lensReady && !tiles.stats.departureMissing) break
    for (const k of queue.slice()) {
      answer(k)
      paid++
    }
  }
  assert.ok(paid <= 280 && tiles.stats.lensReady && !tiles.stats.departureMissing)
  // Twelve replies were available after this gate, while the other
  // scene work was finishing. Never add them to the launch condition.
  for (let i = 0; i < 6; i++) {
    assert.equal(queue.length, 2)
    for (const k of queue.slice()) answer(k)
    now += 16
    draw(new Vector3(0,-9,0))
    assert.equal(tiles.stats.departureMissing, 0)
  }
  delete canvas.dataset.launch
  const start = now
  // A 2,140 m/s climb from the coast. One frame crosses 1.8 km and
  // only six more replies arrive before the sixth 4 m family.
  for (const [ms,x,h,z,count,vx,vy,vz] of [
    [15,-15,132,13,0,-270,1012,-1866], [41,-22,156,-36,0,-309,3,-2118],
    [89,-37,156,-138,1,-312,-10,-2117], [122,-47,156,-208,0,-315,-4,-2117],
    [990,-352,349,-2024,1,-385,467,-2053], [1068,-382,387,-2185,1,-390,498,-2045],
    [1091,-391,399,-2231,0,-392,513,-2040], [1123,-404,416,-2296,1,-394,529,-2036],
    [1141,-411,425,-2332,0,-397,544,-2031], [1184,-428,449,-2420,1,-399,559,-2027],
    [1200,-435,458,-2453,0,-399,559,-2027], [1211,-439,464,-2475,0,-401,575,-2022],
    [1264,-460,495,-2583,1,-404,590,-2017], [1277,-466,503,-2609,0,-406,605,-2012],
  ]) {
    now = start + ms
    if (count) answer(queue[0])
    eye.set(x, 180+h, z)
    draw(new Vector3(vx,vy,vz))
    assert.ok(tiles.stats.focused && tiles.stats.metres <= (h <= 256 ? 2 : 4), 'coarse coast at ' + ms)
  }
})

for (const [rate, direction, limit] of [[.45,1,7], [.5,-1,4], [.75,1,0]])
test('low corner at 535 m/s with ' + rate + ' replies per frame', t => {
  // A ridge on every parent gives the shoulder measurable relief.
  const ridge = packed[0].slice(), data = new DataView(ridge.buffer)
  data.setFloat32(8, 188, true)
  data.setFloat32(12 + 4 * (32 * 65 + 31), 188, true)
  const {eye, queue, draw, check, answer, tiles} =
    coldCorner(t, [-320 * direction,230,-2600], [direction,-.2,0], Vector3.Zero(), 410, 0, ridge)
  const velocity = new Vector3(0,0,535)
  let late = 0
  for (let i = 1; i <= 176; i++) {
    if (Math.floor(i * rate) > Math.floor((i - 1) * rate)) answer(queue[0])
    eye.addInPlace(velocity.scale(1 / 30))
    draw(velocity, 1000 / 30)
    if (tiles.stats.metres > 2) late++
    // The eye stays on one side of x=0 while looking across the z=0 corner.
    // Slow replies must protect the direct path before this shoulder.
    if (rate > .5) check(90 * direction, eye.z, 8)
  }
  assert.ok(late <= limit, late + ' frames late on the 2 m path')
})

test('a detached chase has visible 32 m support when its half-second zoom ends', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = {axis:Float64Array.of(-20480,0,20480), vertices:new Float32Array(36)}
  const {tiles, eye, root, answer, queue} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .0016)
  const velocity = new Vector3(-425,0,-320), ship = new Vector3(-2200,230,-1180)
  const arm = new Vector3(-4600,3450,395), gaze = arm.negate().normalize()
  const draw = scale => {
    now += 33
    root.position.copyFrom(ship).scaleInPlace(-1)
    eye.copyFrom(ship).addInPlace(arm.scale(scale))
    tiles.update(eye,velocity,gaze)
  }
  for (let i = 0; i < 31; i++) {
    draw(.01)
    for (const k of queue.slice()) answer(k)
  }
  for (let i = 1; i <= 15; i++) {
    for (let j = 0; j < 3 && queue.length; j++) answer(queue[0])
    ship.addInPlace(velocity.scale(1 / 30))
    draw(i / 15)
  }
  // Visible across the next 4 km boundary, outside both direct columns.
  const flank = [...tiles.handoff.shown.keys()].find(n =>
    Math.floor(-4223 / n.size) === n.x && Math.floor(1305 / n.size) === n.z)
  assert.ok(flank && cell * 2 ** flank.level <= 32)
})

test('a moving glance sees both 8 m shoulders at the split even while the queue is full', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36)}
  const {eye, tiles, root, queue, answer} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .0011)
  const gaze = new Vector3(-.2, -.27, -.89).normalize()
  const draw = velocity => {
    root.position.set(-eye.x, 16 - eye.y, 41 - eye.z)
    tiles.update(eye, velocity, gaze)
  }
  eye.set(435, 750, 120)
  for (let i = 0; i < 25; i++) {
    now += 16
    draw(Vector3.Zero())
    for (let j = 0; j < 8; j++) answer(queue[0])
  }
  draw(Vector3.Zero())
  const velocity = new Vector3(-170, 70, -500)
  // Reach the 8 m split in a little under one second. The camera
  // still looks across two parent cells on opposite sides of x=0.
  for (let i = 0; i < 30; i++) {
    now += 33
    answer(queue[0])
    eye.addInPlace(velocity.scale(.033))
    draw(velocity)
    assert.ok(tiles.stats.covered && tiles.stats.focused)
  }
  for (const x of [-180, 200]) {
    const patch = [...tiles.handoff.shown.keys()].find(n =>
      Math.floor(x / n.size) === n.x && Math.floor(-2200 / n.size) === n.z)
    assert.ok(patch && patch.level <= 0, 'late shoulder at x=' + x)
  }
})

test('a climb facing back over a valley loads the visible 16 m slopes during a contact backlog', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = { axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36) }
  const { eye, tiles, root, queue, answer } =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .0011)
  const gaze = new Vector3(-.017, -.217, .976).normalize()
  const draw = velocity => {
    root.position.set(1 - eye.x, 11 - eye.y, -60 - eye.z)
    tiles.update(eye, velocity, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  eye.set(-1799, 641, 100)
  const idle = new Vector3(94, -6, -8)
  for (let paid = 0; paid < 129;) {
    now += 16
    draw(idle)
    assert.ok(queue.length)
    for (let i = 0; i < 8 && paid < 129 && queue.length; i++, paid++) answer(queue[0])
  }
  draw(idle)
  assert.ok(tiles.stats.lensReady)
  for (let i = 1; i <= 56; i++) {
    now += 25
    if (i % 2 && queue.length) answer(queue[0])
    const velocity = new Vector3(-68 - .85 * i, 3 * i, -524)
    eye.addInPlace(velocity.scale(.025))
    draw(velocity)
    assert.ok(tiles.stats.covered && tiles.stats.focused)
    assert.ok(tiles.stats.metres <= (eye.y - 180 <= 512 ? 4 : 8))
  }
  // The eye travels north while a slope about 3 km behind it still
  // fills the middle of the frame. Check the actual mesh in the draw.
  const patch = [...tiles.handoff.shown.keys()].find(n =>
    Math.floor(-1800 / n.size) === n.x && Math.floor(2400 / n.size) === n.z)
  assert.ok(patch && patch.level <= 1, 'side of the valley stayed at ' + patch?.level)
})

test('a port launch retains the actual 4 m and 8 m grids through an interrupted 2,140 m/s climb', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = { port: true, axis: Float64Array.of(-131072, 131072), vertices: new Float32Array(16) }
  const floor = key => decode(packed[0], key, () => 0)
  for (const [origin, tilt, packets, samples] of [
    // A low vertical chase over F1. The second 512 m family is crossed
    // before the first detailed packet after the turn can be consumed.
    [[845,586,-2098], -.04, 404, [
      [69,824,587,-2242,3,4], [280,762,710,-2656,4,8], [735,612,675,-3584,6,4],
    ]],
    // A higher chase crossing an axis and two 2,048 m boundaries over C4.
    [[-3562,2009,1039], .04, 300, [
      [74,-3585,2010,883,2,8], [518,-3730,2055,-55,6,8], [1520,-4107,2403,-2133,10,16],
    ]],
  ]) {
    const { eye, root, tiles, queue, answer } = replay(t, [], 'atlas', floor, survey, () => .002)
    const gaze = new Vector3(tilt, -.99, -.11).normalize()
    const draw = speed => {
      root.position.copyFrom(eye).scaleInPlace(-1)
      tiles.update(eye, speed, gaze)
      assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
    }
    eye.set(...origin)
    const idle = new Vector3(0, -32, 0)
    for (let step = 0; step < packets; step += 8) {
      now += 16
      draw(idle)
      for (const key of queue.slice(0, Math.min(8, packets - step))) answer(key)
    }
    draw(idle)
    assert.ok(tiles.stats.lensReady)
    let previous = 0
    for (const [ms, x, y, z, limit, metres] of samples) {
      now += ms - previous
      const speed = new Vector3(x, y, z).subtract(eye).scaleInPlace(1000 / (ms - previous))
      previous = ms
      for (let i = 0; i < limit && queue.length; i++) answer(queue[0])
      eye.set(x, y, z)
      draw(speed)
      assert.ok(tiles.stats.covered && tiles.stats.focused, 'unfocused at ' + [x, z])
      assert.ok(tiles.stats.metres <= metres, tiles.stats.metres + ' m at ' + [x, z])
      if (metres <= 8) assert.equal(tiles.height(x, z), 180)
    }
  }
})

test('each contact refill samples current level-zero triangles across tile edges and missing areas', t => {
  const terrain = key => {
    const data = sample(key)
    if (!key.level) {
      for (let i = 1; i < data.position.length; i += 3)
        data.position[i] += 2 * key.x + key.z + (i % 11) / 16
      data.low -= 100
      data.high += 100
    }
    return data
  }
  const { eye, tiles, queue, answer } = replay(t, [], undefined, terrain)
  assert.equal(tiles.contactSampler()(0,0), undefined)
  for (let i = 0; i < 128; i++) {
    tiles.update(eye)
    if (tiles.height(-1,-1) !== undefined && tiles.height(1,1) !== undefined) break
    for (const key of queue.slice()) answer(key)
  }
  const read = tiles.contactSampler()
  assert.notEqual(read(-1,-1), undefined)
  assert.notEqual(read(1,1), undefined)
  const edge = quads * cell
  for (const z of [-1, 0, 1, 6.25, 95.75, 0])
    for (const x of [-1, -.25, 0, 1.5, 6.75, edge-.25, edge, 1e7, -1, 0])
      assert.equal(read(x,z), tiles.height(x,z))
})

test('water needs a complete height atlas and a dry footprint on the surface in use', (t) => {
  const { eye, tiles, queue, answer } = replay(t, [], 'atlas')
  tiles.update(eye)
  const roots = queue.filter((k) => k.level === top)
  roots.slice(1).forEach(answer)
  tiles.update(eye)
  assert.equal(tiles.above(0, 0, 700, 50), false)
  answer(roots[0])
  tiles.update(eye)
  assert.equal(tiles.above(0, 0, 700, 50), true)
  assert.equal(tiles.above(0, 0, 700, 180 + 8 * top), false)
  assert.equal(tiles.above(quads * cell * 2 ** top - 200, 0, 700, 50), false)
  const { eye: at, tiles: plain, queue: todo, answer: fill } = replay(t)
  plain.update(at)
  todo.filter((k) => k.level === top).forEach(fill)
  plain.update(at)
  assert.equal(plain.above(0, 0, 700, 50), false)
})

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

test('new siblings begin with their parent covers and ease together at a shared corner', (t) => {
  const { eye, tiles, queue, answer, scene } = replay(t)
  let clock = 1000
  t.mock.method(performance, 'now', () => clock)
  tiles.update(eye)
  queue.filter((k) => k.level === top).forEach(answer)
  tiles.update(eye)
  const group = queue.filter((k) => parent(k) === parent(queue[0]))
  assert.equal(group.length, 4)
  group.forEach(answer)
  tiles.update(eye)
  const meshes = group.map((k) => scene.getMeshByName('Ground ' + id(k)))
  const material = meshes[0].material
  let corner
  const effect = {
    setFloat3: () => {},
    setFloat4(name, ...weights) {
      assert.equal(name, 'eased')
      corner = weights
    },
  }
  t.mock.method(material, 'getEffect', () => effect)
  const values = () =>
    meshes.map((mesh) => {
      material.onBindObservable.notifyObservers(mesh)
      return corner
    })
  assert.ok(
    values()
      .flat()
      .every((weight) => weight === 1),
  )
  const center = () => values().map((v, i) => v[3 - ((group[i].x & 1) + 2 * (group[i].z & 1))])
  for (let step = 0; step < 8; step++) {
    clock += 100
    tiles.update(eye)
    const shared = center()
    assert.ok(shared.every((v) => v === shared[0]))
    if (!step) assert.ok(shared[0] > 0 && shared[0] < 1)
  }
  assert.deepEqual(center(), [0, 0, 0, 0])
  assert.ok(values().flat().includes(1), 'corners adjacent to coarse terrain stay coupled')
})

test('interrupted zooms from contact to the horizon keep one shared weight per corner', t => {
  let clock = 1000, pixel
  t.mock.method(performance, 'now', () => clock)
  const terrain = key => decode(packed[Math.max(0, key.level)], key, () => 0)
  const { eye, tiles, queue, answer } = replay(t, [], 'atlas', terrain, undefined, () => pixel)
  // Independently compare the target rectangles, including all four
  // diagonals. Track live corners across reversals, not just at rest.
  let previous = new Map(), retiring = 0, shared = 0, nearest = Infinity, widest = 0
  function inspect() {
    const drawn = tiles.handoff.shown
    const target = [...new Set([...drawn.values()].map(p => p.goal.tile))]
    const corners = new Map()
    for (const [n,p] of drawn) {
      if (p.goal.tile !== n) retiring++
      nearest = Math.min(nearest, n.level)
      if (Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z)
        widest = Math.max(widest, p.goal.tile.level)
      for (let k=0; k<4; k++) {
        const x = (n.x + (k&1)) * n.size, z = (n.z + (k>>1)) * n.size
        const c = n.border[k], key = [n.level,x,z].join(':')
        if (corners.has(key)) {
          shared++
          assert.equal(corners.get(key).corner,c)
          continue
        }
        const coarse = target.some(t => t.level > n.level &&
          x >= t.x*t.size && x <= (t.x+1)*t.size && z >= t.z*t.size && z <= (t.z+1)*t.size)
        assert.equal(c.aim, Number(coarse), key + ' at ' + clock)
        if (previous.has(key)) assert.ok(Math.abs(previous.get(key).now - c.now) <= .1/.7 + 1e-10)
        corners.set(key,{corner:c,now:c.now})
      }
    }
    previous = corners
  }
  for (const [far,frames] of [[false,95],[true,4],[false,7],[true,40],[false,26]]) {
    pixel = far ? 2*Math.tan(.9)/180 : 2*Math.tan(.06)/4320
    eye.set(-132, far ? 70000 : 216, 92)
    for (let i=0; i<frames; i++) {
      clock += 40
      tiles.update(eye)
      inspect()
      queue.slice().reverse().forEach(answer)
    }
  }
  assert.equal(nearest,-2)
  assert.equal(widest,top)
  assert.ok(retiring && shared)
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
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const { tiles, queue, requested, eye, answer, scene, coverage } = replay(t)
  const east = new Vector3(1, 0, 0)
  let held
  for (let frame = 0; frame < 180; frame++) {
    now += 40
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
  for (let k = 0; k < 25; k++) {
    now += 40
    tiles.update(eye)
  }
  assert.equal(tiles.displayedHeight(eye.x, eye.z), 188)
  coverage()
  answer(held)
  tiles.update(eye)
  assert.equal(tiles.stats.focused, true)
  assert.equal(tiles.height(eye.x, eye.z), 180, 'contact remains on the true surface')
  assert.equal(
    tiles.displayedHeight(eye.x, eye.z),
    188,
    'the first refined frame matches the live parent',
  )
  for (let k = 0; k < 25; k++) {
    now += 40
    tiles.update(eye)
  }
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

test('a new survey inherits the old GPU heights without changing contact data', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const old = replay(t), fresh = replay(t)
  for (let i = 0; i < 130; i++) {
    now += 40
    for (const view of [old, fresh]) {
      view.tiles.update(view.eye)
      view.queue.filter(k => view === fresh || id(k) !== '0:1:1').forEach(view.answer)
    }
  }
  const { tiles, eye, scene } = fresh
  const read = () => tiles.displayedHeight(eye.x, eye.z)
  const before = old.tiles.displayedHeight(eye.x, eye.z)
  assert.equal(before, 188)
  assert.equal(read(), 180)
  assert.equal(old.tiles.handoff.fits(tiles.handoff), false)
  assert.ok(tiles.handoff.fits(old.tiles.handoff))
  const start = process.hrtime.bigint()
  tiles.handoff.inherit(old.tiles.handoff)
  t.diagnostic('handoff across ' + tiles.stats.shown + ' grids in ' +
    (Number(process.hrtime.bigint() - start) / 1e6).toFixed(2) + ' ms on NullEngine')
  assert.ok(Math.abs(read() - before) < 0.0001)
  const mesh = scene.getMeshByName('Ground 0:0:0')
  const k = 3 * (eye.x / cell + (quads + 1) * eye.z / cell) + 1
  assert.ok(Math.abs(mesh.getVerticesData('position')[k] - before) < 0.0001)
  assert.equal(tiles.height(eye.x, eye.z), 180)
  old.tiles.dispose()
  for (let i = 0; i < 35; i++) {
    const was = read()
    now += 30
    tiles.update(eye)
    assert.ok(Math.abs(read() - was) < 2)
    assert.equal(mesh.getVerticesData('position')[k], read())
  }
  assert.equal(read(), 180)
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
  const channels = new Map()
  const column = kind => {
    if(!channels.has(kind))channels.set(kind,field(mesh,kind))
    return channels.get(kind)
  }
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
  const dynamic = engine.createDynamicVertexBuffer.bind(engine)
  engine.createDynamicVertexBuffer = (...args) => {
    const buffer = dynamic(...args)
    allocated.add(buffer)
    return buffer
  }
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
  // Separate positions, UVs, one material stream and one replaceable
  // parent stream. All twelve shader-visible fields are still present.
  const streams = 2 + 1 + 1
  assert.equal(allocated.size, streams)
  answer(queue.find((k) => id(k) === parent(child)))
  assert.equal(allocated.size, 2 * streams, 'the four temporary parent attributes must be released')
  tiles.dispose()
  assert.equal(allocated.size, 0)
})

test('1,200 m/s approach, steep descent and reversal keep full coverage within the residency target', (t) => {
  // A flat site isolates scheduling from procedural generation. Give the
  // workers twelve completions per 100 ms view update, including refills.
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const { eye, tiles, queue, answer, requested, root, coverage } = replay(t, [], undefined, (k) =>
    decode(packed[0], k, () => 0),
  )
  let near = 0,
    predictedDuringLoad = 0,
    peakBytes = 0
  const velocity = new Vector3(),
    gaze = new Vector3()
  for (let frame = 0; frame <= 180; frame++) {
    now += 100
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
  assert.ok(peakBytes <= 160 * 1024 * 1024, 'retained terrain bytes ' + peakBytes)
  t.diagnostic(
    `${requested.length} requests, ${near} close frames, ${peakBytes} peak terrain buffer bytes`,
  )
})

test('moving grids use the same elevations as plants without reuploading vertex buffers', (t) => {
  const slots = new Map(),
    values = new Map()
  const ledger = {
    texture: {},
    show(tiles) {
      for (const d of tiles) {
        if (!slots.has(d)) slots.set(d, [65 * slots.size, 0])
        d.source = slots.get(d)
        this.refresh(d)
      }
    },
    refresh(d) {
      if (d.source) values.set(d.source[0], d.heights.slice())
    },
    release(d) {
      slots.delete(d)
    },
  }
  const { eye, tiles, queue, scene, engine, answer } = replay(t, [], ledger)
  let now = 5000,
    uploads = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.method(engine, 'updateDynamicVertexBuffer', () => uploads++)
  tiles.update(eye)
  queue.filter((k) => k.level === top).forEach(answer)
  tiles.update(eye)
  const family = queue.filter((k) => parent(k) === parent(queue[0]))
  family.forEach(answer)
  tiles.update(eye)
  const child = family[0],
    mesh = scene.getMeshByName('Ground ' + id(child))
  const material = mesh.material
  let address
  const effect = {
    setFloat3() {},
    setFloat4() {},
    setFloat2(name, x) {
      if (name === 'surfaceAt') address = x
    },
  }
  t.mock.method(material, 'getEffect', () => effect)
  const sample = () => {
    material.onBindObservable.notifyObservers(mesh)
    assert.ok(address >= 0)
    const k = 24 * (quads + 1) + 24,
      step = cell * 2 ** child.level
    const x = (child.x * quads + 24) * step,
      z = (child.z * quads + 24) * step
    const height = values.get(address)[k]
    assert.equal(height, tiles.displayedHeight(x, z))
    assert.ok(height <= mesh.getBoundingInfo().boundingBox.maximum.y)
    return height
  }
  const a = sample()
  now += 50
  tiles.update(eye)
  const b = sample()
  assert.ok(a > b && b > 180 + child.level * 8)
  assert.equal(uploads, 0)
})

test('all regular grids borrow one exact lattice, including skirts and restoration', (t) => {
  const { tiles, queue, scene, eye, answer, engine } = replay(t, [], 'atlas')
  tiles.update(eye)
  const roots = queue.filter((k) => k.level === top)
  roots.forEach(answer)
  tiles.update(eye)
  const positions = () => scene.meshes.map((m) => m.getVertexBuffer('position'))
  const grid = positions()[0].getData()
  for (const k of roots) {
    const step = cell * 2 ** k.level
    const d = sample(k).position
    for (let i = 0; i < grid.length; i += 3) {
      assert.equal((k.x * quads + grid[i]) * step, d[i])
      assert.equal(180 + 8 * k.level + grid[i + 1] * step, d[i + 1])
      assert.equal((k.z * quads + grid[i + 2]) * step, d[i + 2])
    }
  }
  const original = positions()[0].getBuffer()
  assert.ok(original && positions().every((p) => p.getBuffer() === original))
  for (const mesh of scene.meshes) mesh.geometry._rebuild()
  engine.onContextRestoredObservable.notifyObservers(engine)
  const restored = positions()[0].getBuffer()
  assert.notEqual(restored, original)
  assert.ok(restored && positions().every((p) => p.getBuffer() === restored))
  const release = engine._releaseBuffer.bind(engine)
  let frees = 0
  t.mock.method(engine, '_releaseBuffer', (b) => {
    if (b === restored) frees++
    return release(b)
  })
  tiles.dispose()
  assert.equal(frees, 1)
})

test('a stationary port view finishes without requesting the same full-budget packets forever', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = { port: true, axis: new Float64Array([-32, 32]), vertices: new Float32Array(16) }
  const { tiles, eye, answer, queue, requested, coverage } = replay(t, [], 'atlas', sample, survey)
  // The F1 chase camera while hovering, then a low orbit across distant suburbs.
  for (const [x, y, z] of [[844, 586, -2098], [6, 185, 20], [9124, 218, -12808], [-56000, 205, 68500]]) {
    eye.set(x, y, z)
    let stable = 0
    for (let i = 0; i < 156 && stable < 3; i++) {
      now += 50
      tiles.update(eye)
      for (const key of queue.slice()) answer(key)
      const state = tiles.stats
      assert.ok(state.gpuBytes <= 160 * 1024 * 1024)
      stable = state.settled && !state.moving && !state.waiting ? stable + 1 : 0
    }
    assert.equal(stable, 3, 'blocked at ' + [x, y, z] + ': ' + JSON.stringify(tiles.stats))
    // Reducing the split radius can meet the budget but collapse the
    // neighbour chain keeping the sharp ground in front of the ship.
    assert.ok(tiles.stats.shown >= 350)
    coverage()
    const count = requested.length
    for (let i = 0; i < 30; i++) {
      now += 50
      tiles.update(eye)
    }
    assert.equal(requested.length, count)
    assert.ok(tiles.stats.focused, 'not focused at ' + [x, y, z] + JSON.stringify(tiles.stats))
    t.diagnostic(JSON.stringify({ x, z, count, ...tiles.stats }))
  }
})

test('crossing the split radius preserves a visible ridge while flat siblings can retire', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  for (const lift of [0, 120]) {
    const i = 31, j = 33
    const ridge = key => {
      const data = decode(packed[0], key, () => 0)
      if (!key.level && !key.x && !key.z) {
        data.position[3 * (i + j * (quads + 1)) + 1] += lift
        data.high += lift
      }
      return data
    }
    const { tiles, root, eye, queue, answer } = replay(t, [], 'atlas', ridge, undefined, () => .002)
    const down = new Vector3(0, -1, 0)
    function settle(height) {
      eye.set(i * cell, height, j * cell)
      root.position.copyFrom(eye).scaleInPlace(-1)
      for (let step = 0; step < 120; step++) {
        now += 50
        tiles.update(eye, undefined, down)
        if (tiles.stats.settled && !tiles.stats.moving) return
        for (const key of queue.slice()) answer(key)
      }
      assert.fail('terrain failed to settle')
    }
    settle(1980)
    assert.equal(tiles.stats.metres, 8)
    settle(2195)
    assert.equal(tiles.stats.metres, lift ? 8 : 16)
    assert.equal(tiles.displayedHeight(eye.x, eye.z), 180 + lift)
    assert.equal(tiles.height(eye.x, eye.z), 180 + lift)
    settle(3200)
    assert.equal(tiles.stats.metres, 16)
    assert.equal(tiles.displayedHeight(eye.x, eye.z), 180)
  }
})

test('a fast port return preserves its landing strip and warm contact history through a stop', t => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const survey = { port: true, axis: Float64Array.of(-131072, 131072), vertices: new Float32Array(16) }
  const floor = key => decode(packed[0], key, () => 0)
  const { tiles, eye, root, queue, answer } = replay(t, [], 'atlas', floor, survey, () => .002)
  const gaze = new Vector3(-.04, -.99, -.1).normalize()
  const velocity = Vector3.Zero()
  const update = quota => {
    now += 50
    for (let i = 0; i < quota && queue.length; i++) answer(queue[0])
    root.position.copyFrom(eye).scaleInPlace(-1)
    tiles.update(eye, velocity, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160 * 1024 * 1024)
  }
  // A shallow arc onto F1 at 20 Hz. The last three seconds can leave
  // hundreds of unsent jobs in the queue around the live landing grid.
  const at = s => new Vector3(845 - 310*s - 18*s*s, 586 + 159*s*s, -2098 - 2110*s + 10*s*s*s)
  eye.copyFrom(at(6))
  for (let i = 0; i < 100; i++) update(8)
  for (let i = 119; i >= 0; i--) {
    const s = i / 20
    eye.copyFrom(at(s))
    velocity.set(310 + 36*s, -318*s, 2110 - 30*s*s)
    update(2)
    if (i <= 12) assert.equal(tiles.stats.metres, 4)
  }
  assert.ok(tiles.stats.wanted > 80)
  velocity.setAll(0)
  update(0)
  assert.equal(tiles.stats.metres, 4)
  assert.ok(tiles.stats.lensReady)
  for (let i = 0; i < 60; i++) {
    const { x, z } = at(i / 20)
    assert.ok(Math.abs(tiles.height(x, z) - 180) < 1e-6, 'discarded the return track at ' + [x, z])
  }
})

test('an ascent preserves the last landing footprint through an atlas eviction', t => {
  let now = 1000, peak = 0
  t.mock.method(performance, 'now', () => now)
  const survey = {axis: Float64Array.of(-20480, 0, 20480), vertices: new Float32Array(36)}
  const {eye, tiles, root, scene, queue, answer} =
    replay(t, [], 'mapped', k => decode(packed[0], k, () => 0), survey, () => .00112)
  const draw = velocity => {
    now += 40
    root.position.copyFrom(eye).scaleInPlace(-1)
    tiles.update(eye, velocity)
    for (const key of queue.slice()) answer(key)
    peak = Math.max(peak, tiles.stats.gpuBytes)
    assert.ok(peak <= 160 * 1024 * 1024)
  }
  eye.set(-11, 298, 41)
  for (let i = 0; i < 44; i++) draw(Vector3.Zero())
  const original = scene.getMeshByName('Ground -2:-1:0')
  assert.ok(original?.isEnabled())
  const velocity = new Vector3(320, 130, -1800)
  for (let i = 0; i < 176; i++) {
    eye.addInPlace(velocity.scale(.04))
    draw(velocity)
    assert.ok(tiles.stats.covered)
  }
  assert.ok(peak > 157 * 1024 * 1024, 'test must reach eviction pressure')
  assert.ok(scene.getMeshByName('Ground -2:-1:0') === original, 'landing mesh was evicted')
})

function reentry(t, cadence) {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  for (const port of [false, true]) {
    const survey = { port, axis: Float64Array.of(-131072, 131072), vertices: new Float32Array(16) }
    const { tiles, eye, root, queue, answer, coverage } = replay(t, [], 'atlas', k => decode(packed[0], k, () => 0), survey)
    // Leave the old view at the ascent point. Return about 20 km away.
    eye.set(-2500, 16180, -3420)
    root.position.copyFrom(eye).scaleInPlace(-1)
    for (let f = 0; f < 100; f++) {
      now += 33
      tiles.update(eye)
      if (tiles.stats.settled && !tiles.stats.moving) break
      for (const k of queue.slice()) answer(k)
    }
    const velocity = new Vector3()
    let misses = 0, low = 0, ready = 0
    for (let i = -116; i <= 108; i++) {
      now += 33
      const progress = Math.min(1, i / 84)
      const altitude = i < 0 ? 11800 - 270 * i : 11800 - 11200 * progress * (1.5 - 0.5 * progress)
      const lowRun = Math.max(0, i - 84) * 84
      eye.set((port ? -19000 : -21650) + (44000 - altitude) * .012 + lowRun * .23,
        altitude, (port ? -5568 : -3250) + (44000 - altitude) * .11 + lowRun)
      if (i >= 0) root.position.copyFrom(eye).scaleInPlace(-1)
      velocity.set(...(i < 84 ? [25, -2127, 234] : [477, 0, 2086]))
      tiles.update(eye, velocity)
      const state = tiles.stats
      assert.ok(state.covered)
      assert.ok(state.gpuBytes <= 160 * 1024 * 1024)
      if (i % 16 === 0) coverage()
      if (i >= 0 && !state.focused) misses++
      if (altitude < 2000) {
        low++
        const level = [...tiles.handoff.shown.keys()].find(n =>
          Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z)?.level
        if (level === 0) ready++
      }
      assert.ok(state.prefetch <= 6)
      if (queue.length && i % cadence === 0) answer(queue[0])
    }
    t.diagnostic(JSON.stringify({ port, cadence, misses, low, ready }))
    assert.equal(misses, 0)
    assert.equal(ready, low)
  }
}
test('4× re-entry lands on the finest grid even with just one completion per frame', (t) => reentry(t, 1))
test('4× re-entry lands on the finest grid with one completion every other frame', (t) => reentry(t, 2))

test('excavated packed channels preserve every signed and unsigned byte', (t) => {
  const cuts = [bed(433.75, 611.25, 187.5, 297.75, 19.5)]
  const channels = ['normal', 'climate', 'pasture', 'arid', 'earth', 'state', 'shape', 'burnt']
  const terrain = (k) => {
    const d = sample(k)
    for (const [index, name] of channels.entries())
      for (let i = 0; i < d[name].length; i++) d[name][i] = i * 131 + 81 * index
    return d
  }
  const { eye, tiles, queue, answer, scene } = replay(t, cuts, 'atlas', terrain)
  tiles.update(eye)
  const key = queue.find(k => k.level === top && k.x === 0 && k.z === 0)
  answer(key)
  const mesh = scene.getMeshByName('Ground ' + id(key))
  const data = terrain(key)
  const vertices = { position: { data: data.position, width: 3 } }
  for (const kind of channels) vertices[kind] = { data: data[kind], width: 4 }
  const { columns } = excavate({ vertices, indices: tileIndices() }, cuts)
  for (const kind of channels) {
    const reference = data[kind].constructor.from(columns[kind], Math.round)
    assert.ok(reference.length > data[kind].length)
    assert.deepEqual(field(mesh,kind), reference)
  }
})

test('the physical terrain box governs frustum and diagonal clipping of a shared lattice', (t) => {
  const { eye, tiles, queue, answer, root, scene } = replay(t, [], 'atlas')
  const camera = new FreeCamera('chase', Vector3.Zero(), scene)
  camera.getViewMatrix(true)
  tiles.update(eye)
  queue.filter(k => k.level === top).forEach(answer)
  tiles.update(eye)
  const target = scene.getMeshByName('Ground ' + top + ':0:0')
  const size = cell * quads * 2 ** top
  const corner = { x: false, z: false }
  const clip = (a, b, c, d) => Array.from({ length: 6 }, () => new Plane(a, b, c, d))
  const move = (x, y, z) => {
    root.position.set(x, y, z)
    target.computeWorldMatrix(true)
  }
  move(-size / 2, -390, -size / 2)
  // The far positive corner is visible. The normalized 64-cell lattice
  // and its origin are entirely outside the same side plane.
  const right = clip(1, 0, 1, -size * 0.8)
  assert.ok(target.isInFrustum(right))
  assert.ok(reach(target, right, corner) > .2 && reach(target, right, corner) < .201)
  assert.deepEqual(corner, { x: true, z: true })
  move(-size * 1.2, -390, -size * 1.2)
  assert.ok(!target.isInFrustum(right))
  assert.equal(reach(target, right, corner), -1)
  move(0, 0, 0)
  const bottom = target.getBoundingInfo().terrainFloor
  assert.ok(bottom > target.getBoundingInfo().boundingBox.minimumWorld.y + 1000)
  move(0, 5 - bottom, 0)
  const below = clip(0, -1, 0, 0)
  assert.ok(!target.isInFrustum(below))
  assert.equal(reach(target, below, corner), -1)
  // A displaced shore vertex can move further from the eye. It must
  // remain a candidate even if the undisturbed surface misses this plane.
  const outward = clip(1, 0, 0, -size - 10)
  assert.ok(target.isInFrustum(outward))
})

test('a stationary translated parent keeps world bounds when a terrain morph finishes', (t) => {
  let now = 1000
  t.mock.method(performance, 'now', () => now)
  const { tiles, queue, answer, root, scene, eye } = replay(t, [], 'atlas')
  root.position.copyFrom(eye).scaleInPlace(-1)
  const seen = new Map()
  let replacements = 0
  for (let i = 0; i < 50; i++) {
    now += 40
    tiles.update(eye)
    scene.incrementRenderId()
    for (const n of tiles.handoff.shown.keys()) {
      n.mesh.computeWorldMatrix()
      const info = n.mesh.getBoundingInfo()
      if (seen.has(n) && seen.get(n) !== info) replacements++
      seen.set(n, info)
      const box = info.boundingBox
      assert.equal(box.minimumWorld.x, n.x * n.size + root.position.x)
      assert.equal(box.maximumWorld.z, (n.z + 1) * n.size + root.position.z)
    }
    if (!i) queue.filter(k => k.level === top).forEach(answer)
    if (i > 0 && i < 9) queue.slice().forEach(answer)
  }
  assert.ok(replacements >= 4)
})

test('a short opaque port launch gets the actual departure meshes before stalled replies', t => {
  let now=1000, delivered=0
  t.mock.method(performance, 'now', () => now)
  const survey={port:true,axis:Float64Array.of(-131072,131072),vertices:new Float32Array(16)}
  const {eye,root,tiles,queue,answer}=replay(t,[],'atlas',key=>decode(packed[0],key,()=>0),survey,()=>.002)
  const canvas={dataset:{launch:'preparing'}}
  t.mock.method(root.getScene().getEngine(),'getRenderingCanvas',()=>canvas)
  const gaze=new Vector3(-.039,-.994,-.102).normalize()
  const draw = v => {
    root.position.copyFrom(eye).scaleInPlace(-1)
    tiles.update(eye,v,gaze)
    assert.ok(tiles.stats.gpuBytes<=160*1024*1024)
  }
  eye.set(845,404,-2098)
  for(let i=0;i<105;i++){
    now+=16
    draw(Vector3.Zero())
    if(tiles.stats.lensReady&&!tiles.stats.departureMissing)break
    for(const key of queue.slice()){
      answer(key)
      delivered++
    }
  }
  assert.ok(tiles.stats.lensReady)
  assert.equal(tiles.stats.departureMissing,0)
  assert.ok(delivered <= 448, 'excessive 4 m departure work: '+delivered)
  delete canvas.dataset.launch
  // Supply no new packets over the launch. This crosses the line
  // between 512 m cells and then several different 1024 m families.
  for(let i=1;i<=28;i++){
    const dt=i*.1
    now+=100
    eye.set(845-310*dt,404+Math.max(0,dt-.75)*520,-2098-2020*dt)
    draw(new Vector3(-310,dt>.75?520:0,-2020))
    assert.ok(tiles.stats.metres<=(dt<=.75?4:8),JSON.stringify([dt,tiles.stats]))
  }
})

test('a cold C4 launch covers the first bank when the camera looks across the course', t => {
  let now = 1000, waited = false, delivered = 0
  t.mock.method(performance, 'now', () => now)
  const survey = {port:true,axis:Float64Array.of(-131072,131072),vertices:new Float32Array(16)}
  const {eye,root,tiles,queue,answer} = replay(t, [], 'atlas', key => decode(packed[0], key, () => 0), survey, () => .002)
  const canvas = {dataset:{launch:'preparing'}}
  t.mock.method(root.getScene().getEngine(), 'getRenderingCanvas', () => canvas)
  const gaze = new Vector3(.036414, -.991815, -.122381).normalize()
  const draw = speed => {
    root.position.copyFrom(eye).scaleInPlace(-1)
    tiles.update(eye, speed, gaze)
    assert.ok(tiles.stats.gpuBytes <= 160*1024*1024)
  }
  eye.set(-3562, 2009, 1039)
  for(let i = 0; i < 140; i++){
    now += 16
    draw(Vector3.Zero())
    if(tiles.stats.lensReady){
      if(!tiles.stats.departureMissing)break
      waited = true
    }
    // Vary how many answers land in a frame. Readiness must track real
    // mesh installation, including the final sibling of the last group.
    for(const key of queue.slice(0, i%2 ? 8 : 3)){
      answer(key)
      delivered++
    }
  }
  assert.ok(waited && tiles.stats.lensReady)
  assert.equal(tiles.stats.departureMissing, 0)
  // A lateral family visible across the valley must still be ready. The
  // rest of the all-direction ring can follow the departure corridor.
  const side = [...tiles.handoff.shown.keys()].find(n =>
    Math.floor(-1950 / n.size) === n.x && Math.floor(1088 / n.size) === n.z)
  assert.ok(side && side.level <= 1, 'coarse departure flank')
  assert.ok(delivered <= 424, 'reserved too much work for departure: '+delivered)
  delete canvas.dataset.launch
  let previous = 0
  // No packets after release. These are the eye and velocity through
  // the first bank with a 2,140 m/s airspeed. Two axes change sign or cell.
  for(const [ms,x,y,z,vx,vy,vz] of [
    [61,-3580,2009,910,-308,17,-2118], [498,-3722,2051,-13,-340,166,-2106],
    [910,-3869,2151,-877,-371,314,-2084], [1509,-4103,2398,-2113,-411,515,-2036],
    [2071,-4344,2738,-3240,-446,699,-1973], [2527,-4553,3087,-4126,-471,834,-1914],
    [2809,-4688,3335,-4660,-487,924,-1868],
  ]){
    now += ms-previous
    previous=ms
    eye.set(x,y,z)
    draw(new Vector3(vx,vy,vz))
    const s=tiles.stats
    assert.ok(s.covered && s.focused && s.metres <= (ms<=500?8:16), JSON.stringify([ms,delivered,s]))
  }
})

test('a lighting survey can move while the physical grid, shader slots and pending siblings stay live', t => {
  const axis=Float64Array.of(-20480, 0, 20480)
  const survey={axis,vertices:new Float32Array(36)}
  const {eye,root,tiles,scene,queue,answer,coverage,engine,requested}=replay(t,[],'mapped',sample,survey)
  let packets=0
  for(let i=0;i<100;i++){
    tiles.update(eye)
    if(tiles.movable && tiles.stats.lensReady && queue.length)break
    queue.slice().forEach(answer)
    packets++
  }
  assert.ok(packets<100 && tiles.movable && tiles.stats.lensReady && queue.length)
  coverage()
  const drawn=[...tiles.handoff.shown.keys()]
  assert.ok(drawn.every(t=>!t.mesh.isVerticesDataPresent('uv')))
  const oldHeights=drawn.map(t=>tiles.displayedHeight((t.x+.5)*t.size,(t.z+.5)*t.size))
  const before=tiles.stats
  const grids=drawn.map(t=>t.mesh.geometry)
  const material=new StandardMaterial('moved survey',scene)
  const parent=new TransformNode('translated region',scene)
  const original=root.getChildMeshes()[0].material
  const total=requested.length
  tiles.recenter(parent,material,{...survey,axis:axis.map(x=>x+896)},undefined)
  root.dispose()
  original.dispose()
  assert.equal(total,requested.length,'no replacement requests')
  assert.deepEqual(tiles.stats,before,'no change of coverage, pending work or allocated bytes')
  assert.ok(drawn.every((t,i)=>t.mesh.parent===parent && t.mesh.material===material && t.mesh.geometry===grids[i]))
  assert.deepEqual(drawn.map(t=>tiles.displayedHeight((t.x+.5)*t.size,(t.z+.5)*t.size)),oldHeights)
  coverage()
  const replies=queue.slice()
  for(const key of replies)answer(key)
  assert.ok(replies.every(key=>scene.getMeshByName('Ground '+id(key))?.parent===parent))
  tiles.update(eye)
  engine.onContextRestoredObservable.notifyObservers(engine)
  tiles.update(eye)
  assert.ok(tiles.stats.covered && tiles.stats.lensReady)
  coverage()
})

test('a climb never drops an entire sector when the outgoing 64 m parent is still in flight', t => {
  const survey={port:true,axis:Float64Array.of(-131072,131072),vertices:new Float32Array(16)}
  const {eye,root,tiles,queue,answer,coverage}=replay(t,[],'atlas',sample,survey,()=>.0015)
  const delayed='3:-2:-3'
  const draw=(altitude,climb=0)=>{
    eye.set(-7566,altitude,-11656)
    root.position.copyFrom(eye).scaleInPlace(-1)
    tiles.update(eye,new Vector3(-620,climb,-900))
    for(const key of queue.slice())if(id(key)!==delayed)answer(key)
  }
  for(let i=0;i<120;i++)draw(5200)
  const key=queue.find(k=>id(k)===delayed)
  assert.ok(key && tiles.stats.focused && tiles.stats.metres<=32)
  // The other three 64 m siblings must not disappear when this one
  // is missing. Hold the exact finer coverage until it can retire.
  for(let i=0;i<12;i++){
    draw(10805+i*90,1800)
    coverage()
    assert.ok(tiles.stats.focused && tiles.stats.lensReady,JSON.stringify(tiles.stats))
    assert.ok(tiles.stats.metres<=32)
  }
  answer(key)
  draw(11800)
  assert.ok(tiles.stats.focused)
  coverage()
})
