import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Camera } from '@babylonjs/core/Cameras/camera.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { Scene } from '@babylonjs/core/scene'
import { corners, quads, tileIndices } from '../land/tile.ts'
import { coverage } from '../visibility/tiles.ts'
import { compact, sectionBits } from '../visibility/shallows.ts'
import { submerged } from '../visibility/seabed.ts'
import { GroundBounds } from '../land/bounds.ts'
import { GridTile, type TileStream } from '../land/tileStream.ts'
import { fall } from '../land/curve.ts'
import { cameraStride, probeGrid, reflectedStride, type Relief, type Stride } from './probeGrid.ts'
import { translated } from './bounds.ts'

const full = 6 * (quads * quads + 4 * quads)
const band = (center: number) => Math.round(center / 6)

// Group six diagonals at a time, so adjacent rows reuse their shared edges
// even with a 16-vertex cache. A single prefix or suffix covers
// either side of a cut. Keep skirts with the adjacent cell and winding intact.
function diagonals(engine: AbstractEngine) {
  const source = tileIndices()
  const double = probeGrid(2), quarter = probeGrid(4), eighth = probeGrid(8)
  const ordered = new Uint16Array(2 * full + double.length + quarter.length + eighth.length)
  ordered.set(double, 2 * full)
  ordered.set(quarter, 2 * full + double.length)
  ordered.set(eighth, ordered.length - eighth.length)
  const ranges = {
    8: { start: ordered.length - eighth.length, count: eighth.length },
    2: { start: 2 * full, count: double.length },
    4: { start: 2 * full + double.length, count: quarter.length },
  }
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
  return { cuts, ranges, buffer: engine.createIndexBuffer(ordered), source, ordered }
}

// Off-screen and camera draws can reuse a tile's diagonal index order.
// Preserve the original bindings for full draws and shadow passes.
function slot(engine: AbstractEngine, mesh: Mesh, indices: DataBuffer) {
  const sub = mesh.subMeshes[0],
    geometry = mesh.geometry!
  const binding = mesh.onBeforeDrawObservable.add(() => {
    if (!draw.count) return
    const effect = sub.effect ?? mesh.material?.getEffect()
    if (!effect) return
    engine.bindBuffers(geometry.getVertexBuffers()!, indices, effect)
    sub.indexStart = draw.start
    sub.indexCount = draw.count
  })
  const draw = {
    sub,
    geometry,
    indices,
    count: 0,
    start: 0,
    restore() {
      draw.count = 0
      sub.indexStart = 0
      sub.indexCount = full
    },
    dispose() {
      if (draw.count) draw.restore()
      binding.remove()
    },
  }
  return draw
}

// A morph, an edge restitch or the forty-metre contact depression can
// change the grid underneath a bound computed on the original survey.
function stableRelief(mesh: Mesh, box: GroundBounds['boundingBox']): Relief | undefined {
  const loss = mesh.metadata?.relief
  if (!loss || loss.drawn.spring || loss.drawn.heights !== loss.heights) return
  const opening = mesh.material?.metadata?.aperture
  if (opening && (opening.x >= opening.z || box.minimum.x >= opening.z ||
      box.maximum.x <= opening.x || box.minimum.z >= opening.w || box.maximum.z <= opening.y))
    return loss
}

