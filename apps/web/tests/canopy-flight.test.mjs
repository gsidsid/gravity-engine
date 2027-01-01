import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { firstHabits, habits, levels, most, pack } from '../src/sandbox/genesis/far.ts'
import { crowns } from '../src/sandbox/genesis/crowns.wgsl.ts'
import { limbs } from '../src/sandbox/genesis/limbs.wgsl.ts'
import { across } from '../src/sandbox/genesis/farview.ts'
import { natives } from '../src/sandbox/genesis/natives.ts'
import { plantFrames, shrubReach } from '../src/sandbox/genesis/kinds.ts'
import { adopt, look, seen } from '../src/sandbox/view/detail.ts'
import { depth, side } from '../src/sandbox/genesis/sprigs.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { woods } = await import('./canopy-fixture.mjs')
const { woods: assemble, growingWoods, limbRoom } = await import('../src/sandbox/genesis/woods.ts')
const { rootWindFits, prepareRootWind, rootWind } = await import('../src/sandbox/genesis/rootWind.ts')
const { canopyLayers, canopyName, crownMaterial } = await import('../src/sandbox/genesis/crownMaterial.ts')
const { grove } = await import('../src/sandbox/genesis/grove.ts')
// A separate visit for the shared sheet. The other tests deliberately
// keep their drawing worker pending to exercise asynchronous arrivals.
const { draw, sprigmap, sprigCover } = await import('../src/sandbox/genesis/sprigmap.ts?visit')
hooks.deregister()

const world = 4101
const palm = natives.findIndex((s) => s.id === 'palm')
const record = (x) => [x, 0, 0, 12, 0, 0, 0.42, palm]

test('shared tree motion fits the WebGPU minimum and keeps the ordinary shader on restricted adapters', async () => {
  const limits = {
    maxComputeWorkgroupsPerDimension: 65535, maxComputeWorkgroupSizeX: 256, maxComputeInvocationsPerWorkgroup: 256,
    maxStorageBuffersPerShaderStage: 8, maxSampledTexturesPerShaderStage: 16, maxBindingsPerBindGroup: 1000,
    maxStorageBufferBindingSize: 128 << 20, maxBufferSize: 256 << 20, maxUniformBufferBindingSize: 65536,
  }
  assert.ok(rootWindFits(limits, limbRoom))
  for (const restriction of [
    { maxStorageBuffersInVertexStage: 0 }, { maxStorageBuffersPerShaderStage: 0 },
    { maxStorageBufferBindingSize: 32 * limbRoom - 1 }, { maxBufferSize: 32 * limbRoom - 1 },
    { maxComputeWorkgroupsPerDimension: 23 }, { maxComputeInvocationsPerWorkgroup: 32 },
    { maxSampledTexturesPerShaderStage: 2 }, { maxUniformBufferBindingSize: 256 },
  ]) {
    const engine = { _device: { limits: { ...limits, ...restriction } } }
    assert.equal(rootWindFits(engine._device.limits, limbRoom), false)
    assert.equal(prepareRootWind(engine, limbRoom), undefined)
    assert.equal(rootWind(engine, { getSize: () => ({ width: limbRoom }) }), undefined)
  }
  // A stand that finishes growing before the optional kernel finishes
  // compiling must not begin a frame reading an uninitialized table.
  const cold = { _device: { limits, createShaderModule() {}, async createComputePipelineAsync() { return {} } } }
  const ready = prepareRootWind(cold, limbRoom)
  assert.equal(rootWind(cold, { getSize: () => ({ width: limbRoom }) }), undefined)
  await ready
  assert.equal(prepareRootWind(cold, limbRoom), ready)
})

test('standing trees have crowns before the worker measures the site', () => {
  const quick = firstHabits(), measured = habits(world)
  assert.equal(quick.length, measured.length)
  let width = 0, mass = 0, missingWidth = 0, missingMass = 0
  natives.forEach(({ tree, id }, i) => {
    let volume = 0
    for (let h = 0; h < levels; h++) {
      const k = (h * natives.length + i) * 4
      volume += quick[k] * quick[k + 2]
      width += Math.abs(quick[k] - measured[k])
      mass += Math.abs(quick[k + 2] - measured[k + 2])
      missingWidth += measured[k]
      missingMass += measured[k + 2]
    }
    assert.equal(volume > 0, tree, id)
  })
  assert.ok(width < missingWidth / 2)
  assert.ok(mass < missingMass / 3)
})

