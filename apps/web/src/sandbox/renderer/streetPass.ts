import type { Engine } from '@babylonjs/core/Engines/engine.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { TerminalMaterial } from './terminal.ts'

type Queue = RenderingGroup['_queues'][number]
type Group = {
  _renderOpaque(queue: Queue): void
  _renderOpaqueSorted(queue: Queue): void
  _opaqueSortCompareFn(a: SubMesh, b: SubMesh): number
  _removeReleased(queue: Queue): void
}
type Key = { part: SubMesh, mesh: AbstractMesh, layer: number, material?: number, near?: number }

// All geometry, order and index/instance ranges stay with the release draw.
// A run shares only the bindings that a successful immediately preceding
// main-camera draw established. A sky, cutout, newly linked or custom draw
// always ends it. Never reuse a run across frames or depth and colour passes.
function eligible(mesh: Mesh, part: SubMesh, paint: TerminalMaterial) {
  const meta = mesh.metadata, d = part.materialDefines, wrapper = part._drawWrapper
  if (!meta?.streetInstances || !meta.city || !meta.daylight || meta.cityEntry || meta.cityShapes ||
      !d?.LUMEN || !d.THIN_INSTANCES || !d.CITY_OPAQUE || !d.CITY_COVER || d.CITY_SHAPES ||
      d.SURVEYED_PARTS || d.MULTIVIEW || d.DEPTHPREPASS || d.ALPHATEST || d.LOGARITHMICDEPTH ||
      d.isDirty || !wrapper._wasPreviouslyReady || !wrapper._wasPreviouslyUsingInstances ||
      wrapper._forceRebindOnNextCall || part._drawWrapperOverride || part._indirectDrawBuffers ||
      part.getRenderingMesh() !== mesh || part.getMaterial() !== paint ||
      part.render !== SubMesh.prototype.render || mesh.render !== Mesh.prototype.render ||
      mesh._internalAbstractMeshDataInfo._actAsRegularMesh || mesh._internalAbstractMeshDataInfo._isActiveIntermediate ||
      mesh.isDisposed() || !mesh.hasThinInstances || mesh.hasInstances || !mesh.thinInstanceCount ||
      mesh.forcedInstanceCount || mesh.isUnIndexed || mesh._getRenderingFillMode(0) !== 0 ||
      !part.indexCount || !mesh.geometry?.getIndexBuffer() ||
      !mesh.isVisible || !mesh.isEnabled() || mesh.visibility !== 1 || mesh.ignoreCameraMaxZ ||
      mesh.occlusionType || mesh.skeleton || mesh.morphTargetManager || mesh.bakedVertexAnimationManager ||
      mesh._hasDrawObservers() || mesh.onBeforeRenderObservable.hasObservers() ||
      mesh.onBeforeBindObservable.hasObservers() || mesh.onBetweenPassObservable.hasObservers() ||
      mesh.onAfterRenderObservable.hasObservers()) return false
  return true
}

function shared(paint: TerminalMaterial) {
  return paint.disableLighting && !paint.fogEnabled && paint._storeEffectOnSubMeshes &&
    !paint.checkReadyOnEveryCall && !paint.fillMode &&
    !paint.useVertexPulling && !paint.disableDepthWrite && !paint.disableColorWrite &&
    !paint.forceDepthWrite && !paint.separateCullingPass && !paint.depthFunction &&
    !paint.zOffset && !paint.zOffsetUnits && !paint.stencil.enabled &&
    !paint.onBindObservable.hasObservers() && !paint.onUnBindObservable.hasObservers()
}

export class StreetPass {
  // The experiment must be explicitly armed by a renderer fixture.
  enabled = false
  passes = 0
  reused = 0
  private readonly keys = new WeakMap<SubMesh, Key>()
  private readonly rows: Key[] = []

