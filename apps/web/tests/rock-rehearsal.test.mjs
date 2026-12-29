import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { landingPending, prepareRockFace } from '../src/sandbox/renderer/landing.ts'
import { rockCache } from '../src/sandbox/genesis/rockcache.ts'
import { known } from '../src/sandbox/genesis/skin.ts'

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
  const draws = [], copies = [], writes = [], pipelines = [], releases = [], textures = [], sources = []
  const addresses = [], bases = []
  let submissions = 0
  const device = {
    limits: { minUniformBufferOffsetAlignment: 256 },
    createTexture({ format, label }) {
      textures.push(label)
      return { format, createView: () => label, destroy() { releases.push(label) } }
    },
    createBuffer({ label }) { return { destroy() { releases.push(label) } } },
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
            setBindGroup(_group, _resources, [offset]) { record.offset = offset },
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
      writeTexture(to, data) { writes.push(data.slice()); addresses.push(to.origin) },
      writeBuffer(_buffer, _offset, values, start, bytes) {
        assert.equal(start, 0)
        assert.equal(bytes % 256, 0)
        assert.ok(bytes <= values.byteLength)
        for (let i = 0; i < bytes; i += 256) bases.push(new Int32Array(values, i, 7)[6])
      },
      submit() { submissions++ },
    },
  }
  const air = { pressure_pa: 100840, oxygen: 1, liquid_m_y: .065, dust: .46,
    dust_tone: [.48, .28, .17], life: .225, bare_ky: 12, flakes: .3 }
  const rocks = [known.limestone, known.sandstone].map(make => ({ make, air }))
  const cache = rockCache({ _device: device }, { rocks, seed: 2026, texels: 1 },
    async (_engine, source, stage) => { sources.push({ source, stage }); return 'recorded' })
  assert.equal(pipelines.length, 2)
  assert.ok(!cache.rehearse(1))
  await Promise.resolve()
  assert.equal(pipelines.length, 4)
  assert.ok(sources.some(({ source, stage }) => stage === 'fragment' && source.includes('2018584550u')))
  assert.ok(!cache.rehearse(1))
  assert.equal(submissions, 0)
  for (const p of pipelines) if (p.label !== 'Rock skin 1') p.ready()
  await new Promise(setImmediate)
  assert.ok(!cache.rehearse(1))
  assert.ok(cache.rehearse(0))
  const vertices = {}, indices = {}
  cache.add(5, { vertices, indices, table: { createView: () => 'Rows' }, indexFormat: 'uint16',
    stones: [{ first: 6, count: 21, rock: 0, box: [1, 1, 1] }] })
  const visible = [{ tile: 5, stone: 0, pixels: 90, eye: [4, 3, 1] }]
  assert.equal(cache.frame(visible), 32)
  assert.deepEqual(draws.map(d => d.label), ['Stone depth', 'Rock skin 0'])
  assert.deepEqual(draws[1].scissor, [0, 0, 32, 1])
  assert.deepEqual(draws[1].indexed, [21, 1, 6])
  assert.equal(draws[1].format, 'uint16')
  assert.equal(draws[1].indices, indices)
  assert.equal(draws[1].vertices, vertices)
  assert.equal(draws[1].attachment.colorAttachments[0].loadOp, 'clear')
  const before = structuredClone(cache.plan.held)
  const published = writes.length
  pipelines.find(p => p.label === 'Rock skin 1').ready()
  await new Promise(setImmediate)
  assert.ok(cache.rehearse(1))
  assert.ok(cache.rehearse(1))
  assert.deepEqual(cache.plan.held, before)
  assert.equal(submissions, 1)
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
      stones: [{ first: 6, count: 21, rock: 0, box: [1, 1, 1] }] }), table)
  }
  assert.equal(views, 1)
  addresses.length = bases.length = 0
  assert.ok(cache.frame([41, 72].map(tile => ({ ...visible[0], tile }))) > 0)
  assert.deepEqual(new Set(bases), new Set([41, 72]))
  assert.ok(addresses.every(p => p.x === 6))
  assert.deepEqual(new Set(addresses.map(p => p.y)), new Set([41, 72]))
  const count = writes.length
  cache.drop(41)
  cache.drop(72)
  assert.equal(writes.length, count, 'a submitted side can still be visible until endFrame')
  cache.dispose()
  assert.deepEqual(releases.sort(), [...textures, 'Rock side parameters'].sort())
})