test('each shader yields pixels only to a live replacement and keeps the outer forest fade', () => {
  const branches = limbs.vertexSource.replace(/\s/g, '')
  const vertex = crowns.vertexSource.replace(/\s/g, ''), fragment = crowns.fragmentSource.replace(/\s/g, '')
  assert.ok(vertex.includes('height=origin.w*(1.-smoothstep(2900.,3860.,d))'))
  for (const shader of [vertex, branches]) {
    assert.ok(shader.includes('branchShare(tall,open,d,cone)'))
    assert.ok(shader.includes('select(92./118.,250./330.,open)'))
    assert.ok(shader.includes('individual(d)'))
  }
  assert.ok(vertex.includes('if(passed>=1.){return;}'))
  assert.ok(vertex.includes('vec4f(full,f32(i),passed,'))
  assert.ok(fragment.includes('branchGrain(grain,form.z,form.w,select(plane.z,0.,own.y>1.5))<form.z'))
  assert.ok(branches.includes('letslot=plot&32767;'))
  assert.ok(branches.includes('select(0.,individual(d),plot>=32768)'))
  assert.ok(branches.includes('turns*=1.-uniforms.sprigCover;'))
  assert.ok(branches.includes('turns.y*=branchArrival(form.z,d);'))
  assert.ok(vertex.includes('arrival=branchArrival(first,d);'))
  assert.ok(branches.includes('if(blade.profile.y==0.){return;}'))
  assert.ok(vertex.includes('individual(d),plot.y>1.5)*select(1.-uniforms.sprigCover,1.,open)*arrival'))
})

function chart(t) {
  const engine = new NullEngine(), scene = new Scene(engine)
  // NullEngine has ordinary textures but lacks array storage.
  // Keep the real map, dimensions and worker while emulating array storage.
  engine.createRawTexture2DArray = (data, w, h, layers, ...options) => {
    const texture = engine.createRawTexture(data, w, h, ...options)
    texture.is2DArray = true
    texture.baseDepth = texture.depth = layers
    return texture
  }
  const mesh = new Mesh('Canopy', scene)
  const texture = new Map()
  const material = {
    setTexture(name, value) {
      texture.set(name, value)
      return this
    },
  }
  t.after(() => {
    scene.dispose()
    engine.dispose()
  })
  return { engine, scene, mesh, material, texture }
}

test('moving crowns stay complete until their sheet uploads, then share ten frames with live leaves', async (t) => {
  const { scene } = chart(t)
  const workers = [], original = globalThis.Worker
  globalThis.Worker = class {
    constructor() { workers.push(this) }
    postMessage() {}
    terminate() { this.ended = true }
  }
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  let frame = 17
  scene.getFrameId = () => frame
  const failed = sprigmap(scene)
  const first = draw()
  workers[0].onerror()
  await first
  assert.equal(workers[0].ended, true)
  assert.equal(sprigCover(scene), 1)
  failed.dispose()
  const retry = draw()
  const old = sprigmap(scene)
  old.update = () => assert.fail('late sheet reached a disposed map')
  old.dispose()
  const current = sprigmap(scene)
  assert.equal(current, sprigmap(scene))
  assert.equal(workers.length, 2)
  let uploads = 0
  current.update = () => { uploads++ }
  frame += 27
  assert.equal(sprigCover(scene), 1)
  workers[1].onmessage({ data: new Uint8Array(depth * side * side * 4) })
  await retry
  assert.equal(uploads, 1)
  assert.equal(workers[1].ended, true)
  let left = sprigCover(scene)
  assert.equal(left, 1)
  for (let i = 1; i <= plantFrames; i++) {
    frame++
    const next = sprigCover(scene)
    assert.ok(next < left && left - next < 0.15)
    assert.equal(next, sprigCover(scene))
    left = next
  }
  assert.equal(left, 0)
  assert.equal(uploads, 1)
})

