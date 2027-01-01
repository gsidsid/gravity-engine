import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { WebGPUDataBuffer } from '@babylonjs/core/Meshes/WebGPU/webgpuDataBuffer.js'
import { compute, submission } from '../../gpu/commands.ts'
import { storage } from '../../gpu/storage.ts'
import { contactCut, type Cut } from '../berths/foundations.ts'
import { contactAttributes, contactStride } from '../renderer/contactStreams.ts'
import type { grid } from './field.ts'
import type { ContactGrid, LandDetail } from './detail.ts'
import { contactShader } from './contact.wgsl.ts'

const chartFields = ['climate', 'grass', 'mineral', 'earth', 'state', 'burnt'] as const
const label = 'Contact surface'

function prepare(device: GPUDevice) {
  const module = device.createShaderModule({ label, code: contactShader })
  const compile = (entryPoint: string) => device.createComputePipelineAsync({
    label: label + ' • ' + entryPoint, layout: 'auto', compute: { module, entryPoint },
  })
  let failure: Error | undefined, surface: GPUComputePipeline, interpolate: GPUComputePipeline
  void Promise.all([compile('surface'), compile('interpolate')]).then(pair => {
    surface = pair[0]
    interpolate = pair[1]
  }, error => { failure = Error(label + ': ' + error, { cause: error }) })
  return {
    ready() { if (failure) throw failure; return !!surface },
    get surface() { return surface },
    get interpolate() { return interpolate },
  }
}

const programs = new WeakMap<GPUDevice, ReturnType<typeof prepare>>()
export function contactPipelines(engine: WebGPUEngine) {
  const device = engine._device
  let pair = programs.get(device)
  if (!pair) programs.set(device, pair = prepare(device))
  return pair
}

// Excavation clips against successive planes of multiple footings. Keep
// each dependency level together so no invocation reads a neighbour's write.
function cutsAt(start: number, cuts: { i: number; j: number; t: number }[]) {
  const layers: number[][] = [], depth = new Uint32Array(cuts.length)
  for (let k = 0; k < cuts.length; k++) {
    const { i, j, t } = cuts[k]
    const layer = Math.max(i < start ? 0 : depth[i-start], j < start ? 0 : depth[j-start])
    depth[k] = layer + 1
    const records = layers[layer] ??= []
    records.push(start+k, i, j, t)
  }
  return layers.map(values => new Float32Array(values))
}

function positions(mesh: Mesh, position: Float32Array, indices: Uint32Array, changed: boolean, reuse: boolean) {
  const geometry = mesh.geometry
  if (!reuse || !geometry || mesh.getIndices() !== indices) {
    mesh.setVerticesData('position', position, true, 3)
    mesh.setIndices(indices)
    return
  }
  mesh.getVertexBuffer('position')!.update(position)
  geometry._resetPointsArrayCache()
  let low = position[1], high = low
  for (let i = 4; i < position.length; i += 3) {
    low = Math.min(low, position[i])
    high = Math.max(high, position[i])
  }
  const end = position.length - 3
  geometry.extend.minimum.set(position[0], low, position[2])
  geometry.extend.maximum.set(position[end], high, position[end+2])
  mesh._refreshBoundingInfoDirect(geometry.extend)
  if (changed) mesh.updateIndices(indices, 0, true)
}

