import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { instances } from './bounds.ts'
import { instanceBatch } from '../visibility/instances.ts'

type Stream = NonNullable<ReturnType<typeof instanceBatch>>
type Batch = { stream?: Stream; indices: DataBuffer | null; matrices: Float32Array; sub: SubMesh }
export type Placements = ReturnType<typeof placements>

// The same full-detail instances are needed by the camera, the light and
// several reflection faces. Keep an independent VAO for these off-screen
// draws, with all instanced attributes in source order. The original buffers
// are never modified. The light and the faces take turns using this stream.
export function placements(scene: Scene) {
  const batches = new Map<AbstractMesh, Batch>()
  const active: Stream[] = []
  function forget(mesh: AbstractMesh) {
    batches.get(mesh)?.stream?.dispose()
    batches.delete(mesh)
  }
  const removed = scene.onMeshRemovedObservable.add(forget)
  function draw(m: AbstractMesh, clip: Matrix) {
    const mesh = m as Mesh
    const count = mesh.thinInstanceCount
    if (
      !(count >= 3) ||
      scene.getEngine().version !== 2 ||
      !mesh.geometry ||
      count * mesh.getTotalIndices() < 24000
    )
      return true
    let batch = batches.get(mesh)
    const indices = mesh.geometry.getIndexBuffer()
    const matrices = instances(mesh)
    if (!matrices) return true
    const sub = mesh.subMeshes?.[0]
    if (!sub) return true
    if (!batch || batch.indices !== indices || batch.matrices !== matrices || batch.sub !== sub) {
      batch?.stream?.dispose()
      batch = { stream: instanceBatch(mesh), indices, matrices, sub }
      batches.set(mesh, batch)
    }
    if (!batch.stream) return true
    active.push(batch.stream)
    batch.stream.draw(scene.getViewMatrix(), 1, clip)
    return sub.indexCount > 0
  }
  function restore() {
    for (const stream of active) stream.restore()
    active.length = 0
  }
  return {
    draw,
    restore,
    dispose() {
      restore()
      removed.remove()
      for (const batch of batches.values()) batch.stream?.dispose()
      batches.clear()
    },
  }
}

// The apron map follows the eye and only covers 128 m. Many detailed
// vehicles, shutter leaves and windows belong to the same draw as the
// visible part even when they are outside that footprint.
export function apron(
  scene: Scene,
  target: RenderTargetTexture,
  drawing: () => boolean,
  prefix: Placements,
) {
  const nearby: AbstractMesh[] = []
  const select: NonNullable<typeof target.getCustomRenderList> = (_face, list, count) => {
    if (!list || !drawing()) return null
    const light = scene.getTransformMatrix()
    nearby.length = 0
    for (let i = 0; i < count; i++) {
      const mesh = list[i]
      mesh.computeWorldMatrix()
      if (prefix.draw(mesh, light)) nearby.push(mesh)
    }
    return nearby
  }
  target.getCustomRenderList = select
  const done = target.onAfterUnbindObservable.add(prefix.restore)
  return () => {
    done.remove()
    prefix.restore()
    if (target.getCustomRenderList === select) {
      target.getCustomRenderList = null
      target.resetRefreshCounter()
    }
  }
}
