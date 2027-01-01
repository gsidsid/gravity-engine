import { Buffer } from '@babylonjs/core/Buffers/buffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { compute, submission } from '../../gpu/commands.ts'
import { gpu } from '../../gpu/device.ts'
import { lightView } from '../light/dispatch.ts'
import { canopyOf } from '../light/canopy.ts'
import { canopyPages, inFrame, pageSize, type Bank, type Eye } from './order.ts'
import { canopySelection } from './canopy.wgsl.ts'

const label = 'Canopy visibility'
const travel = 2, swing = .004, zoom = 1.01
// View is vec4-aligned. The minimum binding includes one vec2u page
// rounded up to that alignment, even for a completely clipped stand.
const header = 24, minimumViewBytes = (header + 4) * 4

function prepare(device: GPUDevice) {
  const module = device.createShaderModule({ label, code: canopySelection })
  const visibility = GPUShaderStage.COMPUTE
  const bindings = device.createBindGroupLayout({ label, entries: [
    { binding: 0, visibility, buffer: { type: 'read-only-storage', minBindingSize: minimumViewBytes } },
    { binding: 1, visibility, texture: { sampleType: 'unfilterable-float' } },
    { binding: 2, visibility, buffer: { type: 'read-only-storage' } },
    ...[3, 4, 5].map(binding => ({ binding, visibility, buffer: { type: 'storage' as const } })),
  ] })
  const layout = device.createPipelineLayout({ label, bindGroupLayouts: [bindings] })
  let stages: GPUComputePipeline[] | undefined, failure: Error | undefined
  const prepared = Promise.all(['classify', 'scan', 'scatter'].map(entryPoint =>
    device.createComputePipelineAsync({ label: label + ' • ' + entryPoint, layout, compute: { module, entryPoint } })))
    .then(result => { stages = result }, error => { failure = Error(label + ': ' + error, { cause: error }) })
  return { bindings, prepared, stages() { if (failure) throw failure; return stages } }
}

const programs = new WeakMap<GPUDevice, ReturnType<typeof prepare>>()
/** A flight without trees never prepares or waits on these pipelines. */
export const canopyReady = (engine: WebGPUEngine) => {
  const current = programs.get(engine._device)
  return !current || !!current.stages()
}

type Layers = { undergrowth: Mesh; kind: Uint8Array }

// The sort worker takes ownership of the species table immediately after
// installation. Save a bit per record, including open trees and tall shrubs
// whose range byte alone does not identify which material they need.
function rangesFor(spans: Uint8Array, kind?: Uint8Array) {
  if (!kind || !spans.length) return { bytes: spans, offset: 0, trees: spans.length }
  if (kind.length !== spans.length) throw Error('Mismatched canopy layers')
  const offset = Math.ceil(spans.length / 4)
  const bits = new Uint32Array(offset + Math.ceil(spans.length / 32))
  const bytes = new Uint8Array(bits.buffer)
  bytes.set(spans)
  let trees = 0
  for (let i = 0; i < kind.length; ++i) {
    if (kind[i]) ++trees
    else bits[offset + (i >>> 5)] |= 1 << (i & 31)
  }
  return { bytes, offset, trees }
}

/** Write each stable list into its own part of one instanced pick buffer.
 * A single scan produces both draw counts without a CPU readback. Only the
 * current view and a few integers per stand page cross the queue. */
