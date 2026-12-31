import { StorageBuffer } from '@babylonjs/core/Buffers/storageBuffer.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import { submission } from '../../gpu/commands.ts'

type Range = { indices: DataBuffer; start: number; count: number }
// Three vec4f records per grid for origin and span, atlas position and
// shared corner weights. A single survey owns at most 800 height slots.
const capacity = 1024, bytes = 48

/** One view at a time can draw the next regular grid on the preceding
 * pipeline. It has the same lattice, chart transform and material. Only
 * its two packed vertex streams, selected indices and address change. */
export class GridTile extends Mesh {
  stream!: TileStream
  write!: (data: Float32Array, at: number) => boolean
  range?: Range
  probePass?: number
  row = 0
  view = -1

  override render(part: SubMesh, alpha: boolean, replacement?: AbstractMesh): Mesh {
    const { stream } = this, engine = stream.engine, scene = this.getScene()
    const state = this._internalAbstractMeshDataInfo
    // A cube and the main camera may share the same material and command
    // buffer. Only the face that selected the range can use these rows.
    const matching = this.probePass === undefined
      ? !scene.metadata?.portCapture && !state._isActiveIntermediate && engine.currentRenderPassId === scene.activeCamera?.renderPassId
      : scene.metadata?.portCapture && state._isActiveIntermediate && engine.currentRenderPassId === this.probePass
    if (!matching || alpha || replacement || !this.row || this.view !== stream.view || part._drawWrapperOverride ||
        !part.indexCount || !this.material?.metadata?.tileStream || this.material !== part.getMaterial()) {
      return super.render(part, alpha, replacement)
    }
    if (stream.issue(this, part)) {
      if (state._isActiveIntermediate) state._isActiveIntermediate = false
      else state._isActive = false
      return this
    }
    const before = engine._drawCalls.current
    super.render(part, alpha)
    stream.begin(this, part, before)
    return this
  }
}

export class TileStream {
  readonly engine: WebGPUEngine
  view = 0
  private allocation?: StorageBuffer
  private readonly data = new Float32Array(capacity * bytes / 4)
  private serial = -1
  private first = 1
  private count = 0
  private pass?: GPURenderPassEncoder
  private leader?: GridTile
  private calls = 0
  private index?: DataBuffer

  constructor(engine: WebGPUEngine) { this.engine = engine }

  get byteLength() { return this.data.byteLength }
  private get rows() {
    return this.allocation ??= new StorageBuffer(this.engine, this.byteLength, undefined, 'Ground • visible grids')
  }
  bind() { this.engine.setStorageBuffer('visibleGrids', this.rows) }
  private release() { this.pass = this.leader = this.index = undefined }
  end() { this.view++; this.release() }
  dispose() { this.end(); this.allocation?.dispose() }

  // Zero is the individual draw used by all other passes and by each
  // leading grid. A second camera in one submission gets distinct rows.
  stage(tile: GridTile, range?: Range, probePass?: number) {
    const serial = submission(this.engine)
    if (serial !== this.serial) {
      this.first = 1
      this.count = 0
      this.serial = serial
    }
    tile.row = 0
    if (this.first + this.count >= capacity || this.engine.asynchronousPipelineCreation ||
        !this.engine.compatibilityMode || this.engine.snapshotRendering ||
        !tile.write(this.data, this.count * (bytes / 4))) return
    tile.row = this.first + this.count++
    tile.view = this.view
    tile.probePass = probePass
    tile.range = range?.count ? range : undefined
  }

  publish() {
    this.release()
    if (!this.count) return
    this.rows.update(this.data, this.first * bytes, this.count * bytes)
    this.first += this.count
    this.count = 0
  }

  begin(tile: GridTile, part: SubMesh, before: number) {
    const engine = this.engine, layout = engine._cacheRenderPipeline.vertexBuffers
    this.release()
    if (engine._drawCalls.current !== before + 1 || !engine._currentRenderPass ||
        engine._currentDrawContext !== part._drawWrapper.drawContext ||
        layout.length !== 3 || layout[0].getKind() !== 'position' ||
        layout[1].getKind() !== 'normal' || layout[2].getKind() !== 'farNormal') return
    this.pass = engine._currentRenderPass
    this.leader = tile
    this.index = engine._cacheRenderPipeline.indexBuffer ?? undefined
    this.calls = engine._drawCalls.current
  }

  issue(tile: GridTile, part: SubMesh) {
    const { engine, leader, pass } = this
    if (!leader?.subMeshes?.length || !pass || pass !== engine._currentRenderPass || this.calls !== engine._drawCalls.current ||
        tile.material !== leader.material || part.effect !== leader.subMeshes[0].effect ||
        engine._currentDrawContext !== leader.subMeshes[0]._drawWrapper.drawContext ||
        !tile.getWorldMatrix().equals(leader.getWorldMatrix())) return false
    const fields = tile.geometry?.getVertexBuffers()
    const current = fields?.normal?.effectiveBuffer, far = fields?.farNormal?.effectiveBuffer
    const range = tile.range, index = range?.indices ?? tile.geometry?.getIndexBuffer()
    if (!current || !far || !index || range?.count === 0) return false
    if (index !== this.index) {
      pass.setIndexBuffer(index.underlyingResource, index.is32Bits ? 'uint32' : 'uint16')
      this.index = index
    }
    pass.setVertexBuffer(1, current.underlyingResource)
    pass.setVertexBuffer(2, far.underlyingResource)
    const count = range?.count ?? part.indexCount
    pass.drawIndexed(count, 1, range?.start ?? part.indexStart, 0, tile.row)
    tile.getScene()._activeIndices.addCount(count, false)
    engine._reportDrawCall()
    this.calls = engine._drawCalls.current
    return true
  }
}
