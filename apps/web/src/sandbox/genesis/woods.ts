import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Scene } from '@babylonjs/core/scene'
import { few, fullness, levels, most, sides, stalks, type Far, type Tree } from './far'
import type { Reply, Request } from './far.worker'
import { across, bodyRoom, bundles, handover, quadsFrom, standIn, tile } from './farview'
import { natives, organs, wooded } from './natives'
import type { Cover } from './order'
import type { Answer, Ask } from './order.worker'
import { sprigmap } from './sprigmap'
import type { Dryness } from './grove'

// Keeps the forest around the camera in memory: a body for each of the nearest
// few thousand trees, and the branches of those nearer still. What is missing
// is asked for, nearest first, and shows as the formula of its seed until then.

type Stand = { x: number; z: number; yMin: number; yMax: number; trees: Float32Array }
type Slots = { of: Map<number, number>; id: Int32Array; used: Int32Array }
const slots = (n: number): Slots => ({ of: new Map(), id: new Int32Array(n).fill(-1), used: new Int32Array(n) })
/** Trees made of branches held at once, and requests under way. */
const limbRoom = 1536,
  batch = 24
export const forest = (species: number, height: number) => wooded(species, height)

export type Woods = ReturnType<typeof woods>
/** `cover`: where the ground is painted as wood, see order.ts. */
export function woods(scene: Scene, stands: readonly Stand[], canopy: Mesh, painted: ShaderMaterial, make: (mesh: Mesh) => ShaderMaterial, world: number, dry: Dryness = () => 0, cover?: Cover) {
  const engine = scene.getEngine() as Engine
  const picture = (data: Uint8Array, w: number, h: number, format: number, mode: number) => {
    const t = new RawTexture(data, w, h, format, scene, false, false, mode, Constants.TEXTURETYPE_UNSIGNED_BYTE)
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE
    return t
  }
  const W = tile.wide * tile.across,
    bodies = picture(new Uint8Array(W * tile.high * tile.down * 2), W, tile.high * tile.down, Constants.TEXTUREFORMAT_RG, Texture.BILINEAR_SAMPLINGMODE)
  bodies.name = 'Woods • bodies'
  const common = picture(new Uint8Array(natives.length * levels * 4), natives.length, levels, Constants.TEXTUREFORMAT_RGBA, Texture.BILINEAR_SAMPLINGMODE)
  common.name = 'Woods • habits'
  painted.setTexture('bodies', bodies).setTexture('habits', common)
  const limbs = new RawTexture(new Uint32Array(most * limbRoom * 4), most, limbRoom, Constants.TEXTUREFORMAT_RGBA_INTEGER, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_INTEGER)
  limbs.name = 'Woods • branches'
  const table = new Float32Array(limbRoom * 3 * 4)
  const roots = new RawTexture(table, limbRoom, 3, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  roots.name = 'Woods • roots'

  // One card for each tree, in the order of the plant records.
  const first: number[] = []
  let total = 0
  for (const s of stands) {
    first.push(total)
    total += s.trees.length / 8
  }
  // All records and the slots of each tree, in rows, and a list of the trees
  // to draw. The list comes back from its own worker, so it is a frame late
  // and holds a margin around the picture.
  const rows = Math.max(1, Math.ceil(total / across)),
    all_ = new Float32Array(rows * across * 8),
    places = new Float32Array(total * 4)
  stands.forEach((s, i) => all_.set(s.trees, first[i] * 8))
  for (let i = 0; i < total; i++) for (let c = 0; c < 4; c++) places[i * 4 + c] = all_[i * 8 + c]
  for (let k = 0; k < total * 8; k += 8) all_[k + 7] += dry(all_[k + 7], all_[k], all_[k + 2])
  const records = new RawTexture(all_, across * 2, rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  records.name = 'Woods • records'
  const plot = new Uint16Array(rows * across * 2)
  const plots = new RawTexture(plot, across, rows, Constants.TEXTUREFORMAT_RG_INTEGER, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_SHORT)
  plots.name = 'Woods • slots'
  painted.setTexture('records', records).setTexture('plots', plots)
  /** Every tree. How far each stands from a wood comes back from the worker. */
  let list: Float32Array = new Float32Array(Math.max(1, total)).map((_, i) => i)
  const listed = new Buffer(engine, list, true, 1, false, true)
  canopy.setVerticesBuffer(new VertexBuffer(engine, listed, 'pick', true, false, 1, true, 0, 1, VertexBuffer.FLOAT, false, false))
  canopy.forcedInstanceCount = total
  canopy.setEnabled(total > 0)
  const sorter = new Worker(new URL('./order.worker.ts', import.meta.url), { type: 'module' })
  // Each tree has shrunk to nothing where order.ts leaves it out.
  sorter.postMessage({ trees: places, cover, far: 3900 } satisfies Ask, [places.buffer])
  const seen = { x: Infinity, y: 0, z: 0, gx: 0, gy: 0, gz: 0, cone: 0, snow: 0 }
  let sorting = false
  const margin = 0.35
  sorter.onmessage = ({ data: { all, list: data } }: MessageEvent<Answer>) => {
    if (all?.length) {
      list = all
      if (canopy.forcedInstanceCount === total) listed.updateDirectly(list, 0, undefined, true)
    }
    if (!data) return
    sorting = stats.sorting = false
    listed.updateDirectly(data, 0, undefined, true)
    canopy.forcedInstanceCount = stats.drawn = data.length
    canopy.setEnabled(data.length > 0)
  }
  function sort(x: number, y: number, z: number, gaze: { x: number; y: number; z: number }, cone: number, snow: number) {
    if (sorting || !total) return
    const turned = Math.acos(Math.min(1, gaze.x * seen.gx + gaze.y * seen.gy + gaze.z * seen.gz)) + Math.max(0, cone - seen.cone)
    if (Math.hypot(seen.x - x, seen.y - y, seen.z - z) < 12 && turned < 0.12 && Math.abs(seen.snow - snow) < 0.003) return
    Object.assign(seen, { x, y, z, gx: gaze.x, gy: gaze.y, gz: gaze.z, cone, snow })
    // After a cut to another view the list is of no use: draw all for a moment.
    if (turned > margin) {
      listed.updateDirectly(list, 0, undefined, true)
      canopy.forcedInstanceCount = total
      canopy.setEnabled(true)
    }
    sorting = stats.sorting = true
    sorter.postMessage({ eye: { x, y, z, gaze: { x: gaze.x, y: gaze.y, z: gaze.z }, cone: cone + margin, snow } } satisfies Ask)
  }
  const touched = new Set<number>()

  // All distances share one table and differ in how many quads they have,
  // because quads that show nothing still cost time. Trees have fewer leaves
  // further off. Plants told in pieces come in several sizes: a tree fern has
  // 30 pieces and a bamboo 120.
  const reaches = [52, 64, 80, 100, 130, 200, handover.open[1]]
  type Pieces = (from: number) => { pieces: number; cards: number }
  const shapes: Pieces[] = [
    () => ({ pieces: 35, cards: 2 }),
    () => ({ pieces: 65, cards: 2 }),
    () => ({ pieces: few - 1, cards: 2 }),
    // As many fans, which have no second card.
    () => ({ pieces: few - 1, cards: 1 }),
    // Stems and small leaves in bunches, as on bamboo.
    (d) => ({ pieces: stalks + Math.ceil((few - stalks) * bundles(d)), cards: bundles(d, true) ? 2 : 1 }),
  ]
  const shapeOf = (species: number, count: number, stems: number) => {
    const { form, leaf } = natives[species]
    if (form === 'boughs') return shapes.length
    if (count <= 66) return count <= 36 ? 0 : 1
    if (leaf === organs.fan || leaf === organs.none) return 3
    // Bunches thin out behind the stems, so there must be room for all of those.
    return leaf === organs.frond || stems > stalks ? 2 : 4
  }
  const sizes = shapes.length + 1
  const rings = reaches.flatMap((_, i) => Array.from({ length: sizes }, (_, of) => {
    const mesh = new Mesh('Woods ' + i + ' ' + of, scene)
    const from = i ? reaches[i - 1] : handover.near[0]
    const told = shapes[of]?.(from),
      bends = i ? 1 : 2,
      quads = told ? 4 + told.pieces * told.cards * bends : quadsFrom(from - 7),
      way = bends + 4 * (told?.cards ?? 1)
    const corner: number[] = [],
      index: number[] = []
    for (let q = 0; q < quads; q++) {
      const v = q * 4
      corner.push(q, way, 0, -1, q, way, 0, 1, q, way, 1, 1, q, way, 1, -1)
      index.push(v, v + 1, v + 2, v, v + 2, v + 3)
    }
    mesh.setVerticesData('position', new Float32Array((corner.length / 4) * 3))
    mesh.setVerticesData('corner', corner, false, 4)
    mesh.setIndices(index)
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.metadata = { skipRadiance: true }
    const list = new Uint16Array(limbRoom)
    const stream = new Buffer(engine, list, true, 2, false, true, true)
    mesh.setVerticesBuffer(new VertexBuffer(engine, stream, 'plot', true, false, 2, true, 0, 1, VertexBuffer.UNSIGNED_SHORT, false, true))
    mesh.setEnabled(false)
    return { mesh, list, stream, triangles: index.length / 3, shown: 0 }
  }))
  const material = make(rings[0].mesh)
  for (const r of rings) r.mesh.material = material
  material.setTexture('limbs', limbs).setTexture('sprigs', sprigmap(scene)).setTexture('roots', roots)

  /** Which shape the tree in each slot needs. */
  const shaped = new Uint8Array(limbRoom)
  const near = slots(limbRoom),
    all = slots(bodyRoom)
  const asked = new Map<number, true>()
  const worker = new Worker(new URL('./far.worker.ts', import.meta.url), { type: 'module' })
  const stats = { drawn: 0, sorting: false, grown: 0, ms: 0, bodies: 0, branches: 0, triangles: 0, waiting: 0 }
  let clock = 1,
    wanted: { id: number; d: number; branches: boolean }[] = [],
    changed = false
  const read = (id: number): { r: Float32Array; k: number } => ({ r: stands[Math.floor(id / 65536)].trees, k: (id % 65536) * 8 })
  const treeOf = (id: number): Tree => {
    const { r, k } = read(id)
    return { species: r[k + 7], x: r[k], z: r[k + 2], height: r[k + 3], seed: r[k + 6] }
  }
  const mark = (id: number, at: 0 | 1, value: number) => {
    const s = Math.floor(id / 65536)
    plot[(first[s] + (id % 65536)) * 2 + at] = value
    touched.add(Math.floor((first[s] + (id % 65536)) / across))
  }
  /** A free slot, or the one unused for longest. */
  const take = (s: Slots, id: number, at: 0 | 1) => {
    let slot = -1
    if (s.of.size < s.id.length) {
      slot = s.of.size
    } else {
      let oldest = clock
      for (let i = 0; i < s.used.length; i++)
        if (s.used[i] < oldest) {
          oldest = s.used[i]
          slot = i
        }
      if (slot < 0) return -1
      s.of.delete(s.id[slot])
      mark(s.id[slot], at, 0)
    }
    s.id[slot] = id
    s.used[slot] = clock
    s.of.set(id, slot)
    return slot
  }
  const padded = new Uint8Array(tile.wide * tile.high * 2)
  function keep(id: number, g: Far, close: boolean) {
    if (!all.of.has(id)) {
      const slot = take(all, id, 0)
      if (slot >= 0) {
        for (let l = 0; l < levels; l++)
          for (let a = 0; a < tile.wide; a++)
            for (let c = 0; c < 2; c++) padded[(l * tile.wide + a) * 2 + c] = g.body[(l * sides + ((a + sides - 1) % sides)) * 2 + c]
        padded.set(g.body.subarray(levels * sides * 2), levels * tile.wide * 2)
        engine.updateTextureData(bodies.getInternalTexture()!, padded, (slot % tile.across) * tile.wide, Math.floor(slot / tile.across) * tile.high, tile.wide, tile.high)
        mark(id, 0, slot + 1)
      }
    }
    if (close && !near.of.has(id)) {
      const slot = take(near, id, 1)
      if (slot >= 0) {
        const { r, k } = read(id)
        engine.updateTextureData(limbs.getInternalTexture()!, g.table, 0, slot, most, 1)
        for (let q = 0; q < 8; q++) table[((q >> 2) * limbRoom + slot) * 4 + (q & 3)] = r[k + q]
        table[(limbRoom + slot) * 4 + 3] += dry(r[k + 7], r[k], r[k + 2])
        table[(2 * limbRoom + slot) * 4] = fullness(r[k + 6])
        table[(2 * limbRoom + slot) * 4 + 1] = g.leaf
        shaped[slot] = shapeOf(r[k + 7], g.count, g.table[3] >>> 16)
        mark(id, 1, 1)
      }
    }
  }
  const limit = handover.open[1] + 14
  /** How far the branches of a tree are drawn. */
  const reachOf = (species: number) => (natives[species].form === 'boughs' ? handover.far : handover.open)[1] + 14
  function ask() {
    while (asked.size < batch * 2) {
      const trees: Request['trees'] = []
      for (const w of wanted) {
        if (trees.length >= batch) break
        if (asked.has(w.id) || (all.of.has(w.id) && (!w.branches || near.of.has(w.id)))) continue
        asked.set(w.id, true)
        trees.push({ id: w.id, tree: treeOf(w.id) })
      }
      if (!trees.length) break
      worker.postMessage({ world, trees } satisfies Request)
    }
    stats.waiting = asked.size
  }
  // Taking the mean of every species needs about 200 ms, so the worker does it.
  worker.postMessage({ world, trees: [] } satisfies Request)
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (data.habits) common.update(data.habits)
    stats.grown += data.ids.length
    stats.ms += data.ms
    data.ids.forEach((id, i) => {
      asked.delete(id)
      keep(id, data.grown[i], branching.has(id))
    })
    changed = true
    ask()
  }
  /** The nearest trees that are drawn as branches, as many as fit. */
  const branching = new Set<number>()
  const place = { x: Infinity, y: 0, z: 0 }
  function survey(x: number, y: number, z: number) {
    clock++
    const span = 470
    const found: typeof wanted = []
    stands.forEach((s, i) => {
      if (Math.abs(s.x - x) > span + 192 || Math.abs(s.z - z) > span + 192 || y > s.yMax + span || y < s.yMin - span) return
      const t = s.trees
      for (let k = 0; k < t.length; k += 8) {
        if (!forest(t[k + 7], t[k + 3])) continue
        const d = Math.sqrt((t[k] - x) ** 2 + (t[k + 1] + 0.5 * t[k + 3] - y) ** 2 + (t[k + 2] - z) ** 2)
        if (d < span) found.push({ id: i * 65536 + k / 8, d, branches: false })
      }
    })
    found.sort((a, b) => a.d - b.d)
    wanted = found.slice(0, bodyRoom - 200)
    branching.clear()
    for (const w of wanted) {
      const { r, k } = read(w.id)
      w.branches = w.d <= reachOf(r[k + 7]) && branching.size < limbRoom - 2 * batch
      if (w.branches) branching.add(w.id)
    }
    for (const w of wanted) {
      const a = all.of.get(w.id)
      if (a !== undefined) all.used[a] = clock
      const n = w.branches ? near.of.get(w.id) : undefined
      if (n !== undefined) near.used[n] = clock
    }
    ask()
  }
  const hidden = new Set<number>()
  let grown: ReadonlySet<number> | undefined
  let view = ''
  function show(x: number, y: number, z: number, gaze: { x: number; y: number; z: number }, cone: number) {
    for (const r of rings) r.shown = 0
    for (const w of wanted) {
      if (w.d > limit) break
      const slot = near.of.get(w.id)
      if (slot === undefined || hidden.has(w.id)) continue
      const { r, k } = read(w.id)
      if (w.d > reachOf(r[k + 7])) continue
      const dx = r[k] - x,
        dy = r[k + 1] + 0.5 * r[k + 3] - y,
        dz = r[k + 2] - z,
        d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      // Its branches stand in for a near tree that is still growing.
      const alone = !!grown && d < handover.near[1] + 9 && !grown.has(w.id)
      if (d < handover.near[0] - 14 && !alone) continue
      const along = dx * gaze.x + dy * gaze.y + dz * gaze.z
      // Outside the picture, allowing for the height of the tree.
      if (along < d * Math.cos(Math.min(3.1, cone + Math.atan2(0.7 * r[k + 3], d)))) continue
      const at = reaches.findIndex((to) => d < to + 7)
      const ring = rings[(at < 0 ? reaches.length - 1 : at) * sizes + shaped[slot]]
      ring.list[ring.shown++] = slot + (alone ? standIn : 0)
    }
    stats.branches = stats.triangles = 0
    for (const r of rings) {
      r.mesh.setEnabled(r.shown > 0)
      r.mesh.forcedInstanceCount = r.shown
      if (r.shown) r.stream.updateDirectly(r.list, 0, undefined, true)
      stats.branches += r.shown
      stats.triangles += r.shown * r.triangles
    }
    stats.bodies = all.of.size
  }
  return {
    material,
    meshes: rings.map((r) => r.mesh),
    stats,
    /** Camera on the site chart, its direction, half its widest angle, and the
     * depth of the snow in metres. */
    update(x: number, y: number, z: number, gaze: { x: number; y: number; z: number }, cone: number, snow = 0) {
      if (Math.hypot(place.x - x, place.y - y, place.z - z) > 7) {
        Object.assign(place, { x, y, z })
        survey(x, y, z)
        changed = true
      }
      sort(x, y, z, gaze, cone, snow)
      const now = [x / 5, y / 5, z / 5, gaze.x * 9, gaze.y * 9, gaze.z * 9, cone * 9].map(Math.round).join()
      if (now === view && !changed) return
      view = now
      if (changed) {
        roots.update(table)
        for (const row of touched) engine.updateTextureData(plots.getInternalTexture()!, plot.subarray(row * across * 2, (row + 1) * across * 2), 0, row, across, 1)
        touched.clear()
      }
      changed = false
      show(x, y, z, gaze, cone + 0.16)
    },
    /** The near trees that are drawn as grown, all others are drawn from here. */
    stand(ids: ReadonlySet<number>) {
      if (grown && ids.size === grown.size && [...ids].every((id) => grown!.has(id))) return
      grown = ids
      changed = true
    },
    /** Leaves these trees out, and shows all others again. */
    hide(ids: Iterable<number>) {
      const next = new Set(ids)
      const rows = new Set<number>()
      const set = (id: number, height: number) => {
        const i = first[Math.floor(id / 65536)] + (id % 65536)
        all_[i * 8 + 3] = height
        rows.add(Math.floor(i / across))
      }
      for (const id of hidden) if (!next.has(id)) set(id, read(id).r[read(id).k + 3])
      for (const id of next) if (!hidden.has(id)) set(id, 0)
      for (const row of rows) engine.updateTextureData(records.getInternalTexture()!, all_.subarray(row * across * 8, (row + 1) * across * 8), 0, row, across * 2, 1)
      hidden.clear()
      for (const id of next) hidden.add(id)
      changed = true
    },
    /** Draws the cards after everything that can hide them. */
    last() {
      const at = scene.meshes.indexOf(canopy)
      if (at >= 0) scene.meshes.push(...scene.meshes.splice(at, 1))
      // The sandbox draws in the order of material numbers.
      if (canopy.material) canopy.material.uniqueId = scene.getUniqueId()
    },
    dispose() {
      worker.terminate()
      sorter.terminate()
      listed.dispose()
      for (const r of rings) r.stream.dispose()
      for (const t of [bodies, common, limbs, roots, records, plots]) t.dispose()
    },
  }
}
