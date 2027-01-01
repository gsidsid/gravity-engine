import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import { coverPiece, footprints } from './footprints.ts'
import { afterDraws } from '../../gpu/commands.ts'
import { DispatchSlots, lightView } from './dispatch.ts'
import type { SunPlane } from './sunmap.ts'

/** Site-local geometry, before chart bending or any camera visibility cuts. */
export type Silhouette = {
  position: ArrayLike<number>
  index: ArrayLike<number>
  matrices: Float32Array
  /** Unplaced prototype extrema, before any pose or site transform. */
  limits?: readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number]
}
type Batch = { first: number; last: number; triangles: number; vertex: number; index: number; pose: number }
type Projection = { kind: 'roof'; plan: readonly number[] } | { kind: 'sun'; plane: SunPlane }

// The survey rays of either map are parallel. Each triangle can instead
// write its height in that basis directly. Max blending selects the nearest
// intersection, including across turns. The roof's empty value is the
// lowest shelter height, well below the datum of the working surfaces.
const shader = /* wgsl */ `
struct Chart { box: vec4f, across: vec4f, up: vec4f, toward: vec4f }
@group(0) @binding(0) var<uniform> chart: Chart;
struct Projected { @builtin(position) clip: vec4f, @location(0) height: f32 }
@vertex fn project(@location(0) p: vec3f, @location(1) a: vec3f, @location(2) b: vec3f,
                   @location(3) c: vec3f, @location(4) d: vec3f) -> Projected {
  let site = mat3x3f(a, b, c) * p + d;
  var point: vec2f;
  var h: f32;
  var reach: f32;
  if (chart.toward.y == 0.) {
    let slope = select(vec2f(.0003, .0002), vec2f(.0002, .0003), chart.toward.w > 0.);
    point = site.xz - slope * (900. - site.y);
    h = site.y;
    reach = 1000.;
  } else {
    point = vec2f(dot(site, chart.across.xyz), dot(site, chart.up.xyz));
    h = dot(site, chart.toward.xyz) + point.y * chart.up.y / chart.toward.y;
    reach = 2700.;
  }
  let uv = (point - chart.box.xy) / chart.box.zw;
  return Projected(vec4f(2. * uv.x - 1., 1. - 2. * uv.y, (h + 100.) / reach, 1.), h);
}
@fragment fn height(@location(0) h: f32) -> @location(0) f32 { return h; }
`

// A budget may cut inside a large building or a row of repeated structures.
// Only the two boundary instances can require partial geometry.
export function projectRange(pass: Pick<GPURenderPassEncoder, 'drawIndexed'>, batch: Batch, start: number, end: number) {
  const { vertex, index, pose, triangles } = batch
  const a = Math.max(batch.first, start), b = Math.min(batch.last, end)
  if (a >= b) return
  let instance = pose + Math.floor((a - batch.first) / triangles)
  let remaining = b - a
  const offset = (a - batch.first) % triangles
  if (offset) {
    const count = Math.min(remaining, triangles - offset)
    pass.drawIndexed(count * 3, 1, index + offset * 3, vertex, instance++)
    remaining -= count
  }
  const whole = Math.floor(remaining / triangles)
  if (whole) pass.drawIndexed(triangles * 3, whole, index, vertex, instance)
  const tail = remaining % triangles
  if (tail) pass.drawIndexed(tail * 3, 1, index, vertex, instance + whole)
}