  /** Babylon 9.40 rendering group zero. Its own alpha queues, depth-only
   * queue, transitions, lights and transparent callbacks remain in charge. */
  install(scene: Scene, engine: Engine, live: () => boolean,
    compare: (a: SubMesh,b: SubMesh) => number,
    layer: (p: SubMesh) => number, distance: (p: SubMesh) => number) {
    const group = scene.renderingManager.getRenderingGroup(0)
    const target = group as unknown as Group
    const stock = target._renderOpaque
    if (!stock || stock !== target._renderOpaqueSorted || !target._removeReleased) return () => {}
    const draw = (queue: Queue) => {
      const camera = scene.activeCamera
      if (!this.enabled || queue !== group._queues[0] || target._opaqueSortCompareFn !== compare ||
          !live() || !camera || camera.cameraRigMode || scene.activeCameras?.length ||
          scene.metadata?.portCapture || scene._viewHistoryIsReadOnly || scene._mirroredCameraPosition ||
          scene._activeMeshesFrozen || scene._activeMeshesFrozenButKeepClipping ||
          scene.needsPreviousWorldMatrices || scene.frameGraph || scene.prePassRenderer ||
          scene.useOrderIndependentTransparency || scene.forceWireframe || scene.forcePointsCloud ||
          scene._beforeRenderingMeshStage.length || scene._afterRenderingMeshStage.length ||
          engine.currentRenderPassId !== camera.renderPassId || engine.isWebGPU || engine.snapshotRendering)
        return stock.call(group,queue)
      target._removeReleased(queue)
      if (!queue.length) return
      this.passes++
      try {
        this.submit(scene,engine,queue,layer,distance)
      } finally {
        this.rows.length = 0
      }
    }
    target._renderOpaque = draw
    return () => { if (target._renderOpaque === draw) target._renderOpaque = stock }
  }

  private submit(scene: Scene, engine: Engine, queue: Queue, layer: (p: SubMesh) => number,
    distance: (p: SubMesh) => number) {
    // Decorate once instead of chasing mesh, material and WeakMap entries
    // on every comparison. Match PainterSortCompare and the stable tie order.
    const rows = this.rows
    for (let i = 0; i < queue.length; i++) {
      const part = queue.data[i], mesh = part.getMesh()
      let key = this.keys.get(part)
      if (!key) this.keys.set(part,key={part,mesh,layer:0})
      key.layer = layer(part)
      key.material = mesh.material?.uniqueId
      key.near = undefined
      rows.push(key)
    }
    rows.sort((a,b) => a.layer-b.layer ||
      (a.material != null && b.material != null ? a.material-b.material : a.mesh.uniqueId-b.mesh.uniqueId) ||
      (a.near ??= distance(a.part)) - (b.near ??= distance(b.part)))
    // Babylon sorts in place only when the backing array has no spare slots.
    if (queue.length === queue.data.length)
      for (let i = 0; i < rows.length; i++) queue.data[i] = rows[i].part
    let leader: Mesh | undefined, program: Effect | undefined, orientation = 0
    const current = engine as unknown as { _currentEffect: Effect | null }
    for (const {part,mesh} of rows) {
      if (part._isDisposed && part._isRetired()) continue
      const paint = mesh.material
      if (!(paint instanceof TerminalMaterial) || !(mesh instanceof Mesh) || !eligible(mesh,part,paint)) {
        leader = undefined
        part.render(false)
        continue
      }
      const effect = part.effect
      if (leader && program && effect === program && paint === leader.material &&
          mesh.metadata.daylight === leader.metadata.daylight && current._currentEffect === effect &&
          scene.getCachedMaterial() === paint && scene.getCachedEffect() === effect &&
          scene.getCachedVisibility() === 1 && mesh._getDrawSideOrientation(paint) === orientation &&
          equalWorld(leader,mesh) && paint.isReadyForSubMesh(mesh,part,true) &&
          part.effect === program && current._currentEffect === program && !part.materialDefines?.isDirty) {
        mesh._internalAbstractMeshDataInfo._isActive = false
        mesh._renderWithThinInstances(part,0,program,engine)
        this.reused++
        continue
      }
      const prior = engine._drawCalls.current
      part.render(false)
      leader = undefined
      if (engine._drawCalls.current === prior + 1 && effect && part.effect === effect &&
          current._currentEffect === effect && shared(paint) && !part.materialDefines?.isDirty) {
        leader = mesh
        program = effect
        orientation = mesh._getDrawSideOrientation(paint)
      }
    }
  }
}

function equalWorld(a: Mesh, b: Mesh) {
  const left = a.getWorldMatrix().m, right = b.getWorldMatrix().m
  for (let i = 0; i < 16; i++) if (!Object.is(left[i],right[i])) return false
  return true
}