test('camera cuts update crowns immediately and branch residency exchanges only live records', (t) => {
  const { engine, scene, mesh, material, texture } = chart(t)
  const workers = new Map()
  const original = globalThis.Worker
  globalThis.Worker = class {
    sent = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(request) { this.sent.push(request) }
    terminate() {}
  }
  const stand = (x, xs) => ({ x, z: 0, yMin: 0, yMax: 12, trees: Float32Array.from(xs.flatMap(record)) })
  const trees = woods(scene, [stand(0, [16]), stand(1200, [1200]), stand(-1200, [-1200, -1210])], mesh, material, () => material, world)
  t.after(() => {
    trees.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const cards = [], streams = []
  // Both lists now have four-byte instance strides. Identify the card stream
  // by its actual binding so branch plot IDs remain independently checked.
  const picks = mesh.getVertexBuffer('pick').getBuffer()
  engine.updateDynamicVertexBuffer = (buffer, data) => (buffer === picks ? cards : streams).push([...data])
  let roots = 0, plots = 0
  const flags = new Uint16Array(across * 2)
  engine.updateTextureData = (tex, data, x, y) => {
    if (tex === texture.get('plots').getInternalTexture()) {
      flags.set(data, (y * across + x) * 2)
      plots += data.byteLength
    }
    if (tex === texture.get('roots').getInternalTexture()) roots += data.byteLength
  }
  assert.ok(!workers.has('order.worker.ts'))
  const prepare = workers.get('far.worker.ts')
  const sprigs = texture.get('sprigs').getInternalTexture()
  assert.ok(sprigs.is2DArray)
  assert.deepEqual([sprigs.width, sprigs.height, sprigs.depth], [side, side, depth])
  assert.deepEqual(workers.get('sprigs.worker.ts').sent, [0])
  const face = (x) => trees.update(0, 6, 0, { x, y: 0, z: 0 }, 0.8)

  assert.equal(mesh.forcedInstanceCount, 1)
  face(1)
  face(-1)
  assert.deepEqual(cards, [[0, 1], [0, 2, 3]])
  face(1)
  assert.deepEqual(cards.at(-1), [0, 1])
  assert.equal(flags[1], 0, 'the nearby palm uses its card until another form is actually shown')
  trees.close([0])
  face(1)
  assert.equal(flags[1], 2, 'a grown tree can arrive before the branch worker')
  trees.close([])
  face(1)
  assert.equal(flags[1], 0)

  const [{ id, tree }] = prepare.sent.find((r) => r.trees.length).trees
  const g = pack(tree, world)
  prepare.onmessage({ data: { ids: [id], grown: [g], ms: 0 } })
  face(1)
  assert.equal(flags[1], 1)
  assert.equal(roots, 3 * 4 * Float32Array.BYTES_PER_ELEMENT)
  assert.equal(plots, 12)
  assert.deepEqual(streams.at(-1), [0])
  const count = g.table[3] & 65535
  assert.ok(count > 1 && count < most)
  assert.equal(trees.stats.triangles, 8 + 6 * (count - 1))
  const drawn = trees.meshes.filter(m => m.isEnabled())
  assert.equal(drawn.length, 1)
  assert.equal(drawn[0].subMeshes[0].indexCount, trees.stats.triangles * 3)
  const corners = drawn[0].getVerticesData('corner')
  const cross = Array.from(corners.slice(6 * 16, 7 * 16))
  assert.deepEqual(cross.filter((_, i) => i % 4 === 2), [0, 0.5, 1, 0.5])
  assert.deepEqual(cross.filter((_, i) => i % 4 === 3), [0, 1, 0, -1])
  const before = streams.length
  face(1)
  assert.equal(streams.length, before, 'a still view reuses its submitted prefix')
  trees.close([0])
  face(1)
  assert.equal(flags[1], 2)
  assert.equal(trees.stats.branches, 0)
  trees.update(-25, 6, 0, { x: 1, y: 0, z: 0 }, 0.8)
  assert.equal(flags[1], 1)
  assert.deepEqual(streams.at(-1), [32768], 'both forms share pixels in the 38–47 m transition')
  trees.close([])
  trees.update(-25, 6, 0, { x: 1, y: 0, z: 0 }, 0.8)
  assert.deepEqual(streams.at(-1), [0])
  assert.equal(roots, 48)
})

test('a bank or zoom immediately replaces a stale forest list even with a stationary gaze', (t) => {
  const { engine, scene, mesh, material } = chart(t)
  const original = globalThis.Worker, workers = new Map(), lens = seen()
  globalThis.Worker = class {
    sent = []
    constructor(url) { workers.set(url.pathname.split('/').at(-1), this) }
    postMessage(job) { this.sent.push(job) }
    terminate() {}
  }
  t.after(() => {
    adopt(lens)
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const heath = natives.findIndex((s) => s.id === 'heath')
  const stands = [[0, 0, 1200, 0.5, heath], [0, 0, 1500, 14, 0], [1600, 0, 2400, 12, 0]].map(
    ([x, y, z, h, kind]) => ({ x, z, yMin: y, yMax: y + h, trees: Float32Array.of(x, y, z, h, 0, 0, 0.2, kind) }),
  )
  const forest = woods(scene, stands, mesh, material, () => material, world)
  t.after(() => forest.dispose())
  const eye = new FreeCamera('Eye', Vector3.Zero(), scene)
  scene.activeCamera = eye
  const cards = []
  engine.updateDynamicVertexBuffer = (_, data) => { if (data instanceof Float32Array) cards.push([...data]) }
  const face = (roll, fov) => {
    eye.rotation.z = roll
    eye.fov = fov
    eye.getViewMatrix(true)
    look(fov, 1080)
    forest.update(0, 0, 0, { x: 0, y: 0, z: 1 }, Math.atan(Math.tan(fov / 2) * Math.hypot(1, engine.getAspectRatio(eye))))
  }
  face(0, 0.8)
  assert.ok(!cards.at(-1).includes(0))
  face(Math.PI / 2, 0.8)
  assert.ok(!cards.at(-1).includes(2), 'a roll removes the tree outside the narrower axis')
  face(Math.PI / 2, 0.05)
  assert.deepEqual(cards.at(-1), [0, 1], 'zoom immediately restores the distant shrub')
  assert.ok(!workers.has('order.worker.ts'), 'no asynchronous sort can overwrite the new zoom')
})

// The CPU fixture supplies Babylon buffer handles. The native allocation,
// exact index ordering and rendered quads are checked in grove-storage.
function reserveSlots(engine, vertexBytes, indexBytes) {
  return {
    vertex: engine.createVertexBuffer(new Uint8Array(vertexBytes)),
    index: engine.createIndexBuffer(new Uint32Array(indexBytes / 4), true),
  }
}

test('near slots change with the draw list, skipping obsolete replies and sharing one root upload', (t) => {
  const { engine, scene, mesh, material, texture } = chart(t)
  const pending = []
  const plot = grove(scene, mesh, material, 2, 4, false, world, {
    ask(o, done) { pending.push(() => done({ ...o, data: new ArrayBuffer(o.quads * 4 * 28), quads: 1, reach: 0.2 })) },
  }, undefined, undefined, reserveSlots)
  t.after(() => plot.dispose())
  assert.equal(mesh.getTotalVertices(), 2 * 4 * 4)
  assert.equal(mesh.subMeshes[0].verticesCount, 2 * 4 * 4)
  let roots = 0, writes = 0
  texture.get('roots').update = () => roots++
  engine.updateDynamicVertexBuffer = (_buffer, data, offset) => {
    assert.equal(data.byteLength, 4 * 28)
    assert.equal(offset, writes++ * 4 * 4 * 28)
  }
  const show = (...ids) => {
    plot.want(ids.map((id) => ({ id, record: record(id), at: 0, far: id })))
    plot.show(ids)
  }
  show(1, 2)
  pending.splice(0).forEach((f) => f())
  assert.equal(roots + writes, 0)
  show(1, 2)
  assert.equal(roots, 1)
  assert.equal(writes, 2)
  assert.equal(mesh.subMeshes[0].indexCount, 12)
  show(3, 4)
  pending.splice(0).forEach((f) => f())
  assert.ok(plot.has(1) && plot.has(2))
  show(1, 2)
  assert.equal(roots, 1)
  assert.equal(writes, 2)
  assert.equal(pending.length, 0)
  assert.ok(!plot.has(3) && !plot.has(4))
})

test('a small shrub keeps its full card until live branches share the same arrival frame', (t) => {
  const { engine, scene, mesh, material, texture } = chart(t)
  const original = globalThis.Worker
  globalThis.Worker = class { postMessage() {} terminate() {} }
  const heath = natives.findIndex((s) => s.id === 'heath')
  const record = new Float32Array([2, 0, 0, 0.42, 0, 0, 0.11, heath])
  const cards = woods(scene, [{ x: 0, z: 0, yMin: 0, yMax: 1, trees: record }], mesh, material, () => material, world)
  const branches = new Mesh('Heath', scene)
  let ready
  const plot = grove(scene, branches, material, 2, 4, false, world, {
    ask(o, done) { ready = () => done({ ...o, data: new ArrayBuffer(4 * 28), quads: 1, reach: 0.2 }) },
  }, undefined, undefined, reserveSlots)
  t.after(() => {
    cards.dispose()
    plot.dispose()
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  let uploads = 0, table
  texture.get('roots').update = (data) => { table = data.slice(); uploads++ }
  const flags = new Uint16Array(across * 2)
  engine.updateTextureData = (tex, data, x, y) => {
    if (tex === texture.get('plots').getInternalTexture()) flags.set(data, (y * across + x) * 2)
  }
  const face = () => cards.update(0, 0.8, 0, { x: 1, y: 0, z: 0 }, 0.8)
  const near = [{ id: 0, record, at: 0, far: 2 }]
  plot.want(near)
  face()
  assert.equal(mesh.forcedInstanceCount, 1)
  assert.equal(flags[1], 0)
  ready()
  assert.equal(plot.has(0), false, 'a pending response cannot retire the only visible shape')
  plot.want(near)
  const first = 70000, arrived = new Map([[0, first]])
  plot.show([0], arrived)
  cards.close([0], arrived)
  face()
  assert.ok(branches.isEnabled())
  assert.equal(table[2 * 2 * 4 + 3], -1 - first)
  assert.equal(flags[0] + 65536 * (flags[1] - 3), first)
  const count = uploads
  plot.show([0], arrived)
  assert.equal(uploads, count, 'the shader can advance without per-frame root uploads')
  cards.close([])
  plot.show([])
  face()
  assert.equal(flags[0] + flags[1], 0)
  assert.equal(branches.isEnabled(), false)
})

test('zoom admits more distant branches without going beyond the close grove', (t) => {
  const prior = seen(), heath = natives.findIndex((s) => s.id === 'heath')
  t.after(() => adopt(prior))
  look(1.1, 720)
  const ordinary = shrubReach(heath, 0.42)
  look(0.16, 1080)
  assert.ok(ordinary >= 16 && shrubReach(heath, 0.42) > ordinary)
  assert.equal(shrubReach(heath, 1.6), 47)
})

test('trees and understory share a live survey before its species mask transfers to the sorter', (t) => {
  const { engine, scene, mesh, material } = chart(t)
  const original = globalThis.Worker
  let sorted, linked, copied, records, releases = 0, stopped = 0
  globalThis.Worker = class {
    postMessage(job, transfer) {
      if (job.survey) sorted = structuredClone(job, { transfer }).survey.kind
    }
    terminate() { stopped++ }
  }
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const [trees, understory] = canopyLayers.map((layer, i) => {
    const name = canopyName(layer), part = i ? new Mesh(name,scene) : mesh
    part.material = crownMaterial(scene, ['#define WOODLAND'], name, 'crowns', layer)
    return { mesh: part, mat: part.material }
  })
  assert.deepEqual(trees.mat.options.defines, ['#define WOODLAND','#define CANOPY_TREES'])
  assert.deepEqual(understory.mat.options.defines, ['#define WOODLAND','#define CANOPY_UNDERSTORY'])
  const reed = natives.findIndex(s => s.id === 'reed')
  const types = [[0,4.5], [0,4.49], [3,9], [7,2], [palm,3], [reed,1]]
  const patch = (x,n) => {
    const trees = new Float32Array(8*n)
    for (let i = 0; i < n; ++i) {
      const [species, height] = types[i % types.length]
      trees.set([x+i/32,0,0,height,.5,.25,.75,species], 8*i)
    }
    return { x, z: 0, yMin: 0, yMax: 12, trees }
  }
  const near = { ...patch(0,6), added: 3, bank: Uint8Array.of(0,0,0,2,0,0) }
  const raw = near.trees.slice()
  const forest = assemble(scene, [near,patch(384,4096)], mesh, trees.mat, () => material, world,
    () => .25, undefined, undefined, (root, source, spans, stands, layers) => {
      assert.equal(root, mesh)
      assert.equal(layers.undergrowth, understory.mesh)
      assert.deepEqual(stands.map(s => [s.start,s.end]), [[0,6],[6,4102]])
      records = source
      linked = layers.kind
      copied = linked.slice()
      mesh.forcedInstanceCount = spans.length
      return { update() {}, dispose() { releases++ } }
    }, understory)
  assert.equal(linked.byteLength, 0)
  assert.deepEqual(copied, sorted)
  assert.deepEqual([...copied.slice(0,6)], [3,0,1,0,2,0])
  assert.equal(forest.stats.candidates, 4102)
  const textures = trees.mat.getActiveTextures()
  assert.equal(textures.length, 5)
  assert.ok(textures.includes(records) && textures.every(t => understory.mat.hasTexture(t)))
  let uploads = 0
  engine.updateTextureData = (target, row) => {
    assert.equal(target, records.getInternalTexture())
    assert.equal(row[3], uploads++ ? 4.5 : 0)
    assert.deepEqual([...row.slice(28,32)], [2.5,4.25,.75,7.25])
  }
  forest.hide([0])
  forest.hide([])
  assert.equal(uploads, 2)
  assert.deepEqual(near.trees, raw)
  forest.last()
  assert.deepEqual(scene.meshes.slice(-2), [mesh,understory.mesh])
  assert.ok(trees.mat.uniqueId < understory.mat.uniqueId)
  understory.mesh.dispose()
  assert.equal(mesh.isEnabled(), false)
  mesh.dispose()
  forest.dispose()
  assert.equal(releases, 1)
  assert.equal(stopped, 2)
})

test('cancelling at every woodland allocation retires only the unfinished survey', t => {
  const { scene, mesh, material, texture } = chart(t)
  const original = globalThis.Worker
  globalThis.Worker = class { postMessage() {} terminate() {} }
  t.after(() => {
    if (original === undefined) delete globalThis.Worker
    else globalThis.Worker = original
  })
  const stands = [{ x: 0, z: 0, yMin: 0, yMax: 12, trees: Float32Array.from(record(8)) }]
  const live = woods(scene, stands, mesh, material, () => material, world)
  t.after(() => live.dispose())
  const before = new Set(scene.textures)
  const handles = ['bodies', 'limbs'].map(name => texture.get(name).getInternalTexture())
  for (const inherited of [undefined, stands]) for (let slice = 1; slice <= 5; ++slice) {
    const main = new Mesh('Canopy', scene), low = new Mesh('Canopy • understory', scene)
    let stopped = 0
    const study = { stop() { stopped++ } }
    const painted = { setTexture() { return this } }
    const work = growingWoods(scene, [...stands], main, painted, () => painted, world, undefined, study,
      inherited, () => assert.fail('picker allocated before final slice'), { mesh: low, mat: painted })
    for (let i = 0; i < slice; ++i) assert.equal(work.next().done, false)
    assert.ok(scene.textures.length > before.size)
    // Replacement can be dropped without ever resuming or unwinding work.
    for (const part of slice % 2 ? [low, main] : [main, low]) part.dispose()
    assert.equal(scene.textures.length, before.size, 'slice ' + slice)
    assert.ok(scene.textures.every(t => before.has(t)))
    assert.ok(handles.every(h => scene.textures.some(t => t.getInternalTexture() === h)))
    assert.equal(stopped, 1)
  }
})