export class Silhouettes {
  readonly prepared: Promise<void>
  private readonly engine: WebGPUEngine
  private readonly slots: DispatchSlots<GPUBindGroup>
  private pipeline?: GPURenderPipeline
  private failure?: Error
  private local?: GPURenderPipeline
  private readonly patches = new Map<number, {
    color: GPUTexture; depth: GPUTexture; height: GPUTextureView; top: GPUTextureView
  }>()
  private readonly batches: (Batch & { shape: Silhouette; boxes?: Float32Array })[] = []
  private readonly buffers: GPUBuffer[] = []
  triangles = 0

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const device = engine._device, label = 'Survey • silhouette'
    const module = device.createShaderModule({ label, code: shader })
    this.slots = new DispatchSlots(engine, label, 16, 1)
    const max = { operation: 'max', srcFactor: 'one', dstFactor: 'one' } as const
    const vertex: GPUVertexState = { module, entryPoint: 'project', buffers: [
      { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
      { arrayStride: 64, stepMode: 'instance', attributes: [0, 1, 2, 3].map(i =>
        ({ shaderLocation: i + 1, offset: 16 * i, format: 'float32x3' as const })) },
    ] }
    this.prepared = Promise.all([
      device.createRenderPipelineAsync({
        label, layout: 'auto', vertex,
        fragment: { module, entryPoint: 'height', targets: [{ format: 'r16float', blend: { color: max, alpha: max } }] },
      }),
      device.createRenderPipelineAsync({
        label: 'Survey • shelter', layout: 'auto', vertex,
        fragment: { module, entryPoint: 'height', targets: [{ format: 'r32float' }] },
        depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'greater-equal' },
      }),
    ]).then(([map, local]) => { this.pipeline = map; this.local = local }, error => { this.failure = error })
  }

  ready() {
    if (this.failure) throw this.failure
    return !!this.pipeline
  }

  upload(shapes: Iterable<Silhouette>) {
    this.clear()
    const list = Array.from(shapes).filter(s => s.index.length && s.matrices.length)
    let vertices = 0, indices = 0, poses = 0
    for (const s of list) {
      const first = this.triangles, triangles = s.index.length / 3
      this.triangles += triangles * s.matrices.length / 16
      this.batches.push({ shape: s, first, last: this.triangles, triangles, vertex: vertices, index: indices, pose: poses })
      vertices += s.position.length / 3
      indices += s.index.length
      poses += s.matrices.length / 16
    }
    if (!list.length) return
    const allocate = (size: number, usage: number, kind: string) => {
      const buffer = this.engine._device.createBuffer({
        label: 'Survey • ' + kind, size, usage, mappedAtCreation: true,
      })
      this.buffers.push(buffer)
      return buffer.getMappedRange()
    }
    const points = new Float32Array(allocate(12 * vertices, GPUBufferUsage.VERTEX, 'vertices'))
    const places = new Float32Array(allocate(64 * poses, GPUBufferUsage.VERTEX, 'poses'))
    const order = new Uint32Array(allocate(4 * indices, GPUBufferUsage.INDEX, 'indices'))
    list.forEach((shape, i) => {
      const b = this.batches[i]
      points.set(shape.position, b.vertex * 3)
      places.set(shape.matrices, b.pose * 16)
      order.set(shape.index, b.index)
    })
    for (const buffer of this.buffers) buffer.unmap()
  }

  private bind(pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, p: Projection, local = false) {
    const { engine, slots } = this
    const device = engine._device, slot = slots.next()
    const { data, uniforms } = slot
    if (p.kind === 'roof') {
      data.set(p.plan)
      data.fill(0, 4)
    } else {
      data.set(p.plane.box)
      data.set(p.plane.across, 4)
      data.set(p.plane.up, 8)
      data.set(p.plane.toward, 12)
    }
    data[15] = Number(local)
    device.queue.writeBuffer(uniforms, 0, data)
    const group = slots.find(slot, pipeline, uniforms, () => device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniforms } }],
    }))
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.setVertexBuffer(0, this.buffers[0])
    pass.setVertexBuffer(1, this.buffers[1])
    pass.setIndexBuffer(this.buffers[2], 'uint32')
  }

  draw(target: InternalTexture, p: Projection, first: number, count: number) {
    const { engine, pipeline } = this
    if (!pipeline) throw Error('Unprepared site projection')
    const pass = afterDraws(engine).beginRenderPass({
      label: 'Survey • ' + p.kind,
      colorAttachments: [{ view: lightView(target), loadOp: first ? 'load' : 'clear', storeOp: 'store',
        clearValue: [p.kind === 'roof' ? -50 : -4000, 0, 0, 0] }],
    })
    if (this.batches.length) {
      this.bind(pass, pipeline, p)
      for (const batch of this.batches) projectRange(pass, batch, first, first + count)
    }
    pass.end()
  }

  /** Depth testing selects the topmost face while R32F preserves
   * centimetre relief on elevated platforms. Render one complete patch,
   * including empty sky, then copy it into the wrapping sheet. */
  skyline(target: InternalTexture, box: readonly number[], texel: number, size: number) {
    const { engine, local } = this
    if (!local) throw Error('Unprepared snow projection')
    let patch = this.patches.get(size)
    if (!patch) {
      const color = engine._device.createTexture({
        label: 'Snow • upper surface', size: [size, size], format: 'r32float',
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      })
      const depth = engine._device.createTexture({
        label: 'Snow • shelter depth', size: [size, size], format: 'depth24plus',
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      })
      patch = { color, depth, height: color.createView(), top: depth.createView() }
      this.patches.set(size, patch)
    }
    const span = size * texel
    const pass = afterDraws(engine).beginRenderPass({
      label: 'Survey • local snow',
      colorAttachments: [{ view: patch.height, loadOp: 'clear', storeOp: 'store', clearValue: [-200, 0, 0, 0] }],
      depthStencilAttachment: { view: patch.top, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' },
    })
    if (this.batches.length) {
      this.bind(pass, local, { kind: 'roof', plan: [box[0], box[1], span, span] }, true)
      for (const b of this.batches)
        coverPiece(pass, b, b.boxes ??= footprints(b.shape), box[0], box[1], span)
    }
    pass.end()
    const texture = target._hardwareTexture!.underlyingResource as GPUTexture
    engine._renderEncoder.copyTextureToTexture({ texture: patch.color }, { texture, origin: [box[2], box[3]] }, [size, size])
  }

  clear() {
    for (const buffer of this.buffers) this.engine._bufferManager.releaseBuffer(buffer)
    this.buffers.length = this.batches.length = this.triangles = 0
  }
  dispose() {
    this.clear()
    this.slots.dispose()
    for (const patch of this.patches.values()) {
      this.engine._textureHelper.releaseTexture(patch.color)
      this.engine._textureHelper.releaseTexture(patch.depth)
    }
    this.patches.clear()
  }
}
