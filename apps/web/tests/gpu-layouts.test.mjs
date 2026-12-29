// GRAVITY_BROWSER=chromium node tests/gpu-layouts.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { layoutIssues, watchLayouts } from '../scripts/gpu-layouts.mjs'
import { withGPUPage } from './gpu-fixture.mjs'

function observe(formats, limit = 32, label = 'Surface') {
  class GPUDevice {
    createShaderModule() { return {} }
    createRenderPipeline() {}
  }
  const page = { navigator: { gpu: {} }, GPUDevice }
  watchLayouts(true, page)
  const device = new GPUDevice()
  device.limits = { ...page.layoutReport.baseline, maxColorAttachmentBytesPerSample: limit }
  const module = device.createShaderModule({ code: '@vertex fn vs() {} @fragment fn fs() {}' })
  const targets = formats.map(format => format && { format, writeMask: 0 })
  device.createRenderPipeline({
    layout: 'auto', label, multisample: { count: 4 },
    vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets },
  })
  return page.layoutReport
}

test('color output is aligned in slot order per sample, including masked targets and skipping null slots', () => {
  for (const [formats, bytes] of [
    [[], 0],
    [['r8unorm', null, 'r32float'], 8],
    [['r32float', null, 'r8unorm'], 5],
    [['r8uint', 'rg16float', 'rgba32float'], 24],
    [['rgba8unorm-srgb', 'bgra8unorm', 'rgba8uint', 'rgba8snorm'], 28],
    [['rgb10a2unorm', 'rgb10a2uint', 'rg11b10ufloat'], 24],
    [['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm'], 32],
  ]) {
    const report = observe(formats)
    assert.equal(report.peaks.maxColorAttachments, formats.length)
    assert.equal(report.peaks.maxColorAttachmentBytesPerSample, bytes, formats.join(','))
    assert.deepEqual(layoutIssues(report), [])
  }
})

test('only the guarded six-face filter may exceed baseline, never its device grant', () => {
  const faces = Array(6).fill('rgba8unorm')
  const label = 'Observation levels'
  const wide = observe(faces, 48, label)
  assert.deepEqual(wide.exceedsBaseline, ['maxColorAttachmentBytesPerSample'])
  assert.deepEqual(layoutIssues(wide), [])
  assert.match(layoutIssues(observe(faces, 32, label))[0], /exceeds the granted device limit/)
  assert.match(layoutIssues(observe(faces, 48))[0], /requires 48/)
  assert.match(layoutIssues(observe(faces.with(0, 'rgba16float'), 48, label))[0], /requires 48/)
  assert.match(layoutIssues(observe(['unknown']))[0], /Unknown WebGPU color target format/)
})

test('a wide device cannot certify nonportable or unmeasured layouts', () => {
  const report = observe(['rgba8unorm'])
  const beyond = { ...report, exceedsBaseline: ['maxInterStageShaderVariables'] }
  assert.match(layoutIssues(beyond)[0], /maxInterStageShaderVariables exceeds the core/)
  assert.match(layoutIssues({ ...report, unknownInterfaces: 1 })[0], /Unmeasured stage/)
  assert.match(layoutIssues({ ...report, unknownGroups: 1 })[0], /Unmeasured bind/)
})

