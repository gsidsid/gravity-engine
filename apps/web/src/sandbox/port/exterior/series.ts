import type { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { IndexLevel, TerminalDetail } from '../../../raysynapse/terminal.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import { viewBinding } from '../../visibility/stream.ts'
import type { TerminalMaterial } from './material.ts'

/** The survey places hundreds of different prototypes under one chart.
 * Keep their indexed ranges, placement lists and draw order. Consecutive
 * parts of the same surface need only bind geometry, never another copy
 * of the camera, lighting, labels and chart uniforms. */
export class Shell extends Mesh {
  approach?: TerminalDetail
  private level?: IndexLevel

  override _bind(part: SubMesh, effect: Effect, mode: number, instances = true) {
    if (this.level) return this._bindDirect(effect, this.level.buffer, instances)
    return super._bind(part, effect, mode, instances)
  }

  override render(part: SubMesh, alpha: boolean, replacement?: AbstractMesh): Mesh {
    const scene = this.getScene(), engine = scene.getEngine() as WebGPUEngine
    const material = this.material as TerminalMaterial | null
    const series = material?.series
    if (!series || alpha || replacement || part._drawWrapperOverride || part.getMaterial() !== material ||
        engine.asynchronousPipelineCreation || !engine.compatibilityMode || engine.snapshotRendering ||
        engine.currentRenderPassId !== scene.activeCamera?.renderPassId || scene.metadata?.portCapture ||
        this._internalAbstractMeshDataInfo._isActiveIntermediate || this.metadata?.cityShapes ||
        this.visibility !== 1 || this.forcedInstanceCount || this.instances.length || this.subMeshes.length !== 1 ||
        scene.forceWireframe || scene.forcePointsCloud || scene.needsPreviousWorldMatrices ||
        this.onBeforeRenderObservable.hasObservers() || this.onBeforeBindObservable.hasObservers() ||
        this.onAfterRenderObservable.hasObservers() || this.onBetweenPassObservable.hasObservers()) {
      return super.render(part, alpha, replacement)
    }
    const view = viewBinding(this)
    if (view === false) return super.render(part, alpha)
    const level = this.approach && !view && !part.indexStart && part.indexCount === this.getTotalIndices() &&
      material.fillMode === 0 ? this.approach.select(this) : undefined
    if ((!part.indexCount && !view?.base) || series.draw(this, part, engine, view, level)) {
      this._internalAbstractMeshDataInfo._isActive = false
      return this
    }
    const calls = engine._drawCalls.current
    if (level) {
      // The first draw establishes a new pipeline. Give Babylon the
      // same index range as the subsequent direct draws, then restore
      // the whole drawing for shadows, reflections and picking.
      const original = part.indexCount
      this.level = level
      part.indexCount = level.count
      try {
        super.render(part, alpha)
      } finally {
        this.level = undefined
        part.indexCount = original
      }
    } else super.render(part, alpha)
    series.start(this, part, engine, calls)
    return this
  }
}

export class ShellSeries {
  private leader?: Shell
  private pass?: GPURenderPassEncoder
  private calls = -1
  private readonly slots: VertexBuffer[] = []

  clear() {
    this.pass = this.leader = undefined
    this.slots.length = 0
  }

  start(mesh: Shell, part: SubMesh, engine: WebGPUEngine, calls: number) {
    this.clear()
    if (engine._drawCalls.current !== calls + 1 || !engine._currentRenderPass ||
        engine._currentDrawContext !== part._drawWrapper.drawContext) return
    this.leader = mesh
    this.pass = engine._currentRenderPass
    this.calls = calls + 1
  }

  draw(mesh: Shell, part: SubMesh, engine: WebGPUEngine, view: Exclude<ReturnType<typeof viewBinding>, false>, level?: IndexLevel) {
    const { leader, pass, slots } = this
    if (!leader?.subMeshes?.length || !pass || engine._currentRenderPass !== pass ||
        engine._drawCalls.current !== this.calls || !part.effect || part.effect.isDisposed || !part.effect.isReady() ||
        engine._currentDrawContext !== leader.subMeshes[0]._drawWrapper.drawContext ||
        leader.subMeshes[0].effect !== part.effect || mesh.sideOrientation !== leader.sideOrientation ||
        mesh.metadata?.daylight !== leader.metadata?.daylight || mesh.metadata?.cityEntry !== leader.metadata?.cityEntry ||
        !mesh.getWorldMatrix().equals(leader.getWorldMatrix())) return false

    const index = level?.buffer ?? mesh.geometry?.getIndexBuffer(), fields = mesh.geometry?.getVertexBuffers()
    const material = mesh.material as TerminalMaterial
    const copies = mesh.hasThinInstances
    if (!fields || !index || !part.indexCount || !material.matches(mesh, part.effect, copies)) return false
    const layout = engine._cacheRenderPipeline.vertexBuffers
    // One stream per attribute except the four consecutive matrix
    // columns, which share a 64-byte instance stream. A camera-selected
    // channel can begin after the matrix array in the same allocation.
    for (let i = 0; i < layout.length; i++) {
      const slot = layout[i], name = slot.getKind()
      const field = view?.override?.[name] ?? fields[name]
      if (!field?.effectiveBuffer || field.hashCode !== slot.hashCode ||
          (slot._validOffsetRange && slot.effectiveByteOffset !== 0) ||
          (field.effectiveByteOffset && field.effectiveByteOffset < field.effectiveByteStride)) return false
      slots[i] = field
    }
    pass.setIndexBuffer(index.underlyingResource, index.is32Bits ? 'uint32' : 'uint16')
    for (let i = 0; i < layout.length; i++)
      pass.setVertexBuffer(i, slots[i].effectiveBuffer!.underlyingResource, slots[i].effectiveByteOffset)
    const count = copies ? mesh.thinInstanceCount : 1
    const length = level?.count ?? part.indexCount
    let indices = length * count
    if (view?.base) {
      pass.drawIndexed(view.base, view.total)
      indices += view.base * view.total
      engine._reportDrawCall()
    }
    pass.drawIndexed(length, count, part.indexStart)
    mesh.getScene()._activeIndices.addCount(indices, false)
    engine._reportDrawCall()
    this.calls = engine._drawCalls.current
    return true
  }
}
