import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import { submission } from './commands.ts'

/**
 * Publish the visible part of an image to a chain of GPU kernels. Each
 * active tile contributes once to each coarser level. Only the 4 counts,
 * the parent masks and the argument records need clearing between views.
 * The entries themselves are never read beyond the published counts.
 *
 * Group 0 belongs to the caller. Group 1 holds the producer's two writable
 * buffers, or only the compact list for a consumer. The INDIRECT buffer
 * cannot also be bound for writes by the dispatch which consumes it.
 */
const levels = 4
const header = levels * 4
const record = 16

export const publishTiles = /* wgsl */ `
@group(1) @binding(0) var<storage,read_write> jobs: array<atomic<u32>>;
@group(1) @binding(1) var<storage,read_write> commands: array<atomic<u32>>;

fn publishTile(tile: vec2u, width: u32) {
  let capacity = (arrayLength(&jobs) - 4u) / 5u;
  let columns = (capacity + 65534u) / 65535u;
  for (var level = 0u; level < 4u; level++) {
    let parent = tile >> vec2u(level);
    if (level > 0u) {
      let seen = 4u + 4u * capacity + parent.y * width + parent.x;
      let bit = 1u << level;
      if ((atomicOr(&jobs[seen], bit) & bit) != 0u) { break; }
    }
    let index = atomicAdd(&jobs[level], 1u);
    atomicStore(&jobs[4u + level * capacity + index], (parent.y << 16u) | parent.x);
    // Keep x within the portable limit even on large output displays.
    // z enumerates the subpixel phases of a strided neighbourhood.
    let arg = 4u * level;
    atomicMax(&commands[arg], index / columns + 1u);
    if (index == 0u) {
      atomicStore(&commands[arg + 1u], columns);
      atomicStore(&commands[arg + 2u], 1u << (2u * level));
    }
  }
}
`

export const readTiles = /* wgsl */ `
@group(1) @binding(0) var<storage,read> jobs: array<u32>;

fn tileAt(group: vec3u, groups: vec3u, level: u32) -> vec2u {
  let index = group.x * groups.y + group.y;
  // Out-of-range workgroups still reach their shared-memory barrier.
  if (index >= jobs[level]) { return vec2u(65535u); }
  let capacity = (arrayLength(&jobs) - 4u) / 5u;
  let tile = jobs[4u + level * capacity + index];
  return vec2u(tile & 65535u, tile >> 16u);
}
`

export class ActiveTiles {
  private readonly engine: WebGPUEngine
  private bindings = new WeakMap<GPUComputePipeline, GPUBindGroup>()
  private readonly label: string
  private capacity = 0
  private serial = -1
  private list?: GPUBuffer
  private readonly commands: GPUBuffer
  private readonly retired: GPUBuffer[] = []

  constructor(engine: WebGPUEngine, label: string) {
    this.engine = engine
    this.label = label
    this.commands = engine._device.createBuffer({
      label: label + ' • dispatch', size: levels * record,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_DST,
    })
  }

  reset(encoder: GPUCommandEncoder, width: number, height: number) {
    const serial = submission(this.engine)
    if (this.serial !== serial) {
      for (const old of this.retired) old.destroy()
      this.retired.length = 0
      this.serial = serial
    }
    const count = width * height
    if (!this.list || this.capacity < count) {
      if (this.list) this.retired.push(this.list)
      this.capacity = 2 ** Math.ceil(Math.log2(count))
      this.list = this.engine._device.createBuffer({
        label: this.label + ' • addresses', size: header + (levels + 1) * 4 * this.capacity,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      })
      this.bindings = new WeakMap()
    }
    encoder.clearBuffer(this.commands)
    encoder.clearBuffer(this.list, 0, header)
    // Only parents in the upper half of the grid can be visited.
    encoder.clearBuffer(this.list, header + levels * 4 * this.capacity, 4 * width * Math.ceil(height / 2))
  }

  private bind(pass: GPUComputePassEncoder, pipeline: GPUComputePipeline, write: boolean) {
    let group = this.bindings.get(pipeline)
    if (!group) {
      const entries = [{ binding: 0, resource: { buffer: this.list! } }]
      if (write) entries.push({ binding: 1, resource: { buffer: this.commands } })
      group = this.engine._device.createBindGroup({ label: this.label, layout: pipeline.getBindGroupLayout(1), entries })
      this.bindings.set(pipeline, group)
    }
    pass.setPipeline(pipeline)
    pass.setBindGroup(1, group)
  }

  publish(pass: GPUComputePassEncoder, pipeline: GPUComputePipeline, width: number, height: number) {
    this.bind(pass, pipeline, true)
    pass.dispatchWorkgroups(width, height)
  }

  dispatch(pass: GPUComputePassEncoder, pipeline: GPUComputePipeline, level = 0) {
    this.bind(pass, pipeline, false)
    pass.dispatchWorkgroupsIndirect(this.commands, level * record)
  }

  dispose() {
    for (const old of this.retired) old.destroy()
    this.retired.length = 0
    this.list?.destroy()
    this.commands.destroy()
  }
}
