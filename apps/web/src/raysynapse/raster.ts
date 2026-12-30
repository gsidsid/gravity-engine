import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import type { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import type { CloudView } from '../sandbox/sky/cloudscape'
import { lightView } from '../sandbox/light/dispatch.ts'
import { bodyLimit } from '../sandbox/light/motion.ts'
import { bodyStart, flightSurface } from './surface.wgsl.ts'

export interface Fields {
  lit: RenderTargetWrapper
  depth: InternalTexture
  meta: InternalTexture
  emission: InternalTexture
  observer: Matrix
  siteBefore: Matrix
  shipBefore: Matrix
  clouds?: CloudView
  planet?: Vector4
  lens: number[]
  near: number
  far: number
  jitter: number[]
  reset: boolean
  gain: number
  debug: boolean
  cabin: number
  gale: number
  bodies: number
  transforms: Float32Array
}

export interface Lens {
  width: number
  height: number
  jx: number
  jy: number
  phase: number
  preExposure: number
}

type Binding = { away: InternalTexture; group: GPUBindGroup }

/** The deferred materials are a custom draw of the native camera, ahead
 * of forward objects. Never make a second device or copy a canvas. */
export class SurfacePass {
  readonly prepared: Promise<GPURenderPipeline>
  private readonly layout: GPUBindGroupLayout
  private readonly engine: WebGPUEngine
  private readonly sampler: GPUSampler
  private readonly buffer: GPUBuffer
  private readonly data = new Float32Array(bodyStart + bodyLimit * 16)
  private readonly groups = new WeakMap<RenderTargetWrapper, WeakMap<InternalTexture, Binding>>()

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const device = engine._device, visibility = GPUShaderStage.FRAGMENT
    const label = 'RaySynapse • planetary surfaces'
    this.sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.buffer = device.createBuffer({ label, size: this.data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.layout = device.createBindGroupLayout({
      label, entries: [
        { binding: 0, visibility, buffer: {} },
        { binding: 1, visibility, sampler: { type: 'filtering' } },
        { binding: 2, visibility, texture: {} },
        { binding: 3, visibility, texture: { sampleType: 'unfilterable-float' } },
        ...[4, 5, 6, 7].map(binding => ({ binding, visibility, texture: {} })),
      ],
    })
    const module = device.createShaderModule({ label, code: flightSurface })
    this.prepared = device.createRenderPipelineAsync({
      label, layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'surface', targets: [{ format: 'rgba16float' }, { format: 'rgba16float' }] },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
    })
  }

  // Render-size changes replace the light, depth and material images
  // together. Weather and its two cloud textures alternate independently.
  private bindings(f: Fields) {
    const { engine } = this
    let cache = this.groups.get(f.lit)
    if (!cache) this.groups.set(f.lit, cache = new WeakMap())
    const cloud = f.clouds?.light.getInternalTexture() ?? engine.emptyTexture
    const away = f.clouds?.away.getInternalTexture() ?? engine.emptyTexture
    const previous = cache.get(cloud)
    if (previous?.away === away) return previous.group
    const maps = [f.lit.texture!, f.depth, f.meta, f.emission, cloud, away]
    const group = engine._device.createBindGroup({
      label: 'RaySynapse • planetary fields', layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.buffer } },
        { binding: 1, resource: this.sampler },
        ...maps.map((map, i) => ({ binding: 2 + i, resource: lightView(map) })),
      ],
    })
    cache.set(cloud, { away, group })
    return group
  }

  draw(pass: GPURenderPassEncoder, program: GPURenderPipeline, f: Fields, lens: Lens) {
    const a = this.data
    a.set(f.observer.m)
    a.set(f.siteBefore.m, 16)
    a.set(f.shipBefore.m, 32)
    if (f.clouds) a.set(f.clouds.toScreen.m, 48)
    a.set(f.lens, 64)
    if (f.planet) f.planet.toArray(a, 68)
    else a.fill(0, 68, 72)
    a[72] = f.near
    a[73] = f.far
    a[74] = f.lit.width
    a[75] = f.lit.height
    a[76] = lens.width
    a[77] = lens.height
    a.set(f.jitter, 78)
    a[80] = Number(f.reset)
    a[81] = f.gain
    a[82] = f.cabin
    a[83] = f.gale
    a[84] = f.bodies
    a[85] = Number(!!f.clouds)
    a[86] = Number(f.debug)
    a[87] = lens.preExposure
    if (f.bodies) a.set(f.transforms, bodyStart)
    // RaySynapse submits before render() returns. There is never another
    // unsubmitted camera sharing this buffer, even for consecutive views.
    this.engine._device.queue.writeBuffer(this.buffer, 0, a.buffer, 0, (bodyStart + f.bodies * 16) * 4)
    pass.setPipeline(program)
    pass.setBindGroup(0, this.bindings(f))
    pass.draw(3)
  }

  dispose() { this.buffer.destroy() }
}
