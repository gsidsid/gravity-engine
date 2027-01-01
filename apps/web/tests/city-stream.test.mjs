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
import { advance, finish } from '../src/sandbox/view/slices.ts'
import { bakeOrder } from '../src/sandbox/vessel/occlusion.ts'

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
const { trackFlight } = await import('../src/sandbox/renderer/motionDetail.ts')
const { exchangers } = await import('../src/sandbox/urban/exchangers.ts')
const { Workshop } = await import('../src/sandbox/urban/admiralty/workshop.ts')
const { drawSection } = await import('../src/sandbox/urban/admiralty/drawing.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { dimensions } = await import('../src/sandbox/urban/chart.ts')
const { roofStudy } = await import('../src/sandbox/urban/daylight/relief.ts')
const { drawStreet } = await import('../src/sandbox/view/streetModels.ts')
const { StreetQueue } = await import('../src/sandbox/view/streetQueue.ts')
const { bayCover, streetMotion } = await import('../src/sandbox/view/citySight.ts')
const { lining } = await import('../src/sandbox/dockworks/index.ts')
const { caisson } = await import('../src/sandbox/berths/caisson.ts')
const { finishes } = await import('../src/sandbox/berths/markings.ts')
const { flightStands } = await import('../src/sandbox/berths/operations.ts')
const { fall } = await import('../src/sandbox/land/curve.ts')
hooks.deregister()

function crews(t) {
  const previous = globalThis.Worker
  const jobs = [], threads = []
  const machine = { cores: 8, jobs, threads }
  t.mock.getter(navigator, 'hardwareConcurrency', () => machine.cores)
  globalThis.Worker = class {
    constructor(url) {
      assert(url.pathname.endsWith('/streetModels.worker.ts'))
      threads.push(this)
    }
    postMessage({ id, design }) {
      const { onmessage } = this
      jobs.push({ id, design, reply: part => onmessage({ data: { id, part } }) })
    }
    terminate() { this.closed = true }
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  return machine
}

test('street walls publish in order with identical roofs, lighting and material attributes', t => {
  const { jobs, threads } = crews(t)
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  const streets = new Streets(root, { material: new StandardMaterial('port metal', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  const catalogue = [16, 52, 82].map((family, i) => {
    const roof = roofStudy(family, 0, ...dimensions(family, 0))
    const design = { theme: 'ice', family, variant: 0, level: +(i === 0), roof }
    const reference = streets.part('ordinary ' + i, g => drawStreet(g, design))
    finish(streets.load(reference))
    const building = streets.part('shared ' + i, () => assert.fail('drawing prepared twice'))
    building.street = design
    return { reference, building }
  })
  const prepare = streets.prepare()
  let signals = 0
  const run = () => advance(prepare, Infinity, undefined, () => signals++)
  assert.equal(run(), false)
  assert.equal(threads.length, 1)
  const send = ({ design, reply }) => {
    const g = new Works()
    drawStreet(g, design)
    reply(structuredClone(finish(prepareWorks(g, false, true))))
  }
  send(jobs[1])
  assert.equal(signals, 0)
  assert.equal(run(), false)
  assert.equal(root.getChildMeshes().length, catalogue.length)
  send(jobs[0])
  assert.equal(signals, 1)
  assert.equal(root.getChildMeshes().length, catalogue.length)
  send(jobs[2])
  assert.equal(signals, 1)
  assert(run())
  assert(threads[0].closed)
  assert.deepEqual(root.getChildMeshes().slice(3).map(m => m.name), catalogue.map(x => x.building.mesh.name))
  for (const { reference, building } of catalogue) {
    assert.equal(building.mesh.isVisible, false)
    assert.deepEqual(Array.from(building.mesh.getIndices()), Array.from(reference.mesh.getIndices()))
    for (const kind of reference.mesh.getVerticesDataKinds()) {
      assert.deepEqual(building.mesh.getVerticesData(kind), reference.mesh.getVerticesData(kind))
    }
  }
})

test('street preparation bounds lookahead, leaves busy orders to ordinary bakers and survives teardown', t => {
  const machine = crews(t)
  const { jobs, threads } = machine
  const designs = Array.from({ length: 30 }, (_, family) => ({ family, level: 0 }))
  function start() {
    let result
    function* open() { result = new StreetQueue(designs) }
    assert(advance(open(), Infinity))
    t.after(() => result.dispose())
    return result
  }
  machine.cores = 4
  assert(!start().claim(designs[0]))
  machine.cores = 8
  assert(!new StreetQueue(designs).claim(designs[0]), 'synchronous callers never wait')
  assert.equal(threads.length, 0)
  const queue = start()
  assert(!start().claim(designs[0]), 'an overlapping district cannot start a second lane')
  assert.equal(threads.length, 1)
  assert(!queue.claim(designs[4]))
  for (const job of jobs) job.reply({ name: job.id })
  assert.equal(jobs.length, 8)
  assert(!jobs.some(job => job.id === 4))
  assert.deepEqual(finish(queue.take(designs[0])), { name: 0 })
  assert.equal(jobs.length, 9)
  const pending = jobs.at(-1)
  let result = 'pending'
  function* receive() { result = yield* queue.take(pending.design) }
  const work = receive()
  let signals = 0
  assert(!advance(work, Infinity, undefined, () => signals++))
  threads[0].onerror()
  assert(threads[0].closed)
  assert.equal(signals, 1)
  pending.reply({ name: 'stale' })
  assert.equal(signals, 1)
  assert(advance(work, Infinity))
  assert.equal(result, undefined)
  const next = start()
  assert(next.claim(designs[0]))
  const abandoned = next.take(designs[0])
  assert(!advance(abandoned, Infinity, undefined, () => signals++))
  abandoned.return()
  jobs[9].reply({ name: 'cancelled' })
  assert.equal(signals, 1)
  next.dispose()
  assert(threads[1].closed)
})

function wallPanels(theme, stand) {
  // Read the actual box dimensions and poses from both ship yards.
  const panels = []
  function collect(build, poses) {
    const works = new Works()
    const box = works.box.bind(works)
    works.box = (colour, [x, y, z], [w, h, l], cut) => {
      if (!cut && h >= 90 && Math.max(w, l) >= 120) {
        for (const [px, py, pz, turn] of poses) {
          const sign = turn === 2 ? -1 : 1
          const u = px - stand.x + sign * x, v = pz - stand.z + sign * z
          panels.push([[u-w/2, y+py-h/2, v-l/2], [u+w/2, y+py+h/2, v+l/2]])
        }
      }
      box(colour, [x, y, z], [w, h, l], cut)
    }
    build(works)
  }
  if (stand.capital) caisson({
    order(name, draw, ...poses) {
      if (name === 'engine halls' || name === 'end bearings') collect(draw, poses)
    },
    detail() {},
  }, '', stand.capital, finishes[theme])
  else collect(w => lining(w, finishes[theme]), [[stand.x, 0, stand.z]])
  assert.equal(panels.length, 4)
  return panels
}

function crosses([lo, hi], start, end) {
  let first = 0, last = 1
  for (let k = 0; k < 3; k++) {
    const a = (lo[k] - start[k]) / (end[k] - start[k])
    const b = (hi[k] - start[k]) / (end[k] - start[k])
    first = Math.max(first, Math.min(a, b))
    last = Math.min(last, Math.max(a, b))
  }
  return first < last
}

test('an installed bay hides only entire wards behind a single physical steel panel', () => {
  const level = 180
  for (const [theme, id] of [['ice', 'F1'], ['ice', 'F4'], ['badlands', 'C4']]) {
    const stand = flightStands(theme).find(s => s.id === id)
    const panels = wallPanels(theme, stand)
    const eye = { x: stand.x + 7, y: level + stand.deck + 19, z: stand.z - 12 }
    const covered = bayCover(theme, level, eye)
    assert(covered)
    assert(!covered(520, 0, 42, level, level + 24), 'local emitters')
    assert(!covered(0, -1200, 80, level, level + 2500), 'open sky')
    assert(!covered(0, 1400, 80, level - 1500, level), 'below the panel')
    assert(!bayCover(theme, level, { ...eye, y: level + 600 }))
    assert(!bayCover(theme, level, { ...eye, x: eye.x + 1310 }))
    let hidden = 0, clear = 0
    for (let t = 0; t < 128; t++) {
      const dx = Math.sin(t * Math.PI / 64) * 4700, dz = Math.cos(t * Math.PI / 64) * 4700
      const r = 80
      if (!covered(dx, dz, r, level, level + 211)) { clear++; continue }
      hidden++
      const rays = []
      for (const x of [-r, r]) for (const z of [-r, r]) for (const height of [0, 211]) {
        const end = [7 + dx + x, height - fall(Math.hypot(dx + x, dz + z)), -12 + dz + z]
        for (const a of [-streetMotion, streetMotion]) for (const b of [-streetMotion, streetMotion])
          for (const c of [-streetMotion, streetMotion])
            rays.push([[7 + a, eye.y - level + b, -12 + c], end])
      }
      assert(panels.some(panel => rays.every(([start, end]) => crosses(panel, start, end))), id + ' ray ' + t)
    }
    assert(hidden > 76 && clear > 0, id + ' keeps the seams open')
  }
  const upper = flightStands('ice').find(s => s.id === 'U1')
  assert(!bayCover('ice', level, { ...upper, y: level + upper.deck + 8 }))
})

test('angular reuse keeps approaching streets inside the original field-of-view guard', t => {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720 }), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  const camera = scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  camera.minZ = .16
  camera.maxZ = 52000
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  const eye = { x: 0, y: 0, z: 0 }
  for (const fov of [.4, .881, 1.35]) {
    camera.rotation.setAll(0)
    camera.maxZ = 52000
    camera.fov = fov
    assert(streets.begin(eye))
    const half = Math.atan(Math.tan(fov / 2) * 1280 / 720)
    // Rays on the next frame's outermost edge must already be available.
    for (const distance of [100, 1500, 47000]) for (const side of [-1, 1]) {
      const x = side * Math.sin(half + .047) * distance
      const z = Math.cos(half + .047) * distance
      assert(streets.visible(x, fall(distance), z, 0))
    }
    camera.rotation.y = .047
    assert.equal(streets.begin(eye), false)
    camera.rotation.y = .06
    assert(streets.begin(eye))
    camera.fov = fov + .002
    assert.equal(streets.begin(eye), false)
    camera.fov = fov + .14
    assert(streets.begin(eye))
    camera.maxZ = 9000
    assert(streets.begin(eye))
  }
})

test('a fast approach keeps the six metre guard and invalidates on bay and camera changes', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  scene.activeCamera = new FreeCamera('flight', Vector3.Zero(), scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  function begin(x, bay = false) {
    root.position.x = -x
    return streets.begin({ x, y: 0, z: 0 }, true, bay)
  }
  assert(begin(0))
  assert(begin(32))
  assert(begin(42), 'slowing after a fast pass')
  assert.equal(begin(47), false)
  assert(begin(47, true), 'entering a bay')
  assert.equal(begin(47, true), false)
  assert(begin(47), 'leaving a bay')
  scene.activeCamera = new FreeCamera('free', Vector3.Zero(), scene)
  assert(begin(47), 'different camera with identical projection')
})

test('overflight retains guarded blocks and respects a brake, a pan, a bay and restoration', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  const camera = scene.activeCamera = new FreeCamera('chase', Vector3.Zero(), scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  let time = 0
  function begin(x, dt = .03, bay = false) {
    root.position.x = -x
    time += dt
    return streets.begin({ x, y: 0, z: 0 }, true, bay, time)
  }
  assert(begin(0))
  assert(begin(15))
  // A point ahead of the next eye, outside the current frustum, must
  // already have survived both the sector test and instance rejection.
  assert(streets.visible(59, 0, 8, 0))
  streets.arrived = true
  assert.equal(begin(30), false, 'coalesces the completed upload')
  assert.equal(begin(59), false)
  assert(begin(65), 'outside the measured displacement')
  assert(begin(65), 'brake')
  assert(begin(80))
  camera.rotation.y += .1
  assert(begin(95), 'panning through the side plane')
  assert.equal(begin(110), false)
  engine.onContextRestoredObservable.notifyObservers(engine)
  assert(begin(125), 'no stale GPU bindings on restore')
  assert(begin(140, .03, true), 'bay occlusion')
  assert(begin(155, .03, true), 'six metres even in flight')
  assert(begin(170))
  assert(begin(196, .11), 'time budget expires before distance')
  assert(begin(211, -.03), 'rewind')
  assert(begin(226))
  assert(begin(241, .03, true))
  assert(begin(256))
  assert.equal(begin(271), false)
})

test('a fast low pass revisits the street while a clear high pass still reuses its guarded survey', t=>{
  for(const clearance of [90,3600]){
    const engine=new NullEngine(),scene=new Scene(engine)
    t.after(()=>{scene.dispose();engine.dispose()})
    const root=new TransformNode('city',scene)
    scene.activeCamera=new FreeCamera('pilot',Vector3.Zero(),scene)
    const streets=new Streets(root,{material:new StandardMaterial('street',scene)})
    const begin=time=>{
      const x=time*300
      root.position.x=-x
      trackFlight(scene,time,[300,0,0])
      return streets.begin({x,y:0,z:0},true,false,time,clearance)
    }
    assert(begin(0))
    assert(begin(.04))
    assert(!begin(.10))
    assert.equal(begin(.17),clearance===90)
  }
})

test('visible walls outrank bounded reservations and only visible completions invalidate a held view',t=>{
  const previous=globalThis.Worker,jobs=[]
  const engine=new NullEngine(),scene=new Scene(engine)
  const eye=new Vector3(0,22,24)
  scene.activeCamera=new FreeCamera('pilot',eye,scene)
  const root=new TransformNode('city',scene)
  const streets=new Streets(root,{material:new StandardMaterial('street',scene)})
  t.after(()=>{
    scene.dispose();engine.dispose()
    if(previous===undefined)delete globalThis.Worker
    else globalThis.Worker=previous
  })
  globalThis.Worker=class{
    postMessage(design){
      const send=this.onmessage
      jobs.push({design,reply:()=>{
        const g=new Works()
        drawStreet(g,design)
        send({data:finish(prepareWorks(g,false,true))})
      },fail:()=>this.onerror()})
    }
    terminate(){}
  }
  const walls=Array.from({length:9},(_,family)=>{
    const model=streets.part('wall '+family,()=>assert.fail('speculation must never draw on the display thread'),true)
    model.street={theme:'ice',family,level:1,variant:0,roof:roofStudy(family,0,...dimensions(family,0))}
    return model
  })
  const reserve=()=>{
    walls.forEach((model,i)=>{
      streets.reserve(model,i)
      streets.reserve(model,100-i)
    })
  }
  const job=family=>{
    for(let i=0;i<6&&!jobs.length;i++)streets.stream()
    assert.equal(jobs.length,1)
    const request=jobs.shift()
    assert.equal(request.design.family,family)
    return request
  }
  assert(streets.begin(eye))
  reserve()
  assert.equal(streets.request(walls[8],9000),false)
  streets.reserve(walls[8],0)
  streets.end()
  job(8).reply()
  streets.stream()
  assert(streets.begin(eye))
  assert(streets.request(walls[8],0))
  streets.stand(walls[8],0,0,0,1,0)
  reserve()
  streets.end()
  for(let i=0;i<6;i++){
    job(i).reply()
    streets.stream()
    assert.equal(streets.begin(eye),false)
    assert.equal(walls[i].mesh.isVisible,false)
    assert.equal(walls[8].mesh.isVisible,true)
  }
  streets.stream()
  assert.equal(jobs.length,0)
  assert(streets.begin({x:23,y:22,z:24}))
  reserve()
  streets.end()
  job(6).fail()
  streets.stream()
  assert.equal(walls[6].mesh,undefined)
})

test('a changing field of view uploads newly visible instances and reuses unchanged placements', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('capital', scene)
  scene.activeCamera = new FreeCamera('approach', Vector3.Zero(), scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  t.after(() => { scene.dispose(); engine.dispose() })
  const part = streets.part('street', g => g.box(0x476a51, [0, 0, 0], [1, 2, 1]))
  finish(streets.load(part))
  let x = 0
  const frame = (...visible) => {
    assert(streets.begin({ x: x += 10, y: 0, z: 0 }))
    for (const [position, scale = 1] of visible) streets.stand(part, position, 0, 0, 1, 0, scale)
    streets.end()
  }
  frame([12])
  const { mesh } = part
  // Observe bytes at the engine boundary. A partial update sends an
  // already-sliced view with no row count, while a full update passes
  // the entire array and an explicit active length.
  const uploaded = mesh._thinInstanceDataStorage.matrixData.slice()
  const target = mesh._thinInstanceDataStorage.matrixBuffer.getBuffer()
  const update = engine.updateDynamicVertexBuffer.bind(engine), writes = []
  t.mock.method(engine, 'updateDynamicVertexBuffer', (buffer, data, offset = 0, length = data.byteLength) => {
    if (buffer === target) {
      writes.push([offset, length])
      new Uint8Array(uploaded.buffer).set(new Uint8Array(data.buffer, data.byteOffset, length), offset)
    }
    update(buffer, data, offset, length)
  })
  frame([12], [16], [24])
  assert.equal(mesh.thinInstanceCount, 3)
  assert.deepEqual(writes, [[64, 128]])
  assert.equal(uploaded[12], 12)
  assert.equal(uploaded[28], 16)
  assert.equal(uploaded[44], 24)
  frame([12], [16], [24])
  frame([12])
  frame()
  assert.equal(mesh.isVisible, false)
  assert.equal(mesh.isEnabled(), false)
  assert.deepEqual(writes, [[64, 128]])
  frame([12, 3], [16], [8])
  assert(mesh.isEnabled() && mesh.isVisible)
  assert.deepEqual(writes, [[64, 128], [0, 192]])
  assert.equal(uploaded[0], 3)
  assert.equal(uploaded[44], 8)
  assert.equal(streets.begin({ x, y: 0, z: 0 }), false)
  assert.equal(streets.begin({ x, y: 0, z: 0 }, true), true)
  assert.equal(streets.begin({ x, y: 0, z: 0 }, false), true)
})

test('returning district heat outlets upload matching positions and valve phases in the same frame', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const root = new TransformNode('heating', scene)
  const streets = new Streets(root, { material: new StandardMaterial('port', scene) })
  const steam = exchangers(root, streets, 'ice')
  t.after(() => { steam.dispose(); scene.dispose(); engine.dispose() })
  const frame = (...outlets) => {
    steam.begin(Vector3.Zero())
    for (const x of outlets) steam.offer(x, 0, 5, 1)
    steam.publish()
  }
  frame(5)
  const mesh = root.getChildMeshes().find(m => m.name === 'City • district heat')
  assert.equal(mesh.thinInstanceCount, 1)
  const publish = mesh.thinInstanceBufferUpdated.bind(mesh), writes = []
  t.mock.method(mesh, 'thinInstanceBufferUpdated', kind => {
    writes.push([kind, mesh.thinInstanceCount])
    publish(kind)
  })
  frame()
  assert(!mesh.isEnabled())
  frame(5, 12, 19)
  assert(mesh.isEnabled())
  assert.deepEqual(writes, [['matrix', 3], ['duty', 3]])
  assert.equal(mesh._thinInstanceDataStorage.matrixData[44], 19)
  const phases = mesh._userThinInstanceBuffersStorage.data.duty
  const phase = phases[8]
  assert(phase > 0 && phases[4] !== phase)
  frame(19)
  assert.equal(phases[0], phase)
})

test('a near street waits for worker lighting and never exposes a partial model', t => {
  const previous = globalThis.Worker
  const jobs = []
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const material = new StandardMaterial('terminal shell', scene)
  const eye = new Vector3(1, 20, 12)
  scene.activeCamera = new FreeCamera('approach', eye, scene)
  const root = new TransformNode('street', scene)
  const streets = new Streets(root, { material })
  t.after(() => {
    scene.dispose()
    engine.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  globalThis.Worker = class {
    postMessage(q) {
      jobs.push(() => {
        const { light, sky } = bakeOrder(q)
        this.onmessage({ data: { id: q.id, sky, light } })
      })
    }
    terminate() {}
  }

  let stages = 0
  function* floor(g) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 35; i++) {
        g.heatedFloor(() => g.box(0x476a51, [i, 1, row], [.9, .1, .9]))
      }
      stages++
      yield
    }
  }

  const expected = streets.part('ordinary upload', floor)
  finish(streets.load(expected))
  assert.equal(jobs.length, 0)
  stages = 0
  const near = streets.part('close terminal', floor, true)
  assert.ok(streets.begin(eye))
  assert.equal(streets.request(near, 10), false)
  streets.end()

  // Advance a deterministic clock beyond budget at every interruption.
  let now = 0
  t.mock.method(performance, 'now', () => ++now)
  streets.stream()
  assert.equal(stages, 1)
  for (let i = 0; i < 12; i++) streets.stream()
  assert.equal(stages, 4)
  assert.equal(jobs.length, 1)
  assert.equal(near.mesh, undefined)
  assert.equal(root.getChildMeshes().length, 1)
  jobs.shift()()
  for (let i = 0; i < 12; i++) streets.stream()
  assert.ok(near.mesh)
  assert.equal(near.mesh.isVisible, false)
  assert.equal(near.mesh.parent, root)
  // The worker narrows small index buffers for transfer. Check precision
  // and every submitted index against the ordinary JavaScript mesh.
  assert.ok(near.mesh.getIndices() instanceof Uint16Array)
  assert.deepEqual(Array.from(near.mesh.getIndices()), Array.from(expected.mesh.getIndices()))
  for (const kind of expected.mesh.getVerticesDataKinds()) {
    assert.deepEqual(near.mesh.getVerticesData(kind), expected.mesh.getVerticesData(kind))
  }
  assert.ok(streets.begin(eye))
  assert.equal(streets.request(near, 10), true)
  streets.stand(near, 1, 0, 1, 1, 0)
  streets.end()
  assert.equal(near.mesh.isVisible, true)
  assert.equal(near.mesh.thinInstanceCount, 1)
})

test('late terminal replies cannot replace another drawing, and a failed worker keeps the authored fallback', t => {
  const previous = globalThis.Worker
  const pending = []
  globalThis.Worker = class {
    postMessage(order) {
      const complete = this.onmessage
      pending.push({ order, worker: this, complete })
    }
    terminate() { this.closed = true }
  }
  const factory = new Workshop()
  t.after(() => {
    factory.dispose()
    if (previous === undefined) delete globalThis.Worker
    else globalThis.Worker = previous
  })
  const job = { section: 'spine', level: 1, theme: 'ice', rise: 112 }
  const cancelled = factory.build({ ...job, section: 'apron' })
  assert.equal(advance(cancelled, 10), false)
  cancelled.return()
  assert.equal(pending[0].worker.closed, true)
  let result
  function* receive() { result = yield* factory.build(job) }
  const current = receive()
  assert.equal(advance(current, 10), false)
  pending[0].complete({ data: 'old' })
  assert.equal(advance(current, 10), false)
  const direct = transferable => {
    const g = new Works()
    finish(drawSection(g, job))
    return finish(prepareWorks(g, false, transferable))
  }
  const expected = direct(false)
  const prepared = direct(true)
  assert.ok(ArrayBuffer.isView(prepared.data.indices))
  pending[1].complete({ data: structuredClone(prepared) })
  assert.equal(advance(current, 10), true)
  result.data.indices = Array.from(result.data.indices)
  assert.deepEqual(result, expected)

  const failed = receive()
  assert.equal(advance(failed, 10), false)
  pending[2].worker.onerror()
  assert.equal(advance(failed, 10), true)
  assert.equal(result, undefined)
  assert.equal(pending[2].worker.closed, true)
  assert.equal(advance(receive(), 10), true)
  assert.equal(pending.length, 3)
})
