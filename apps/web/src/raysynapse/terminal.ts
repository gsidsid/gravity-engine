import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { Prepared } from '../sandbox/port/prepared.ts'
import { Shell } from '../sandbox/port/exterior/series.ts'
import { RADIUS } from '../sandbox/simulation/body.ts'
import { errorScale, selectDetail } from './detail.ts'
import { terminalAssets } from './terminalAssets.ts'
import { terminalIndices, terminalSource } from './terminalStock.ts'

export type IndexLevel = { buffer: DataBuffer; count: number; error: number }
type Bounds = { center: { x: number; y: number; z: number }; radius: number }

/** The local drawing may sit kilometres from the chart origin. Evaluate
 * its actual placement and curved depth even after a change of origin. */
export class TerminalDetail {
  private readonly placement = Matrix.Identity()
  private readonly world = Matrix.Identity()
  private camera?: object
  readonly source: DataBuffer
  readonly bounds: Bounds
  readonly levels: IndexLevel[]
  level = -1

  constructor(source: DataBuffer, bounds: Bounds, levels: IndexLevel[]) {
    this.source = source
    this.bounds = bounds
    this.levels = levels
  }

  select(mesh: Mesh) {
    const scene = mesh.getScene(), engine = scene.getEngine()
    const matrices = mesh._thinInstanceDataStorage.matrixData
    if (!matrices || mesh.thinInstanceCount !== 1 || !scene.activeCamera ||
        this.source !== mesh.geometry?.getIndexBuffer()) return
    Matrix.FromArrayToRef(matrices, 0, this.placement)
    this.placement.multiplyToRef(mesh.getWorldMatrix(), this.world)
    const unit = errorScale(scene.getTransformMatrix().m, this.world.m, this.bounds,
      engine.getRenderWidth(true), engine.getRenderHeight(true), .5 / RADIUS)
    this.level = selectDetail(this.levels, unit, this.camera === scene.activeCamera ? this.level : -1)
    this.camera = scene.activeCamera
    return this.levels[this.level - 1]
  }
}

/** One optional archive per active terminal. Start on first installation,
 * never hold up the street queue for a network request or a level. */
export function terminalLibrary(root: TransformNode, theme: string) {
  const asset = terminalAssets[theme]
  if (!asset) return
  const controller = new AbortController()
  root.onDisposeObservable.addOnce(() => controller.abort())
  let archive: ReturnType<typeof terminalIndices> | undefined
  return (name: string) => {
    const drawing = asset.drawings[name]
    if (!drawing) return
    return (mesh: Mesh, { data, panel, rigid, optical, bands }: Prepared) => {
      const source = mesh.geometry?.getIndexBuffer()
      if (!source || !(mesh instanceof Shell) || !rigid || !panel || optical || bands || controller.signal.aborted) return
      if (!archive) {
        const timer = setTimeout(() => controller.abort(), 15000)
        archive = terminalIndices(asset, controller.signal).catch(() => undefined).finally(() => clearTimeout(timer))
      }
      // The sphere is local only until the first thin instance is committed.
      const { center, radius } = mesh.getBoundingInfo().boundingSphere
      const bounds = { center: center.clone(), radius }, vertices = data.position.length / 3
      void Promise.all([archive, terminalSource(data.position, data.indices, panel)]).then(([read, hash]) => {
        if (!read || hash !== drawing.source || controller.signal.aborted || mesh.isDisposed() ||
            mesh.geometry?.getIndexBuffer() !== source) return
        const engine = mesh.getScene().getEngine(), levels: IndexLevel[] = []
        mesh.onDisposeObservable.addOnce(() => {
          for (const l of levels) engine._releaseBuffer(l.buffer)
          levels.length = 0
        })
        for (const { index, error } of read(drawing, vertices)) {
          const buffer = engine.createIndexBuffer(index, false, 'RaySynapse • ' + name)
          levels.push({ buffer, error, count: index.length })
        }
        mesh.approach = new TerminalDetail(source, bounds, levels)
      }).catch(() => { /* The procedural source remains available at every distance. */ })
    }
  }
}
