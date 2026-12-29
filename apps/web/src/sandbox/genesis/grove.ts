import { Constants } from '@babylonjs/core/Engines/constants'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine.js'
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import { gpu } from '../../gpu/device.ts'
import { corners, piece, wide } from './leafage'
import { sprigmap } from './sprigmap'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { natives, spread } from './natives'
import { leeway, sag } from './sway'
import { airflowOf } from '../particles/airflow'
import { canopyOf } from '../light/canopy'
import { bareness, falls } from './fall'
import { stride, type Grown, type Order } from './pack'

// The trees around the camera, each with a body of its own. All of them share
// one vertex buffer cut into slots, so a whole grove is one draw. Another
// thread grows them. Until one is ready the caller draws its shared stand-in.

export type Near = { id: number; record: ArrayLike<number>; at: number; far: number }
/** A fraction for the kind of a plant: how dry it stands, see `company.ts`. */
export type Dryness = (species: number, x: number, z: number) => number
type Slot = { id: number; quads: number; used: number; leaves?: { count: number; total: number; size: number; bounds: Float32Array }; at?: readonly [x: number, y: number, z: number, height: number, give: number] }
/** Where the leaves of these trees are drawn. `room`: leaves that a slot holds,
 * `most`: how many are drawn in all, whatever stands around. */
export type Foliage = { mesh: Mesh; material: ShaderMaterial; room: number; most: number }
/** Size of a leaf on the picture, in radians, below which a tree draws fewer
 * and larger ones. */
const least = 0.011

type Reserve = (engine: AbstractEngine, vertices: number, indices: number, name: string) =>
  { vertex: DataBuffer; index: DataBuffer }

// Babylon createVertexBuffer(size) creates and uploads a CPU zero array.
// The native manager accepts byte capacity directly. Draws reference only
// accepted slot writes, so no initialization upload or CPU shadow is needed.
const reserveSlots: Reserve = (engine, vertices, indices, name) => {
  const manager = gpu(engine)._bufferManager
  return {
    vertex: manager.createBuffer(vertices, GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST, name + ' branches'),
    index: manager.createBuffer(indices, GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, name + ' order'),
  }
}

