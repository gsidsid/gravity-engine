import { Buffer, type VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { compute } from '../../gpu/commands.ts'
import { gpu } from '../../gpu/device.ts'
import { reserveVertices } from '../../gpu/vertices.ts'
import { createPyramid, preparePyramid } from '../../raysynapse/occlusion.ts'
import { fall } from '../land/curve.ts'
import { DispatchSlots, lightView } from '../light/dispatch.ts'
import { weatherHorizon, type ViewAir } from './weather.ts'
import { districtVisibility } from './districts.wgsl.ts'

const label = 'District visibility'

async function prepare(device: GPUDevice) {
  const module = device.createShaderModule({ label, code: districtVisibility })
  const visibility = GPUShaderStage.COMPUTE
  const bindings = device.createBindGroupLayout({ label, entries: [
    { binding: 0, visibility, buffer: { type: 'uniform' } },
    ...[1, 2, 3].map(binding => ({ binding, visibility, buffer: { type: 'read-only-storage' as const } })),
    { binding: 4, visibility, texture: { sampleType: 'depth' } },
    ...[5, 6, 7, 8].map(binding => ({ binding, visibility, buffer: { type: 'storage' as const } })),
    { binding: 9, visibility, buffer: { type: 'uniform' } },
    { binding: 10, visibility, buffer: { type: 'read-only-storage' } },
  ] })
  const layout = device.createPipelineLayout({ label, bindGroupLayouts: [bindings] })
  const [pyramid, stages] = await Promise.all([
    preparePyramid(device),
    Promise.all(['classify', 'scan', 'scatter'].map(entryPoint =>
      device.createComputePipelineAsync({ label: label + ' • ' + entryPoint, layout, compute: { module, entryPoint } }))),
  ])
  return { bindings, stages, pyramid }
}

type Programs = Awaited<ReturnType<typeof prepare>>
const programs = new WeakMap<GPUDevice, Promise<Programs>>()
export function prepareDistrictVisibility(device: GPUDevice) {
  let next = programs.get(device)
  if (!next) programs.set(device, next = prepare(device))
  return next
}

// Keep the vertex layout identical to the permanent thin-instance buffers.
// The frame encoder orders writes before each camera's own indirect draw.
function output(engine: WebGPUEngine, limit: number) {
  const matrix = reserveVertices(engine, 64 * limit, label)
  const form = reserveVertices(engine, 4 * limit, label)
  const manager = engine._bufferManager
  const blocks = manager.createBuffer(8 * Math.ceil(limit / 32), GPUBufferUsage.STORAGE, label)
  const args = manager.createBuffer(20, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT | GPUBufferUsage.COPY_SRC, label)
  const positions = new Buffer(engine, matrix, true, 16, false, true)
  const rows = new Buffer(engine, form, true, 1, false, true)
  const override: Record<string, VertexBuffer> = { cityDrawing: rows.createVertexBuffer('cityDrawing', 0, 1) }
  for (let j = 0; j < 4; j++) {
    const key = 'world' + j
    override[key] = positions.createVertexBuffer(key, 4 * j, 4)
  }
  return {
    limit, args, override,
    buffers: [blocks, args, matrix, form].map(b => b.underlyingResource),
    dispose() {
      rows.dispose()
      positions.dispose()
      manager.releaseBuffer(blocks)
      manager.releaseBuffer(args)
    },
  }
}

type Batch = {
  mesh: Mesh
  output?: ReturnType<typeof output>
  active: boolean
  pass?: number
  slots: DispatchSlots<WeakMap<GPUBuffer, GPUBindGroup>>
}

/** One pass break for all large surveyed batches in the current primary
 * view. A shadow or reflection sees the complete original placements. */
export function districtBatches(meshes: Mesh[], bounds: Float32Array, light: { readonly opaquePixels: number; readonly frame?: ViewAir }) {
  const scene = meshes[0].getScene(), engine = gpu(scene.getEngine()), device = engine._device
  const boxes = engine._bufferManager.createBuffer(bounds, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST, label)
  const batches: Batch[] = meshes.map(mesh => ({ mesh, active: false, slots: new DispatchSlots(engine, label, 40, 1) }))
  let kernels: Programs | undefined, failure: Error | undefined
  const prepared = prepareDistrictVisibility(device)
  void prepared.then(p => { kernels = p }, cause => { failure = Error(label + ': ' + cause, { cause }) })
  let pending = false
  let hierarchy: ReturnType<typeof createPyramid> | undefined

  function clear() {
    pending = false
    for (const batch of batches) {
      if (batch.pass !== undefined) batch.mesh.subMeshes[0]?.setIndirectDrawBuffer(null, 0, batch.pass)
      batch.pass = undefined
      batch.active = false
    }
  }

  const group = scene.onBeforeRenderingGroupObservable.add(info => {
    if (failure) throw failure
    const camera = scene.activeCamera, target = engine._currentRenderTarget
    if (!kernels || !light.opaquePixels || info.renderingManager !== scene.renderingManager ||
        !camera || camera !== info.camera || camera.mode !== 0 || camera.cameraRigMode || scene.activeCameras?.length ||
        camera.renderPassId !== engine.currentRenderPassId || scene.forceWireframe || scene.forcePointsCloud ||
        scene.metadata?.portCapture || engine.useReverseDepthBuffer || !engine.isNDCHalfZRange ||
        !target?.depthStencilTexture || target.samples !== 1 || ('_disableEngineYFlip' in target && target._disableEngineYFlip) ||
        camera.viewport.x || camera.viewport.y || camera.viewport.width !== 1 || camera.viewport.height !== 1) return
    let triangles = 0
    for (const batch of batches) {
      const { mesh } = batch, part = mesh.subMeshes[0], count = mesh.thinInstanceCount
      if (!mesh.isEnabled() || !mesh.isVisible || mesh.visibility !== 1 || !(mesh.layerMask & camera.layerMask) ||
          mesh.subMeshes.length !== 1 || part.indexStart || !part.indexCount || !mesh.metadata?.cityShapes ||
          count < 256 || count > 32 * device.limits.maxComputeWorkgroupsPerDimension ||
          !mesh.getVertexBuffer('world0') || !mesh.getVertexBuffer('cityDrawing')) continue
      batch.active = true
      triangles += count * part.indexCount / 3
    }
    // Pay for a render-pass boundary only when there is enough geometry.
    pending = triangles >= 160000
  }, 1)

  function select() {
    if (!pending || !kernels || !light.opaquePixels) return
    pending = false
    const depth = engine._currentRenderTarget!.depthStencilTexture!
    const eye = scene.activeCamera!.globalPosition
    const air = weatherHorizon(light.frame, eye.y)
    const { bindings, stages } = kernels
    if (hierarchy?.depth !== depth) {
      hierarchy?.dispose()
      hierarchy = createPyramid(engine, kernels.pyramid, depth)
    }
    const pyramid = hierarchy
    compute(engine, { label }, pass => {
      pyramid.encode(pass)
      for (const batch of batches) {
        if (!batch.active) continue
        const { mesh, slots } = batch, sub = mesh.subMeshes[0], count = mesh.thinInstanceCount
        const houses: GPUBuffer = mesh.getVertexBuffer('world0')!.getBuffer()!.underlyingResource
        const forms: GPUBuffer = mesh.getVertexBuffer('cityDrawing')!.getBuffer()!.underlyingResource
        const limit = houses.size / 64
        if (!batch.output || batch.output.limit < limit) {
          batch.output?.dispose()
          batch.output = output(engine, limit)
        }
        const dest = batch.output
        const slot = slots.next(), data = slot.data
        data.set(scene.getTransformMatrix().m)
        data.set(mesh.getWorldMatrix().m, 16)
        data[32] = fall(1)
        const words = new Uint32Array(data.buffer)
        words[33] = count
        words[34] = sub.indexCount
        data[35] = Math.min(air?.above ?? 0, 1e30)
        eye.toArray(data, 36)
        data[39] = air?.below ?? 0
        device.queue.writeBuffer(slot.uniforms, 0, data)
        // A survey normally grows both streams together. An in-place
        // restore can replace just the drawing IDs under the same houses.
        const byForm = slots.find(slot, houses, pyramid, () => new WeakMap())
        let binding = byForm.get(forms)
        if (!binding) {
          binding = device.createBindGroup({ label, layout: bindings, entries: [
            ...[slot.uniforms, houses, forms, boxes.underlyingResource].map((buffer, binding) => ({ binding, resource: { buffer } })),
            { binding: 4, resource: lightView(depth) },
            ...dest.buffers.map((buffer, i) => ({ binding: 5 + i, resource: { buffer } })),
            { binding: 9, resource: pyramid.frame },
            { binding: 10, resource: pyramid.pixels },
          ] })
          byForm.set(forms, binding)
        }
        pass.setBindGroup(0, binding)
        for (let i = 0; i < stages.length; i++) {
          pass.setPipeline(stages[i])
          pass.dispatchWorkgroups(i === 1 ? 1 : Math.ceil(count / 32))
        }
        batch.pass = engine.currentRenderPassId
        sub.setIndirectDrawBuffer(dest.args, 0, batch.pass)
      }
    })
  }

  const after = scene.onAfterDrawPhaseObservable.add(clear)
  const handles = batches.map(batch => {
    const mesh = batch.mesh
    const before = mesh.onBeforeRenderObservable.add(select)
    const binding = mesh.onBeforeDrawObservable.add(() => {
      if (batch.pass !== engine.currentRenderPassId || !light.opaquePixels) return
      const geometry = mesh.geometry!
      engine.bindBuffers(geometry.getVertexBuffers()!, geometry.getIndexBuffer(), mesh.subMeshes[0].effect!, batch.output!.override)
    })
    return () => { before.remove(); binding.remove() }
  })
  return {
    prepared,
    dispose() {
      group.remove()
      after.remove()
      clear()
      for (const remove of handles) remove()
      for (const b of batches) {
        b.output?.dispose()
        b.slots.dispose()
      }
      engine._bufferManager.releaseBuffer(boxes)
      hierarchy?.dispose()
    },
  }
}
