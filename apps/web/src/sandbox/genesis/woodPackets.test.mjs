import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { WoodPackets, woodPool } from './woodPackets.ts'
import { pack } from './far.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods } = await import('./woods.ts')
hooks.deregister()

const world = 4101
const tree = { species: 8, x: 16, z: 200, height: 14, seed: .4 }
const send = {
  postMessage(data, transfer) {
    this.count = transfer.length
    this.reply = structuredClone(data, { transfer })
  },
}
const prior = globalThis.self
try {
  globalThis.self = send
  await import('./far.worker.ts')
} finally {
  if (prior === undefined) delete globalThis.self
  else globalThis.self = prior
}
function bake(request) {
  send.reply = undefined
  send.onmessage({ data: { measured: true, ...request } })
  return send.reply
}

test('worker returns every shader-readable word and transfers no cached packet', () => {
  const trees = [1, 8, 15, 19, 3, 8].map((species, id) => ({ id, tree: { ...tree, species }, cached: id === 1 }))
  const reply = bake({ world, trees })
  assert.deepEqual(reply.ids, trees.map(t => t.id))
  assert.equal(send.count, 2 * (trees.length - 1))
  for (const [i, g] of reply.grown.entries()) {
    if (i === 1) { assert.equal(g, null); continue }
    const ref = pack(trees[i].tree, world)
    assert.equal(g.table.buffer.byteLength, 16 * ref.count)
    assert.deepEqual(g, { ...ref, table: ref.table.slice(0, 4 * ref.count) })
  }
  assert.deepEqual(bake({ world, trees: [trees[1]] }).grown, [null])
  assert.equal(send.count, 0)
})

test('separate surveys share limits, never addresses, and pinned values survive eviction', () => {
  assert.deepEqual([1,2,4,8,undefined].map(n => woodPool(n).budget >> 20), [0,2,4,16,16])
  const value = pack(tree, world), bytes = value.body.byteLength + value.table.byteLength
  const pool = { ...woodPool(), budget: 2 * bytes }
  const a = new WoodPackets(pool), b = new WoodPackets(pool)
  a.put(1, tree, value)
  assert.equal(b.get(1, tree), undefined)
  for (const field of Object.keys(tree))
    assert.equal(a.get(1, { ...tree, [field]: tree[field] + .01 }), undefined)
  const pinned = a.get(1, { ...tree })
  assert.equal(pinned, value)
  b.put(1, tree, value)
  a.put(2, tree, value)
  assert.equal(a.get(1, tree), undefined)
  assert.equal(pinned.table[3], value.count)
  assert.equal(a.bytes, bytes)
  assert.equal(pool.used, 2 * bytes)
  b.put(1, tree, value)
  b.put(3, tree, value)
  assert.equal(a.bytes, 0)
  b.clear()
  assert.equal(pool.used, 0)
  assert.equal(pool.count, 0)
  assert.equal(pool.latest, undefined)
  assert.equal(pool.oldest, undefined)
  pool.limit = 1
  a.put(1, tree, value)
  b.put(1, tree, value)
  assert.equal(a.bytes, 0)
  assert.equal(pool.count, 1)
  const small = new WoodPackets(woodPool(1))
  small.put(0, tree, value)
  assert.equal(small.get(0, tree), undefined)
})