export function contactFeed(mesh: Mesh, base: ReturnType<typeof grid>, cuts?: Cut[]) {
  const engine = mesh.getScene().getEngine() as WebGPUEngine
  const device = engine._device, kernels = contactPipelines(engine)
  let chart: WebGPUDataBuffer | undefined
  let active: ReturnType<typeof allocate> | undefined
  let serial = -1
  const write = (to: WebGPUDataBuffer, data: Float32Array | Uint8Array | Uint32Array, offset = 0, bytes = data.byteLength) =>
    device.queue.writeBuffer(to.underlyingResource, offset, data.buffer as ArrayBuffer, data.byteOffset, bytes)

  function allocate(n: number, count: number) {
    if (!chart) {
      const size = base.climate.byteLength
      chart = storage(engine, label, size * chartFields.length)
      for (let i = 0; i < chartFields.length; i++) write(chart, base[chartFields[i]], i * size)
    }
    const packet = storage(engine, label, n*n*60), axes = storage(engine, label, (4 + 10*n)*4)
    const height = storage(engine, label, n*n*4)
    // Split counts change on nearly every step across an apron. Grow
    // in row-sized groups while keeping the current position count exact.
    const capacity = n*n + Math.ceil((count - n*n) / (16*n)) * (16*n)
    const output = storage(engine, label, capacity * contactStride * 4, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_SRC)
    contactAttributes(mesh, output, count)
    const group = device.createBindGroup({
      label, layout: kernels.surface.getBindGroupLayout(0),
      entries: [chart, packet, axes, height, output].map((buffer, binding) =>
        ({ binding, resource: { buffer: buffer.underlyingResource } })),
    })
    const links: WebGPUDataBuffer[] = []
    return {
      n, capacity, packet, axes, height, output, group, links,
      release() {
        // The mesh owns the output through contactAttributes.
        for (const buffer of [packet, axes, height, ...links]) engine._releaseBuffer(buffer)
      },
    }
  }

  function send(buffer: WebGPUDataBuffer, { vertices, biomes, soils }: LandDetail) {
    const bytes = vertices.byteLength
    if (biomes?.buffer === vertices.buffer && soils?.buffer === vertices.buffer &&
        biomes.byteOffset === vertices.byteOffset + bytes && soils.byteOffset === vertices.byteOffset + 3*bytes) {
      write(buffer, vertices, 0, buffer.capacity)
    } else {
      write(buffer, vertices)
      if (biomes) write(buffer, biomes, bytes)
      if (soils) write(buffer, soils, 3*bytes)
    }
  }

  function upload(patch: ContactGrid, changed: boolean, seams?: Float32Array) {
    const cut = contactCut(patch.position, patch.indices, cuts)
    const position = cut?.columns.position ?? patch.position
    const n = patch.east.length, count = position.length / 3
    // A second patch before submission must not overwrite the first
    // view's inputs, indices or position buffer via queue.writeBuffer.
    const next = submission(engine)
    const reuse = serial !== next && active?.n === n && active.capacity >= count &&
      mesh.getVertexBuffer('normal')?.getBuffer() === active.output
    serial = next
    positions(mesh, position, cut?.indices ?? patch.indices, changed, reuse)
    if (!reuse || !active) {
      active?.release()
      active = allocate(n, count)
    }
    const batch = active
    if (patch.material) {
      // A later coast restoration reads the original survey, so release
      // the temporary worker buffer as soon as writeBuffer has copied it.
      write(batch.packet, patch.material)
      patch.material = undefined
      patch.axis[2] = 2
      try { write(batch.axes, patch.axis) }
      finally { patch.axis[2] = 1 }
    } else {
      send(batch.packet, patch.detail)
      write(batch.axes, patch.axis)
    }
    write(batch.height, patch.heights)
    compute(engine, { label }, pass => {
      pass.setPipeline(kernels.surface)
      pass.setBindGroup(0, batch.group)
      pass.dispatchWorkgroups(Math.ceil(n*n / 64))
      if (!seams && !cut?.cutsAt.length) return
      const levels = seams ? [seams] : cutsAt(n*n, cut!.cutsAt)
      pass.setPipeline(kernels.interpolate)
      for (let i = 0; i < levels.length; i++) {
        const data = levels[i]
        let link = batch.links[i]
        if (!link || link.capacity < data.byteLength) {
          const size = Math.max(4096, data.byteLength, 2*(link?.capacity ?? 0))
          if (link) engine._releaseBuffer(link)
          link = batch.links[i] = storage(engine, label, size)
        }
        write(link, data)
        pass.setBindGroup(0, device.createBindGroup({
          label, layout: kernels.interpolate.getBindGroupLayout(0),
          entries: [
            { binding: 4, resource: { buffer: batch.output.underlyingResource } },
            { binding: 5, resource: { buffer: link.underlyingResource, size: data.byteLength } },
          ],
        }))
        pass.dispatchWorkgroups(Math.ceil(data.length / (4 * 64)))
      }
    })
  }

  return {
    ready: kernels.ready,
    upload,
    dispose() {
      active?.release()
      if (chart) engine._releaseBuffer(chart)
    },
  }
}
