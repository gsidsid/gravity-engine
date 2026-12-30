import { Constants } from '@babylonjs/core/Engines/constants.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import { elevation, type Elevations } from '../simulation/relief.ts'

/** This is a cost estimate only. A mistaken sample cannot mask a single
 * fragment. The actual proof is the water draw's shared geometry and shelf. */
export function broadWater(
  surface: Elevations, mean: number, x: number, z: number, height: number,
  fromScreen: ArrayLike<number>,
) {
  const m = fromScreen
  let wet = 0
  // Unproject the near plane at NDC z=0, as in the sky and ocean shaders.
  for (let v = -2 / 3; v < 1; v += 2 / 3) for (let u = -.75; u < 1; u += .5) {
    const y = u * m[1] + v * m[5] + m[13]
    if (!(y < 0)) continue
    const t = -height / y
    const east = x + t * (u * m[0] + v * m[4] + m[12])
    const south = z + t * (u * m[2] + v * m[6] + m[14])
    if (elevation(surface, east, south) < mean - 2 && ++wet >= 4) return true
  }
  return false
}

type Parts = { length: number; data: SubMesh[] }

/** Shared with the two masked WebGPU layouts prepared at launch. */
export const oceanDepthBias = 8

/** Seed depth under open water before the expensive terrain pass. The sea
 * still writes every material channel in its original position in the queue,
 * so equal-depth pixels at the waterline keep their original owner. Use the
 * very same linked program for both draws. Even an identical vertex source
 * in a second program can produce different pixel depths on Metal. */
export function seaDepth(
  mesh: Mesh,
  water: ShaderMaterial,
  light: { readonly opaquePixels: number },
  offset: Vector2,
  drawn: () => boolean,
) {
  const scene = mesh.getScene(), engine = scene.getEngine()
  const geometry = mesh.geometry, part = mesh.subMeshes[0], count = mesh.getTotalIndices()
  if (!geometry || !part || !count) return
  const view = Matrix.Identity()
  let surface: Elevations | undefined, level = 0
  let failed = false
  const lost = engine.onContextLostObservable.add(() => { failed = true })
  const flags = engine.getRenderingCanvas()?.dataset
  let cold = flags?.launch === 'preparing'
  const restored = engine.onContextRestoredObservable.add(() => { failed = false })
  // Follow the camera-only index cuts. Neither reflection cubes nor shadow
  // cameras can reach the active lighting target.
  const before = scene.onBeforeRenderingGroupObservable.add(info => {
    const camera = scene.activeCamera
    if (!surface || failed || !drawn() || light.opaquePixels < 960 * 540 || info.renderingManager !== scene.renderingManager ||
        !camera || camera !== info.camera || camera.mode !== 0 || camera.cameraRigMode || scene.activeCameras?.length ||
        camera.renderPassId !== engine.currentRenderPassId || scene.forceWireframe || scene.forcePointsCloud ||
        scene.metadata?.portCapture || engine.useReverseDepthBuffer ||
        scene.clipPlane || scene.clipPlane2 || scene.clipPlane3 || scene.clipPlane4 || scene.clipPlane5 || scene.clipPlane6 ||
        water.clipPlane || water.clipPlane2 || water.clipPlane3 || water.clipPlane4 || water.clipPlane5 || water.clipPlane6 ||
        !(mesh.layerMask & camera.layerMask) || mesh.occlusionType || mesh.ignoreCameraMaxZ || mesh.isUnIndexed ||
        mesh.hasInstances || mesh.hasThinInstances || !geometry.getIndexBuffer() || !geometry.getVertexBuffers() ||
        !mesh.isEnabled() || !mesh.isVisible || mesh.visibility !== 1 || mesh.geometry !== geometry ||
        mesh.subMeshes.length !== 1 || mesh.subMeshes[0] !== part || part.indexStart || part.indexCount !== count ||
        mesh.material !== water || water.fillMode || water.disableDepthWrite || water.disableColorWrite ||
        water.depthFunction || water.zOffset || water.zOffsetUnits || water.backFaceCulling ||
        water.stencil.enabled || engine.stencilState.stencilTest) return
    const eye = camera.globalPosition, world = mesh.getWorldMatrix()
    const height = eye.y - world.m[13]
    // Below 100 m the dense near rings cost as much as the shading they
    // replace. High approaches already skip whole submerged tiles.
    // On a departure over water there may be almost no drawn land.
    // Metal still has a distinct first draw for the masked pipeline.
    if (cold && flags?.launch !== 'preparing') cold = false
    const trial = cold && height > 0 && height < 800
    if (!trial) {
      if (!(height >= 100 && height < 800)) return
      camera.getViewMatrix().getRotationMatrixToRef(view)
      view.multiplyToRef(camera.getProjectionMatrix(), view)
      if (!broadWater(surface, level, eye.x + offset.x, eye.z + offset.y, height, view.invert().m)) return
    }

    // Babylon's active mesh list includes other passes. Require the actual
    // opaque queue and at least one full sheet of live ground indices.
    const queue = scene.renderingManager.getRenderingGroup(0) as unknown as { _opaqueSubMeshes?: Parts }
    const parts = queue?._opaqueSubMeshes
    if (!parts) return
    let live = false, terrain = 0
    for (let i = 0; i < parts.length; i++) {
      const item = parts.data[i]
      if (item === part) live = true
      else if (item.indexCount && item.getMesh().name.startsWith('Ground ')) terrain += item.indexCount
      if (live && (trial || terrain >= count)) break
    }
    if (!live || (!trial && terrain < count) || part.getMaterial() !== water || !part.effect?.isReady() ||
        !part.effect.getUniformNames().includes('interiorDepth') || !water.isReadyForSubMesh(mesh, part, false) ||
        !engine.getColorWrite() || !engine.getDepthBuffer() || !engine.getDepthWrite() ||
        engine.getDepthFunction() !== Constants.LEQUAL || engine.getZOffset() || engine.getZOffsetUnits()) return
    // Use the same onBeforeDraw ring selection as the full sheet. It may
    // shorten indexCount. Restore it immediately, even on interruption.
    scene.resetCachedMaterial()
    try {
      water.zOffsetUnits = oceanDepthBias
      water.disableColorWrite = true
      if (trial) {
        // One real triangle, no writes. The ring selector only substitutes
        // full sheets, so this cannot pull in an entire water grid.
        cold = false
        water.disableDepthWrite = true
        part.indexCount = 3
      }
      water.setFloat('interiorDepth', 1)
      part.render(false)
    } catch {
      // This extra draw is optional. Invalidate a partially bound program
      // and leave the normal queue alone if the driver cannot prepare it.
      failed = true
      engine.wipeCaches(true)
    } finally {
      part.indexCount = count
      water.setFloat('interiorDepth', 0)
      water.disableColorWrite = false
      if (trial) {
        water.disableDepthWrite = false
        engine.setDepthWrite(true)
      }
      water.zOffsetUnits = 0
      engine.setColorWrite(true)
      engine.setZOffsetUnits(0)
      engine.applyStates()
      scene.resetCachedMaterial()
    }
  }, 1)
  return {
    survey(data: Elevations | undefined, mean: number) {
      surface = data
      level = mean
    },
    dispose() {
      before.remove()
      lost.remove()
      restored.remove()
    },
  }
}
