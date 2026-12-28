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
import { few, firstHabits, fullness, levels, most, stalks, type Far, type Tree } from './far'
import type { Reply, Request } from './far.worker'
import { WoodPackets } from './woodPackets'
import { woodStrips } from './woodStrips'
import { woodStaging } from './woodStaging'
import { branchPriority, forwardFlight } from './woodPriority'
import { across, bodyRoom, boughQuads, branchCell, bundles, grownBit, handover, mayShowWood, quadsFrom, tile } from './farview'
import { branchEnd, branchLead, branchSurvey, type Selection, type Survey } from './branchSurvey'
import { grown as firstGrown, natives, organs, spread, wooded } from './natives'
import type { Ask } from './order.worker'
import { ahead, glance, inFrame, misses, passage, reedSpan, shrubSpan, turn, type Eye } from './order'
import { cameraEdges } from './sight'
import { grain } from '../view/detail'
import { inSight } from '../land/footprint'
import { rankTag, resolved, settling, type Ranks } from '../land/standing'
import { sprigmap } from './sprigmap'
import type { Dryness } from './grove'
import { finish } from '../view/slices'
import { assembling } from '../land/assembly'

// Keeps the forest around the camera in memory: a body for each of the nearest
// few thousand trees, and the branches of those nearer still. What is missing
// is asked for, nearest first, and shows as the formula of its seed until then.

type Stand = Ranks & { x: number; z: number; yMin: number; yMax: number; trees: Float32Array; bank?: Uint8Array }
const slots = (n: number) => ({
  of: new Map<number, number>(), id: new Int32Array(n).fill(-1), used: new Int32Array(n),
  spare: new Uint16Array(n), count: 0, checked: 0,
  holes: [] as number[],
})
type Slots = ReturnType<typeof slots>
type Resident = {
  scene: Scene; world: number; stands: readonly Stand[]; latest: Eye
  bodies: RawTexture; limbs: RawTexture; all: Slots; near: Slots
  table: Float32Array; shaped: Uint8Array; lengths: Uint16Array
  handoff?: () => void
}
const residents = new WeakMap<readonly Stand[], Resident>()

/** Retained records keep their order. Retiring out-of-range reeds can
 * change the offset of a tree within that stand. Reindex only those
 * stands that contain an actual resident, never an entire survey. */
function addresses(old: readonly Stand[], next: readonly Stand[]) {
  const destinations = new Map(next.map((p, i) => [p.x + 1000 * p.z, i]))
  const moved = new Map<number, Int32Array>()
  return (id: number) => {
    const stand = Math.floor(id / 65536), i = id % 65536, p = old[stand]
    const dest = destinations.get(p.x + 1000 * p.z)
    if (dest === undefined) return -1
    const q = next[dest], a = p.trees, b = q.trees, known = q.added ?? b.length / 8
    if (!known) return -1
    const same = (u: number, v: number) => a[u] === b[v] && a[u + 2] === b[v + 2] &&
      a[u + 3] === b[v + 3] && a[u + 6] === b[v + 6] && a[u + 7] === b[v + 7]
    if (i < known && same(i * 8, i * 8)) return dest * 65536 + i
    let map = moved.get(stand)
    if (!map) {
      map = new Int32Array(a.length / 8).fill(-1)
      for (let u = 0, v = 0; u < a.length && v < known * 8; u += 8)
        if (same(u, v)) { map[u / 8] = dest * 65536 + v / 8; v += 8 }
      moved.set(stand, map)
    }
    return map[i]
  }
}
/** Keep the original request ceiling independent of the physical atlas. */
const branchRoom = 1536,
  batch = 24
export const forest = (species: number, height: number) => wooded(species, height)

// A mean silhouette costs hundreds of milliseconds to measure but only a
// few KiB to keep. Neither the atlas nor the worker belongs to the cache.
let measured: { world: number; pixels: Uint8Array } | undefined
export function studyWoods(world: number) {
  const worker = new Worker(new URL('./far.worker.ts', import.meta.url), { type: 'module' })
  let stopped = false
  const study = {
    worker,
    habits: measured?.world === world ? measured.pixels : undefined,
    receive: undefined as ((data: Reply) => void) | undefined,
    stop() {
      if (stopped) return
      stopped = true
      study.receive = undefined
      worker.terminate()
    },
  }
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (stopped) return
    if (data.habits) {
      measured = { world, pixels: data.habits }
      study.habits = data.habits
    }
    study.receive?.(data)
  }
  worker.postMessage({ world, trees: [], measured: !!study.habits } satisfies Request)
  return study
}

export type Woods = ReturnType<typeof woods>
export function woods(...args: Parameters<typeof growingWoods>) {
  return finish(growingWoods(...args))
}

