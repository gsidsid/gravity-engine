import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import { lightView } from '../sandbox/light/dispatch.ts'

// RaySynapse engine/device/depth-pyramid.hpp, db56dccc. The first
// reduction includes the last row and column even on an odd surface.
export const mipLimit = 16
const constants = 16 * (mipLimit + 1)
const label = 'RaySynapse • occlusion'

export function pyramidSize(width: number, height: number) {
  const block = new ArrayBuffer(constants)
  const screen = new Float32Array(block, 0, 4), mips = new Uint32Array(block, 16)
  screen[0] = width
  screen[1] = height
  let levels = 0, texels = 0
  do {
    width = Math.ceil(width / 2)
    height = Math.ceil(height / 2)
    mips.set([texels, width, height], levels++ * 4)
    texels += width * height
  } while (Math.max(width, height) > 1 && levels < mipLimit)
  return { block, mips, levels, texels }
}

async function programs(device: GPUDevice) {
  // These are the two native depth-pyramid.slang compute programs, taken
  // directly from the pinned hidden pack. Stage's ordinary hidden draws
  // expect a packed model. Gravity's curved streets consume the same
  // farthest-depth hierarchy with their own surveyed boxes instead.
  const { first, reduce } = await import('virtual:raysynapse-depth')
  const visibility = GPUShaderStage.COMPUTE
  const build = (code: string, extra: GPUBindGroupLayoutEntry) => {
    const bindings = device.createBindGroupLayout({ label, entries: [
      { binding: 0, visibility, buffer: { minBindingSize: constants } },
      { binding: 1, visibility, buffer: { type: 'storage' } },
      extra,
    ] })
    return device.createComputePipelineAsync({
      label, layout: device.createPipelineLayout({ label, bindGroupLayouts: [bindings] }),
      compute: { module: device.createShaderModule({ label, code }), entryPoint: 'depthPyramid' },
    })
  }
  return Promise.all([
    build(first, { binding: 2, visibility, texture: { sampleType: 'unfilterable-float' } }),
    build(reduce, { binding: 3, visibility, buffer: { minBindingSize: 16 } }),
  ])
}

type Programs = Awaited<ReturnType<typeof programs>>
const compiled = new WeakMap<GPUDevice, Promise<Programs>>()
export function preparePyramid(device: GPUDevice) {
  let pending = compiled.get(device)
  if (!pending) compiled.set(device, pending = programs(device))
  return pending
}

/** Rebuild from the *current* opaque draws within the existing visibility
 * pass. No readback and no previous camera's depth after a cut. Only the
 * image contents change until the camera resizes. */
export function createPyramid(engine: WebGPUEngine, programs: Programs, depth: InternalTexture) {
  const device = engine._device, pool = engine._bufferManager
  const { mips, levels, texels, block } = pyramidSize(depth.width, depth.height)
  const stride = Math.max(device.limits.minUniformBufferOffsetAlignment, 16)
  const start = Math.ceil(constants / stride) * stride
  const data = new Uint32Array((start + (levels - 1) * stride) / 4)
  data.set(new Uint32Array(block))
  for (let i = 1; i < levels; i++) data[(start + (i - 1) * stride) / 4] = i - 1
  const view = pool.createBuffer(data, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST, label)
  const image = pool.createBuffer(texels * 4, GPUBufferUsage.STORAGE, label)
  const frame = { buffer: view.underlyingResource, size: constants }
  const pixels = { buffer: image.underlyingResource }
  const steps = Array.from({ length: levels }, (_, i) => {
    const pipeline = programs[i ? 1 : 0]
    const extra = !i
      ? { binding: 2, resource: lightView(depth) }
      : { binding: 3, resource: { buffer: view.underlyingResource, offset: start + (i - 1) * stride, size: 16 } }
    const binding = device.createBindGroup({
      label, layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: frame }, { binding: 1, resource: pixels }, extra],
    })
    return { binding, pipeline, x: Math.ceil(mips[4*i + 1]/8), y: Math.ceil(mips[4*i + 2]/8) }
  })
  return {
    depth, pixels, frame,
    encode(pass: GPUComputePassEncoder) {
      for (const { binding, pipeline, x, y } of steps) {
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, binding)
        pass.dispatchWorkgroups(x, y)
      }
    },
    dispose() {
      pool.releaseBuffer(image)
      pool.releaseBuffer(view)
    },
  }
}
