// GRAVITY_BROWSER=chromium node tests/gpu-layouts.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { watchLayouts } from '../scripts/gpu-layouts.mjs'
import { withGPUPage } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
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
    assert.equal(result.peaks.maxSampledTexturesPerShaderStage, 2)
    assert.equal(result.peaks.maxSamplersPerShaderStage, 1)
    assert.equal(result.peaks.maxUniformBuffersPerShaderStage, 1)
    assert.equal(result.peaks.maxBindGroups, 2)
    assert.deepEqual(result.pipelines[0].inputs, [[0, 'position'], [5, 'uv']])
  })