export function grove(scene: Scene, mesh: Mesh, material: ShaderMaterial, slots: number, room: number, fine: boolean, world: number, hire: Gardener, dry: Dryness = () => 0, foliage?: Foliage, reserve: Reserve = reserveSlots) {
  const engine = scene.getEngine()
  const vertices = slots * room * 4, capacity = slots * room * 6
  const storage = reserve(engine, vertices * stride, capacity * 4, mesh.name)
  const buffer = new Buffer(engine, storage.vertex, true, stride / 4)
  const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, kind, true, false, stride, false, offset, count, type, normal, true), false, vertices)
  part('position', 0, 3, VertexBuffer.FLOAT, false)
  part('trait', 12, 4, VertexBuffer.UNSIGNED_BYTE, true)
  part('treeNormal', 16, 3, VertexBuffer.BYTE, true)
  part('own', 20, 4, VertexBuffer.UNSIGNED_SHORT, true)
  // Only quads of trees that are shown, nearest tree first, so what is behind
  // is hidden before its needles are worked out.
  const indices = new Uint32Array(capacity), order = new Uint32Array(capacity)
  for (let q = 0, k = 0; q < slots * room; q++) {
    const v = q * 4
    order[k++] = v
    order[k++] = v + 1
    order[k++] = v + 2
    order[k++] = v
    order[k++] = v + 2
    order[k++] = v + 3
  }
  // Growth is posed in the shader. Preserve the zero bounds used by the
  // always-active, unpickable mesh without scanning a vacant vertex array.
  mesh.buildBoundingInfo(Vector3.Zero(), Vector3.Zero())
  mesh.setIndexBuffer(storage.index, vertices, capacity, true)
  const table = new Float32Array(slots * 3 * 4)
  const roots = new RawTexture(table, slots, 3, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  roots.name = 'Grove • roots'
  material.setTexture('roots', roots)
  const crown = foliage && crowns(scene, foliage, slots, roots)
  const held: Slot[] = Array.from({ length: slots }, () => ({ id: -1, quads: 0, used: 0 }))
  const where = new Map<number, number>()
  const asked = new Map<number, number>()
  const arrivals: Grown[] = []
  /** Trees that fall or lie: the way, east and south, and the angle. */
  const leaning = new Map<number, readonly [number, number, number]>()
  const tip = (slot: number, id: number) => table.set(leaning.get(id) ?? [0, 0, 0], (2 * slots + slot) * 4 + 1)
  let clock = 0
  let shown = ''
  const list = (ids: readonly number[]) => {
    const parts = ids.map((id) => where.get(id)).filter((i): i is number => i !== undefined && held[i].quads > 0)
    crown?.draw(parts.map((i) => ({ slot: i, ...held[i], leans: leaning.has(held[i].id) })))
    const key = parts.map((i) => i + ':' + held[i].id).join()
    if (key === shown) return
    shown = key
    let n = 0
    for (const i of parts) {
      const from = i * room * 6,
        count = held[i].quads * 6
      indices.set(order.subarray(from, from + count), n)
      n += count
    }
    mesh.setEnabled(n > 0)
    if (!n) return
    engine.updateDynamicIndexBuffer(storage.index, indices.subarray(0, n), 0)
    if (n !== mesh.getTotalIndices()) mesh.setIndexBuffer(storage.index, vertices, n, true)
    mesh.subMeshes[0].indexCount = n
  }
  mesh.setEnabled(false)
  return {
    has: (id: number) => {
      const s = where.get(id)
      return s !== undefined && held[s].quads > 0
    },
    /** Nearest first. Asks for what is missing, and forgets the longest unused. */
    want(list: Near[]) {
      clock++
      const keep = list.slice(0, slots)
      // Only recycle slots together with the index list in show(). Installing
      // a worker reply into a still-drawn slot would use the previous tree's
      // index count and roots until the next batch of trees is presented.
      if (arrivals.length) {
        const wanted = new Map(keep.map((n) => [n.id, n]))
        let changed = false
        for (const g of arrivals) {
          asked.delete(g.id)
          const next = wanted.get(g.id)
          if (!next) continue
          if (g.slot < 0 || g.slot >= slots || !Number.isInteger(g.slot) ||
              g.quads < 0 || g.quads > room || !Number.isInteger(g.quads) || g.data.byteLength < g.quads * 4 * stride)
            throw Error('Invalid grove slot response')
          const { record: r, at: k } = next
          const old = held[g.slot]
          if (old.id >= 0) where.delete(old.id)
          held[g.slot] = { id: g.id, quads: g.quads, used: clock, leaves: g.leaves, at: [r[k], r[k + 1] + 0.55 * r[k + 3], r[k + 2], r[k + 3], natives[r[k + 7]]?.give ?? 1] }
          if (g.leaves && crown) crown.put(g.slot, g.leaves.table)
          where.set(g.id, g.slot)
          for (let q = 0; q < 8; q++) table[(q >> 2) * slots * 4 + g.slot * 4 + (q & 3)] = r[k + q]
          table[(slots + g.slot) * 4 + 3] += dry(r[k + 7], r[k], r[k + 2])
          table[2 * slots * 4 + g.slot * 4] = g.reach / spread[r[k + 7]]
          tip(g.slot, g.id)
          // A worker owns a full slot's capacity. Never upload the unused
          // suffix or let an oversized reply touch its neighbour.
          if (g.quads) engine.updateDynamicVertexBuffer(storage.vertex,
            new Uint8Array(g.data, 0, g.quads * 4 * stride), g.slot * room * 4 * stride)
          changed = true
        }
        arrivals.length = 0
        if (changed) roots.update(table)
      }
      const reserved = new Set(asked.values())
      for (const n of keep) {
        const s = where.get(n.id)
        if (s !== undefined) held[s].used = clock
      }
      for (const n of keep) {
        if (where.has(n.id) || asked.has(n.id) || asked.size >= 12) continue
        let oldest = -1
        held.forEach((s, i) => {
          if (s.used < clock && !reserved.has(i) && (oldest < 0 || s.used < held[oldest].used)) oldest = i
        })
        if (oldest < 0) break
        const r = n.record,
          k = n.at
        asked.set(n.id, oldest)
        reserved.add(oldest)
        const seed = r[k + 6]
        const whole = 72.347 * seed
        hire.ask({ id: n.id, species: r[k + 7], x: r[k], z: r[k + 2], height: r[k + 3], fullness: 0.665 + 0.691 * (whole - Math.floor(whole)), fine, slot: oldest, quads: room, world, leaves: foliage?.room, bare: falls[r[k + 7]] ? bareness(2.5 * dry(r[k + 7], r[k], r[k + 2]), seed) : 0 }, (g) => arrivals.push(g))
      }
    },
    /** Tips trees over, and stands all others up again. */
    lean(poses: ReadonlyMap<number, readonly [number, number, number]>) {
      const ids = new Set([...leaning.keys(), ...poses.keys()])
      leaning.clear()
      for (const [id, pose] of poses) leaning.set(id, pose)
      let moved = false
      for (const id of ids) {
        const slot = where.get(id)
        if (slot === undefined) continue
        tip(slot, id)
        moved = true
      }
      if (moved) roots.update(table)
    },
    /** Only these are drawn, in this order. */
    show(ids: readonly number[], planted?: ReadonlyMap<number, number>) {
      // A herb cannot be felled. Use a negative tipping angle for the
      // first frame it shares with its card, unchanged across slot moves.
      if (planted) {
        let moved = false
        for (const id of ids) {
          const slot = where.get(id), first = planted.get(id)
          if (slot === undefined || first === undefined) continue
          const k = (2 * slots + slot) * 4 + 3
          if (table[k] === -1 - first) continue
          table[k] = -1 - first
          moved = true
        }
        if (moved) roots.update(table)
      }
      list(ids)
    },
    /** Leaves drawn at the moment. */
    leaves: () => crown?.shown() ?? 0,
    dispose() {
      buffer.dispose()
      roots.dispose()
      crown?.dispose()
    },
  }
}

