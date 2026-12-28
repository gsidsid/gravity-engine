import { ThinEngine } from '@babylonjs/core/Engines/thinEngine.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Camera } from '@babylonjs/core/Cameras/camera.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import { corners, quads, tileIndices } from '../land/tile.ts'
import { coverage } from '../visibility/tiles.ts'
import { GroundBounds } from '../land/bounds.ts'
import { fall } from '../land/curve.ts'
import { probeRanges, reflectedStride } from './probeGrid.ts'
import { translated } from './bounds.ts'
import { contactRange, contactRanges } from './contact.ts'

const full = 6 * (quads * quads + 4 * quads)
const band = (center: number) => Math.round(center / 6)

// Group six diagonals at a time, so adjacent rows reuse their shared edges
// even with a 16-vertex cache. A single prefix or suffix covers
// either side of a cut. Keep skirts with the adjacent cell and winding intact.
function diagonals(engine: ThinEngine) {
  const source = tileIndices()
  const { indices: ordered, select: ranges } = probeRanges(2 * full)
  const rank = new Uint8Array(full / 6)
  const bins = band(2 * quads) + 2
  const cuts = [new Uint16Array(bins), new Uint16Array(bins)]
  for (let d = 0; d < 2; d++) {
    const first = cuts[d]
    for (let k = 0; k < full; k += 6) {
      // Corners 0 and 2 of both grid and skirt quads are on the grid.
      const v = Math.min(source[k], source[k + 2])
      const i = Math.min(v % (quads + 1), quads - 1)
      const j = Math.min(Math.floor(v / (quads + 1)), quads - 1)
      const bin = band(d ? i - j + quads : i + j + 1)
      rank[k / 6] = bin
      first[bin] += 6
    }
    for (let i = 1; i < first.length; i++) first[i] += first[i - 1]
    for (let k = full - 6; k >= 0; k -= 6) {
      const bin = rank[k / 6]
      first[bin] -= 6
      const start = d * full + first[bin]
      for (let i = 0; i < 6; i++) ordered[start + i] = source[k + i]
    }
  }
  return { cuts, ranges, buffer: engine.createIndexBuffer(ordered) }
}

// Off-screen and camera draws can reuse a tile's diagonal index order.
// Preserve the original bindings for full draws and shadow passes.
function slot(engine: ThinEngine, mesh: Mesh, indices: DataBuffer) {
  const sub = mesh.subMeshes[0],
    geometry = mesh.geometry!,
    position = mesh.getVertexBuffer('position')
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
    position,
    count: 0,
    start: 0,
    restore() {
      draw.count = 0
      sub.indexStart = 0
      sub.indexCount = mesh.getTotalIndices()
    },
    dispose(lost = false) {
      if (draw.count) draw.restore()
      binding.remove()
      if (vao && !lost) engine.releaseVertexArrayObject(vao)
    },
  }
  return draw
}

