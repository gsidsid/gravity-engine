import type { WebGPUDataBuffer } from '@babylonjs/core/Meshes/WebGPU/webgpuDataBuffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { compute, submission } from '../../gpu/commands.ts'
import { storage } from '../../gpu/storage.ts'
import { across } from './footing.ts'
import { quads } from './tile.ts'
import type { Spring } from './morph.ts'

const label = 'Ground • changing heights'
const side = quads + 1, count = side * side
// Keep at most 12.4 MiB per moving chart. More simultaneous springs are
// evaluated by the contact sampler and uploaded like an ordinary grid.
const capacity = 256
const code = /* wgsl */ `
@group(0) @binding(0) var<storage, read> fields: array<f32>;
@group(0) @binding(1) var<storage, read> jobs: array<vec4f>;
@group(0) @binding(2) var terrain: texture_storage_2d<r32float, write>;

@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= ${count}u) { return; }
  let job = jobs[id.y];
  let tile = u32(job.x);
  let at = u32(job.y) + i;
  let goal = fields[at + ${count}u];
  var y = goal + job.z * (fields[at] - goal);
  if (job.w != 0.) { y += job.w * fields[at + ${2 * count}u]; }
  let a = vec2u(tile % ${across}u, tile / ${across}u) * ${side}u;
  let p = vec2u(i % ${side}u, i / ${side}u);
  textureStore(terrain, vec2i(a + p), vec4f(y));
}
`
const programs = new WeakMap<GPUDevice, Promise<GPUComputePipeline>>()
function program(device: GPUDevice) {
  let ready = programs.get(device)
  if (!ready) {
    const module = device.createShaderModule({ label, code })
    ready = device.createComputePipelineAsync({ label, layout: 'auto', compute: { module, entryPoint: 'main' } })
    programs.set(device, ready)
  }
  return ready
}

/** One write per immutable endpoint, then one compact job list per view.
 * The last change to an atlas address owns it, even across an interruption,
 * a release and a new assignment before the camera renders. */
export function heightSprings(scene: Scene, engine: WebGPUEngine, texture: RawTexture) {
  const pending = new Map<number, Spring>()
  const resident = new Map<number, { spring: Spring; at: number }>()
  const free = Array.from({ length: capacity }, (_, i) => i * 3 * count)
  const jobs = new Float32Array(capacity * 4)
  let serial = -1, kernel: GPUComputePipeline | undefined, failure: Error | undefined
  let fields: WebGPUDataBuffer | undefined, list: WebGPUDataBuffer | undefined, group: GPUBindGroup | undefined
  function release() {
    if (fields) engine._releaseBuffer(fields)
    if (list) engine._releaseBuffer(list)
    fields = list = undefined
    group = undefined
  }
  function prepare() {
    release()
    serial = -1
    kernel = failure = undefined
    pending.clear()
    for (const tile of resident.values()) free.push(tile.at)
    resident.clear()
    const device = engine._device
    void program(device).then(result => {
      if (device === engine._device) kernel = result
    }, error => {
      if (device === engine._device) failure = Error(label, { cause: error })
    })
  }
  prepare()

  function dispatch() {
    // A settled view can go many minutes without another job. Retire
    // completed and superseded grids even on the first such empty turn.
    for (const [slot, tile] of resident) if (pending.get(slot) !== tile.spring) {
      resident.delete(slot)
      free.push(tile.at)
    }
    if (!pending.size || !kernel) return
    fields ??= storage(engine, label, capacity * 3 * count * 4)
    list ??= storage(engine, label + ' • slots', jobs.byteLength)
    if (!group) {
      const image = texture.getInternalTexture()!._hardwareTexture!.underlyingResource as GPUTexture
      group = engine._device.createBindGroup({ label, layout: kernel.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: fields.underlyingResource } },
        { binding: 1, resource: { buffer: list.underlyingResource } },
        { binding: 2, resource: image.createView() },
      ] })
    }
    let used = 0
    for (const [slot, spring] of pending) {
      let tile = resident.get(slot)
      if (!tile) {
        const at = free.pop()!
        resident.set(slot, tile = { spring, at })
        engine.updateStorageBuffer(fields, spring.start, at * 4)
        engine.updateStorageBuffer(fields, spring.end, (at + count) * 4)
        if (spring.velocity) engine.updateStorageBuffer(fields, spring.velocity, (at + 2 * count) * 4)
      }
      jobs[used++] = slot
      jobs[used++] = tile.at
      jobs[used++] = spring.a
      jobs[used++] = spring.b
    }
    engine.updateStorageBuffer(list, jobs, 0, used * 4)
    compute(engine, { label }, pass => {
      pass.setPipeline(kernel!)
      pass.setBindGroup(0, group!)
      pass.dispatchWorkgroups(Math.ceil(count / 128), used / 4)
    }, 'upload')
    serial = submission(engine)
    pending.clear()
  }

  const before = scene.onBeforeRenderObservable.add(dispatch)
  const restored = engine.onContextRestoredObservable.add(prepare)
  texture.onDisposeObservable.addOnce(() => {
    before.remove()
    restored.remove()
    release()
  })
  return {
    cancel(slot: number) { pending.delete(slot) },
    schedule(slot: number, spring?: Spring) {
      if (failure) throw failure
      // Two successive scene renders can share one engine frame. Order
      // any new writes after the previous atlas dispatch in that case.
      if (serial === submission(engine)) engine.flushFramebuffer()
      pending.delete(slot)
      if (!spring || !kernel || pending.size >= capacity) return false
      pending.set(slot, spring)
      return true
    },
  }
}
