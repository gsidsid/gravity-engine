import { Constants } from '@babylonjs/core/Engines/constants.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { compute, submission } from './commands.ts'

// World-space textures belong to the landscape. Their producers run once
// ahead of all views, including the six faces of a reflection. A view that
// changed its mind before encoding only pays for the latest request.
export type FieldKernel = {
  readonly label: string
  readonly code: string
  readonly stages: readonly string[]
  readonly inputs: number
  readonly scratch?: boolean
  /** Vertically stacked pages. Each dispatch writes a single square. */
  readonly pages?: number
}

type Words = Uint32Array<ArrayBuffer> | Float32Array<ArrayBuffer>
type Produce = () => readonly Words[] | undefined
type Program = { layout: GPUBindGroupLayout; pipelines: GPUComputePipeline[] }
type Slot = { inputs: GPUBuffer[]; group?: GPUBindGroup }

const format = 'rgba8unorm'

// The previous level and the destination are separate subresources.
// Sampling at the centre of a destination pixel also handles odd extents.
const reduce = /* wgsl */ `
@group(0) @binding(0) var fine: texture_2d<f32>;
@group(0) @binding(1) var coarse: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var bilinear: sampler;

@compute @workgroup_size(8,8)
fn filterField(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(coarse);
  if (any(id.xy >= size)) { return; }
  let uv = (vec2f(id.xy) + .5) / vec2f(size);
  textureStore(coarse, id.xy, textureSampleLevel(fine, bilinear, uv, 0.));
}
`

export class Fields {
  readonly engine: WebGPUEngine
  readonly device: GPUDevice
  private readonly programs = new Map<FieldKernel, Program>()
  private readonly pending = new Map<Field, Produce>()
  private readonly retired: GPUBuffer[] = []
  private failure?: Error
  private compiling = 0
  private serial = -1
  filter?: GPUComputePipeline

  constructor(engine: WebGPUEngine, kernels: readonly FieldKernel[]) {
    this.engine = engine
    const device = this.device = engine._device
    const label = 'World field mips'
    const module = device.createShaderModule({ label, code: reduce })
    this.prepare(label, device.createComputePipelineAsync({
      label, layout: 'auto', compute: { module, entryPoint: 'filterField' },
    }).then(filter => { this.filter = filter }))
    for (const kernel of kernels) this.add(kernel)
  }

  private prepare(label: string, job: Promise<void>) {
    this.compiling++
    void job.then(() => { this.compiling-- }, error => {
      this.failure ??= Error(`${label}: ${error}`, { cause: error })
    })
  }

  private add(kernel: FieldKernel) {
    const { label, code, stages, inputs, scratch } = kernel
    const { device } = this
    const visibility = GPUShaderStage.COMPUTE
    const entries: GPUBindGroupLayoutEntry[] = [{ binding: 0, visibility, storageTexture: { format } }]
    for (let i = 0; i < inputs; i++)
      entries.push({ binding: i + 1, visibility, buffer: { type: 'read-only-storage' } })
    if (scratch) entries.push({ binding: inputs + 1, visibility, buffer: { type: 'storage' } })
    const bindings = device.createBindGroupLayout({ label, entries })
    const layout = device.createPipelineLayout({ label, bindGroupLayouts: [bindings] })
    const module = device.createShaderModule({ label, code })
    const pipelines = Promise.all(stages.map(entryPoint => device.createComputePipelineAsync({
      label: label + ' • ' + entryPoint, layout, compute: { module, entryPoint },
    })))
    this.prepare(label, pipelines.then(pipelines => { this.programs.set(kernel, { layout: bindings, pipelines }) }))
  }

  ready() {
    if (this.failure) throw this.failure
    return this.compiling === 0
  }

  schedule(field: Field, produce: Produce) { this.pending.set(field, produce) }
  cancel(field: Field) { this.pending.delete(field) }

  retire(buffer: GPUBuffer) {
    if (this.serial === submission(this.engine)) this.retired.push(buffer)
    else buffer.destroy()
  }

  flush() {
    const serial = submission(this.engine)
    if (serial !== this.serial) {
      for (const buffer of this.retired) buffer.destroy()
      this.retired.length = 0
      this.serial = serial
    }
    if (!this.pending.size) return
    if (!this.ready()) throw Error('World field pipelines are still being prepared')
    compute(this.engine, { label: 'World fields' }, pass => {
      for (const [field, produce] of this.pending) {
        const program = this.programs.get(field.kernel)
        if (!program) throw Error('Unknown field program ' + field.kernel.label)
        const inputs = produce()
        if (inputs) field.encode(pass, program, inputs, serial)
      }
    })
    this.pending.clear()
  }

