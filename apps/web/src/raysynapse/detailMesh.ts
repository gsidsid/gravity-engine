import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import { Material } from '@babylonjs/core/Materials/material.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { pipelineOf } from '../sandbox/light/pipelineRegistry.ts'
import { errorScale, selectDetail } from './detail.ts'
import { detailAssets } from './detailAssets.ts'
import type { DetailAsset } from './detailStock.ts'
import type { DetailLevel, DetailSource } from './detailGeometry.ts'

type Result = { id: number; levels?: DetailLevel[]; packaged?: boolean; failed?: string }
type Compiled = { buffer: DataBuffer; count: number; error: number }
type Install = (levels: DetailLevel[], packaged: boolean) => void

// The ship is built synchronously. Waiting for the simplifier there would
// stall a launch or a workshop refit. Draw the complete mesh immediately,
// then publish only immutable index buffers when the worker replies.
function author(scene: Scene) {
  let worker: Worker | undefined, serial = 0, failed = false
  const pending = new Map<number, Install>()
  function stop() {
    worker?.terminate()
    worker = undefined
    pending.clear()
  }
  function unavailable(reason: unknown) {
    console.warn('RaySynapse will keep the full meshes', reason)
    failed = true
    stop()
  }
  scene.onDisposeObservable.addOnce(stop)
  function open() {
    const current = new Worker(new URL('./detail.worker.ts', import.meta.url), { type: 'module' })
    current.onmessage = ({ data }: MessageEvent<Result>) => {
      if (worker !== current) return
      const install = pending.get(data.id)
      pending.delete(data.id)
      if (!pending.size) stop()
      if (data.failed) console.warn('RaySynapse kept an original mesh', data.failed)
      if (data.levels?.length) install?.(data.levels, !!data.packaged)
    }
    const fail = (event: Event) => {
      if (worker === current) unavailable(event)
    }
    current.onerror = fail
    current.onmessageerror = fail
    return current
  }
  return (source: DetailSource, station: boolean, stock: DetailAsset | undefined, install: Install) => {
    if (failed) return
    const id = serial++
    try {
      worker ??= open()
      pending.set(id, install)
      // Babylon still owns and uses the arrays, including for cut surfaces.
      worker.postMessage({ id, source, station, stock })
    } catch (error) {
      unavailable(error)
      return
    }
    return () => {
      if (pending.delete(id) && !pending.size) stop()
    }
  }
}
const workers = new WeakMap<Scene, ReturnType<typeof author>>()

/** RaySynapse LodView selection for a single rigid draw in the flight
 * camera. The original mesh stays authoritative for picking, hull cuts,
 * shadow casters, ray queries and all secondary cameras. */
export class DetailMesh extends Mesh {
  private readonly levels: Compiled[] = []
  private sourceIndex?: DataBuffer
  private rigid?: () => boolean
  private station = false
  private requested = false
  private packaged?: boolean
  private selected?: Compiled
  private prior = -1
  private cut = -1
  private camera?: object

  prepareDetail(station: boolean, rigid?: () => boolean) {
    if (this.sourceIndex || !pipelineOf(this.getScene()) || typeof Worker === 'undefined') return
    // A whole worker job is disproportionate for control surfaces, even
    // in tight formation. Only the dense, immutable batches participate.
    if (this.getTotalIndices() < 4096 * 3 || this.isVertexBufferUpdatable('position')) return
    this.sourceIndex = this.geometry?.getIndexBuffer() ?? undefined
    this.rigid = rigid
    this.station = station
  }

