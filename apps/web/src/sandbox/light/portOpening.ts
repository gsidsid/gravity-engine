import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { warmingIgnition } from '../particles/ignition.ts'

const finishes = new Set(['Industrial finishes', 'Port • lift craft', 'City • letter lights'])
const single = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)

/** A linked WebGL program can still stall the graphics process on its first
 * draw with the real vertex layout, attachment formats and blend state.
 * Use one triangle of one ready program per hidden frame. Meshes outside
 * the initial view (including all their parents) must stay asleep. */
export function portOpening(scene: Scene, engine: Engine) {
  const opened = new WeakSet<object>()
  let cursor = 0
  return (submit: (blended: boolean, draw: () => void) => void) => {
    const meshes = scene.meshes
    for (let i = 0; i < meshes.length; i++) {
      if (cursor >= meshes.length) cursor = 0
      const mesh = meshes[cursor++] as Mesh
      const paint = mesh.material
      if (!paint || !mesh.subMeshes?.length || mesh.isDisposed()) continue
      for (const part of mesh.subMeshes) {
        if (part.indexCount < 3) continue
        // The first frame linked the disabled engines before this camera's
        // render pass was active. Acquire its own submesh wrapper as well.
        const ignition = warmingIgnition(mesh)
        if (ignition && !part.effect) paint.isReadyForSubMesh(mesh, part, false)
        const effect = part.effect ?? paint.getEffect()
        const program = effect?.getPipelineContext()
        if (!effect || !program || opened.has(program)) continue
        // PortMetal, PortStreet and PortDeck use the same plugin. Each
        // landing field has its own material name.
        if (!finishes.has(paint.name) && !effect.defines.includes('#define PORT_FINISH ') && !ignition) continue
        if (!effect.isReady()) continue
        const copies = !!mesh._thinInstanceDataStorage?.matrixBuffer
        const street = mesh.metadata?.streetInstances
        if ((copies || !!street) !== effect.defines.includes('#define THIN_INSTANCES')) continue
        const count = part.indexCount, forced = mesh.forcedInstanceCount
        const alpha = engine.getAlphaMode(), depth = engine.getDepthWrite()
        const blended = paint.needAlphaBlendingForMesh(mesh)
        submit(blended, () => {
          engine.enableScissor(0, 0, 1, 1)
          try {
            // Streets allocate only on first visibility. One address on a
            // single representative gives the shader real vertex buffers.
            // Streets.end replaces these on the first actual placement.
            if (street && !copies) {
              mesh.thinInstanceSetBuffer('matrix', single, 16)
              mesh.thinInstanceCount = 0
            }
            if (street && mesh.metadata.cityShapes && !mesh.isVerticesDataPresent('cityDrawing'))
              mesh.thinInstanceSetBuffer('cityDrawing', new Float32Array(1), 1)
            if (copies || street) mesh.forcedInstanceCount = 1
            part.indexCount = 3
            // Supplying the mesh as its own replacement draws a disabled
            // mesh without touching visibility, transforms or its parents.
            mesh.render(part, blended, mesh)
            opened.add(program)
          } finally {
            part.indexCount = count
            mesh.forcedInstanceCount = forced
            engine.disableScissor()
            engine.setAlphaMode(alpha)
            engine.setDepthWrite(depth)
            scene.resetCachedMaterial()
          }
        })
        return
      }
    }
  }
}
