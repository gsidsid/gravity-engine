import { compute } from '../../gpu/commands.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { WebGPUHardwareTexture } from '@babylonjs/core/Engines/WebGPU/webgpuHardwareTexture'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import { DispatchSlots } from './dispatch'
import type { Recipe } from './recipes'
import { surfaceShader } from './surface.wgsl.ts'

// A strip owns a mip row exactly when it completes the last source row
// of that footprint. The two maps share one reduction for each level.
const mipShader = /* wgsl */ `
@group(0) @binding(0) var linearClamp: sampler;
@group(0) @binding(1) var grain: texture_2d_array<f32>;
@group(0) @binding(2) var finish: texture_2d_array<f32>;
@group(0) @binding(3) var outGrain: texture_storage_2d_array<rgba8unorm, write>;
@group(0) @binding(4) var outFinish: texture_storage_2d_array<rgba8unorm, write>;
@group(1) @binding(0) var<uniform> strip: vec4f;

@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(outGrain);
  let divisor = u32(strip.w) / size.x;
  let pixel = id.xy + vec2u(0u, u32(strip.x) / divisor);
  if (pixel.x >= size.x || pixel.y >= u32(strip.y) / divisor) { return; }
  let uv = (vec2f(pixel) + .5) / vec2f(size);
  let sheet = i32(strip.z);
  textureStore(outGrain, pixel, sheet, textureSampleLevel(grain, linearClamp, uv, sheet, 0.));
  textureStore(outFinish, pixel, sheet, textureSampleLevel(finish, linearClamp, uv, sheet, 0.));
}`

type Layer = { recipe: Recipe | undefined; range: number; forms: (number[] | undefined)[] }

// Changing planet or regenerating a material library changes only uniforms
// and texture views. A recovered device always gets its own programs.
type Library = {
  module: GPUShaderModule
  mips: Promise<GPUComputePipeline>
  port?: Promise<GPUComputePipeline>
  ground?: Promise<GPUComputePipeline>
}
const libraries = new WeakMap<GPUDevice, Library>()
function programs(device: GPUDevice, ground: boolean) {
  let library = libraries.get(device)
  if (!library) {
    const module = device.createShaderModule({ label: 'Surface recipes', code: surfaceShader })
    const mip = device.createShaderModule({ label: 'Surface mips', code: mipShader })
    const mips = device.createComputePipelineAsync({
      label: 'Surface mips', layout: 'auto', compute: { module: mip, entryPoint: 'reduce' },
    })
    libraries.set(device, library = { module, mips })
  }
  const kind = ground ? 'ground' : 'port'
  const paint = library[kind] ??= device.createComputePipelineAsync({
    label: 'Surface recipes • ' + kind, layout: 'auto',
    compute: { module: library.module, entryPoint: 'paint', constants: { ground: Number(ground) } },
  })
  return Promise.all([paint, library.mips])
}

/** Constant part of Material after its per-strip header. */
export function packMaterial(size: number, ground: number, i: number, { recipe, range, forms }: Layer) {
  const data = new Float32Array(28 * 4)
  data.set([ground ? -1 : i, size, 100 + i * 977 + ground * 131, range])
  if (recipe) {
    const { gain, skew, slope, hue, ramp, gloss, rough, follow, axis } = recipe
    for (let j = 0; j < 9; ++j) data.set([gain[j], skew[j], slope[j], hue[j]], (1 + j) * 4)
    for (let j = 0; j < 12; ++j) data.set([...ramp[j], gloss[j] ?? 0], (10 + j) * 4)
    data.set([...rough, follow], 22 * 4)
    data.set(axis, 23 * 4)
  }
  forms.forEach((form, j) => { if (form) data.set(form, (24 + j) * 4) })
  return data
}

export function computeSurfaces(engine: WebGPUEngine, maps: InternalTexture[], size: number,
  ground: number, layers: Layer[]) {
  const device = engine._device
  const data = layers.map((layer, i) => packMaterial(size, ground, i, layer))
  const slots = new DispatchSlots<{ paint: GPUBindGroup; strip: GPUBindGroup }>(
    engine, 'Surface recipe', data[0].length + 4, 1)
  const [grain, finish] = maps.map(t => t._hardwareTexture as WebGPUHardwareTexture)
  let pipelines: [GPUComputePipeline, GPUComputePipeline] | undefined
  let failure: unknown
  programs(device, !!ground).then(result => { pipelines = result }, error => { failure = error })

  const views: GPUBindGroup[] = []
  function prepareMips(pipeline: GPUComputePipeline) {
    const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    const layout = pipeline.getBindGroupLayout(0)
    const view = (map: WebGPUHardwareTexture, baseMipLevel: number) =>
      map.underlyingResource!.createView({ dimension: '2d-array', baseMipLevel, mipLevelCount: 1 })
    let a = grain.viewForWriting!, b = finish.viewForWriting!
    for (let level = 1; level < grain.underlyingResource!.mipLevelCount; level++) {
      const nextA = view(grain, level), nextB = view(finish, level)
      views.push(device.createBindGroup({
        layout,
        entries: [sampler, a, b, nextA, nextB].map((resource, binding) => ({ binding, resource })),
      }))
      a = nextA
      b = nextB
    }
  }

  return {
    ready() {
      if (failure) throw failure
      return !!pipelines
    },
    draw(i: number, from: number, rows: number) {
      const [paint, reduce] = pipelines!
      const slot = slots.next()
      const bindings = slots.find(slot, grain, finish, () => ({
        paint: device.createBindGroup({
          layout: paint.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: slot.uniforms } },
            { binding: 1, resource: grain.viewForWriting! },
            { binding: 2, resource: finish.viewForWriting! },
          ],
        }),
        strip: device.createBindGroup({
          layout: reduce.getBindGroupLayout(1),
          entries: [{ binding: 0, resource: { buffer: slot.uniforms, size: 16 } }],
        }),
      }))
      const end = from + rows
      slot.data.set([from, end, i, size])
      slot.data.set(data[i], 4)
      device.queue.writeBuffer(slot.uniforms, 0, slot.data)
      if (!views.length) prepareMips(reduce)
      let dispatches = 0, workgroups = 0
      compute(engine, { label: 'Surfaces • generator' }, pass => {
        function dispatch(x: number, y: number) {
          pass.dispatchWorkgroups(x, y)
          dispatches++
          workgroups += x * y
        }
        pass.setPipeline(paint)
        pass.setBindGroup(0, bindings.paint)
        dispatch(Math.ceil(size / 16), Math.ceil(rows / 16))
        pass.setPipeline(reduce)
        pass.setBindGroup(1, bindings.strip)
        // All sizes are powers of two. A cut through an odd row waits
        // for its partner and then propagates up the pyramid exactly once.
        for (let level = 1; level <= views.length; level++) {
          const completed = (end >> level) - (from >> level)
          if (!completed) break
          pass.setBindGroup(0, views[level - 1])
          dispatch(Math.ceil((size >> level) / 8), Math.ceil(completed / 8))
        }
      })
      return { dispatches, workgroups }
    },
    dispose() {
      // The last dispatch may still be waiting for endFrame's submission.
      engine.onEndFrameObservable.addOnce(() => slots.dispose())
      views.length = 0
    },
  }
}