export function canopyGPU(mesh: Mesh, records: RawTexture, spans: Uint8Array, stands: readonly Bank[], layers?: Layers) {
  const engine = gpu(mesh.getScene().getEngine()), device = engine._device
  const coat = canopyOf(mesh.getScene())
  let current = programs.get(device)
  if (!current) programs.set(device, current = prepare(device))
  const program = current
  const pages = stands.reduce((count, s) => count + Math.ceil((s.end - s.start) / pageSize), 0)
  if (pages > device.limits.maxComputeWorkgroupsPerDimension) throw Error('Too many canopy pages')
  const data = new Float32Array(header + 4 * Math.max(1, Math.ceil(pages / 2)))
  const words = new Uint32Array(data.buffer), pageTable = words.subarray(header)
  const manager = engine._bufferManager, usage = GPUBufferUsage
  const total = spans.length, indices = mesh.subMeshes[0].indexCount
  const undergrowth = layers?.undergrowth
  const { bytes, offset, trees } = rangesFor(spans, layers?.kind)
  // Unused fourth components of the clip planes, in words and records.
  data[11] = offset
  data[15] = trees
  const ranges = manager.createBuffer(total ? bytes : 4, usage.STORAGE | usage.COPY_DST, label + ' • ranges')
  const blocks = manager.createBuffer(Math.max(1, pages) * (pageSize / 32) * 16, usage.STORAGE, label + ' • masks')
  const args = manager.createBuffer(40, usage.STORAGE | usage.INDIRECT | usage.COPY_SRC, label + ' • draw')
  const picks = manager.createBuffer(Math.max(1, total) * 4, usage.STORAGE | usage.VERTEX | usage.COPY_SRC, label + ' • picks')
  const listed = new Buffer(engine, picks, true, 1, false, true)

  // Each queued view owns its constants until submission. Its compute and
  // indirect draw are in command order and can reuse the same output.
  function input() {
    const view = manager.createBuffer(data.byteLength, usage.STORAGE | usage.COPY_DST, label + ' • view')
    const binding = device.createBindGroup({ label, layout: program.bindings, entries: [
      { binding: 0, resource: { buffer: view.underlyingResource } },
      { binding: 1, resource: lightView(records.getInternalTexture()!) },
      ...[ranges, blocks, args, picks].map((b, i) => ({ binding: i + 2, resource: { buffer: b.underlyingResource } })),
    ] })
    return { view, binding }
  }
  let serial = -1, count = 0, previous: Eye | undefined, pending: Eye | undefined
  const views: ReturnType<typeof input>[] = []
  function bind(layer: Mesh, first: number, byteOffset: number) {
    // An empty second list still needs a legal vertex offset for warmup.
    layer.setVerticesBuffer(listed.createVertexBuffer('pick', first < total ? first : 0, 1, 1, true))
    layer.forcedInstanceCount = Math.min(1, total)
    layer.setEnabled(total > 0)
    let passId: number | undefined
    const before = layer.onBeforeRenderObservable.add(() => {
      // A covered surface rehearses one triangle, even when a previous
      // view in the same render pass has already published both lists.
      const part = layer.subMeshes[0]
      // WebGPU initializes commands to zero. Either layer can be the first
      // draw to observe that the kernels are ready after a camera change.
      const next = part.indexCount === indices ? engine.currentRenderPassId : undefined
      if (next !== undefined && pending && program.stages()) picker.update(pending)
      if (next === undefined) layer.forcedInstanceCount = 1
      if (next === passId) return
      if (passId !== undefined) part.setIndirectDrawBuffer(null, 0, passId)
      passId = next
      if (passId !== undefined) part.setIndirectDrawBuffer(args, byteOffset, passId)
    })
    return () => {
      before.remove()
      if (passId !== undefined) layer.subMeshes[0]?.setIndirectDrawBuffer(null, 0, passId)
    }
  }
  const clearTrees = bind(mesh, 0, 0)
  const clearUndergrowth = undergrowth && bind(undergrowth, trees, 20)
  const picker = {
    prepared: program.prepared,
    args, picks,
    update(eye: Eye) {
      if (!total) return
      const stages = program.stages()
      if (!stages) {
        pending = { ...eye, gaze: { ...eye.gaze }, edges: eye.edges?.slice() }
        return
      }
      pending = undefined
      // Bound the vertex fade across the whole snow transition, even
      // when a stationary camera retains the classification. Sand and
      // regolith also fill the depth channel but have a darker albedo.
      const snow = Number(coat.laden.w > .005 && coat.tone.y > .47)
      if (previous && data[7] === snow && (eye.pixel ?? 0) * zoom >= (previous.pixel ?? 0) &&
        (eye.pixel ?? 0) <= (previous.pixel ?? 0) * zoom && inFrame(previous, eye, swing) &&
        (eye.x - previous.x) ** 2 + (eye.y - previous.y) ** 2 + (eye.z - previous.z) ** 2 < travel ** 2) return
      const { pages, candidates } = canopyPages(stands, eye, pageTable)
      data[0] = eye.x
      data[1] = eye.y
      data[2] = eye.z
      // Largest focal length allowed before the next classification.
      data[3] = eye.pixel ? zoom / eye.pixel : 1e9
      for (let i = 0; i < 12; i++) data[4 + i + Math.floor(i / 3)] = eye.edges?.[i] ?? 0
      data[7] = snow // edges[0].w, outside the three edge normal components
      words[20] = pages * pageSize
      words[21] = indices
      data[22] = travel
      data[23] = swing
      if (serial !== submission(engine)) { serial = submission(engine); count = 0 }
      const slot = views[count] ??= input()
      count++
      device.queue.writeBuffer(slot.view.underlyingResource, 0, data, 0, header + 2 * pages)
      compute(engine, { label }, pass => {
        pass.setBindGroup(0, slot.binding)
        for (let i = 0; i < stages.length; i++) {
          if (!pages && i !== 1) continue // scan must still clear the previous instance count
          pass.setPipeline(stages[i])
          pass.dispatchWorkgroups(i === 1 ? 1 : pages)
        }
      })
      previous = { ...eye, edges: eye.edges?.slice() }
      // Babylon needs an instance path even when the GPU count will be 0.
      // The geometry audit reads the exact indirect args after submission.
      mesh.forcedInstanceCount = Math.max(1, candidates)
      if (undergrowth) undergrowth.forcedInstanceCount = Math.max(1, Math.min(candidates, total - trees))
    },
    dispose() {
      clearTrees()
      clearUndergrowth?.()
      listed.dispose()
      for (const b of [ranges, blocks, args, ...views.map(v => v.view)]) manager.releaseBuffer(b)
    },
  }
  return picker
}
