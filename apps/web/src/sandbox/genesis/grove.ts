import { Constants } from '@babylonjs/core/Engines/constants'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { spread } from './natives'
import { stride, type Grown, type Order } from './pack'

// The trees around the camera, each with a body of its own. All of them share
// one vertex buffer cut into slots, so a whole grove is one draw. Another
// thread grows them. Until one is ready the caller draws its shared stand-in.

export type Near = { id: number; record: ArrayLike<number>; at: number; far: number }
/** A fraction for the kind of a plant: how dry it stands, see `company.ts`. */
export type Dryness = (species: number, x: number, z: number) => number
type Slot = { id: number; quads: number; used: number }

export function grove(scene: Scene, mesh: Mesh, material: ShaderMaterial, slots: number, room: number, fine: boolean, world: number, hire: Gardener, dry: Dryness = () => 0) {
  const engine = scene.getEngine()
  const buffer = new Buffer(engine, new Float32Array((slots * room * 4 * stride) / 4), true, stride / 4)
  const part = (kind: string, offset: number, count: number, type: number, normal: boolean) =>
    mesh.setVerticesBuffer(new VertexBuffer(engine, buffer, kind, true, false, stride, false, offset, count, type, normal, true))
  part('position', 0, 3, VertexBuffer.FLOAT, false)
  part('trait', 12, 4, VertexBuffer.UNSIGNED_BYTE, true)
  part('treeNormal', 16, 3, VertexBuffer.BYTE, true)
  part('own', 20, 4, VertexBuffer.UNSIGNED_SHORT, true)
  // Only quads of trees that are shown, nearest tree first, so what is behind
  // is hidden before its needles are worked out.
  const indices = new Uint32Array(slots * room * 6),
    order = new Uint32Array(slots * room * 6)
  for (let q = 0; q < slots * room; q++) order.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6)
  mesh.setIndices(indices, slots * room * 4, true)
  const table = new Float32Array(slots * 3 * 4)
  const roots = new RawTexture(table, slots, 3, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  roots.name = 'Grove • roots'
  material.setTexture('roots', roots)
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
    mesh.updateIndices(indices.subarray(0, n), 0)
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
          const { record: r, at: k } = next
          const old = held[g.slot]
          if (old.id >= 0) where.delete(old.id)
          held[g.slot] = { id: g.id, quads: g.quads, used: clock }
          where.set(g.id, g.slot)
          for (let q = 0; q < 8; q++) table[(q >> 2) * slots * 4 + g.slot * 4 + (q & 3)] = r[k + q]
          table[(slots + g.slot) * 4 + 3] += dry(r[k + 7], r[k], r[k + 2])
          table[2 * slots * 4 + g.slot * 4] = g.reach / spread[r[k + 7]]
          tip(g.slot, g.id)
          buffer.updateDirectly(new Uint8Array(g.data) as unknown as Float32Array, g.slot * room * 4 * stride, undefined, true)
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
        hire.ask({ id: n.id, species: r[k + 7], x: r[k], z: r[k + 2], height: r[k + 3], fullness: 0.665 + 0.691 * (whole - Math.floor(whole)), fine, slot: oldest, quads: room, world }, (g) => arrivals.push(g))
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
    show: list,
    dispose() {
      buffer.dispose()
      roots.dispose()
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
