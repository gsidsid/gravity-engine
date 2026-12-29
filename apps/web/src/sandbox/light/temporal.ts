import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { CloudView } from '../sky/cloudscape'
import { compile } from '../../gpu/shader.ts'
import { DispatchSlots, lightView, type DispatchSlot } from './dispatch'
import { bodyLimit } from './motion'
import { resolveCompute } from './passes'

type Frame = {
  lit: RenderTargetWrapper
  depth: InternalTexture
  meta: InternalTexture
  emission: InternalTexture
  previous: RenderTargetWrapper
  output: RenderTargetWrapper
  observer: Matrix
  siteBefore: Matrix
  shipBefore: Matrix
  clouds?: CloudView
  planet?: Vector4
  lens: number[]
  near: number
  far: number
  jitter: number[]
  age: number
  moving: boolean
  cabin: number
  gale: number
  bodies: number
  transforms: Float32Array
}

type Bindings = WeakMap<InternalTexture, { away: InternalTexture; group: GPUBindGroup }>
const bodyOffset = 88

/** Keep the camera, material labels and reprojection transforms identical to
 * the raster stage. Only the current source neighbourhood is shared. */
export class Temporal {
  private readonly engine: WebGPUEngine
  private readonly nearest: GPUSampler
  private readonly linear: GPUSampler
  private readonly layout: GPUBindGroupLayout
  private program?: GPUComputePipeline
  private failure?: Error
  readonly prepared: Promise<void>
  private readonly slots: DispatchSlots<Bindings>

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    this.slots = new DispatchSlots(engine, 'Light • reprojection', bodyOffset + bodyLimit * 16, 1)
    const device = engine._device
    this.nearest = device.createSampler()
    this.linear = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    const visibility = GPUShaderStage.COMPUTE
    // A real depth32float view needs an explicit unfilterable binding even
    // though a load through a GLSL sampler2D arrives as texture_2d<f32>.
    this.layout = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility, buffer: {} },
      { binding: 1, visibility, sampler: { type: 'non-filtering' } },
      { binding: 2, visibility, sampler: { type: 'filtering' } },
      { binding: 3, visibility, texture: {} },
      { binding: 4, visibility, texture: { sampleType: 'unfilterable-float' } },
      { binding: 5, visibility, texture: {} },
      { binding: 6, visibility, texture: {} },
      { binding: 7, visibility, texture: {} },
      { binding: 8, visibility, texture: {} },
      { binding: 9, visibility, storageTexture: { format: 'rgba16float' } },
      { binding: 10, visibility, texture: {} },
    ] })
    const label = 'Light • temporal resolve'
    this.prepared = compile(engine, resolveCompute(), 'compute')
      .then(code => device.createComputePipelineAsync({
        label, compute: { module: device.createShaderModule({ label, code }) },
        layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      }))
      .then(program => { this.program = program })
    void this.prepared.catch(error => { this.failure = new Error(label + ': ' + String(error)) })
  }

  ready() {
    if (this.failure) throw this.failure
    return !!this.program
  }

  private bind(slot: DispatchSlot<Bindings>, f: Frame) {
    // Changing render size replaces lit, depth, meta and emission together. The two
    // display history images are also paired. Clouds alternate independently.
    const cache = this.slots.find(slot, f.output, f.lit, () => new WeakMap())
    const cloud = f.clouds?.light.getInternalTexture() ?? this.engine.emptyTexture
    const away = f.clouds?.away.getInternalTexture() ?? this.engine.emptyTexture
    const known = cache.get(cloud)
    if (known?.away === away) return known.group
    const maps = [f.lit.texture!, f.depth, f.meta, f.previous.texture!, cloud, away, f.output.texture!, f.emission]
    const group = this.engine._device.createBindGroup({
      label: 'Light • temporal inputs', layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: slot.uniforms } },
        { binding: 1, resource: this.nearest },
        { binding: 2, resource: this.linear },
        ...maps.map((map, i) => ({ binding: 3 + i, resource: lightView(map) })),
      ],
    })
    cache.set(cloud, { away, group })
    return group
  }

  run(f: Frame, times = 1) {
    const { engine } = this
    const slot = this.slots.next(), group = this.bind(slot, f)
    const { width, height } = f.output
    const data = slot.data
    data.set(f.observer.m)
    data.set(f.siteBefore.m, 16)
    data.set(f.shipBefore.m, 32)
    if (f.clouds) data.set(f.clouds.toScreen.m, 48)
    data.set(f.lens, 64)
    if (f.planet) f.planet.toArray(data, 68)
    else data.fill(0, 68, 72)
    data[72] = f.near
    data[73] = f.far
    data[74] = f.lit.width
    data[75] = f.lit.height
    data[76] = width
    data[77] = height
    data.set(f.jitter, 78)
    data[80] = f.age
    data[81] = f.moving ? 1 : 0
    data[82] = f.cabin
    data[83] = f.gale
    data[84] = f.bodies
    data[85] = f.clouds ? 1 : 0
    if (f.bodies) data.set(f.transforms, bodyOffset)
    engine._device.queue.writeBuffer(slot.uniforms, 0, data.buffer, 0, (bodyOffset + f.bodies * 16) * 4)
    engine._endCurrentRenderPass()
    const pass = engine._renderEncoder.beginComputePass({ label: 'Light • temporal resolve' })
    pass.setPipeline(this.program!)
    pass.setBindGroup(0, group)
    for (let i = 0; i < times; ++i) pass.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 8))
    pass.end()
  }

  dispose() { this.slots.dispose() }
}
