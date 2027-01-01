/** Bindings are immutable for the lifetime of a prepared draw. Addresses
 * inside an allocation are byte offsets. Draw ranges count GPU elements. */
export interface DrawState {
  readonly pipeline: GPURenderPipeline
  readonly groups: readonly GPUBindGroup[]
  readonly vertices: readonly GPUBufferBinding[]
  readonly mergeInstances?: boolean
}
export interface IndexedState extends DrawState {
  readonly index: GPUBufferBinding & { format: GPUIndexFormat }
}
type Instances = { firstInstance?: number; instanceCount?: number }
export type VertexRange = Instances & { firstVertex?: number; vertexCount: number }
export type IndexRange = Instances & { firstIndex?: number; indexCount: number; baseVertex?: number }

/** One ordered stream per render pass. Publishers provide already grouped
 * ranges. Only explicitly mergeable neighbours may become one instance run. */
export class DrawStream {
  private readonly pass: GPURenderPassEncoder
  private state?: DrawState
  private index?: IndexedState['index']
  private first = 0
  private count = 0
  private base = 0
  private start = 0
  private length = 0

  constructor(pass: GPURenderPassEncoder) { this.pass = pass }

  draw(state: DrawState, range: VertexRange) {
    this.append(state, undefined, range.firstVertex ?? 0, range.vertexCount, 0, range)
  }

  indexed(state: IndexedState, range: IndexRange) {
    this.append(state, state.index, range.firstIndex ?? 0, range.indexCount, range.baseVertex ?? 0, range)
  }

  private append(state: DrawState, index: IndexedState['index'] | undefined,
                 first: number, count: number, base: number, range: Instances) {
    const start = range.firstInstance ?? 0, length = range.instanceCount ?? 1
    if (!count || !length) return
    const previous = this.state, pass = this.pass
    if (state === previous && index === this.index && state.mergeInstances && this.length &&
        first === this.first && count === this.count && base === this.base && start === this.start + this.length) {
      this.length += length
      return
    }
    this.flush()
    if (state !== previous) {
      const change = state.pipeline !== previous?.pipeline
      if (change) pass.setPipeline(state.pipeline)
      for (let i = 0; i < state.groups.length; i++) {
        const group = state.groups[i]
        if (change || group !== previous?.groups[i]) pass.setBindGroup(i, group)
      }
      for (let i = 0; i < state.vertices.length; i++) {
        const v = state.vertices[i]
        if (v !== previous?.vertices[i]) pass.setVertexBuffer(i, v.buffer, v.offset, v.size)
      }
      this.state = state
    }
    if (index && index !== this.index)
      pass.setIndexBuffer(index.buffer, index.format, index.offset, index.size)
    this.index = index
    this.first = first
    this.count = count
    this.base = base
    this.start = start
    this.length = length
  }

  flush() {
    if (!this.length) return
    if (this.index) this.pass.drawIndexed(this.count, this.length, this.first, this.base, this.start)
    else this.pass.draw(this.count, this.length, this.first, this.start)
    this.length = 0
  }
}

export interface View {
  readonly viewProjection: Float32Array
  readonly width: number
  readonly height: number
  /** Unique upload slot until the application submits the encoder. */
  readonly slot: number
}

interface Publisher {
  readonly visible: boolean
  draw(stream: DrawStream, view: View): void
  dispose(): void
}

type Recipe = (device: GPUDevice) => GPURenderPipelineDescriptor
type Program = { pipeline?: GPURenderPipeline }

/** Scene geometry shared by all cameras. Queue writes for two cameras on
 * the same encoder must never alias, even when both render the same city. */
export class Geometry {
  readonly device: GPUDevice
  private readonly publishers = new Set<Publisher>()
  private readonly programs = new Map<Recipe, Program>()
  private readonly retired: (() => void)[] = []
  private failure?: Error
  private pending = 0
  private serial = -1
  private slot = 0

  constructor(device: GPUDevice) { this.device = device }

  prepare(recipe: Recipe): Readonly<Program> {
    const previous = this.programs.get(recipe)
    if (previous) return previous
    const descriptor = recipe(this.device), program: Program = {}
    this.programs.set(recipe, program)
    this.pending++
    this.device.createRenderPipelineAsync(descriptor).then(pipeline => {
      program.pipeline = pipeline
      this.pending--
    }, error => {
      this.failure ??= Error(`${descriptor.label}: ${error}`, { cause: error })
    })
    return program
  }

  ready() {
    if (this.failure) throw this.failure
    return !this.pending
  }

  add(publisher: Publisher) {
    this.publishers.add(publisher)
    return () => {
      if (this.publishers.delete(publisher)) publisher.dispose()
    }
  }

  get visible() {
    if (this.failure) throw this.failure
    for (const source of this.publishers) if (source.visible) return true
    return false
  }

  draw(pass: GPURenderPassEncoder, viewProjection: Float32Array, width: number, height: number, serial: number) {
    this.submitted(serial)
    const stream = new DrawStream(pass), view = { viewProjection, width, height, slot: this.slot++ }
    for (const source of this.publishers) if (source.visible) source.draw(stream, view)
    stream.flush()
  }

  // A cell can be evicted after rendering, before the command buffer is
  // submitted. Defer both destruction and writes reusing the vacated range.
  retire(release: () => void) {
    if (this.slot) this.retired.push(release)
    else release()
  }

  submitted(serial: number) {
    if (this.serial === serial) return
    this.serial = serial
    this.slot = 0
    for (const release of this.retired) release()
    this.retired.length = 0
  }

  dispose() {
    this.submitted(this.serial + 1)
    for (const source of this.publishers) source.dispose()
    this.publishers.clear()
    this.programs.clear()
  }
}