  private request(stock?: DetailAsset) {
    const scene = this.getScene(), indices = this.getIndices(), original = this.sourceIndex
    if (!indices || !original || original !== this.geometry?.getIndexBuffer()) return
    const read = (name: string) => {
      const data = this.getVerticesData(name)!
      return data instanceof Float32Array ? data : Float32Array.from(data)
    }
    const engine = scene.getEngine()
    let order = workers.get(scene)
    if (!order) workers.set(scene, order = author(scene))
    const cancel = order({
      position: read('position'), normal: read('normal'), color: read('color'),
      uv: read('uv'), uv2: read('uv2'), plate: this.station ? undefined : read('plate'),
      indices: indices instanceof Uint16Array || indices instanceof Uint32Array ? indices : Uint32Array.from(indices),
    }, this.station, stock, (levels, packaged) => {
      if (this.isDisposed() || original !== this.geometry?.getIndexBuffer()) return
      this.packaged = packaged
      for (const { index, error } of levels) {
        const label = 'RaySynapse • ' + this.name + ' level ' + (this.levels.length + 1)
        this.levels.push({ buffer: engine.createIndexBuffer(index, false, label), count: index.length, error })
      }
    })
    this.onDisposeObservable.addOnce(() => {
      cancel?.()
      for (const { buffer } of this.levels) engine._releaseBuffer(buffer)
      this.levels.length = 0
    })
  }

  /** Inspect the last main-camera selection without changing the mesh.
   * An undefined source means no optional detail has been installed. */
  get detailReport() {
    return {
      level: Math.max(0, this.prior), available: this.levels.length,
      source: this.packaged === undefined ? undefined : this.packaged ? 'stock' : 'generated',
      indices: this.levels[this.prior - 1]?.count ?? this.getTotalIndices(),
    }
  }

  // A draw-local binding avoids rewriting the live index array between
  // cameras. Even a shadow pass in this same submission keeps its own draw.
  override _bind(part: SubMesh, effect: Effect, mode: number, instances = true) {
    this.selected = undefined
    if (this.sourceIndex && mode === Material.TriangleFillMode && !part.indexStart &&
        part.indexCount === this.getTotalIndices() && this.sourceIndex === this.geometry?.getIndexBuffer()) {
      const scene = this.getScene(), lens = pipelineOf(scene)
      if (lens?.opaquePixels && scene.activeCamera && !scene.forceWireframe && !scene.forcePointsCloud) {
        const engine = scene.getEngine()
        const unit = errorScale(scene.getTransformMatrix().m, this.getWorldMatrix().m,
          this.getBoundingInfo().boundingSphere, engine.getRenderWidth(true), engine.getRenderHeight(true))
        const eligible = !this.rigid || this.rigid()
        if (this.levels.length) {
          const reset = this.camera !== scene.activeCamera || this.cut !== lens.cutSerial
          this.prior = eligible ? selectDetail(this.levels, unit, reset ? -1 : this.prior) : 0
          this.cut = lens.cutSerial
          this.camera = scene.activeCamera
          this.selected = this.levels[this.prior - 1]
          if (this.selected) return this._bindDirect(effect, this.selected.buffer, instances)
        } else if (!this.requested && eligible && lens.presented) {
          const stock = detailAssets[this.name], canvas = engine.getRenderingCanvas()
          const radius = unit * this.getBoundingInfo().boundingSphere.radius
          // No load during launch, for a hidden pilot hull, or for a speck
          // on a map. The smallest stock error is known before any fetch.
          if (canvas?.dataset.launch !== 'preparing' && radius >= 1 && radius < engine.getRenderHeight(true) &&
              (!stock || selectDetail(stock.levels, unit) > 0)) {
            this.requested = true
            engine.onEndFrameObservable.addOnce(() => {
              if (!this.isDisposed()) this.request(stock)
            })
          }
        }
      }
    }
    return super._bind(part, effect, mode, instances)
  }

  override _draw(part: SubMesh, mode: number, instances?: number) {
    if (!this.selected) return super._draw(part, mode, instances)
    const original = part.indexCount
    part.indexCount = this.selected.count
    try {
      return super._draw(part, mode, instances)
    } finally {
      part.indexCount = original
      this.selected = undefined
    }
  }
}
