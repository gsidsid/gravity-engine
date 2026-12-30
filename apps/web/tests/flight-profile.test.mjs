import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { SourceMap } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { cpuSummary, cpuTimer, launchTimer, startCpuProfile } from '../scripts/flight-profile.mjs'
import { gpuSummary, installGpuProfile } from '../scripts/flight-gpu-profile.mjs'
import { observeCanvas } from '../scripts/renderer-webgpu.mjs'
import { withGPUPage } from './gpu-fixture.mjs'

test('starts V8 on the first replay update and stops after the final submission', async () => {
  const calls = [], trace = {}
  const create = runInNewContext('(' + cpuTimer.toString() + ')', {
    performance: { now: () => calls.length * 50 },
    console: { profile: name => calls.push(name), profileEnd: name => calls.push(name) },
  })
  let submitted
  const timer = create({ onEndFrameObservable: { addOnce: callback => { submitted = callback } } }, trace)
  timer.end() // preceding ready pose
  assert.equal(calls.length, 0)
  timer.begin()
  timer.end()
  timer.begin()
  timer.end()
  const close = timer.close()
  assert.equal(calls.length, 1)
  submitted()
  await close
  assert.deepEqual(calls, ['Flight replay', 'Flight replay'])
  assert.deepEqual(trace, { beginMs: 0, endMs: 50 })
})

test('the launch profile starts at script injection and stops on first ready without a replay timer', () => {
  const calls = [], trace = {}
  const ready = runInNewContext('(' + launchTimer.toString() + ')()', {
    performance: { now: () => calls.length * 50 },
    console: { profile: name => calls.push(name), profileEnd: name => calls.push(name) },
  })
  assert.deepEqual(calls, ['Flight launch'])
  assert.equal(ready({}, trace), undefined)
  assert.deepEqual(calls, ['Flight launch', 'Flight launch'])
  assert.deepEqual(trace, { beginMs: 0, endMs: 50 })
})

test('V8 leaves and nearest-game counts do not double count Babylon, idle, GC or missing maps', () => {
  const node = (id, functionName, url = '', children = []) => ({
    id, children, callFrame: { functionName, url, lineNumber: 0, columnNumber: 0 },
  })
  const nodes = [
    node(1, '(root)', '', [2, 5, 6, 7, 8]),
    node(2, 'render', 'view', [3]),
    node(3, 'step', 'land', [4]),
    node(4, 'constructor', 'babylon'),
    node(5, '(idle)'), node(6, '(garbage collector)'), node(7, 'missing'), node(8, 'step', 'flight-recorder.js'),
  ]
  const sources = { view: '../../src/sandbox/view/scene.ts', land: '../../src/sandbox/land/index.ts',
    babylon: '../../node_modules/@babylonjs/core/scene.js' }
  const symbols = {}
  const result = cpuSummary({
    nodes, timeDeltas: [1000, 2500, 500, 900, 50, 50, 1000], startTime: 10, endTime: 6010, samples: [2, 4, 4, 5, 6, 7, 8],
  }, url => sources[url] && new SourceMap({ version: 3, mappings: 'AAAA', names: [], sources: [sources[url]] }), symbols)
  assert.deepEqual(result.self, { 'game/view': 1, babylon: 2, idle: 1, gc: 1, unattributed: 1, recorder: 1 })
  assert.deepEqual(result.byCaller, { 'game/view': 1, 'game/land': 2, idle: 1, gc: 1, unattributed: 1, recorder: 1 })
  assert.equal(symbols[3].source, 'src/sandbox/land/index.ts')
  assert.equal(result.wallMs, 6)
  assert.equal(result.longestSampleGapMs, 2.5)
  assert.equal(result.top[0].id, 4)
  assert(cpuSummary({ nodes: [] }).unavailable)
})

