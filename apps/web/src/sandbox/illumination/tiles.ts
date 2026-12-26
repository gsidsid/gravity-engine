import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { corners, quads, tileIndices } from '../land/tile.ts'
import { translated } from './bounds.ts'

const full = 6 * (quads * quads + 4 * quads)

// All regular terrain shares one grid. Group its quads along each of the
// two horizontal cube seams. A single prefix or suffix then covers either
// side of the seam. Keep skirts with the adjacent cell and winding intact.
function diagonals(engine: ThinEngine) {
  const source = tileIndices()
  const ordered = new Uint16Array(2 * full)
  const rank = new Uint8Array(full / 6)
  const cuts = [new Uint16Array(2 * quads + 1), new Uint16Array(2 * quads + 1)]
  for (let d = 0; d < 2; d++) {
    const first = cuts[d]
    for (let k = 0; k < full; k += 6) {
      // Corners 0 and 2 of both grid and skirt quads are on the grid.
      const v = Math.min(source[k], source[k + 2])
      const i = Math.min(v % (quads + 1), quads - 1)
      const j = Math.min(Math.floor(v / (quads + 1)), quads - 1)
      const center = d ? i - j + quads : i + j + 1
      rank[k / 6] = center
      first[center] += 6
    }
    for (let i = 1; i < first.length; i++) first[i] += first[i - 1]
    for (let k = full - 6; k >= 0; k -= 6) {
      const center = rank[k / 6]
      first[center] -= 6
      const start = d * full + first[center]
      for (let i = 0; i < 6; i++) ordered[start + i] = source[k + i]
    }
  }
  return { cuts, buffer: engine.createIndexBuffer(ordered) }
}

// Use a separate VAO only for tiles that cross a seam. The camera and
// shadow passes retain the original shared index buffer and full range.
function slot(engine: ThinEngine, mesh: Mesh, indices: DataBuffer) {
  const sub = mesh.subMeshes[0],
    geometry = mesh.geometry!
  let vao: WebGLVertexArrayObject | undefined, program: Effect | undefined
  const binding = mesh.onBeforeDrawObservable.add(() => {
    if (!draw.count) return
    const effect = sub.effect ?? mesh.material?.getEffect()
    if (!effect) return
    if (!vao || program !== effect) {
      if (vao) engine.releaseVertexArrayObject(vao)
      program = effect
      vao = engine.recordVertexArrayObject(geometry.getVertexBuffers()!, indices, effect)
    }
    engine.bindVertexArrayObject(vao, indices)
    sub.indexStart = draw.start
    sub.indexCount = draw.count
  })
  const draw = {
    sub,
    geometry,
    count: 0,
    start: 0,
    restore() {
      draw.count = 0
      sub.indexStart = 0
      sub.indexCount = full
    },
    dispose(lost = false) {
      if (draw.count) draw.restore()
      binding.remove()
      if (vao && !lost) engine.releaseVertexArrayObject(vao)
    },
  }
  return draw
}

export function tiles(scene: Scene) {
  const engine = scene.getEngine()
  if (!(engine instanceof ThinEngine) || engine.version !== 2 || !engine.getCaps().vertexArrayObject)
    return
  let grid: ReturnType<typeof diagonals> | undefined
  const slots = new Map<AbstractMesh, ReturnType<typeof slot>>()
  const active: (ReturnType<typeof slot> | undefined)[] = []
  let used = 0

  function restore() {
    while (used) {
      active[--used]!.restore()
      active[used] = undefined
    }
  }
  function dispose(lost = false) {
    restore()
    for (const draw of slots.values()) draw.dispose(lost)
    slots.clear()
    if (grid && !lost) engine._releaseBuffer(grid.buffer)
    grid = undefined
  }
  return {
    draw(source: AbstractMesh, face: number, origin: Vector3) {
      const mesh = source as Mesh
      const sub = mesh.subMeshes?.[0]
      if (
        face === 2 ||
        face === 3 ||
        !sub ||
        mesh.subMeshes.length !== 1 ||
        sub.indexStart ||
        sub.indexCount !== full ||
        mesh.material?.name !== 'Mountain ecology' ||
        mesh.material.fillMode !== 0 ||
        scene.forceWireframe ||
        scene.forcePointsCloud ||
        mesh.isPickable ||
        mesh.isAnInstance ||
        mesh.hasInstances ||
        mesh.hasThinInstances ||
        !translated(mesh.getWorldMatrix().m) ||
        // Excavated foundations have their own CPU indices and topology.
        mesh.getTotalVertices() !== corners ||
        mesh.getIndices()?.length !== 0 ||
        mesh.isVertexBufferUpdatable('position')
      )
        return true
      const { centerWorld: c, extendSize: half } = mesh.getBoundingInfo().boundingBox
      const width = half.x * 2
      if (!(width > 0) || half.z !== half.x) return true
      const x = c.x - origin.x,
        z = c.z - origin.z
      // A horizontal face needs forward >= |side|. Clip against the
      // nearer seam only. Curvature and elevation move vertices in Y.
      const positiveX = face < 2 ? face === 0 : x <= 0
      const positiveZ = face < 2 ? z <= 0 : face === 5
      const distance = (positiveX ? x : -x) + (positiveZ ? z : -z) + 1 // one metre of overlap
      if (distance < -width) return false
      // Cell centers span [1, 2 * quads - 1]. Each cell reaches one
      // further on its diagonal, including the corners of its skirt.
      const edge = Math.ceil(quads - 1 - (distance * quads) / width)
      if (!(edge > 1)) return true
      grid ??= diagonals(engine)
      const d = positiveX === positiveZ ? 0 : 1
      const first = positiveX ? grid.cuts[d][edge] : 0
      const end = positiveX ? full : grid.cuts[d][2 * quads + 1 - edge]
      let draw = slots.get(mesh)
      if (!draw || draw.sub !== sub || draw.geometry !== mesh.geometry) {
        draw?.dispose()
        draw = slot(engine, mesh, grid.buffer)
        slots.set(mesh, draw)
      }
      draw.start = d * full + first
      draw.count = end - first
      active[used++] = draw
      return true
    },
    remove(mesh: AbstractMesh) {
      slots.get(mesh)?.dispose()
      slots.delete(mesh)
    },
    restore,
    dispose,
  }
}
