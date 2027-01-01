import { StorageBuffer } from '@babylonjs/core/Buffers/storageBuffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import type { Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { compute, submission } from '../../gpu/commands.ts'
import { DispatchSlots, lightView } from '../light/dispatch.ts'
import { type Airflow, jetLimit, wakeLimit } from '../particles/airflow.ts'
import { rootGroup, rootWindShader } from './rootWind.wgsl.ts'

const label = 'Wind at tree roots'
const jets = 32, wakes = jets + jetLimit * 12, speeds = wakes + wakeLimit * 4, words = speeds + wakeLimit * 4
const rootBytes = 32

export function rootWindFits(limits: GPUSupportedLimits, width: number) {
  return width > 0 && Math.ceil(width / rootGroup) <= limits.maxComputeWorkgroupsPerDimension &&
    limits.maxComputeInvocationsPerWorkgroup >= rootGroup && limits.maxComputeWorkgroupSizeX >= rootGroup &&
    limits.maxStorageBuffersPerShaderStage > 0 && (limits.maxStorageBuffersInVertexStage ?? 1) > 0 &&
    limits.maxSampledTexturesPerShaderStage >= 3 && limits.maxBindingsPerBindGroup >= 5 &&
    words * 4 <= limits.maxUniformBufferBindingSize && width * rootBytes <= limits.maxStorageBufferBindingSize &&
    Math.max(words * 4, width * rootBytes) <= limits.maxBufferSize
}

function prepare(device: GPUDevice) {
  const module = device.createShaderModule({ label, code: rootWindShader })
  let kernel: GPUComputePipeline | undefined
  const ready = device.createComputePipelineAsync({ label, layout: 'auto', compute: { module, entryPoint: 'perRoot' } })
    .then(program => { kernel = program }, error => console.warn('Keeping per-vertex tree motion', error))
  return { ready, get kernel() { return kernel } }
}

const programs = new WeakMap<GPUDevice, ReturnType<typeof prepare>>()

/** Compile while the stand grows. A quick handoff or a device with no
 * vertex storage can keep the original shader without waiting a frame. */
export function prepareRootWind(engine: WebGPUEngine, width: number) {
  const device = engine._device
  if (!device || !rootWindFits(device.limits, width)) return
  let program = programs.get(device)
  if (!program) programs.set(device, program = prepare(device))
  return program.ready
}

export function rootWind(engine: WebGPUEngine, roots: RawTexture, terrain: RawTexture) {
  const device = engine._device
  const kernel = programs.get(device)?.kernel
  const width = roots.getSize().width
  if (!kernel || !rootWindFits(device.limits, width)) return
  const layout = kernel.getBindGroupLayout(0)
  const buffer = new StorageBuffer(engine, width * rootBytes, undefined, label)
  const slots = new DispatchSlots<GPUBindGroup>(engine, label, words, 1)
  let serial = -1, disposed = false
  return {
    buffer,
    update(chart: TransformNode, heightfield: RawTexture, bounds: Vector4, nested: boolean, curvature: number, flow: Airflow) {
      // Chart changes can replace the contact texture. Never reuse a
      // previous camera's constants while its draw is still in flight.
      const slot = slots.next(), { data, uniforms } = slot
      const height = lightView(heightfield.getInternalTexture()!), atlas = lightView(terrain.getInternalTexture()!)
      const group = slots.find(slot, height, atlas, () => device.createBindGroup({ label, layout, entries: [
        { binding: 0, resource: { buffer: uniforms } },
        { binding: 1, resource: lightView(roots.getInternalTexture()!) },
        { binding: 2, resource: height },
        { binding: 3, resource: { buffer: buffer.getBuffer().underlyingResource } },
        { binding: 4, resource: atlas },
      ] }))
      // Flight has already moved the chart but Babylon hasn't advanced
      // the render ID yet. Its cached matrix may be one flight step old.
      chart.computeWorldMatrix(true).copyToArray(data)
      bounds.toArray(data, 16)
      data[20] = curvature
      data[21] = Number(nested)
      data[22] = flow.density_kg_m3
      const { wind, place } = flow
      data[24] = wind.x
      data[25] = wind.y
      data[26] = wind.z
      data[27] = wind.w
      data[28] = place.x
      data[29] = place.y
      data[30] = place.z
      data[31] = place.w
      data.set(flow.jets, jets)
      data.set(flow.wake, wakes)
      data.set(flow.wakeFlow, speeds)
      device.queue.writeBuffer(uniforms, 0, data)
      serial = submission(engine)
      compute(engine, { label }, pass => {
        pass.setPipeline(kernel)
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(Math.ceil(width / rootGroup))
      })
    },
    dispose() {
      if (disposed) return
      disposed = true
      // An abandoned stand may already have encoded its last command.
      buffer.dispose()
      if (serial === submission(engine)) engine.onEndFrameObservable.addOnce(() => slots.dispose())
      else slots.dispose()
    },
  }
}