function chart(t, dense=false) {
  const engine = new NullEngine(), scene = new Scene(engine)
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) => engine.createRawTexture(data, w, h, ...options)
  const original = globalThis.Worker, jobs = new Map(), pending = [], uploads = [], goals = []
  globalThis.Worker = class {
    constructor(url) { jobs.set(url.pathname.split('/').at(-1), this) }
    postMessage(q) {
      if (q.survey) goals.push(q.survey.limbs)
      if (this === jobs.get('far.worker.ts') && q.trees.length) pending.push(q)
    }
    terminate() {}
  }
  // Use the asynchronous branch survey path with deterministic selections.
  const trees = new Float32Array(4097 * 8)
  for (let i = 0; i <= 100; i++) trees.set([i, 0, 200, 14, 0, 0, .4, 8], i * 8)
  if (dense) for (let i = 0; i < 2050; i++)
    trees.set([i === 0 ? 60 : i === 2047 ? 61 : -1100-i, 0, 60, 14, 0, 0, .4, 0], i * 8)
  const mat = { setTexture(name, tex) { tex.getInternalTexture().label = name; return this } }
  const stands = [{x: 0, z: 192, yMin: 0, yMax: 16, trees}]
  const view = woods(scene, stands, new Mesh('Trees', scene), mat, () => mat, world)
  engine.updateTextureData = (tex, data, x, y, width, height) => {
    if (tex.label === 'limbs' || tex.label === 'bodies') uploads.push({ kind: tex.label, data: data.slice(), x, y, width, height })
  }
  t.after(() => {
    view.dispose()
    delete scene.activeCamera
    scene.dispose()
    engine.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const order = jobs.get('order.worker.ts'), worker = jobs.get('far.worker.ts')
  let x = -60
  function select(ids, branches, z) {
    view.update(z === undefined ? x += 60 : 0, 0, z ?? 0, { x: 0, y: 0, z: 1 }, .8)
    order.onmessage({ data: { ids: Uint32Array.from(ids), candidates: ids.length, branches } })
    order.onmessage({ data: new Float32Array() })
  }
  function next() { worker.onmessage({ data: bake(pending.shift()) }) }
  return { select, next, uploads, pending, trees, stats: view.stats, engine, view, stands, scene, mat, goals, worker }
}

function flight(t) {
  const f = chart(t)
  const lens = Matrix.PerspectiveFovLH(.82, 16 / 9, .1, 10000)
  const local = {x: 0, y: 20, z: -52}
  const camera = {mode: 0, globalPosition: local, getViewMatrix() {}, getProjectionMatrix() {},
    getTransformationMatrix: () => lens}
  Object.defineProperty(f.scene, 'activeCamera', {configurable: true, get: () => camera})
  return {...f, local}
}

test('forward flight installs only exact, resident, projected limbs without worker acknowledgements', t => {
  const f = flight(t)
  f.select([0, 1, 2, 100], 0, 100)
  f.next()
  f.uploads.length = 0
  const before = f.stats.packetBytes
  f.trees[14] = .875 // tree 1 changed identity since its body arrived
  f.select([0, 1, 100, 3, 2], 4, 120)
  assert.equal(f.stats.direct, 1)
  assert.deepEqual(f.uploads.map(u => u.kind), ['limbs'])
  const ref = pack({...tree, x: 0, seed: f.trees[6]}, world)
  assert.deepEqual(f.uploads[0].data, ref.table.slice(0, 4 * ref.count))
  assert.equal(f.stats.packetBytes, before)
  assert.equal(f.stats.grown, 4)
  // Changed tree, off-axis hit, cold request. Tree 2 is body-only.
  assert.deepEqual(f.pending[0].trees.map(r => [r.id, !!r.cached]), [[1,false],[100,true],[3,false]])
  f.select([0, 1, 100, 3, 2], 4, 140)
  assert.equal(f.pending.length, 1)
  assert.equal(f.stats.direct, 1)
  assert.equal(f.stats.branches, 1)
  f.next()
  assert.equal(f.stats.waiting, 0)
  assert.equal(f.stats.reused, 1)
})

test('a dolly or an outstanding job never becomes an immediate promotion', t => {
  const f = flight(t)
  f.select([0, 1], 0, 100)
  f.next()
  f.local.z += 3
  f.select([0], 1, 120)
  assert.equal(f.pending.length, 1)
  assert.equal(f.stats.direct, 0)
  f.select([0, 1], 2, 140)
  assert.equal(f.stats.direct, 1)
  assert.deepEqual(f.pending[0].trees.map(r => r.id), [0])
  f.next()
  assert.equal(f.stats.atlasSlots, 4)
  assert.equal(f.stats.waiting, 0)
})

test('a burst promotes at most eight strips and preserves the pending and overflow limits', t => {
  const f = flight(t)
  const ids = Array.from({length: 245}, (_, i) => i)
  for (const i of ids) f.trees.set([i / 16, 0, 200, 14, 0, 0, .4, 8], i * 8)
  f.select(ids, 0, 100)
  while (f.pending.length) f.next()
  f.uploads.length = 0
  f.select(ids, ids.length, 120)
  assert.equal(f.stats.direct, 192)
  assert.equal(f.stats.waiting, 48)
  assert.deepEqual(f.pending.map(q => q.trees.length), [24, 24])
  assert.equal(f.pending[0].trees[0].id, 192)
  while (f.pending.length) f.next()
  assert.equal(f.stats.reused, ids.length - 192)
  assert.equal(f.stats.waiting, 0)
  assert.ok(f.uploads.every(u => u.kind === 'limbs'))
  assert.equal(f.uploads.reduce((n, u) => n + u.height, 0), ids.length)
})

// Only slots, not the tree generator, are under test. Reuse one immutable
// limb packet for the synthetic stand. The shader roots are still per tree.
function fullChart(t) {
  const f = chart(t, true)
  const sample = pack({...tree,species:0},world)
  function fill(first, count) {
    f.select(Array.from({length:count},(_,i)=>i+first),count)
    while (f.pending.length) {
      const {trees} = f.pending.shift()
      f.worker.onmessage({data:{ids:trees.map(x=>x.id),grown:trees.map(()=>sample),ms:0}})
    }
    assert.equal(f.stats.waiting,0)
  }
  assert.deepEqual(f.goals,[1488])
  assert.equal(f.stats.limbRoom,2048)
  fill(0,1488)
  fill(1488,560)
  assert.equal(f.stats.branches,1)
  const end = f.uploads.filter(r=>r.kind==='limbs').at(-1)
  assert.equal(end.y+end.height,2048)
  f.uploads.length=0
  return {...f,fill}
}

test('plant count alone never expands a sparse branch atlas',t=>{
  const f=chart(t)
  assert.deepEqual(f.goals,[1488])
  assert.equal(f.stats.limbRoom,1536)
})

test('recently drawn limbs survive a burst, still yield to selection and age out',t=>{
  const f=fullChart(t)
  // Tree 0 was shown, 1 was speculative, both have the same survey age.
  f.fill(2048,1)
  assert.equal(f.stats.branches,2)
  assert.equal(f.uploads.find(r=>r.kind==='limbs').y,1)
  f.view.hide([0])
  for(let i=0;i<6;i++)f.select([],0)
  f.uploads.length=0
  f.fill(2049,1)
  assert.equal(f.uploads.find(r=>r.kind==='limbs').y,0)
})

test('all hidden alternatives can be protected without stalling an admission',t=>{
  const f=fullChart(t)
  // Protect the other 1487 older slots. The more recent 560 slots are
  // still evictable, but an earlier protected slot must never be chosen.
  f.select([...Array.from({length:1487},(_,i)=>i+1),2048],1488)
  assert.deepEqual(f.pending[0].trees.map(x=>x.id),[2048])
  f.next()
  assert.equal(f.uploads.find(r=>r.kind==='limbs').y,1488)
  assert.equal(f.stats.waiting,0)
})

test('handoff to a sparse chart keeps the final live row and old texture stride',t=>{
  const f=fullChart(t)
  const next=[{...f.stands[0],trees:f.trees.slice(2047*8,2048*8)}]
  const replacement=woods(f.scene,next,new Mesh('Next',f.scene),f.mat,()=>f.mat,
    world,undefined,undefined,f.stands)
  try {
    f.view.dispose()
    assert.equal(replacement.stats.limbRoom,2048)
    assert.equal(replacement.stats.branches,1)
    assert.equal(replacement.stats.bodies,1)
    assert.deepEqual(f.uploads,[])
    assert.equal(f.pending.length,0)
  } finally { replacement.dispose() }
})

test('a burst after launch reaches both atlases before any new links are published', t => {
  const f = chart(t), order = [], {engine} = f
  const state = {state:'loading'}
  engine.getRenderingCanvas = () => ({dataset: state})
  const original = engine.updateTextureData
  engine.updateTextureData = (tex, ...args) => {
    order.push(tex.label)
    original(tex, ...args)
  }
  f.select([0],1)
  f.next()
  assert.ok(f.uploads.length > 0)
  const count = f.stats.atlasTransfers
  assert.equal(count,f.stats.atlasWrites)
  state.state = 'ready'
  Object.defineProperty(engine,'webGLVersion',{value:2})
  let texture, bound
  engine._gl = {
    PIXEL_UNPACK_BUFFER: 1, TEXTURE_2D: 2,
    createBuffer: () => ({}), deleteBuffer() {},
    bindBuffer: (_, b) => { bound = b },
    bufferData() { assert.ok(bound); order.push('transfer') },
    texSubImage2D() { assert.ok(bound); order.push(texture.label) },
  }
  engine._bindTextureDirectly = (_, t) => { texture = t }
  engine._unpackFlipY = () => {}
  f.select(Array.from({length:60},(_,i)=>i+1),60)
  order.length = 0
  f.next()
  f.next()
  assert.deepEqual(order,[])
  f.select([1,2],2)
  assert.equal(f.stats.atlasTransfers,count+1)
  assert.equal(order[0],'transfer')
  const last = Math.max(order.lastIndexOf('bodies'),order.lastIndexOf('limbs'))
  assert.ok(order.includes('bodies') && order.includes('limbs'))
  assert.ok(order.indexOf('roots')>last && order.indexOf('plots')>last)
  assert.equal(bound,null)
  assert.equal(texture,null)
})

test('promotion is asynchronous, uploads only its missing live limb prefix and mixes with new trees', t => {
  const f = chart(t)
  f.select([0], 0)
  const first = f.pending[0].trees[0]
  f.next()
  const ref = pack(first.tree, world)
  assert.deepEqual(f.uploads.map(r => r.kind), ['bodies'])
  f.select([0, 1], 2)
  assert.deepEqual(f.pending[0].trees.map(e => !!e.cached), [true, false])
  const second = pack(f.pending[0].trees[1].tree, world)
  assert.equal(f.uploads.length, 1)
  f.next()
  assert.equal(f.stats.reused, 1)
  assert.deepEqual(f.uploads.filter(r => r.kind === 'bodies').map(r => [r.x, r.y, r.width]), [[0,0,18],[18,0,18]])
  const rows = f.uploads.filter(r => r.kind === 'limbs').flatMap(r =>
    Array.from({length: r.height}, (_, i) => ({ slot: r.y + i, data: r.data.slice(i * r.width * 4, (i + 1) * r.width * 4) })))
  assert.deepEqual(rows.map(r => r.slot), [0, 1])
  for (const [index, packet] of [ref, second].entries()) {
    assert.deepEqual(rows[index].data.slice(0, 4 * packet.count), packet.table.slice(0, 4 * packet.count))
    assert.ok(!rows[index].data.slice(4 * packet.count).some(Boolean))
  }
  assert.equal(f.stats.atlasSlots, 4)
  assert.equal(f.stats.atlasWrites, f.uploads.length)
  f.select([0, 1], 2)
  assert.equal(f.pending.length, 0)
})

test('a turn supersedes cached work and protects the new requests from a stale batch', t => {
  const f = chart(t), ids = Array.from({length: 90}, (_, i) => i)
  f.select(ids, 0)
  while (f.pending.length) f.next()
  f.uploads.length = 0
  f.select(ids, 90)
  assert.equal(f.pending.length, 2)
  assert.ok(f.pending.every(q => q.trees.length === 24 && q.trees.every(r => r.cached)))
  f.select([100], 1)
  f.next()
  assert.deepEqual(f.pending[1].trees.map(r => r.id), [100])
  while (f.pending.length) f.next()
  assert.deepEqual(f.uploads.map(r => r.kind), ['bodies', 'limbs'])
  assert.equal(f.stats.reused, 48)
})

test('an altered seed while in flight gets a new request before any upload', t => {
  const f = chart(t)
  f.select([1], 1)
  f.trees[14] = .875
  f.next()
  assert.equal(f.uploads.length, 0)
  assert.equal(f.pending[0].trees[0].tree.seed, .875)
  f.next()
  assert.equal(f.stats.waiting, 0)
  assert.equal(f.uploads.length, 2)
})
