import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { landingPending, prepareRockFace } from '../src/sandbox/renderer/landing.ts'
import { rockCache } from '../src/sandbox/genesis/rockcache.ts'
import { known, sub, weather } from '../src/sandbox/genesis/skin.ts'

import { nearRockFaces } from '../src/sandbox/renderer/shore.ts'

test('rock trials cover inland launch and nearby coasts without running in open sea or after launch', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const dataset = { launch: 'preparing' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const root = new TransformNode('Basin', scene)
  const axis = [-4400, -500, 0, 500, 4400], south = [-80, 0, 80]
  const vertices = new Float32Array(4 * axis.length * south.length)
  const data = { globe: true, axis, south, vertices, theme: 'meadow' }
  vertices[7 * 4] = 40
  root.position.y = -167
  assert.ok(nearRockFaces(root, data))
  assert.ok(!nearRockFaces(root, { ...data, port: true }))
  assert.ok(!nearRockFaces(root, { ...data, town: {} }))
  root.position.y = -168
  assert.ok(!nearRockFaces(root, data))
  data.sea = 100
  assert.ok(!nearRockFaces(root, data))
  vertices[2 * 4] = 120
  assert.ok(nearRockFaces(root, data))
  assert.ok(nearRockFaces(root, { ...data, theme: 'badlands', port: true }))
  delete dataset.launch
  assert.ok(!nearRockFaces(root, data))
  assert.ok(!nearRockFaces(root, { ...data, theme: 'badlands' }))
})

test('a launch bake waits for scenery, shadows, a separate submission and compilation, then retires', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const dataset = { launch: 'preparing' }
  t.mock.method(engine, 'getRenderingCanvas', () => ({ dataset }))
  const root = new TransformNode('Basin', scene)
  const frame = () => scene.onAfterRenderObservable.notifyObservers(scene)
  let attempts = 0
  prepareRockFace(root, () => ++attempts === 2)
  prepareRockFace(root, () => assert.fail('duplicate rehearsal'))
  frame()
  dataset.scenery = 'whole'
  frame()
  dataset.shadows = 'ready'
  frame()
  assert.equal(attempts, 0)
  assert.ok(landingPending(root))
  frame()
  assert.equal(attempts, 1)
  assert.ok(landingPending(root))
  frame()
  assert.equal(attempts, 2)
  assert.ok(!landingPending(root))
  const retired = new TransformNode('Retired', scene)
  prepareRockFace(retired, () => assert.fail('retired chart'))
  retired.dispose()
  delete dataset.launch
  prepareRockFace(root, () => assert.fail('flight draw'))
  frame()
  frame()
  assert.equal(attempts, 2)
})