if (process.argv.includes('--gpu')) {
  test('layout peaks include vertex location gaps, interface slots and per-stage resources across groups', async () => {
    const result = await withGPUPage(async page => {
      await page.evaluate(watchLayouts, true)
      return page.evaluate(async () => {
        const { device } = window.fixture
        const module = device.createShaderModule({ code: `
          struct Out {
            @builtin(position) position: vec4f,
            @location(0) uv: vec2f,
            @location(1) color: vec4f,
          }
          @vertex fn build(@location(0) position: vec2f, @location(5) uv: vec2f) -> Out {
            return Out(vec4f(position,0.,1.), uv, vec4f(1.));
          }
          @fragment fn finish(v: Out, @builtin(front_facing) front: bool) -> @location(0) vec4f {
            return v.color * select(v.uv.y, v.uv.x, front);
          }
        ` })
        const vertex = GPUShaderStage.VERTEX, fragment = GPUShaderStage.FRAGMENT
        const layout = device.createPipelineLayout({ bindGroupLayouts: [
          device.createBindGroupLayout({ entries: [
            { binding: 0, visibility: fragment | vertex, texture: {} },
            { binding: 1, visibility: fragment, sampler: {} },
            { binding: 2, visibility: vertex, buffer: {} },
          ] }),
          device.createBindGroupLayout({ entries: [
            { binding: 0, visibility: fragment, texture: {} },
            { binding: 1, visibility: vertex, sampler: {} },
          ] }),
        ] })
        await device.createRenderPipelineAsync({
          layout, vertex: { module, entryPoint: 'build', buffers: [0, 5].map(shaderLocation => ({
            arrayStride: 8, attributes: [{ format: 'float32x2', offset: 0, shaderLocation }],
          })) },
          fragment: { module, entryPoint: 'finish', targets: [{ format: 'rgba8unorm' }] },
        })
        device.createComputePipeline({ layout: 'auto', compute: {
          module: device.createShaderModule({ code: '@group(0) @binding(0) var<storage,read_write> outData: array<f32>; @compute @workgroup_size(1) fn main() { outData[0] = 1.; }' }),
        } })
        return window.layoutReport
      })
    })
    assert.equal(result.render, 1)
    assert.equal(result.compute, 1)
    assert.equal(result.implicitLayouts, 1)
    assert.equal(result.implicitBounds.maxStorageBuffersPerShaderStage, 1)
    assert.equal(result.unknownInterfaces, 0)
    assert.equal(result.unknownGroups, 0)
    assert.deepEqual(result.exceedsDevice, [])
    assert.deepEqual(result.exceedsBaseline, [])
    assert.equal(result.peaks.maxVertexBuffers, 2)
    assert.equal(result.peaks.maxVertexAttributes, 6)
    assert.equal(result.peaks.maxVertexBufferArrayStride, 8)
    assert.equal(result.peaks.maxInterStageShaderVariables, 3)
    assert.equal(result.peaks.maxColorAttachmentBytesPerSample, 8)
    assert.equal(result.peaks.maxSampledTexturesPerShaderStage, 2)
    assert.equal(result.peaks.maxSamplersPerShaderStage, 1)
    assert.equal(result.peaks.maxUniformBuffersPerShaderStage, 1)
    assert.equal(result.peaks.maxBindGroups, 2)
    assert.deepEqual(result.pipelines[0].inputs, [[0, 'position'], [5, 'uv']])
  })

  test('production reflection filter selects three faces on a baseline device and six when granted', async () => {
    const { result, requested } = await withGPUPage(async page => {
      await page.evaluate(watchLayouts, true)
      return page.evaluate(async () => {
        const { probeFilter } = await import('/src/sandbox/view/probeLevels.ts')
        const requested = []
        for (const bytes of [32, 48]) {
          const adapter = await navigator.gpu.requestAdapter()
          if (!adapter) throw Error('No WebGPU adapter for reflection filter proof')
          if (bytes === 48 && adapter.limits.maxColorAttachmentBytesPerSample < bytes) break
          requested.push(bytes)
          const device = await adapter.requestDevice({ requiredLimits: { maxColorAttachmentBytesPerSample: bytes } })
          try { await probeFilter(device) } finally { device.destroy() }
        }
        return { result: window.layoutReport, requested }
      })
    }, { autoOpen: false })
    const wide = requested.includes(48)
    assert.deepEqual(result.granted.map(limits => limits.maxColorAttachmentBytesPerSample), requested)
    assert.deepEqual(result.pipelines.map(({ usage }) =>
      [usage.maxColorAttachments, usage.maxColorAttachmentBytesPerSample]), wide ? [[3, 24], [6, 48]] : [[3, 24]])
    assert.deepEqual(result.exceedsBaseline, wide ? ['maxColorAttachmentBytesPerSample'] : [])
    assert.deepEqual(layoutIssues(result), [])
  })
}
