import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import { bend, curve } from '../land/curve.ts'

type Queue = { length: number; data: SubMesh[] }

// Match StandardMaterial's thin-instance multiplication order and PortMetal's
// world-space bend. The city factory certifies streetWall only after checking
// every vertex for the UV range that animates crews and machinery.
const vertex = (coefficient: string) => `#version 300 es
precision highp float;
in vec3 position;
in vec4 world0,world1,world2,world3;
uniform mat4 world,viewProjection;
${coefficient}
${curve}
void main(){
  mat4 finalWorld=mat4(world0,world1,world2,world3);
  finalWorld=world*finalWorld;
  vec4 worldPos=finalWorld*vec4(position,1.0);
  worldPos.y-=fall(worldPos.xyz);
  gl_Position=viewProjection*worldPos;
}`
const fragment = `#version 300 es
precision highp float;
layout(location=0) out vec4 masked;
void main(){masked=vec4(0.);}`

// Reject partially linked effects and future shaders that clip fragments,
// change depth or use a different projection. Inspect once per linked program.
function compatible(effect: Effect, coefficient: string) {
  const vs = effect.vertexSourceCode, fs = effect.fragmentSourceCode
  return vs.includes(coefficient + '\n') &&
    /worldPos\.y\s*-=\s*fall\(worldPos\.xyz\)/.test(vs) &&
    /gl_Position\s*=\s*viewProjection\s*\*\s*worldPos\s*;/.test(vs) &&
    !/\b(discard|gl_FragDepth\w*|gl_SampleMask\w*)\b/.test(fs)
}

/** Before shading opaque surfaces, seed only submitted, ready street walls.
 * The later MRT draw retains the ordinary order and LEQUAL. No bounds, proxy
 * surfaces, previous view or extra material binding participate in the seed. */
export class WallDepth {
  private effect?: Effect
  private coefficient?: string
  private readonly verified = new WeakMap<Effect, {
    program: ReturnType<Effect['getPipelineContext']>; coefficient: string; ok: boolean
  }>()
  private readonly parts: SubMesh[] = []
  draws = 0

  present(opaque: Queue | undefined) {
    if (opaque) for (let i = 0; i < opaque.length; i++) {
      if (opaque.data[i].getMesh().metadata?.streetWall === true) return true
    }
    return false
  }

  private eligible(part: SubMesh, coefficient: string) {
    const mesh = part.getMesh() as Mesh, meta = mesh.metadata
    if (meta?.streetWall !== true || !meta.city || !meta.streetInstances || !meta.daylight ||
        meta.cityEntry || meta.cityShapes || part._isDisposed || mesh.isDisposed() ||
        part.getRenderingMesh() !== mesh || !part.indexCount || part.indexStart < 0 ||
        part.indexStart + part.indexCount > mesh.getTotalIndices() ||
        !mesh.isVisible || !mesh.isEnabled() || mesh.visibility !== 1 ||
        !mesh.hasThinInstances || !(mesh.thinInstanceCount > 0) || mesh.forcedInstanceCount ||
        mesh.isUnIndexed || !mesh.geometry?.getIndexBuffer() || mesh.skeleton || mesh.morphTargetManager ||
        mesh.bakedVertexAnimationManager || mesh.ignoreCameraMaxZ || mesh.occlusionType ||
        mesh.renderOutline || mesh.renderOverlay || mesh.isVerticesDataPresent('motorPhase') ||
        !mesh.isVerticesDataPresent('wallPane')) return false

    // A camera stream may substitute another VAO or issue a shared prefix
    // inside a draw callback. Never draw its original matrices in its place.
    if (mesh._hasDrawObservers() || mesh.onBeforeRenderObservable.hasObservers() ||
        mesh.onBeforeBindObservable.hasObservers() || mesh.onBetweenPassObservable.hasObservers() ||
        mesh.onAfterRenderObservable.hasObservers()) return false
    const material = mesh.material
    if (!material || part.getMaterial() !== material || !material._storeEffectOnSubMeshes ||
        material.fillMode || material.disableDepthWrite || material.disableColorWrite ||
        material.zOffset || material.zOffsetUnits || material.stencil.enabled || material.depthFunction ||
        material.separateCullingPass || material.useVertexPulling || material.checkReadyOnEveryCall ||
        material.onBindObservable.hasObservers() || material.onUnBindObservable.hasObservers() ||
        material.needAlphaBlendingForMesh(mesh) || material.needAlphaTestingForMesh(mesh)) return false

    const d = part.materialDefines, wrapper = part._drawWrapper, effect = part.effect
    if (!d?.LUMEN || !d.WALL_PANES || !d.THIN_INSTANCES || !d.CITY_COVER || !d.CITY_OPAQUE ||
        d.PROFILE_PANES || d.CITY_SHAPES || d.MOTOR_TRACTION || d.LOGARITHMICDEPTH || d.ALPHATEST ||
        d.MULTIVIEW || d.MORPHTARGETS || d.BAKED_VERTEX_ANIMATION_TEXTURE || d.DEPTHPREPASS ||
        d.CLIPPLANE || d.CLIPPLANE2 || d.CLIPPLANE3 || d.CLIPPLANE4 || d.CLIPPLANE5 || d.CLIPPLANE6 ||
        d.isDirty || part._drawWrapperOverride || !wrapper._wasPreviouslyReady ||
        !wrapper._wasPreviouslyUsingInstances || wrapper._forceRebindOnNextCall || !effect?.isReady() ||
        !material.isReadyForSubMesh(mesh, part, true) || part.effect !== effect ||
        part.materialDefines !== d || d.isDirty) return false
    const program = effect.getPipelineContext()
    if (!program) return false
    const saved = this.verified.get(effect)
    if (saved?.program === program && saved.coefficient === coefficient) return saved.ok
    const ok = compatible(effect, coefficient)
    this.verified.set(effect, { program, coefficient, ok })
    return ok
  }