test('native pipeline readiness leaves a partial stone intact and each submitted side uses its own parameters', async t => {
  const flags = {
    GPUShaderStage: { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 },
    GPUBufferUsage: { UNIFORM: 64, COPY_DST: 8 },
    GPUTextureUsage: { TEXTURE_BINDING: 4, RENDER_ATTACHMENT: 16, COPY_DST: 2, COPY_SRC: 1, STORAGE_BINDING: 8 },
  }
  for (const [name, values] of Object.entries(flags)) {
    if (name in globalThis) continue
    globalThis[name] = values
    t.after(() => { delete globalThis[name] })
  }
  const draws = [], copies = [], writes = [], pipelines = [], releases = [], textures = [], recipes = []
  const addresses = [], bases = [], cells = []
  let submissions = 0
  const device = {
    limits: { minUniformBufferOffsetAlignment: 256 },
    createTexture({ format, label }) {
      textures.push(label)
      return { format, createView: () => label, destroy() { releases.push(label) } }
    },
    createBuffer({ label, mappedAtCreation, size, usage }) {
      const bytes = new ArrayBuffer(size)
      if (mappedAtCreation) {
        assert.equal(usage, GPUBufferUsage.UNIFORM)
        assert.equal(label, 'Rock recipes')
        recipes.push(bytes)
      }
      return { getMappedRange: () => bytes, unmap() {}, destroy() { releases.push(label) } }
    },
    createBindGroupLayout: o => o,
    createBindGroup: o => o,
    createPipelineLayout: o => o,
    createShaderModule: o => o,
    createRenderPipelineAsync(o) {
      return new Promise(resolve => pipelines.push({ ...o, ready: () => resolve(o) }))
    },
    createComputePipelineAsync(o) {
      assert.equal(o.compute.entryPoint, 'finish')
      return new Promise(resolve => pipelines.push({ ...o, ready: () => resolve(o) }))
    },
    createCommandEncoder() {
      return {
        beginComputePass() {
          const record = {}
          return {
            setPipeline(pipeline) { record.label = pipeline.label },
            setBindGroup(_group, _resources, [offset]) { record.offset = offset },
            dispatchWorkgroups(...groups) { record.groups = groups },
            end() { draws.push(record) },
          }
        },
        copyTextureToTexture(source, target, size) {
          assert.equal(source.texture.format, 'rgba8unorm')
          assert.equal(target.texture.format, 'rgba8unorm-srgb')
          copies.push({ origin: target.origin, size })
        },
        beginRenderPass(attachment) {
          const record = { attachment }
          return {
            setPipeline(pipeline) { record.label = pipeline.label },
            setViewport(...args) { record.viewport = args },
            setScissorRect(...args) { record.scissor = args },
            setBindGroup(_group, resources, [offset, recipe]) {
              assert.equal(resources.entries[2].resource.size, 240)
              Object.assign(record, { offset, recipe })
            },
            setVertexBuffer(_slot, source) { record.vertices = source },
            setIndexBuffer(source, format) { record.indices = source; record.format = format },
            drawIndexed(...args) { record.indexed = args },
            draw(count) { record.count = count },
            end() { draws.push(record) },
          }
        },
        finish: () => ({}),
      }
    },
    queue: {
      writeTexture(to, data) {
        if (data[3]) assert.ok(submissions > 0)
        writes.push(data.slice())
        addresses.push(to.origin)
      },
      writeBuffer(_buffer, _offset, values, start, bytes) {
        assert.equal(start, 0)
        assert.equal(bytes % 256, 0)
        assert.ok(bytes <= values.byteLength)
        for (let i = 0; i < bytes; i += 256) {
          bases.push(new Int32Array(values, i, 7)[6])
          cells.push(new Float32Array(values, i, 2)[1])
        }
      },
      submit() { submissions++ },
    },
  }
  const air = { pressure_pa: 100840, oxygen: 1, liquid_m_y: .065, dust: .46,
    dust_tone: [.48, .28, .17], life: .225, bare_ky: 12, flakes: .3 }
  const rocks = [known.limestone, known.sandstone].map(make => ({ make, air }))
  const cache = rockCache({ _device: device }, { rocks, seed: 2026, texels: 1 })
  const neighbour = rockCache({ _device: device }, { rocks: rocks.slice(0, 1), seed: 0x81234567 })
  assert.equal(pipelines.length, 3)
  assert.equal(recipes.length, 2)
  assert.equal(recipes[0].byteLength, 512)
  assert.equal(new Uint32Array(recipes[1])[55], sub(0x81234567, 0))
  for (const [i, { make }] of rocks.entries()) {
    const row = new Float32Array(recipes[0], 256 * i, 60)
    assert.equal(row[0], Math.fround(make.minerals[0].tone[0]))
    assert.equal(row[32], Math.fround(make.grain_m))
    assert.equal(row[41], Math.fround(weather(air, make).rind))
    assert.equal(new Uint32Array(row.buffer, row.byteOffset)[55], sub(2026, i))
    assert.equal(row[56], Math.fround(air.dust_tone[0]))
  }
  const skin = pipelines.find(p => p.label === 'Rock skin')
  assert.equal(skin.fragment.entryPoint, 'shade')
  assert.ok(!skin.fragment.module.code.includes('2018584550u'))
  assert.ok(!cache.rehearse(1))
  assert.equal(submissions, 0)
  for (const p of pipelines) if (p !== skin) p.ready()
  await new Promise(setImmediate)
  assert.ok(!cache.rehearse(1))
  assert.ok(!neighbour.ready())
  skin.ready()
  await new Promise(setImmediate)
  assert.ok(cache.ready() && neighbour.ready())
  assert.ok(neighbour.rehearse(0))
  assert.equal(submissions, 0, 'an empty landscape must not block launch')
  const vertices = {}, indices = {}
  cache.add(5, { vertices, indices, table: { createView: () => 'Rows' }, indexFormat: 'uint16',
    stones: [{ first: 6, count: 21, rock: 0, box: [1, 1, 1] }] })
  const blank = structuredClone(cache.plan.held)
  assert.ok(cache.rehearse(0))
  assert.ok(cache.rehearse(1))
  assert.ok(neighbour.rehearse(0))
  assert.equal(submissions, 1, 'one private trial per device')
  assert.deepEqual(draws.map(d => d.label), ['Stone depth', 'Rock skin', 'Rock atlas'])
  assert.deepEqual(draws[0].indexed, [3, 1, 6])
  assert.deepEqual(draws[1].indexed, [3, 1, 6])
  assert.deepEqual(draws[1].scissor, [0, 0, 4, 4])
  assert.deepEqual(draws[2].groups, [1, 1])
  assert.deepEqual(cells, [4, 0])
  assert.equal(draws[2].offset, 256, 'compute discards the empty cell')
  assert.equal(copies.length + writes.length, 0)
  assert.deepEqual(cache.plan.held, blank)
  draws.length = 0
  neighbour.dispose()
  const visible = [{ tile: 5, stone: 0, pixels: 90, eye: [4, 3, 1] }]
  assert.equal(cache.frame(visible), 32)
  assert.deepEqual(draws.map(d => d.label), ['Stone depth', 'Rock skin'])
  assert.equal(draws[1].recipe, 0)
  assert.deepEqual(draws[1].scissor, [0, 0, 32, 1])
  assert.deepEqual(draws[1].indexed, [21, 1, 6])
  assert.equal(draws[1].format, 'uint16')
  assert.equal(draws[1].indices, indices)
  assert.equal(draws[1].vertices, vertices)
  assert.equal(draws[1].attachment.colorAttachments[0].loadOp, 'clear')
  const before = structuredClone(cache.plan.held)
  const published = writes.length
  assert.ok(cache.rehearse(0))
  assert.ok(cache.rehearse(1))
  assert.deepEqual(cache.plan.held, before)
  assert.equal(submissions, 2)
  assert.equal(writes.length, published)
  draws.length = 0
  assert.equal(cache.frame(visible), 32)
  assert.equal(draws.length, 1)
  assert.deepEqual(draws[0].scissor, [0, 1, 32, 1])
  assert.equal(draws[0].attachment.colorAttachments[0].loadOp, 'load')
  assert.equal(writes.length, published)
  cache.texels = 40000
  draws.length = 0
  assert.ok(cache.frame(visible) > 0)
  const sides = draws.filter(d => d.label === 'Rock atlas')
  assert.ok(sides.length >= 2)
  assert.equal(copies.length, sides.length)
  for (const [index, d] of sides.entries()) {
    assert.equal(d.offset, index * 256)
    assert.deepEqual(d.groups.map(n => n * 8), copies[index].size)
    assert.ok(copies[index].origin.every(n => n >= 0))
  }
  assert.ok(writes.some(row => row[3] !== 0))
  assert.ok(bases.every(i => i === 0))
  assert.ok(addresses.every(p => p.x === 0 && p.y === 0))
  cache.drop(5)

  // Two flight tiles share the table view and address the same local stone
  // at different row offsets. Neither owns or clears the other's data.
  let views = 0
  const table = { createView() { views++; return 'Shared' } }
  for (const firstRow of [41, 72]) {
    assert.equal(cache.add(firstRow, { vertices, indices, table, firstRow, indexFormat: 'uint16',
      stones: [{ first: 6, count: 21, rock: firstRow === 41 ? 0 : 1, box: [1, 1, 1] }] }), table)
  }
  assert.equal(views, 1)
  addresses.length = bases.length = draws.length = 0
  assert.ok(cache.frame([41, 72].map(tile => ({ ...visible[0], tile }))) > 0)
  assert.deepEqual(new Set(bases), new Set([41, 72]))
  const skins = draws.filter(d => d.label === 'Rock skin')
  assert.deepEqual(new Set(skins.map(d => d.recipe)), new Set([0, 256]))
  for (const d of skins) assert.equal(d.recipe, bases[d.offset / 256] === 41 ? 0 : 256)
  assert.ok(addresses.every(p => p.x === 6))
  assert.deepEqual(new Set(addresses.map(p => p.y)), new Set([41, 72]))
  const count = writes.length
  cache.drop(41)
  cache.drop(72)
  assert.equal(writes.length, count, 'a submitted side can still be visible until endFrame')
  cache.dispose()
  const owned = ['Rock side parameters', 'Rock recipes']
  assert.deepEqual(releases.sort(), [...textures, ...owned, ...owned].sort())
})