// Exercise the injected functions with a fresh set of WebGPU prototypes.
// Both native passes overlap. A cached bundle is replayed twice.
async function record(timestamps) {
  const writes = [], submissions = []
  class GPURenderPassEncoder { setPipeline() {} drawIndexed() {} executeBundles() {} }
  class GPURenderBundleEncoder { drawIndexed() {} finish() { return {} } }
  class GPUComputePassEncoder { dispatchWorkgroups() {} }
  class GPUCommandEncoder {
    beginRenderPass(desc) { writes.push(desc.timestampWrites); return new GPURenderPassEncoder() }
    beginComputePass(desc) { writes.push(desc.timestampWrites); return new GPUComputePassEncoder() }
    resolveQuerySet() {}
    copyBufferToBuffer() {}
    finish() { return {} }
  }
  class GPUTexture { createView() { return {} } }
  class GPUQueue { submit(commands) { submissions.push(commands) } }
  class GPUDevice {
    queue = new GPUQueue()
    features = new Set(timestamps ? ['timestamp-query'] : [])
    createCommandEncoder() { return new GPUCommandEncoder() }
    createQuerySet() { return { destroy() {} } }
    createBuffer() {
      return { async mapAsync() {}, unmap() {}, destroy() {},
        getMappedRange() { return new BigUint64Array([100n, 2000100n, 1000100n, 3000100n]).buffer } }
    }
  }
  const make = runInNewContext('(' + installGpuProfile.toString() + ')()', {
    GPUDevice, GPUTexture, GPUQueue, GPUCommandEncoder, GPURenderPassEncoder, GPURenderBundleEncoder,
    GPUComputePassEncoder, GPUBufferUsage: {}, GPUMapMode: {}, navigator: { gpu: {} },
  })
  const builder = new GPURenderBundleEncoder()
  builder.drawIndexed(10)
  const bundle = builder.finish()
  const device = new GPUDevice(), trace = {}, row = { at: 0 }
  let submitted
  const timer = make({ _device: device, onEndFrameObservable: { addOnce: callback => { submitted = callback } } }, trace)
  const encoder = device.createCommandEncoder()
  timer.begin()
  const pass = encoder.beginRenderPass({ label: 'primary' })
  pass.executeBundles([bundle, bundle])
  encoder.beginComputePass({ label: 'denoise' }).dispatchWorkgroups(32)
  timer.end(row)
  const closing = timer.close()
  device.queue.submit([encoder.finish()])
  submitted()
  await closing
  assert.equal(submissions.length, timestamps ? 2 : 1)
  assert.equal(trace.timestampQuery, timestamps)
  return { summary: gpuSummary([{ at: -1 }, row]), row, writes }
}

test('GPU pass coverage uses the union and excludes diagnostic submits and the warm-up frame', async () => {
  const { summary, row, writes } = await record(true)
  assert.deepEqual(writes.map(w => w.beginningOfPassWriteIndex), [0, 2])
  assert.equal(summary.frames, 1)
  assert.equal(summary.coveredMs, 3)
  assert.equal(summary.p50Ms, 3)
  assert.equal(row.webgpu.coveredMs, 3)
  assert.equal(summary.timed, 2)
  assert.deepEqual(summary.byPass.map(g => g.coveredMs), [2, 2])
  assert.equal(summary.counts.submits, 1)
  assert.equal(summary.counts.draws, 2)
  assert.equal(summary.counts.bundles, 2)
  assert.equal(summary.counts.dispatches, 1)
  assert.equal(summary.counts.elements, 20)
  assert.equal(summary.counts.workgroups, 32)
})

test('an adapter without timestamps still supplies commands and never reports zero GPU time', async () => {
  const { summary, row, writes } = await record(false)
  assert.deepEqual(writes, [undefined, undefined])
  assert.match(row.webgpu.unavailable, /timestamp-query/)
  assert.equal(summary.counts.draws, 2)
  assert.equal(summary.timed, 0)
  assert.equal(summary.coveredMs, null)
  assert.equal(summary.p95Ms, null)
})