export const growingWoods = assembling(function* (claim, scene: Scene, stands: readonly Stand[], canopy: Mesh, painted: ShaderMaterial, make: (mesh: Mesh) => ShaderMaterial, world: number, dry: Dryness = () => 0, study: ReturnType<typeof studyWoods> = studyWoods(world), previous?: readonly Stand[]) {
  claim({ dispose: study.stop })
  let source = previous && residents.get(previous)
  previous = undefined
  if (source && (source.world !== world || source.scene !== scene || source.handoff)) source = undefined
  const engine = scene.getEngine() as Engine
  const picture = (data: Uint8Array | null, w: number, h: number, format: number, mode: number) => {
    const t = new RawTexture(data, w, h, format, scene, false, false, mode, Constants.TEXTURETYPE_UNSIGNED_BYTE)
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE
    return t
  }
  // Empty slots are never sampled until their first subimage upload.
  // Reserve zeroed WebGL storage without copying a second blank atlas.
  const W = tile.wide * tile.across,
    bodies = source?.bodies ?? picture(null, W, tile.high * tile.down, Constants.TEXTUREFORMAT_RG, Texture.BILINEAR_SAMPLINGMODE)
  bodies.name = 'Woods • bodies'
  if (!source) claim(bodies)
  const firstMean = study.habits
  const common = picture(firstMean ?? firstHabits(), natives.length, levels, Constants.TEXTUREFORMAT_RGBA, Texture.BILINEAR_SAMPLINGMODE)
  common.name = 'Woods • habits'
  claim(common)
  painted.setTexture('bodies', bodies).setTexture('habits', common)
  yield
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
    places = new Float32Array(total * 4),
    spans = new Uint8Array(total),
    kind = new Uint8Array(total)
  let copied = 0, treesWithBranches = 0
  for (let i = 0; i < stands.length; i++) {
    const p = stands[i], { trees, bank } = p, start = first[i]
    const moving = p.advancing || p.added !== undefined
    all_.set(trees, start * 8)
    for (let j = start; j < start + trees.length / 8; j++) {
      const k = 8 * j
      // Keep both UV edges unambiguous. Never tag the records used by
      // collisions, shadows or future chart handovers.
      if (bank) all_[k + 5] += 2 * bank[j - start]
      if (moving) all_[k + 4] += 2 * rankTag(p, j - start)
      for (let c = 0; c < 4; c++) places[j * 4 + c] = all_[k + c]
      const species = all_[k + 7]
      if (forest(species, all_[k + 3])) {
        kind[j] = natives[species].form === 'boughs' ? 1 : 2
        treesWithBranches++
      } else if (species >= firstGrown && natives[species]?.tree === false) spans[j] = shrubSpan(all_[k + 3], spread[species])
      else if (bank && bank[j - start]) spans[j] = reedSpan(bank[j - start])
      all_[k + 7] += dry(all_[k + 7], all_[k], all_[k + 2])
    }
    copied += trees.length
    if (copied >= 131072) {
      copied = 0
      yield
    }
  }
  yield
  // A fast outbound zoom can evict an entire near view before the camera
  // returns. Keep extra rows only where there are enough trees to evict.
  // Inherited textures must retain both their dimensions and slot numbers.
  const limbRoom = source?.near.id.length ?? (treesWithBranches > branchRoom ? 2048 : branchRoom)
  const shownAt = limbRoom > branchRoom ? new Int32Array(limbRoom) : undefined
  const limbs = source?.limbs ?? new RawTexture(null, most, limbRoom, Constants.TEXTUREFORMAT_RGBA_INTEGER, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_INTEGER)
  limbs.name = 'Woods • branches'
  if (!source) claim(limbs)
  const table = new Float32Array(limbRoom * 3 * 4)
  const roots = new RawTexture(table, limbRoom, 3, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  roots.name = 'Woods • roots'
  claim(roots)
  painted.setTexture('roots', roots)
  yield
  const records = new RawTexture(all_, across * 2, rows, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  records.name = 'Woods • records'
  claim(records)
  yield
  const plot = new Uint16Array(rows * across * 2)
  const plots = new RawTexture(plot, across, rows, Constants.TEXTUREFORMAT_RG_INTEGER, scene, false, false, Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_SHORT)
  plots.name = 'Woods • slots'
  painted.setTexture('records', records).setTexture('plots', plots)
  const list = new Float32Array(Math.max(1, total))
  const listed = new Buffer(engine, list, true, 1, false, true)
  claim(plots, listed)
  canopy.setVerticesBuffer(new VertexBuffer(engine, listed, 'pick', true, false, 1, true, 0, 1, VertexBuffer.FLOAT, false, false))
  // One is enough to prepare the shader. The first view brings the others.
  canopy.forcedInstanceCount = Math.min(1, total)
  canopy.setEnabled(total > 0)
  yield
  const sorter = new Worker(new URL('./order.worker.ts', import.meta.url), { type: 'module' })
  claim({ dispose() { sorter.terminate() } })
  // The cards shrink to nothing at 3860 m, where the roof of forest.ts has taken over.
  const far = 3900
  // One byte per plant also stays on this thread for synchronous cuts.
  const plan: Survey = {
    kind, bodies: bodyRoom - 200, limbs: branchRoom - 2 * batch,
    stands: stands.map(({ x, z, yMin, yMax }, i) => ({ x, z, yMin, yMax, start: first[i], end: first[i + 1] ?? total })),
  }
  // A sparse survey can request its first branches immediately, without
  // waiting for the card worker. Large surveys keep one copy of the roots.
  const sparse = total <= 4096 ? branchSurvey(places, plan) : undefined
  sorter.postMessage({ trees: places, spans, far, survey: sparse ? undefined : plan } satisfies Ask, sparse ? [] : [places.buffer, kind.buffer])
  const latest: Eye = { x: 0, y: 0, z: 0, gaze: { x: 0, y: 0, z: 0 }, cone: 0 }
  const edges = new Float64Array(12)
  const approach = forwardFlight(), prioritize = branchPriority(branchRoom)
  let awaiting = false
  let requested: Eye | undefined, sorting: Eye | undefined, ordered: Eye | undefined, preview: Eye | undefined
  const margin = 0.35, zoom = 1.125
  function covers(from: Eye, distance = from.travel ?? ahead, rotation = margin, allowance = from.swing ?? turn) {
    const g = latest.gaze
    const room = rotation - Math.max(0, latest.cone - from.cone)
    return (from.pixel ?? 0) <= (latest.pixel ?? 0) * zoom &&
      inFrame(from, latest, allowance) &&
      room > 0 && g.x * from.gaze.x + g.y * from.gaze.y + g.z * from.gaze.z > Math.cos(room) &&
      (from.x - latest.x) ** 2 + (from.y - latest.y) ** 2 + (from.z - latest.z) ** 2 < distance ** 2
  }
  const snapshot = (): Eye => ({ ...latest, gaze: { ...latest.gaze }, edges: latest.edges?.slice() })
  const withMargin = (eye: Eye) => ({ ...eye, cone: eye.cone + margin, pixel: (eye.pixel ?? 0) / zoom })
  function draw(data: Float32Array) {
    if (data.length) listed.updateDirectly(data, 0, undefined, true)
    canopy.forcedInstanceCount = stats.drawn = data.length
    canopy.setEnabled(data.length > 0)
  }
  function sort() {
    if (!total) return
    // A late reply for the previous heading must never hide the new view.
    // Whole stands cover a cut without submitting the entire forest.
    if (ordered && !covers(ordered)) ordered = undefined
    if (!ordered && (!preview || !covers(preview))) {
      preview = snapshot()
      const n = glance(stands, first, withMargin(preview), far, list, spans)
      draw(list.subarray(0, n))
    }
    // Refresh from the last real camera, not the predicted centre. The
    // worker can answer between frames even when the camera has stopped.
    if (sorting || (ordered && requested && covers(requested, ahead / 2, 0.12, turn / 2)
      && (latest.pixel ?? 0) <= (ordered.pixel ?? 0) * zoom)) return
    const now = snapshot()
    approach.post(now, requested, scene.activeCamera?.globalPosition)
    sorting = passage(now, requested)
    const lead = branchLead(now, sorting, requested)
    awaiting = !!(now.edges && requested && !sparse && (!ordered || !covers(ordered, ordered.branchTravel)))
    requested = now
    stats.sorting = true
    sorter.postMessage({ eye: withMargin(sorting), lead } satisfies Ask)
  }
  sorter.onmessage = ({ data }: MessageEvent<Float32Array<ArrayBuffer> | Selection>) => {
    if (!(data instanceof Float32Array)) {
      if (sorting && covers(sorting, sorting.branchTravel)) {
        awaiting = false
        survey(data, sorting, true)
      }
      return
    }
    if (sorting && covers(sorting)) {
      ordered = sorting
      preview = undefined
      draw(data)
    }
    sorting = undefined
    stats.sorting = false
    sort()
  }
  const touched = new Set<number>()
  const low = new Uint16Array(rows).fill(across), high = new Uint16Array(rows)
  // The first slot names the tree's own outline. The second describes
  // its actual replacement in this view, regardless of cached geometry.
  let grown = new Set<number>(), branches = new Set<number>()
  let rootMin = limbRoom, rootMax = 0
  const lengths = new Uint16Array(limbRoom)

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
      per = told ? bends + told.cards - 1 : 1,
      quads = told ? 4 + told.pieces * per : quadsFrom(from - 7),
      way = bends + 4 * per
    const corner: number[] = [],
      index: number[] = []
    for (let q = 0; q < quads; q++) {
      const v = q * 4
      if (per === 3 && q >= 4 && (q - 4) % per === 2) {
        // A bent frond's crossing card tapers to the same endpoints.
        // Its two triangles meet at the full bend of the primary strip.
        corner.push(q, way, 0, 0, q, way, 0.5, 1, q, way, 1, 0, q, way, 0.5, -1)
        index.push(v, v + 1, v + 3, v + 1, v + 2, v + 3)
        continue
      }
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
    claim(mesh, stream)
    mesh.setVerticesBuffer(new VertexBuffer(engine, stream, 'plot', true, false, 2, true, 0, 1, VertexBuffer.UNSIGNED_SHORT, false, true))
    mesh.setEnabled(false)
    return { mesh, list, stream, quads, per: told ? per : 0, longest: 0, dirty: false, previous: 0, shown: 0,
      nearest2: Infinity, wood2: Infinity }
  }))
  const shaped = new Uint8Array(limbRoom)
  const material = make(rings[0].mesh)
  for (const r of rings) r.mesh.material = material
  material.setTexture('limbs', limbs).setTexture('sprigs', sprigmap(scene)).setTexture('roots', roots)

  const near = slots(limbRoom),
    all = slots(bodyRoom)
  const packets = new WoodPackets()
  const asked = new Map<number, { tree: Tree; cached?: Far }>()
  const { worker } = study
  const stats = { drawn: Math.min(1, total), sorting: false, grown: 0, ms: 0, bodies: 0, branches: 0, triangles: 0, waiting: 0,
    branchDraws: 0, untrimmedTriangles: 0, reused: 0, direct: 0, packetBytes: 0, cacheBytes: 0,
    atlasWrites: 0, atlasSlots: 0, atlasBytes: 0, prioritized: 0, atlasTransfers: 0, limbRoom }
  let clock = 1,
    cursor = 0,
    wanted: Uint32Array = new Uint32Array(),
    changed = false
  const read = (id: number): { r: Float32Array; k: number } => ({ r: stands[Math.floor(id / 65536)].trees, k: (id % 65536) * 8 })
  const treeOf = (id: number): Tree => {
    const { r, k } = read(id)
    return { species: r[k + 7], x: r[k], z: r[k + 2], height: r[k + 3], seed: r[k + 6] }
  }
  const mark = (id: number, at: 0 | 1, value: number) => {
    const i = first[Math.floor(id / 65536)] + (id % 65536)
    if (plot[i * 2 + at] === value) return
    plot[i * 2 + at] = value
    const row = Math.floor(i / across), u = i % across
    low[row] = Math.min(low[row], u)
    high[row] = Math.max(high[row], u + 1)
    touched.add(row)
  }
  /** A free slot, or the one unused for longest. */
  const take = (s: Slots, id: number, at: 0 | 1) => {
    let slot = -1
    if (s.of.size < s.id.length) {
      slot = s.holes.pop() ?? s.of.size
    } else {
      // A whole batch usually has the same age. Collect its slots in
      // reverse so ties still take the lowest index. A new survey can
      // protect any of them, so never retain this list across a turn.
      if (s.checked !== clock || !s.count) {
        s.checked = clock
        s.count = 0
        // A selected address is always protected. Among the rest, prefer
        // evicting speculative branches over those shown in the last six
        // surveys. Even a recently shown row can yield to current demand.
        const recent = at && shownAt
        let oldest = 2 * clock
        for (let i = s.used.length - 1; i >= 0; i--) {
          if (s.used[i] >= clock) continue
          const age = s.used[i] + (recent && recent[i] && clock - recent[i] <= 6 ? clock : 0)
          if (age > oldest) continue
          if (age < oldest) {
            s.count = 0
            oldest = age
          }
          s.spare[s.count++] = i
        }
      }
      if (!s.count) return -1
      slot = s.spare[--s.count]
      s.of.delete(s.id[slot])
      if (at === 0) mark(s.id[slot], 0, 0)
    }
    if (at && shownAt) shownAt[slot] = 0
    s.id[slot] = id
    s.used[slot] = clock
    s.of.set(id, slot)
    return slot
  }
  // Between camera turns several replies can publish hundreds of small
  // rectangles. Copy out of the reusable worker strips immediately, then
  // transfer a single buffer before publishing any of their slot links.
  let stage: ReturnType<typeof woodStaging>, considered = false
  function stageReady() {
    if (considered || engine.getRenderingCanvas()?.dataset?.state !== 'ready') return
    const body = bodies.getInternalTexture(), limb = limbs.getInternalTexture()
    if (!body || !limb) return
    considered = true
    stage = woodStaging(engine, [body, limb], (count, _, staged) => {
      stats.atlasTransfers += staged ? 1 : count
    })
  }
  const send = (atlas: RawTexture) =>
    (data: Uint8Array | Uint32Array, x: number, y: number, width: number, height: number) => {
      if (stage) stage.write(atlas === bodies ? 0 : 1, data, x, y, width, height)
      else {
        engine.updateTextureData(atlas.getInternalTexture()!, data, x, y, width, height)
        stats.atlasTransfers++
      }
      stats.atlasWrites++
      stats.atlasBytes += data.byteLength
    }
  const strips = woodStrips(batch, tile, send(bodies), send(limbs))
  function keep(id: number, g: Far, close: boolean, index: number) {
    if (!all.of.has(id)) {
      const slot = take(all, id, 0)
      if (slot >= 0) {
        strips.body[index] = slot
        stats.atlasSlots++
        mark(id, 0, slot + 1)
      }
    }
    if (close && !near.of.has(id)) {
      const slot = take(near, id, 1)
      if (slot >= 0) {
        const { r, k } = read(id)
        strips.limb[index] = slot
        stats.atlasSlots++
        for (let q = 0; q < 8; q++) table[((q >> 2) * limbRoom + slot) * 4 + (q & 3)] = r[k + q]
        table[(limbRoom + slot) * 4 + 3] += dry(r[k + 7], r[k], r[k + 2])
        table[(2 * limbRoom + slot) * 4] = fullness(r[k + 6])
        table[(2 * limbRoom + slot) * 4 + 1] = g.leaf
        table[(2 * limbRoom + slot) * 4 + 2] = scene.getFrameId()
        shaped[slot] = shapeOf(r[k + 7], g.count, g.table[3] >>> 16)
        lengths[slot] = g.table[3] & 65535
        rootMin = Math.min(rootMin, slot)
        rootMax = Math.max(rootMax, slot + 1)
        changed = true
      }
    }
  }
  function admitted(id: number, lead = 0) {
    return planting >= 1 && elapsed >= settling ||
      resolved(stands[Math.floor(id / 65536)], id % 65536, planting + lead / settling, elapsed + lead)
  }
  type Forecast = (x: number, y: number, z: number, height: number) => boolean
  let needed: Forecast | undefined, resume = false
  function ask() {
    // Only the visible survey may write to the shared textures.
    if (source) return
    // The near list arrives before the full card order. If the old list
    // no longer covers the lens, avoid refilling both batches from it
    // while the replacement is already on the way.
    if (awaiting) {
      stats.waiting = asked.size
      return
    }
    while (asked.size < batch * 2) {
      const trees: Request['trees'] = []
      while (cursor < wanted.length && trees.length < batch) {
        const id = wanted[cursor++]
        if (asked.has(id) || (all.of.has(id) && (!branching.has(id) || near.of.has(id)))) continue
        if (needed) {
          const { r, k } = read(id)
          if (!needed(r[k], r[k + 1], r[k + 2], r[k + 3])) continue
        }
        const tree = treeOf(id), cached = packets.get(id, tree)
        // A prior reply can evict this entry before the worker answers.
        // Pin it only for the bounded in-flight list. Even cached work
        // beyond the immediate promotion budget stays asynchronous.
        asked.set(id, { tree, cached })
        trees.push(cached ? { id, tree, cached: true } : { id, tree })
      }
      if (!trees.length) break
      worker.postMessage({ world, trees } satisfies Request)
    }
    stats.waiting = asked.size
  }
  // The reply can land between any two slices of the builder.
  if (study.habits && study.habits !== firstMean) common.update(study.habits)
  study.receive = (data) => {
    if (data.habits) common.update(data.habits)
    stats.grown += data.ids.length
    stats.ms += data.ms
    strips.begin()
    data.ids.forEach((id, i) => {
      const job = asked.get(id)
      if (!job) return
      asked.delete(id)
      const sent = data.grown[i], packet = sent ?? job.cached
      const { tree } = job, { r, k } = read(id)
      if (!packet || r[k] !== tree.x || r[k + 2] !== tree.z || r[k + 3] !== tree.height ||
          r[k + 6] !== tree.seed || r[k + 7] !== tree.species) {
        // Revisit missing work in the current survey, never publish a
        // delayed answer under a different root.
        cursor = 0
        return
      }
      if (sent) stats.packetBytes += sent.body.byteLength + sent.table.byteLength
      else {
        stats.reused++
        data.grown[i] = packet
      }
      packets.put(id, tree, packet)
      keep(id, packet, branching.has(id), i)
    })
    strips.write(data.grown)
    stats.cacheBytes = packets.bytes
    stats.bodies = all.of.size
    ask()
  }
  /** The nearest trees that are drawn as branches, as many as fit. */
  const branching = new Set<number>()
  // A body can already be on screen while its branch promotion waits
  // several turns for an empty worker acknowledgement. Reuse only exact
  // packets after protecting the whole selection. Stable priority keeps
  // these visible ids in their original survey order. Cold, in-flight and
  // excess requests still use ask(), with its ordinary two-batch ceiling.
  let served = false
  function promote(visible: (id: number) => boolean) {
    served = true
    const ready: Far[] = []
    let left = 8 * batch
    for (const id of branching) {
      if (near.of.has(id) || asked.has(id) || !all.of.has(id) || !visible(id)) continue
      const tree = treeOf(id), packet = packets.get(id, tree)
      if (!packet) continue
      if (!ready.length) strips.begin()
      packets.put(id, tree, packet)
      keep(id, packet, true, ready.length)
      ready.push(packet)
      stats.direct++
      if (ready.length === batch) {
        strips.write(ready)
        ready.length = 0
      }
      if (!--left) break
    }
    if (ready.length) strips.write(ready)
  }
  let deferred: { selection: Selection; eye?: Eye } | undefined
  function survey(selection: Selection, eye?: Eye, reply = false) {
    deferred = undefined
    clock++
    wanted = selection.ids
    cursor = 0
    branching.clear()
    let warming = 0
    for (let i = 0; i < wanted.length; i++) {
      const id = wanted[i], a = all.of.get(id)
      if (a !== undefined) all.used[a] = clock
      if (i >= selection.candidates || branching.size >= selection.branches) continue
      // A partially visible crown still needs its measured body. Reserve
      // branches only when it can draw them or is within two frames of
      // doing so. Limit each selection to two batches of early requests.
      if (!admitted(id)) {
        deferred ??= { selection, eye }
        if (warming >= 2 * batch || !admitted(id, 2)) continue
        warming++
      }
      branching.add(id)
      const n = near.of.get(id)
      if (n !== undefined) near.used[n] = clock
    }
    // A full batch still awaiting service can leave the nearest visible
    // branches behind the rim kept ready for a turn. Change only the order
    // of unserved branch requests, after protecting the complete selection.
    const next = eye && eye === sorting && !source ? approach.at(latest) : undefined
    const planes = latest.edges
    if (next && planes) {
      const pixel = grain()
      const visible = (id: number) => {
        const { r, k } = read(id), h = r[k + 3]
        const a = r[k] - next.x, b = r[k + 1] - next.y, c = r[k + 2] - next.z
        const end = natives[r[k + 7]].form === 'boughs' ? branchEnd(h, pixel) : handover.open[1]
        return a * a + b * b + c * c < (end + 14) ** 2 && !misses(planes, a, b + .5 * h, c, .75 * h)
      }
      if (asked.size >= batch) {
        const order = prioritize(wanted, branching, near.of, asked, visible)
        if (order !== wanted) stats.prioritized++
        wanted = order
      }
      // Only between updates. Deferred and sparse surveys can run after
      // the atlas flush but before the corresponding links are published.
      if (reply && !served && packets.bytes) promote(visible)
    }
    ask()
  }
  const hidden = new Set<number>()
  // A sparse inherited view may request its branches during handoff,
  // before it receives its first live reveal clocks from the land.
  let planting = source ? 0 : 1, elapsed = source ? 0 : settling
  let view = ''
  const frame: Pick<Eye, 'edges'> = {}
  function show(x: number, y: number, z: number, gaze: { x: number; y: number; z: number }, cone: number) {
    if (latest.edges) (frame.edges ??= new Float64Array(12)).set(latest.edges)
    else frame.edges = undefined
    const visible = new Set<number>()
    const pixel = grain()
    const view = { sin: Math.sin(cone), cos: Math.cos(cone) }
    const cellX = Math.round(x / branchCell) * branchCell, cellZ = Math.round(z / branchCell) * branchCell
    for (const r of rings) {
      r.shown = r.longest = 0
      r.nearest2 = r.wood2 = Infinity
      r.dirty = false
    }
    // Cull the small resident table at the current pose. A turn or a late
    // order must never remove a live branch before its fallback shows.
    for (let slot = 0; slot < near.of.size + near.holes.length; slot++) {
      if (near.id[slot] < 0) continue
      const k = 4 * slot, h = table[k + 3]
      const dx = table[k] - x, dy = table[k + 1] - y, dz = table[k + 2] - z
      const d2 = dx * dx + dy * dy + dz * dz
      const boughs = shaped[slot] === shapes.length
      const end = boughs ? branchEnd(h, pixel) : handover.open[1]
      if (d2 > (end + 14) ** 2) continue
      const mid = dy + 0.5 * h
      const along = dx * gaze.x + mid * gaze.y + dz * gaze.z
      if (!inSight(view, along, dx * dx + mid * mid + dz * dz, 0.75 * h)) continue
      // The diagonal cone includes land far below a shallow flight.
      // Keep a whole tree on either side of the midpoint, plus its
      // bend, ground error and the motion allowed between list rebuilds.
      if (boughs && frame.edges && d2 > handover.far[1] ** 2 &&
        misses(frame.edges, dx, mid, dz, 2 * h + 24 + 0.03 * Math.sqrt(d2))) continue
      const id = near.id[slot], d = Math.sqrt(d2)
      if (!admitted(id)) continue
      if (hidden.has(id)) continue
      const close = grown.has(id)
      if (close && d < handover.near[0] - 14) continue
      const at = reaches.findIndex((to) => d < to + 7)
      const ring = rings[(at < 0 ? reaches.length - 1 : at) * sizes + shaped[slot]]
      // Keep all branches until a nearer form is actually being drawn.
      const entry = slot | (close ? grownBit : 0)
      if (ring.list[ring.shown] !== entry) ring.dirty = true
      ring.list[ring.shown++] = entry
      ring.longest = Math.max(ring.longest, lengths[slot])
      if (boughs) {
        const horizontal2 = (table[k] - cellX) ** 2 + (table[k + 2] - cellZ) ** 2
        ring.nearest2 = Math.min(ring.nearest2, horizontal2)
        if (mayShowWood(table[4 * limbRoom + k + 3])) ring.wood2 = Math.min(ring.wood2, horizontal2)
      }
      if (shownAt) shownAt[slot] = clock
      visible.add(id)
      // Fronds use the original flag. A bough names its live root so the
      // crown can read the exact same arrival frame as its leaf sprays.
      mark(id, 1, boughs ? 3 + slot : 1)
    }
    for (const id of branches) if (!visible.has(id)) mark(id, 1, grown.has(id) ? 2 : 0)
    branches = visible
    stats.branches = stats.triangles = stats.untrimmedTriangles = stats.branchDraws = 0
    for (const r of rings) {
      r.mesh.setEnabled(r.shown > 0)
      r.mesh.forcedInstanceCount = r.shown
      if (r.shown && (r.dirty || r.previous !== r.shown))
        r.stream.updateDirectly(r.list.subarray(0, r.shown), 0, undefined, true)
      r.previous = r.shown
      if (!r.shown) continue
      // Recompute even for unchanged slot lists. An approach can expose
      // more sprays without changing the ring or any tree in it.
      const full = r.per ? Math.min(r.quads, 4 + r.per * Math.max(0, r.longest - 1)) : r.quads
      const count = r.per ? full : boughQuads(full, r.nearest2, r.wood2)
      r.mesh.subMeshes[0].indexCount = 6 * count
      stats.branchDraws++
      stats.branches += r.shown
      stats.triangles += r.shown * count * 2
      stats.untrimmedTriangles += r.shown * full * 2
    }
  }
  const resident: Resident = { scene, world, stands, latest, bodies, limbs, all, near, table, shaped, lengths }
  residents.set(stands, resident)
  // The old survey keeps growing right up to the handoff. At retirement
  // only the addresses and chart-dependent root values change. Body and
  // limb texels, including a partly arrived branch's clock, stay put.
  function inherit() {
    if (!source) return
    const prior = source
    source = undefined
    const route = addresses(prior.stands, stands)
    for (const [from, to] of [[prior.all, all], [prior.near, near]]) {
      for (let s = from.of.size + from.holes.length - 1; s >= 0; s--) {
        const id = from.id[s] < 0 ? -1 : route(from.id[s])
        if (id < 0) { to.holes.push(s); continue }
        to.id[s] = id
        to.of.set(id, s)
        if (to === all) mark(id, 0, s + 1)
        else {
          const { r, k } = read(id)
          table.set(r.subarray(k, k + 4), s * 4)
          table.set(r.subarray(k + 4, k + 8), (limbRoom + s) * 4)
          table[(limbRoom + s) * 4 + 3] = prior.table[(limbRoom + s) * 4 + 3]
          const meta = (2 * limbRoom + s) * 4
          table.set(prior.table.subarray(meta, meta + 4), meta)
          shaped[s] = prior.shaped[s]
          lengths[s] = prior.lengths[s]
          rootMin = Math.min(rootMin, s)
          rootMax = Math.max(rootMax, s + 1)
        }
      }
    }
    stats.bodies = all.of.size
    for (const id of wanted) {
      const body = all.of.get(id), limb = near.of.get(id)
      if (body !== undefined) all.used[body] = clock
      if (limb !== undefined && branching.has(id)) near.used[limb] = clock
    }
    changed = true
    const { x, y, z, gaze, cone } = prior.latest
    result.update(x, y, z, gaze, cone, planting, elapsed)
    ask()
  }
  if (source) source.handoff = inherit
  let disposed = false
  const result = {
    material,
    meshes: rings.map((r) => r.mesh),
    stats,
    /** Leave the selected set and every resident slot intact. A stop
     * can reuse the same selection indefinitely, so reconsider deferred
     * work immediately even if the sorter has no reason to run again. */
    forecast(use?: Forecast) {
      resume = !!needed && !use
      needed = use
    },
    /** Camera on the site chart, its direction, and half its widest angle. */
    update(x: number, y: number, z: number, gaze: { x: number; y: number; z: number }, cone: number, progress = 1, since = settling) {
      if (!source) stageReady()
      stage?.flush()
      served = false
      // Keep the grower supplied even if the sorter falls behind.
      if (awaiting) {
        awaiting = false
        ask()
      }
      const reveal = planting !== progress || elapsed !== since
      if (reveal) { planting = progress; elapsed = since; changed = true }
      Object.assign(latest, { x, y, z, cone, pixel: grain() })
      latest.edges = cameraEdges(scene.activeCamera, edges)
      // Babylon vectors have component accessors on their prototype.
      latest.gaze.x = gaze.x
      latest.gaze.y = gaze.y
      latest.gaze.z = gaze.z
      sort()
      if (resume) {
        resume = false
        cursor = 0
        ask()
      }
      const now = [x / branchCell, y / branchCell, z / branchCell, gaze.x * 9, gaze.y * 9, gaze.z * 9, cone * 9].map(Math.round).join()
      if (sparse && now !== view) survey(sparse(latest))
      // Reuse a list while it still covers a steady camera. Its worker
      // may have sent the branches but still be ordering the cards.
      else if (reveal && deferred && (!deferred.eye ||
        ((!sorting || sorting === deferred.eye) && covers(deferred.eye, deferred.eye.branchTravel))))
        survey(deferred.selection, deferred.eye)
      if (!inFrame(frame, latest, 0.025)) changed = true
      if (now === view && !changed && !touched.size) return
      if (now !== view || changed) {
        view = now
        show(x, y, z, gaze, cone + 0.16)
      }
      if (rootMax > rootMin) {
        for (let row = 0; row < 3; row++) {
          const start = (row * limbRoom + rootMin) * 4, wide = rootMax - rootMin
          engine.updateTextureData(roots.getInternalTexture()!, table.subarray(start, start + 4 * wide), rootMin, row, wide, 1)
        }
        rootMin = limbRoom
        rootMax = 0
      }
      for (const row of touched) {
        const start = (row * across + low[row]) * 2, wide = high[row] - low[row]
        engine.updateTextureData(plots.getInternalTexture()!, plot.subarray(start, start + 2 * wide), low[row], row, wide, 1)
        low[row] = across
        high[row] = 0
      }
      touched.clear()
      changed = false
    },
    /** Close meshes that are live, not merely wanted or being grown. */
    close(ids: Iterable<number>, planted?: ReadonlyMap<number, number>) {
      const next = new Set(ids)
      for (const id of grown) if (!next.has(id)) {
        const i = first[Math.floor(id / 65536)] + (id % 65536)
        if (!branches.has(id)) {
          if (plot[2 * i + 1] >= 3) mark(id, 0, 0)
          mark(id, 1, 0)
        }
        changed = true
      }
      for (const id of next) if (!grown.has(id)) {
        const frame = planted?.get(id)
        if (frame !== undefined) {
          // Only trees have a body slot. On smaller plants these two
          // unsigned shorts carry the frame the individual first appeared.
          mark(id, 0, frame & 65535)
          mark(id, 1, 3 + (frame >>> 16))
        } else if (!branches.has(id)) mark(id, 1, 2)
        changed = true
      }
      grown = next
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
      if (disposed) return
      disposed = true
      study.stop()
      asked.clear()
      packets.clear()
      sorter.onmessage = null
      sorter.terminate()
      listed.dispose()
      for (const r of rings) r.stream.dispose()
      residents.delete(stands)
      // A replacement inherits the same texture objects. Commit any
      // final replies even if the retiring chart never drew again.
      if (resident.handoff) stage?.flush()
      stage?.dispose()
      if (source) {
        if (source.handoff === inherit) source.handoff = undefined
        source = undefined
      } else if (resident.handoff) {
        resident.handoff()
        resident.handoff = undefined
      } else {
        bodies.dispose()
        limbs.dispose()
      }
      for (const t of [common, roots, records, plots]) t.dispose()
    },
  }
  // A cancelled replacement can lose its root while deadwood is being
  // prepared, before the land has taken ownership of this assembly.
  // Release the pending claim even when growth.dispose never runs.
  canopy.onDisposeObservable.addOnce(() => result.dispose())
  return result
})
