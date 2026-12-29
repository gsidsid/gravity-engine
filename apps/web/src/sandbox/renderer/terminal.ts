import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { PrepareDefinesForFrameBoundValues } from '@babylonjs/core/Materials/materialHelper.functions.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { prepareWorld } from '../../gpu/device.ts'

type Program = {
  camera: number
  frame: number
  mode: number
  effect: Effect
  pipeline: ReturnType<Effect['getPipelineContext']>
  wrapper: SubMesh['_drawWrapper']
  geometry: Mesh['geometry']
  metadata: unknown
}

/** Adjacent buildings and streets share GPU pages but keep independent
 * transforms and visibility, also when the camera visits them out of order. */
export class SiteMaterial extends StandardMaterial {
  override bindForSubMesh(world: Matrix, mesh: Mesh, part: SubMesh) {
    prepareWorld(mesh)
    super.bindForSubMesh(world, mesh, part)
  }
}

/** The opaque terminal shell has fixed textures, static vertex layouts and
 * no Babylon lights. Reuse a clean program only on consecutive primary
 * camera draws. Each mesh still binds its own transforms. Never freeze the
 * moving lights, live weather, ink, field textures or arrival share. */
export class TerminalMaterial extends SiteMaterial {
  private readonly programs = new WeakMap<SubMesh, Program>()

  override isReadyForSubMesh(mesh: AbstractMesh, part: SubMesh, instances = false) {
    const scene = this.getScene(), engine = scene.getEngine(), camera = scene.activeCamera
    if (!instances || !mesh.hasThinInstances || mesh.material !== this || part.getRenderingMesh() !== mesh ||
        !this.disableLighting || this.fogEnabled || this.checkReadyOnEveryCall || mesh.visibility !== 1 ||
        !mesh.isVisible || !mesh.isEnabled() ||
        !camera || camera.cameraRigMode || scene.activeCameras?.length || scene.metadata?.portCapture ||
        engine.currentRenderPassId !== camera.renderPassId || !engine.getColorWrite() ||
        scene.prePassRenderer || scene.useOrderIndependentTransparency) {
      this.programs.delete(part)
      return super.isReadyForSubMesh(mesh, part, instances)
    }

    const frame = scene.getFrameId(), geometry = (mesh as Mesh).geometry
    const previous = this.programs.get(part), meta = mesh.metadata
    const wrapper = part._drawWrapper, effect = wrapper.effect, defines = part.materialDefines
    // Survey metadata can be published after the geometry. Unlike a vertex
    // buffer change this need not dirty Babylon's attribute definitions.
    if (defines?.LUMEN && (defines.CITY_SHAPES !== !!meta?.cityShapes ||
        defines.CITY_COVER !== !!meta?.daylight ||
        defines.CITY_OPAQUE !== (!!meta?.daylight && !!meta?.streetInstances && !meta.cityEntry))) {
      defines.markAsUnprocessed()
    }
    if (previous && previous.camera === camera.uniqueId && previous.mode === camera.mode &&
        previous.frame >= frame - 1 && previous.frame <= frame && previous.geometry === geometry &&
        previous.metadata === meta && previous.wrapper === wrapper &&
        wrapper._wasPreviouslyReady && wrapper._wasPreviouslyUsingInstances && !wrapper._forceRebindOnNextCall &&
        effect && previous.effect === effect && previous.pipeline === effect.getPipelineContext() &&
        effect.isReady() && defines && !defines.isDirty) {
      // Clipping and depth changes are frame inputs, not material dirtiness.
      PrepareDefinesForFrameBoundValues(scene, engine, this, defines, true, null, true)
      if (!defines.isDirty) {
        previous.frame = frame
        return true
      }
    }

    const ready = super.isReadyForSubMesh(mesh, part, instances)
    const linked = part.effect
    if (ready && linked && !part.materialDefines?.isDirty) {
      this.programs.set(part, {
        camera: camera.uniqueId, frame, mode: camera.mode, effect: linked, pipeline: linked.getPipelineContext(),
        wrapper: part._drawWrapper, geometry, metadata: meta,
      })
    } else this.programs.delete(part)
    return ready
  }
}