  dispose() {
    this.pending.clear()
    for (const buffer of this.retired) buffer.destroy()
    this.retired.length = 0
    this.programs.clear()
  }
}

/** A GPU-resident sampled image. Every kernel has an RGBA8 destination,
 * immutable inputs for this submission, and optional f32 scratch per pixel. */
export class Field {
  readonly texture: RawTexture
  readonly kernel: FieldKernel
  private readonly fields: Fields
  private readonly size: number
  private readonly levels: GPUTextureView[]
  private readonly scratch?: GPUBuffer
  private readonly reductions: GPUBindGroup[] = []
  private readonly slots: Slot[] = []
  private serial = -1
  private next = 0
  private disposed = false

  constructor(scene: Scene, fields: Fields, kernel: FieldKernel, size: number, mips = false) {
    this.fields = fields
    this.kernel = kernel
    this.size = size
    const { label, pages = 1 } = kernel
    if (!Number.isInteger(pages) || pages < 1 || (pages > 1 && mips))
      throw RangeError('Invalid page layout for ' + label)
    const texture = this.texture = new RawTexture(null, size, size * pages, Constants.TEXTUREFORMAT_RGBA, scene,
      mips, false, mips ? Constants.TEXTURE_TRILINEAR_SAMPLINGMODE : Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
      Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTURE_CREATIONFLAG_STORAGE)
    texture.name = label
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    const image = texture.getInternalTexture()!._hardwareTexture!.underlyingResource as GPUTexture
    this.levels = Array.from({ length: image.mipLevelCount }, (_, baseMipLevel) =>
      image.createView({ label, baseMipLevel, mipLevelCount: 1 }))
    if (kernel.scratch) this.scratch = fields.device.createBuffer({
      label, size: size * size * 4, usage: GPUBufferUsage.STORAGE,
    })
  }

  schedule(produce: Produce) {
    if (this.disposed) throw Error('Disposed world field ' + this.kernel.label)
    this.fields.schedule(this, produce)
  }

  encode(pass: GPUComputePassEncoder, program: Program, data: readonly Words[], serial: number) {
    const { fields, size, kernel: { label, inputs } } = this
    if (data.length !== inputs) throw Error('Wrong number of inputs for ' + label)
    if (this.serial !== serial) {
      this.serial = serial
      this.next = 0
    }
    const index = this.next++
    const slot: Slot = this.slots[index] ??= { inputs: [] }
    for (let i = 0; i < inputs; i++) {
      const bytes = data[i].byteLength
      let buffer = slot.inputs[i]
      if (!buffer || buffer.size < bytes) {
        if (buffer) fields.retire(buffer)
        const capacity = Math.max(32, bytes, (buffer?.size ?? 0) * 2)
        buffer = slot.inputs[i] = fields.device.createBuffer({
          label, size: capacity, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        })
        slot.group = undefined
      }
      if (bytes) fields.device.queue.writeBuffer(buffer, 0, data[i])
    }
    if (!slot.group) {
      const buffers = this.scratch ? [...slot.inputs, this.scratch] : slot.inputs
      slot.group = fields.device.createBindGroup({ label, layout: program.layout, entries: [
        { binding: 0, resource: this.levels[0] },
        ...buffers.map((buffer, i) => ({ binding: i + 1, resource: { buffer } })),
      ] })
    }
    pass.setBindGroup(0, slot.group)
    const width = Math.ceil(size / 8)
    for (const pipeline of program.pipelines) {
      pass.setPipeline(pipeline)
      pass.dispatchWorkgroups(width, width)
    }
    if (this.levels.length > 1) this.mips(pass)
  }

  private mips(pass: GPUComputePassEncoder) {
    const { fields, levels, reductions } = this
    const pipeline = fields.filter!
    if (!reductions.length) {
      const layout = pipeline.getBindGroupLayout(0)
      const sampler = fields.device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
      for (let i = 1; i < levels.length; i++) reductions.push(fields.device.createBindGroup({ layout, entries: [
        { binding: 0, resource: levels[i - 1] }, { binding: 1, resource: levels[i] },
        { binding: 2, resource: sampler },
      ] }))
    }
    pass.setPipeline(pipeline)
    let n = this.size
    for (const group of reductions) {
      n >>= 1
      pass.setBindGroup(0, group)
      pass.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(n / 8))
    }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.fields.cancel(this)
    for (const slot of this.slots) for (const buffer of slot.inputs) this.fields.retire(buffer)
    if (this.scratch) this.fields.retire(this.scratch)
    this.texture.dispose()
  }
}
