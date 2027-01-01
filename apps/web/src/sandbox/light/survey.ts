import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import { afterDraws, compute } from '../../gpu/commands.ts'
import { Sweep } from '../../gpu/work.ts'
import { DispatchSlots, lightView } from './dispatch.ts'
import { surveyShader } from './survey.wgsl.ts'
import type { SunPlane } from './sunmap.ts'

type Projection =
  | { kind: 'roof'; root: number; plan: readonly number[] }
  | { kind: 'sun'; root: number; plane: SunPlane }
  | { kind: 'skyline'; root: number; piece: readonly number[]; texel: number }
  | { kind: 'outline'; roots: readonly [number, number]; low: readonly [number, number]; texel: number }

type Producer = Projection['kind'] | 'settle' | 'coat'
const counters = () => ({ roof: 0, sun: 0, skyline: 0, outline: 0, settle: 0, coat: 0 })
const stripePixels = 256 * 1024

/** Shared across the complete view, including the first frame of a new
 * survey. Costs are upper bounds on BVH queries, with a minimum one unit
 * per output for filters or per posed triangle for parallel projections.
 * They are not a prediction of GPU milliseconds. */
export class SurveyBudget {
  limit = 0
  used = 0
  queued = 0
  readonly encoded = counters()
  readonly pending = counters()
  projected = 0

  begin(launching: boolean, allowance = launching ? 1024 * 1024 : 512 * 1024) {
    if (!Number.isFinite(allowance) || allowance < 0)
      throw RangeError('Invalid survey allowance')
    this.limit = Math.floor(allowance)
    this.used = this.queued = this.projected = 0
    for (const key in this.encoded) this.pending[key as Producer] = this.encoded[key as Producer] = 0
  }

  get remaining() { return this.limit - this.used }

  defer(kind: Producer, count: number, pixels: number) {
    if (count <= 0) return
    this.queued += count
    this.pending[kind] += pixels
  }

  project(kind: 'sun' | 'roof', sweep: Sweep, grant: number, encode: (first: number, count: number) => void) {
    // One render pass per map and turn. Each load/store of a wide
    // attachment can be expensive even when only a few boxes remain.
    const done = sweep.advance(Math.min(grant, this.remaining), encode)
    this.used += done
    this.projected += done
    this.encoded[kind] += done
    if (!sweep.complete) this.defer(kind, 1, sweep.pending)
  }

  advance(kind: Producer, sweep: Sweep, cost: number, encode: (row: number, rows: number) => void, grant = this.remaining) {
    let pixels = Math.floor(Math.min(grant, this.remaining) / cost)
    while (pixels >= sweep.width && !sweep.complete) {
      const done = sweep.advance(Math.min(pixels, stripePixels), encode)
      if (!done) throw RangeError('Survey stripe is wider than the staging buffer')
      this.encoded[kind] += done
      this.used += done * cost
      pixels -= done
    }
    if (!sweep.complete) this.defer(kind, 1, sweep.pending)
    return sweep.complete
  }
}

export interface SurveyWriter {
  write(web: InternalTexture, target: InternalTexture, projection: Projection,
    x: number, y: number, width: number, rows: number): void
  publish(piece: InternalTexture, sheet: InternalTexture, x: number, y: number): void
}

/** A single first-hit pipeline writes both the site and the object's own
 * heights. All cameras and producers reuse the same serial scratch region.
 * Each copy immediately follows its dispatch on the graphics timeline. */
export class Survey implements SurveyWriter {
  private readonly engine: WebGPUEngine
  private readonly slots: DispatchSlots<GPUBindGroup>
  private pipeline?: GPUComputePipeline
  private scratch?: GPUBuffer
  private failure?: Error

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    this.slots = new DispatchSlots(engine, 'Survey stripe', 24, 1)
    const device = engine._device
    const label = 'Survey heights'
    const layout = device.createBindGroupLayout({ label, entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, texture: { sampleType: 'unfilterable-float' } },
      { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
    ] })
    const module = device.createShaderModule({ label, code: surveyShader })
    void device.createComputePipelineAsync({
      label, layout: device.createPipelineLayout({ label, bindGroupLayouts: [layout] }),
      compute: { module, entryPoint: 'heights' },
    }).then(p => { this.pipeline = p }, cause => { this.failure = Error(label + ': ' + cause, { cause }) })
  }

  ready() {
    if (this.failure) throw this.failure
    return !!this.pipeline
  }

  write(web: InternalTexture, target: InternalTexture, p: Projection, x: number, y: number, width: number, rows: number) {
    const { engine, pipeline, slots } = this
    if (!this.ready() || !pipeline) throw Error('Survey heights pipeline is not ready')
    const texture = target._hardwareTexture!.underlyingResource as GPUTexture
    const half = p.kind === 'roof' || p.kind === 'sun'
    const bytesPerRow = width * (half ? 2 : 4)
    if (texture.format !== (half ? 'r16float' : 'r32float') || bytesPerRow % 256 ||
        width * rows > stripePixels || width <= 0 || rows <= 0 ||
        x < 0 || y < 0 || x + width > texture.width || y + rows > texture.height)
      throw RangeError('Invalid ' + p.kind + ' survey stripe')
    const device = engine._device
    const scratch = this.scratch ??= device.createBuffer({
      label: 'Survey stripe', size: stripePixels * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    })
    const slot = slots.next(), { data, uniforms } = slot
    data.set([x, y, width, rows])
    switch (p.kind) {
      case 'roof':
        data.set([0, p.root, 0, 0], 4)
        data.set(p.plan, 8)
        break
      case 'sun':
        data.set([1, p.root, 0, 0], 4)
        data.set(p.plane.box, 8)
        data.set(p.plane.across, 12)
        data.set(p.plane.up, 16)
        data.set(p.plane.toward, 20)
        break
      case 'skyline':
        data.set([2, p.root, 0, p.texel], 4)
        data.set(p.piece, 8)
        break
      case 'outline':
        data.set([3, ...p.roots, p.texel], 4)
        data.set([p.low[0], p.low[1], 0, 0], 8)
    }
    data[15] = 1 / texture.width
    data[19] = 1 / texture.height
    device.queue.writeBuffer(uniforms, 0, data)
    const group = slots.find(slot, web, scratch, () => device.createBindGroup({
      label: 'Survey heights', layout: pipeline.getBindGroupLayout(0), entries: [
        { binding: 0, resource: lightView(web) },
        { binding: 1, resource: { buffer: uniforms } },
        { binding: 2, resource: { buffer: scratch } },
      ],
    }))
    compute(engine, { label: 'Survey • ' + p.kind }, pass => {
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      pass.dispatchWorkgroups(width / 8, Math.ceil(rows / 8))
    })
    afterDraws(engine).copyBufferToTexture({ buffer: scratch, bytesPerRow },
      { texture, origin: { x, y } }, { width, height: rows })
  }

  dispose() {
    this.slots.dispose()
    this.scratch?.destroy()
  }

  publish(piece: InternalTexture, sheet: InternalTexture, x: number, y: number) {
    const from = piece._hardwareTexture!.underlyingResource as GPUTexture
    const to = sheet._hardwareTexture!.underlyingResource as GPUTexture
    afterDraws(this.engine).copyTextureToTexture({ texture: from },
      { texture: to, origin: { x, y } }, { width: from.width, height: from.height })
  }
}