if (process.argv.includes('--gpu'))
  test('Chromium delivers the V8 profile and observes real Babylon pass submissions', async t => {
    const dir = mkdtempSync(join(tmpdir(), 'frame-profile-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    await withGPUPage(async page => {
      const finish = await startCpuProfile(page, dir, dir)
      const result = await page.evaluate(async ({ watch, cpu, gpu }) => {
        Function('(' + watch + ')()')()
        const create = Function('return (' + gpu + ')()')()
        const { open } = await import('/tests/gpu-fixture-browser.mjs')
        const fixture = await open({ flight: true, width: 64, height: 64 })
        const { engine } = fixture
        engine.getRenderingCanvas().id = 'space'
        const timer = Function('return (' + cpu + ')')()(engine, {})
        timer.begin()
        await new Promise(done => setTimeout(done, 50))
        engine.beginFrame()
        const stopped = timer.close()
        engine.endFrame()
        await stopped
        const row = { at: 0 }, trace = {}
        const recorder = create(engine, trace)
        engine.beginFrame()
        recorder.begin()
        const view = engine._context.getCurrentTexture().createView()
        engine._renderEncoder.beginRenderPass({ label: 'primary', colorAttachments: [
          { view, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' },
        ] }).end()
        engine._renderEncoder.beginComputePass({ label: 'compute' }).end()
        recorder.end(row)
        const drained = recorder.close()
        engine.endFrame()
        await drained
        await fixture.finish()
        return { row, trace, canvas: window.__canvasFrames.length }
      }, { watch: observeCanvas.toString(), cpu: cpuTimer.toString(), gpu: installGpuProfile.toString() })
      const cpu = await finish(), gpu = gpuSummary([result.row])
      assert(cpu.samples > 0, cpu.unavailable)
      assert(result.canvas > 0)
      assert(gpu.counts.render > 0 && gpu.counts.compute > 0)
      if (result.trace.timestampQuery) assert(gpu.timed >= 2, result.row.webgpu.unavailable)
      const launch = await startCpuProfile(page, dir, dir, 'launch')
      await page.evaluate(async source => {
        const ready = Function('return (' + source + ')()')()
        await new Promise(done => setTimeout(done, 50))
        ready({}, {})
      }, launchTimer.toString())
      const startup = await launch()
      assert(startup.samples > 0, startup.unavailable)
    }, { autoOpen: false })
  })
test('stable group names retain pass identity across changing frame numbers', () => {
  const rows = [0, 1, 101].map(at => ({ at, webgpu: {
    encoded: 2, submits: 1, buffers: 1, otherBuffers: 0,
    passes: ['surface', 'lights'].map(target => ({
      kind: 'render', label: '[' + at + '|' + (at + 3) + '] - RT', target, draw: 2, elements: 48,
    })),
  } }))
  const summary = gpuSummary(rows)
  assert.deepEqual(summary.byPass.map(p => [p.name, p.draws, p.elements]), [
    ['render / RT / surface', 6, 144], ['render / RT / lights', 6, 144],
  ])
  assert.equal(summary.coveredMs, null)
})

test('loss trace includes pre-camera work, bounded history and submission callbacks', async () => {
  class GPURenderPassEncoder { setPipeline() {} drawIndexed() {} executeBundles() {} setScissorRect() {} }
  class GPURenderBundleEncoder { finish() { return {} } }
  class GPUComputePassEncoder { dispatchWorkgroups() {} }
  class GPUCommandEncoder {
    beginRenderPass() { return new GPURenderPassEncoder() }
    beginComputePass() { return new GPUComputePassEncoder() }
    finish() { return {} }
  }
  class GPUTexture {
    width = 512
    height = 256
    label = 'chart'
    createView() { return {} }
  }
  class GPUQueue { submit() {} onSubmittedWorkDone() { return Promise.resolve() } }
  class GPUDevice { createCommandEncoder() { return new GPUCommandEncoder() } }
  const window = { __light: { web: { staticRevision: 17 } } }
  runInNewContext('(' + installGpuProfile.toString() + ')("timeline")', {
    GPUDevice, GPUQueue, GPUCommandEncoder, GPURenderPassEncoder, GPURenderBundleEncoder, GPUComputePassEncoder,
    GPUTexture, navigator: { gpu: {} }, performance, window, document: { querySelector: () => null },
  })
  const gpu = new GPUDevice(), queue = new GPUQueue(), view = new GPUTexture().createView()
  for (let i = 0; i < 27; i++) {
    const commands = gpu.createCommandEncoder()
    const label = ['Survey • roof', 'Survey • sun', 'another pass'][i % 3]
    const pass = commands.beginRenderPass({ label, colorAttachments: [{ view }] })
    pass.setScissorRect(0, 0, 120, 200)
    pass.drawIndexed(12, 3)
    commands.beginComputePass().dispatchWorkgroups(2, 3, 5)
    queue.submit([commands.finish()])
  }
  const { submitted, recent } = window.__commandTrace
  assert.equal(submitted, 27)
  assert.equal(recent.length, 24)
  assert.equal(recent[0].id, 4)
  const last = recent.at(-1)
  assert.equal(last.callback, undefined)
  assert.equal(last.revision, 17)
  const [pass, compute] = last.buffers[0].passes
  assert.equal(pass.width, 512)
  assert.deepEqual(Array.from(pass.lastScissor), [0, 0, 120, 200])
  assert.equal(pass.elements, 36)
  assert.equal(compute.workgroups, 30)
  await Promise.resolve()
  assert.ok(last.callback >= last.at)
  const { timeline } = window.__commandTrace
  assert.equal(timeline.length, 27)
  for (const [i, point] of timeline.entries()) {
    assert.equal(point.id, i + 1)
    if (i % 3 === 2) assert.equal(point.projectedTriangles, undefined)
    else assert.deepEqual({ ...point.projectedTriangles }, i % 3
      ? { roof: 0, sun: 12 } : { roof: 12, sun: 0 })
    assert.ok(point.callback >= point.at && point.submitMs >= 0)
  }
})

test('launch traces distinguish pipeline identities, prior binds, cached bundles and main thread delays', async () => {
  let pulse, tasks, time = 0
  class PerformanceObserver {
    static supportedEntryTypes = ['longtask']
    constructor(fn) { tasks = fn }
    observe({ type }) { assert.equal(type, 'longtask') }
  }
  class GPURenderPassEncoder { setPipeline() {} drawIndexed() {} executeBundles() {} setScissorRect() {} }
  class GPURenderBundleEncoder { setPipeline() {} drawIndexed() {} finish() { return {} } }
  class GPUComputePassEncoder { setPipeline() {} dispatchWorkgroupsIndirect() {} }
  class GPUCommandEncoder {
    beginRenderPass() { return new GPURenderPassEncoder() }
    beginComputePass() { return new GPUComputePassEncoder() }
    finish() { return {} }
  }
  class GPUTexture { label = '_surfaces-Texture0_'; createView() { return {} } }
  class GPUQueue { submit() {} onSubmittedWorkDone() { return Promise.resolve() } }
  class GPUDevice {
    createCommandEncoder() { return new GPUCommandEncoder() }
    createShaderModule() { return { label: 'fragment' } }
    createRenderPipeline({ label }) { return { label } }
    async createRenderPipelineAsync({ label }) { time += 4; return { label } }
    createComputePipeline() { return {} }
  }
  const scene = {}, engine = {}
  const window = { __light: { scene, engine }, setInterval(fn) { pulse = fn } }
  runInNewContext('(' + installGpuProfile.toString() + ')("omit:skip")', {
    GPUDevice, GPUQueue, GPUCommandEncoder, GPURenderPassEncoder, GPURenderBundleEncoder, GPUComputePassEncoder,
    GPUTexture, navigator: { gpu: {} }, window, PerformanceObserver, performance: { now: () => time },
    document: { querySelector: () => null, visibilityState: 'visible' },
  })
  const gpu = new GPUDevice(), queue = new GPUQueue(), view = new GPUTexture().createView()
  const a = gpu.createShaderModule({ code: 'abcd' }), b = gpu.createShaderModule({ code: 'ef' })
  const desc = module => ({ label: 'same', fragment: { module } })
  const stale = gpu.createRenderPipeline(desc(a)), active = await gpu.createRenderPipelineAsync(desc(b))
  const indirect = gpu.createComputePipeline({ compute: { module: a } })
  const log = window.__commandTrace, [previous, actual, compute] = log.pipelines
  assert.notEqual(previous.fragment.id, actual.fragment.id)
  assert.equal(actual.fragment.chars, 2)
  assert.equal(actual.settled, 4)
  const commands = gpu.createCommandEncoder(), pass = commands.beginRenderPass({ colorAttachments: [{ view }] })
  engine._currentEffect = { getPipelineContext: () => ({ stages: { fragmentStage: { module: b } } }) }
  scene._cachedMaterial = { name: 'skip', getEffect: () => engine._currentEffect }
  pass.setPipeline(stale)
  pass.drawIndexed(12) // intentionally omitted
  pass.setPipeline(active)
  pass.drawIndexed(0) // no vertices
  const bundle = new GPURenderBundleEncoder()
  scene._cachedMaterial = { name: 'coast', getEffect: () => engine._currentEffect }
  bundle.setPipeline(active)
  bundle.drawIndexed(18)
  queue.submit([commands.finish()])
  assert.equal(actual.first, undefined, 'merely recording a bundle does not execute it')
  const submitted = gpu.createCommandEncoder()
  submitted.beginRenderPass({ label: 'sea' }).executeBundles([bundle.finish()])
  const lighting = submitted.beginComputePass()
  lighting.setPipeline(indirect)
  lighting.dispatchWorkgroupsIndirect({}, 0)
  time = 10
  queue.submit([submitted.finish()])
  time = 250
  pulse()
  tasks({ getEntries: () => [{ startTime: 11, duration: 220 }] })
  await Promise.resolve()
  assert.equal(previous.first, undefined)
  assert.equal(previous.bind, 4)
  assert.equal(actual.material, 'coast')
  assert.equal(actual.first.id, 2)
  assert.equal(actual.first.pass, 'sea')
  assert.equal(actual.first.callback, 250)
  assert.equal(compute.first.id, 2)
  assert.deepEqual(Array.from(log.pauses, p => [p.kind, p.ms]), [['timer gap', 250], ['longtask', 220]])
  assert.match(log.timing, /host timestamps/)
})

if (process.argv.includes('--gpu'))
  test('async camera variants can be traced by object through their first real draw', async () => {
    await withGPUPage(async page => {
      const rows = await page.evaluate(async source => {
        Function('(' + source + ')(true)')()
        const { open } = await import('/tests/gpu-fixture-browser.mjs')
        const { exercise } = await import('/tests/gpu-warmup-browser.mjs')
        const fixture = window.__light = await open({ flight: true, width: 64, height: 64 })
        await exercise(fixture)
        await fixture.finish()
        return window.__commandTrace.pipelines.filter(e => e.material === 'shared label')
      }, installGpuProfile.toString())
      assert.equal(rows.length, 3, JSON.stringify(rows))
      assert.equal(new Set(rows.map(r => r.id)).size, 3)
      for (const row of rows) {
        assert.equal(row.kind, 'createRenderPipelineAsync')
        assert(row.fragment.chars > 0 && row.vertex.chars > 0)
        assert(row.settled >= 0 && row.bind >= row.at && row.first.at >= row.bind)
        assert(row.first.callback >= row.first.at)
      }
    }, { autoOpen: false })
  })
