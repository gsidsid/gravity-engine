import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { WebGPUPipelineContext } from '@babylonjs/core/Engines/WebGPU/webgpuPipelineContext.js'
import { WebGPUDataBuffer } from '@babylonjs/core/Meshes/WebGPU/webgpuDataBuffer.js'

// Babylon already manages stable draw slots, including a new slot
// for a second use with different values in the same submission.
// Give those slots aligned ranges of one allocation. The small page bounds
// excess writes when only the first and last visible owners have changed.
class Page {
  readonly stride: number
  readonly data: Float32Array
  readonly buffer: GPUBuffer
  end = 0
  live = 0
  first = Infinity
  last = 0

  constructor(device: GPUDevice, stride: number) {
    this.stride = stride
    const slots = Math.max(1, Math.min(64, Math.floor(32768 / stride)))
    this.data = new Float32Array(slots * stride / 4)
    this.buffer = device.createBuffer({
      label: 'Flight draw uniforms', size: this.data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })
  }
}

// Retain a distinct Babylon identity for every range. A bind group cached for
// one owner must never be installed for a different offset on the same page.
export class DrawRange extends WebGPUDataBuffer {
  readonly page: Page
  readonly offset: number

  constructor(page: Page, capacity: number, engineId: number) {
    super(page.buffer, capacity)
    this.page = page
    this.engineId = engineId
    this.references = 1
    this.offset = page.end
    page.end += page.stride
    page.live++
  }
}

export class DrawUniforms {
  private readonly tails = new WeakMap<WebGPUPipelineContext | WebGPUEngine, Page>()
  private readonly dirty = new Set<Page>()

  allocate(engine: WebGPUEngine, owner: WebGPUPipelineContext | WebGPUEngine, data: Float32Array) {
    const device = engine._device, alignment = device.limits.minUniformBufferOffsetAlignment
    const stride = Math.ceil(data.byteLength / alignment) * alignment
    let page = this.tails.get(owner)
    if (!page?.live || page.end === page.data.byteLength || page.stride !== stride) {
      this.tails.set(owner, page = new Page(device, stride))
    }
    const range = new DrawRange(page, data.byteLength, engine.uniqueId)
    this.write(range, data)
    return range
  }

  write(range: DrawRange, data: Float32Array, offset = 0, count = data.byteLength) {
    if (offset < 0 || count < 0 || (offset | count) & 3 || count > data.byteLength || offset + count > range.capacity)
      throw RangeError('Draw uniform write outside its binding')
    const page = range.page, start = range.offset + offset
    page.data.set(count === data.byteLength ? data : data.subarray(0, count / 4), start / 4)
    page.first = Math.min(page.first, start)
    page.last = Math.max(page.last, start + count)
    this.dirty.add(page)
  }

  // Babylon 9.40 fills buffer and size from the owner when it builds the
  // group. The preallocated descriptor's offset also needs to follow the
  // owner, including a switch back to the original standalone buffer.
  bind(pipeline: WebGPUPipelineContext, name: 'Mesh' | 'LeftOver', buffer: unknown) {
    const c = pipeline.shaderProcessingContext
    const { groupIndex: group, bindingIndex: binding } = c.availableBuffers[name].binding
    const { index } = c.bindGroupLayoutEntryInfo[group][binding]
    const range = c.bindGroupEntries[group][index].resource as GPUBufferBinding
    range.offset = buffer instanceof DrawRange ? buffer.offset : 0
  }

  flush(queue: GPUQueue) {
    for (const p of this.dirty) {
      queue.writeBuffer(p.buffer, p.first, p.data.buffer, p.first, p.last - p.first)
      p.first = Infinity
      p.last = 0
    }
    this.dirty.clear()
  }
}
