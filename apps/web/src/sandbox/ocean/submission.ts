import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import { gpu } from '../../gpu/device.ts'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { visibleWater } from './sheet.ts'

/** Substitute a shorter index stream only for the active camera draw.
 * Keep the original geometry available to the depth proof and every
 * other pass, including an offscreen draw on the very same frame. */
export function submitWater(mesh: Mesh, water: ShaderMaterial, indices: Uint16Array, radius: number) {
  const scene = mesh.getScene(),
    engine = gpu(scene.getEngine())
  const part = mesh.subMeshes[0],
    geometry = mesh.geometry
  if (
    !geometry ||
    !part ||
    !(radius >= 1e6)
  )
    return

  const select = visibleWater(indices, radius)
  const projection = Matrix.Identity()
  let swell = Infinity,
    roller = 0
  let buffer: DataBuffer | undefined, uploaded: Uint16Array | undefined
  let short = false
  function restore() {
    if (short) part.indexCount = indices.length
    short = false
  }
  const after = mesh.onAfterRenderObservable.add(restore)
  const reset = engine.onContextRestoredObservable.add(() => {
    // A restored device needs its own index buffer.
    restore()
    buffer = uploaded = undefined
  })
  const before = mesh.onBeforeDrawObservable.add(() => {
    restore()
    const camera = scene.activeCamera
    if (
      !camera ||
      camera.cameraRigMode ||
      scene.activeCameras?.length ||
      scene.metadata?.portCapture ||
      engine.currentRenderPassId !== camera.renderPassId ||
      scene.forceWireframe ||
      scene.forcePointsCloud ||
      mesh.material !== water ||
      water.fillMode !== 0 ||
      mesh.geometry !== geometry ||
      mesh.subMeshes.length !== 1 ||
      mesh.subMeshes[0] !== part ||
      part.indexStart !== 0 ||
      part.indexCount !== indices.length ||
      mesh.getIndices() !== indices
    )
      return

    const world = mesh.getWorldMatrix(),
      m = world.m
    // The curvature bound assumes an unscaled sheet at the local origin.
    if (m[0] !== 1 || m[5] !== 1 || m[10] !== 1 || m[1] || m[2] || m[4] || m[6] || m[8] || m[9] || m[12] || m[14])
      return
    const effect = part.effect ?? water.getEffect(),
      vertices = geometry.getVertexBuffers()
    if (!effect || !vertices) return
    world.multiplyToRef(scene.getTransformMatrix(), projection)
    const range = select(projection.m, swell, roller)
    if (range === indices) return
    if (range.length) {
      // GPUBuffer capacity is fixed. Reserve the whole sheet once, since
      // the first camera cut may be far narrower than the next one.
      buffer ??= engine.createIndexBuffer(indices, true, 'Ocean view indices')
      if (range !== uploaded) engine.updateDynamicIndexBuffer(buffer, range)
      uploaded = range
      engine.bindBuffers(vertices, buffer, effect)
    }
    part.indexCount = range.length
    short = true
  })
  return {
    update(height: number, breakers: number) {
      swell = height
      roller = breakers
    },
    dispose() {
      restore()
      before.remove()
      after.remove()
      reset.remove()
      if (buffer) engine._releaseBuffer(buffer)
    },
  }
}