export function tiles(scene: Scene, camera: Camera) {
  const engine = scene.getEngine()
  let grid: ReturnType<typeof diagonals> | undefined
  // One bounded staging area for all partially submerged primary draws.
  // The ordinary diagonal cuts stay available even if this fills.
  let coast: {
    buffer: DataBuffer; packed: Uint16Array; count: number
    regular: Uint16Array; diagonal: Uint16Array
  } | undefined
  const density = new WeakMap<Relief, Stride>()
  const slots = new Map<AbstractMesh, ReturnType<typeof slot>>()
  const streams = new Set<TileStream>()
  const active: (ReturnType<typeof slot> | SubMesh | undefined)[] = []
  let used = 0

  function stage(mesh: Mesh, probePass?: number) {
    if (mesh instanceof GridTile && mesh.subMeshes[0].indexCount) {
      mesh.stream.stage(mesh, slots.get(mesh), probePass)
      streams.add(mesh.stream)
    }
  }
  function publish() {
    for (const stream of streams) stream.publish()
  }
  function restore() {
    for (const stream of streams) stream.end()
    streams.clear()
    while (used) {
      const draw = active[--used]!
      if ('indexCount' in draw) draw.indexCount = draw.getMesh().getTotalIndices()
      else draw.restore()
      active[used] = undefined
    }
  }
  function reset(lost: boolean) {
    restore()
    for (const draw of slots.values()) draw.dispose()
    slots.clear()
    if (grid && !lost) engine._releaseBuffer(grid.buffer)
    if (coast && !lost) engine._releaseBuffer(coast.buffer)
    coast = undefined
    grid = undefined
  }
  function eligible(mesh: Mesh, contact = false) {
    const sub = mesh.subMeshes?.[0]
    return (
      sub &&
      mesh.subMeshes.length === 1 &&
      !sub.indexStart &&
      sub.indexCount === mesh.getTotalIndices() &&
      mesh.material?.name === (contact ? 'Contact ecology' : 'Mountain ecology') &&
      (!contact || mesh.material.zOffset === 0 && mesh.material.zOffsetUnits === -2) &&
      mesh.material.fillMode === 0 &&
      !scene.forceWireframe &&
      !scene.forcePointsCloud &&
      !mesh.isPickable &&
      !mesh.isAnInstance &&
      !mesh.hasInstances &&
      !mesh.hasThinInstances &&
      translated(mesh.getWorldMatrix().m) &&
      !!mesh.geometry &&
      mesh.isVertexBufferUpdatable('position') === contact
    )
  }
  function select(mesh: Mesh, positiveX: boolean, positiveZ: boolean, reach: number, hidden = 0, stride: Stride = 1) {
    const sub = mesh.subMeshes[0]
    // Cell centers span [1, 2 * quads - 1]. Each cell reaches one
    // further on its diagonal, including the corners of its skirt.
    const edge = Math.ceil((2 - reach) * quads) - 1
    // Excavated foundations have their own CPU indices and topology.
    if (
      (stride === 1 && !hidden && !(edge > 1)) ||
      sub.indexCount !== full ||
      mesh.getTotalVertices() !== corners ||
      mesh.getIndices()?.length !== 0
    )
      return
    grid ??= diagonals(engine)
    const d = positiveX === positiveZ ? 0 : 1
    const first = edge > 1 && positiveX ? grid.cuts[d][band(edge)] : 0
    const end = edge > 1 && !positiveX ? grid.cuts[d][band(2 * quads - edge) + 1] : full
    const count = end - first
    if (stride !== 1 && !hidden) {
      const coarse = grid.ranges[stride]
      if (coarse.count < count) {
        submit(mesh, sub, grid.buffer, coarse.start, coarse.count)
        return
      }
    }
    if (hidden) {
      if (!coast) {
        const packed = new Uint16Array(16 * full)
        coast = {
          packed, count: 0,
          buffer: engine.createIndexBuffer(packed, true, 'Coastline tile indices'),
          regular: sectionBits(grid.source), diagonal: sectionBits(grid.ordered.subarray(0, 2 * full)),
        }
      }
      const at = coast.count
      if (at + count <= coast.packed.length) {
        // Even the original full draw can be in row order. Filtering
        // a reordered grid instead could change tied pixels on its rim.
        const kept = count === full
          ? compact(coast.packed, at, grid.source, coast.regular, 0, full, hidden)
          : compact(coast.packed, at, grid.ordered, coast.diagonal, d * full + first, count, hidden)
        if (!kept) {
          active[used++] = sub
          sub.indexCount = 0
          return
        }
        if (kept < count) {
          coast.count += kept
          submit(mesh, sub, coast.buffer, at, kept)
          return
        }
      }
    }
    if (count < full) submit(mesh, sub, grid.buffer, d * full + first, count)
  }
  function submit(mesh:Mesh, sub:SubMesh, buffer:DataBuffer, start:number, count:number) {
    let draw = slots.get(mesh)
    if (!draw || draw.sub !== sub || draw.geometry !== mesh.geometry || draw.indices !== buffer) {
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
  const corner = { x: false, z: false, hidden: 0 }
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
    // Use physical display pixels throughout dynamic internal resolution.
    // The lower bound on clip W and the largest vertical derivative over
    // the viewport account for pitch, roll and off-axis projection.
    const canvas = engine.getRenderingCanvas()
    const width = (canvas?.width ?? engine.getRenderWidth(true)) * camera.viewport.width
    const height = (canvas?.height ?? engine.getRenderHeight(true)) * camera.viewport.height
    const m = scene.getTransformMatrix().m, lens = scene.getProjectionMatrix().m
    const focal = .5 * Math.max(width * Math.abs(lens[0]), height * Math.abs(lens[5]))
    const rise = .5 * Math.max(width * (Math.abs(m[4]) + Math.abs(m[7])),
      height * (Math.abs(m[5]) + Math.abs(m[7])))
    if (coast) coast.count = 0
    for (let i = 0; i < list.length; i++) {
      const mesh = list.data[i] as Mesh
      const contact = mesh.name === 'Contact surface'
      if ((!contact && !mesh.name.startsWith('Ground ')) || mesh.renderingGroupId !== 0 || !eligible(mesh, contact)) continue
      if (contact && !submerged(mesh)) continue
      const reach = contact ? -1 : coverage(mesh, planes, corner)
      if (reach < 0) {
        const sub = mesh.subMeshes[0]
        active[used++] = sub
        sub.indexCount = 0
        continue
      }
      let stride: Stride = 1
      const bounds = mesh.getBoundingInfo()
      if (!corner.hidden && bounds instanceof GroundBounds) {
        const box = bounds.boundingBox, loss = stableRelief(mesh, box)
        if (loss) {
          const a = box.minimumWorld, b = box.maximumWorld
          const depth = m[15] + m[3] * (m[3] < 0 ? b.x : a.x) +
            m[7] * (m[7] < 0 ? b.y : bounds.terrainFloor) + m[11] * (m[11] < 0 ? b.z : a.z)
          if (depth > 0) {
            stride = cameraStride((b.x - a.x) / quads, focal / depth, rise / depth, loss,
              fall(1), density.get(loss) ?? 1)
          }
          density.set(loss, stride)
        }
      }
      if (stride > 1 || reach < 2 || corner.hidden)
        select(mesh, corner.x, corner.z, reach, corner.hidden, stride)
      stage(mesh)
    }
    publish()
    if (coast?.count) engine.updateDynamicIndexBuffer(coast.buffer, coast.packed.subarray(0, coast.count))
  }, 1)
  const after = scene.onAfterDrawPhaseObservable.add(restore)

  function reflected(mesh: Mesh) {
    if (scene.metadata?.portCapture && mesh.renderingGroupId === 0) stage(mesh, engine.currentRenderPassId)
    return true
  }
  return {
    publish,
    draw(source: AbstractMesh, face: number, origin: Vector3, pixels = 0) {
      const mesh = source as Mesh
      if (!eligible(mesh)) return true
      const info = mesh.getBoundingInfo()
      const { centerWorld: c, extendSize: half, minimumWorld:a, maximumWorld:b } = info.boundingBox
      const width = half.x * 2
      if (!(width > 0) || half.z !== half.x) return true
      // Do not change any camera, shadow, excavated or arbitrary mesh.
      // Measure cube depth to the nearest possible part of this tile,
      // including terrain curvature, its skirt and the contact depression.
      if (pixels>0 && info instanceof GroundBounds && mesh.getTotalIndices()===full &&
          mesh.getTotalVertices()===corners && mesh.getIndices()?.length===0) {
        const floor=info.terrainFloor
        const nearest=Math.max(a.x-origin.x, origin.x-b.x, a.z-origin.z, origin.z-b.z,
          floor-origin.y, origin.y-b.y)
        const stable = stableRelief(mesh, info.boundingBox)
        const stride=reflectedStride(pixels,width,nearest,b.y-floor,stable,fall(1))
        if (stride!==1) {
          grid ??= diagonals(engine)
          const {start,count}=grid.ranges[stride]
          submit(mesh,mesh.subMeshes[0],grid.buffer,start,count)
          return reflected(mesh)
        }
      }
      if (face === 2 || face === 3) return reflected(mesh)
      const x = c.x - origin.x,
        z = c.z - origin.z
      // A horizontal face needs forward >= |side|. Clip against the
      // nearer seam only. Curvature and elevation move vertices in Y.
      const positiveX = face < 2 ? face === 0 : x <= 0
      const positiveZ = face < 2 ? z <= 0 : face === 5
      const distance = (positiveX ? x : -x) + (positiveZ ? z : -z) + 1 // one metre of overlap
      if (distance < -width) return false
      select(mesh, positiveX, positiveZ, 1 + distance / width)
      return reflected(mesh)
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