/** The lists of leaves of a grove, in one table and one draw. */
function crowns(scene: Scene, { mesh, material, room, most }: Foliage, slots: number, roots: RawTexture) {
  const engine = scene.getEngine() as WebGPUEngine
  const rows = Math.ceil(room / wide)
  // A slot becomes drawable only after its leaves have been uploaded.
  const table = new RawTexture(null, wide, rows * slots, Constants.TEXTUREFORMAT_RGBA_INTEGER, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_INTEGER)
  table.name = 'Grove • leaves'
  material.setTexture('leafage', table).setTexture('sprigs', sprigmap(scene)).setTexture('roots', roots)
  mesh.setVerticesData('position', new Float32Array(piece * 4 * 3))
  const index: number[] = []
  for (let q = 0; q < piece; q++) index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3)
  mesh.setIndices(index)
  const pieces = Math.ceil((slots * room) / piece),
    sheaves = new Float32Array(pieces * 4)
  const stream = new Buffer(scene.getEngine(), sheaves, true, 4, false, true)
  mesh.setVerticesBuffer(stream.createVertexBuffer('sheaf', 0, 4, 4, true))
  mesh.setEnabled(false)
  type Tree = { slot: number; count: number; total: number; near: number; bounds: Float32Array; at: NonNullable<Slot['at']>; leans: boolean }
  let trees: Tree[] = [],
    shown = 0,
    share = 1
  const back = new Matrix(),
    eye = new Vector3(),
    at = new Vector3(),
    air = airflowOf(scene),
    snow = canopyOf(scene),
    many = corners(room)
  /** Leaves drawn of a tree this far off. */
  const need = (t: Tree, d: number) => Math.min(t.count, t.total * Math.min(1, ((t.near * share) / d) ** 2))
  // The view turns between two calls of `draw`, so this runs for each frame.
  const watch = scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
    const camera = scene.activeCamera
    if (!trees.length || !camera) return
    const world = mesh.getWorldMatrix(),
      m = world.m
    world.invertToRef(back)
    Vector3.TransformCoordinatesToRef(camera.globalPosition, back, eye)
    const planes = scene.frustumPlanes.map(({ normal: { x, y, z }, d }) => [
      x * m[0] + y * m[1] + z * m[2],
      x * m[4] + y * m[5] + z * m[6],
      x * m[8] + y * m[9] + z * m[10],
      x * m[12] + y * m[13] + z * m[14] + d,
    ])
    const seen = trees.map((t) => {
      const [x, y, z, height, give] = t.at,
        parts: number[] = []
      const { x: east, y: up, z: south } = Vector3.TransformCoordinatesFromFloatsToRef(x, y - 0.55 * height, z, world, at),
        { top, side } = leeway(air, [east, up, south], height)
      for (let p = 0; p * piece < t.count; p++) {
        const q = p * 4,
          b = t.bounds,
          // The size of a leaf, ground that is drawn a little off, and how
          // far wind and snow take this piece from its place.
          high = Math.max(0, b[q + 1] + b[q + 3]),
          off = Math.hypot(b[q], b[q + 2]) + b[q + 3],
          strays = give * (top * high * high + side * off + sag.most * snow.laden.x),
          r = -((b[q + 3] + 0.06 + strays) * height + 1)
        const [u, v, w] = [x + b[q] * height, y + (b[q + 1] - 0.55) * height, z + b[q + 2] * height]
        if (t.leans || planes.every((n) => n[0] * u + n[1] * v + n[2] * w + n[3] > r)) parts.push(p)
      }
      return { t, parts, d: Math.max(1, Math.hypot(x - eye.x, y - eye.y, z - eye.z)) }
    })
    // Where many stand close together all of them give up the same share. It
    // follows the view slowly, so leaves do not jump in size as it turns.
    const held = share
    let goal = 1
    for (let i = 0; i < 8; i++) {
      share = goal
      const sum = seen.reduce((n, { t, parts, d }) => n + (need(t, d) * parts.length * piece) / Math.max(1, t.count), 0)
      if (sum <= most) break
      goal *= Math.sqrt(most / sum) * 0.99
    }
    share = shown ? held + (goal - held) * 0.08 : goal
    let n = 0
    for (const { t, parts, d } of seen) {
      const count = Math.ceil(need(t, d) / (many * piece)) * many
      for (const p of parts) if (p < count && n < pieces) sheaves.set([t.slot, p, t.near * share, t.total], 4 * n++)
    }
    shown = n * piece
    mesh.setEnabled(n > 0)
    mesh.forcedInstanceCount = n
    if (n) stream.updateDirectly(sheaves.subarray(0, n * 4), 0, undefined, true)
  })
  return {
    shown: () => shown,
    put: (slot: number, leaves: Uint32Array) => engine.updateTextureData(table.getInternalTexture()!, leaves, 0, slot * rows, wide, rows),
    draw(list: { slot: number; leaves?: Slot['leaves']; at?: Slot['at']; leans: boolean }[]) {
      trees = list.flatMap(({ slot, leaves, at, leans }) => (leaves?.count && at ? [{ slot, at, leans, bounds: leaves.bounds, count: leaves.count, total: leaves.total, near: leaves.size / least }] : []))
      if (trees.length) return
      shown = 0
      mesh.setEnabled(false)
    },
    dispose() {
      scene.onBeforeActiveMeshesEvaluationObservable.remove(watch)
      table.dispose()
      stream.dispose()
    },
  }
}

export type Gardener = { ask: (o: Order, done: (g: Grown) => void) => void; onArrival: () => void; stats: { grown: number; ms: number; worst: number }; dispose: () => void }
export function gardener(): Gardener {
  const worker = new Worker(new URL('./gardener.worker.ts', import.meta.url), { type: 'module' })
  const waiting: ((g: Grown) => void)[] = []
  const it: Gardener = {
    stats: { grown: 0, ms: 0, worst: 0 },
    ask(o, done) {
      waiting.push(done)
      worker.postMessage(o)
    },
    onArrival: () => {},
    dispose: () => worker.terminate(),
  }
  worker.onmessage = ({ data }: MessageEvent<Grown>) => {
    it.stats.grown++
    it.stats.ms += data.ms
    it.stats.worst = Math.max(it.stats.worst, data.ms)
    waiting.shift()?.(data)
    it.onArrival()
  }
  return it
}