  seed(scene: Scene, engine: Engine, opaque: Queue | undefined) {
    const camera = scene.activeCamera, z = engine.depthCullingState
    if (!opaque?.length || !camera || camera.cameraRigMode || camera.mode !== 0 ||
        scene.activeCameras?.length || scene.metadata?.portCapture || scene._viewHistoryIsReadOnly ||
        scene._mirroredCameraPosition || scene.forceWireframe || scene.forcePointsCloud ||
        scene.clipPlane || scene.clipPlane2 || scene.clipPlane3 || scene.clipPlane4 || scene.clipPlane5 || scene.clipPlane6 ||
        engine.currentRenderPassId !== camera.renderPassId || engine.useReverseDepthBuffer ||
        !engine.getColorWrite() || !z.depthTest || !z.depthMask || z.depthFunc !== engine._gl.LEQUAL) return false

    // Resolve readiness before masking writes. StandardMaterial changes its
    // compiled defines when queried with Babylon's logical colour mask off.
    const coefficient = bend(), parts = this.parts
    try {
      for (let i = 0; i < opaque.length; i++) {
        const part = opaque.data[i]
        if (this.eligible(part, coefficient)) parts.push(part)
      }
      if (!parts.length) return false
      if (this.coefficient !== coefficient) {
        this.dispose()
        this.coefficient = coefficient
        this.effect = engine.createEffect(
          { vertexSource: vertex(coefficient), fragmentSource: fragment },
          {
            attributes: ['position', 'world0', 'world1', 'world2', 'world3'],
            uniformsNames: ['world', 'viewProjection'], uniformBuffersNames: [], samplers: [],
            defines: '', fallbacks: null, onCompiled: null, onError: null, indexParameters: null,
          },
          engine,
        )
      }
      const effect = this.effect
      if (!effect?.isReady()) return false
      scene.resetCachedMaterial()
      try {
        engine.setColorWrite(false)
        engine.applyStates()
        for (const part of parts) {
          const mesh = part.getMesh() as Mesh, material = mesh.material!
          material._preBind(effect, mesh._getDrawSideOrientation(material))
          effect.setMatrix('world', mesh.getWorldMatrix())
          effect.setMatrix('viewProjection', scene.getTransformMatrix())
          mesh._bind(part, effect, 0)
          mesh._draw(part, 0, mesh.thinInstanceCount)
          engine.unbindInstanceAttributes()
          this.draws++
        }
      } finally {
        engine.setColorWrite(true)
        engine.applyStates()
        scene.resetCachedMaterial()
        engine.wipeCaches(true)
      }
      return true
    } finally {
      parts.length = 0
    }
  }

  dispose() {
    this.effect?.dispose()
    this.effect = undefined
    this.coefficient = undefined
  }
}