export function tiles(scene: Scene, camera: Camera) {
  const driver = scene.getEngine()
  if (!(driver instanceof ThinEngine) || driver.version !== 2 || !driver.getCaps().vertexArrayObject)
    return
  const engine = driver
  let grid: ReturnType<typeof diagonals> | undefined
  let contact: ReturnType<typeof contactRanges> | undefined
  const slots = new Map<AbstractMesh, ReturnType<typeof slot>>()
  const active: (ReturnType<typeof slot> | SubMesh | undefined)[] = []
  let used = 0

  function restore() {
    while (used) {
      const draw = active[--used]!
      if ('indexCount' in draw) draw.indexCount = draw.getMesh().getTotalIndices()
      else draw.restore()
      active[used] = undefined
    }
  }
  function reset(lost: boolean) {
    restore()
    for (const draw of slots.values()) draw.dispose(lost)
    slots.clear()
    if (grid && !lost) engine._releaseBuffer(grid.buffer)
    if (contact && !lost) engine._releaseBuffer(contact.buffer)
    grid = undefined
    contact = undefined
  }
  function eligible(mesh: Mesh) {
    const sub = mesh.subMeshes?.[0]
    return (
      sub &&
      mesh.subMeshes.length === 1 &&
      !sub.indexStart &&
      sub.indexCount === mesh.getTotalIndices() &&
      mesh.material?.name === 'Mountain ecology' &&
      mesh.material.fillMode === 0 &&
      !scene.forceWireframe &&
      !scene.forcePointsCloud &&
      !mesh.isPickable &&
      !mesh.isAnInstance &&
      !mesh.hasInstances &&
      !mesh.hasThinInstances &&
      translated(mesh.getWorldMatrix().m) &&
      !!mesh.geometry &&
      !mesh.isVertexBufferUpdatable('position')
    )
  }
  function select(mesh: Mesh, positiveX: boolean, positiveZ: boolean, reach: number) {
    const sub = mesh.subMeshes[0]
    // Cell centers span [1, 2 * quads - 1]. Each cell reaches one
    // further on its diagonal, including the corners of its skirt.
    const edge = Math.ceil((2 - reach) * quads) - 1
    // Excavated foundations have their own CPU indices and topology.
    if (
      !(edge > 1) ||
      sub.indexCount !== full ||
      mesh.getTotalVertices() !== corners ||
      mesh.getIndices()?.length !== 0
    )
      return
    grid ??= diagonals(engine)
    const d = positiveX === positiveZ ? 0 : 1
    const first = positiveX ? grid.cuts[d][band(edge)] : 0
    const end = positiveX ? full : grid.cuts[d][band(2 * quads - edge) + 1]
    if (end - first === full) return
    submit(mesh, sub, grid.buffer, d * full + first, end - first)
  }
  function submit(mesh:Mesh, sub:SubMesh, buffer:DataBuffer, start:number, count:number) {
    let draw = slots.get(mesh)
    if (!draw || draw.sub !== sub || draw.geometry !== mesh.geometry ||
        draw.position !== mesh.getVertexBuffer('position')) {
      draw?.dispose()
      draw = slot(engine, mesh, buffer)
      slots.set(mesh, draw)
    }
    draw.start = start
    draw.count = count
    active[used++] = draw
  }
  const removed = scene.onMeshRemovedObservable.add((mesh) => {
    slots.get(mesh)?.dispose()
    slots.delete(mesh)
  })
  const restored = engine.onContextRestoredObservable.add(() => reset(true))
  const corner = { x: false, z: false }
  // Run after temporal projection offsets, only for the main opaque group.
  const before = scene.onBeforeRenderingGroupObservable.add((info) => {
    if (
      info.renderingManager !== scene.renderingManager ||
      info.camera !== camera ||
      camera.cameraRigMode ||
      scene.activeCameras?.length ||
      camera.mode !== Camera.PERSPECTIVE_CAMERA
    )
      return
    const list = scene.getActiveMeshes(),
      planes = scene.frustumPlanes
    if (!planes) return
    for (let i = 0; i < list.length; i++) {
      const mesh = list.data[i] as Mesh
      if (!mesh.name.startsWith('Ground ') || mesh.renderingGroupId !== 0 || !eligible(mesh)) continue
      const reach = coverage(mesh, planes, corner)
      if (reach < 0) {
        const sub = mesh.subMeshes[0]
        active[used++] = sub
        sub.indexCount = 0
      } else if (reach < 2) select(mesh, corner.x, corner.z, reach)
    }
  }, 1)
  const after = scene.onAfterDrawPhaseObservable.add(restore)

  return {
    draw(source: AbstractMesh, face: number, origin: Vector3, pixels = 0) {
      const mesh = source as Mesh
      if (mesh.name === 'Contact surface') {
        if (contactRange(mesh, face, origin)) {
          contact ??= contactRanges(engine)
          const { start, count } = contact.ranges[face]
          submit(mesh, mesh.subMeshes[0], contact.buffer, start, count)
        }
        return true
      }
      if (!eligible(mesh)) return true
      const info = mesh.getBoundingInfo()
      const { centerWorld: c, extendSize: half, minimumWorld:a, maximumWorld:b } = info.boundingBox
      const width = half.x * 2
      if (!(width > 0) || half.z !== half.x) return true
      const x = c.x - origin.x, z = c.z - origin.z
      // A horizontal face needs forward >= |side|. Clip against the
      // nearer seam only. Curvature and elevation move vertices in Y.
      const positiveX = face < 2 ? face === 0 : x <= 0
      const positiveZ = face < 2 ? z <= 0 : face === 5
      const distance = (positiveX ? x : -x) + (positiveZ ? z : -z) + 1 // one metre of overlap
      const vertical = face === 2 || face === 3
      if (!vertical && distance < -width) return false
      const reach = vertical ? 2 : 1 + distance / width
      // Do not change any camera, shadow, excavated or arbitrary mesh.
      // Measure cube depth to the nearest possible part of this tile,
      // including terrain curvature, its skirt and the contact depression.
      if (pixels>0 && info instanceof GroundBounds && mesh.getTotalIndices()===full &&
          mesh.getTotalVertices()===corners && mesh.getIndices()?.length===0) {
        const floor=info.terrainFloor
        const nearest=Math.max(a.x-origin.x, origin.x-b.x, a.z-origin.z, origin.z-b.z,
          floor-origin.y, origin.y-b.y)
        const loss=mesh.metadata?.relief
        let stable
        if (loss && loss.drawn.heights===loss.heights) {
          // The contact patch lowers its base by up to forty metres in
          // the vertex shader. Keep that special geometry on its old path.
          const opening=mesh.material?.metadata?.aperture
          const box=info.boundingBox
          if (opening && (opening.x>=opening.z || box.minimum.x>=opening.z ||
              box.maximum.x<=opening.x || box.minimum.z>=opening.w || box.maximum.z<=opening.y))
            stable=loss
        }
        const stride=reflectedStride(pixels,width,nearest,b.y-floor,stable,fall(1))
        if (stride!==1) {
          grid ??= diagonals(engine)
          // The shore shader can move a vertex farther down a ray from
          // the active camera. Its origin may differ from this cube's.
          // Require both signed distances to reject the same triangle.
          const eye = scene.activeCamera?.globalPosition
          const eyeReach = eye && !vertical ? 1 + (
            (positiveX ? c.x - eye.x : eye.x - c.x) +
            (positiveZ ? c.z - eye.z : eye.z - c.z) + 1
          ) / width : 2
          const {start,count}=grid.ranges(stride,positiveX,positiveZ,Math.max(reach,eyeReach))
          submit(mesh,mesh.subMeshes[0],grid.buffer,start,count)
          return true
        }
      }
      if (!vertical) select(mesh, positiveX, positiveZ, reach)
      return true
    },
    restore,
    dispose() {
      before.remove()
      after.remove()
      removed.remove()
      restored.remove()
      reset(false)
    },
  }
}
