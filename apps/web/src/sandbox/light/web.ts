import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'
import type { Node } from '@babylonjs/core/node'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Kindling, luminanceOf } from './embers'
import { writeTexels } from './upload.ts'
import type { Silhouette } from './silhouettes.ts'
import type { Slices } from '../view/slices'
import { buildTree, growTree, linkTree, refitInstances, transformBounds, triangleBounds, type Tree } from './bvh'

const WIDTH = 2048
// The first rows change with the actors. Vehicles, cranes, shuttles and
// the ship live there, each with one node and one placement record.
const MOVERS = 2048
type Use = 'survey' | 'paths'

/** What a ray sees of one triangle. Colour in display values, light as a
 * multiple of the colour it passes through. */
/** `clear` leaves the triangle out, such as the carrier of a label that is mostly air. */
export type Paint = {
  r: number
  g: number
  b: number
  rough: number
  metal: number
  glow: number
  clear?: boolean
}
export type Painter = (triangle: number, index: ArrayLike<number>, out: Paint) => void
type Shape = {
  id: number
  tree: Tree
  low: [number, number, number]
  high: [number, number, number]
  triangles: Float32Array
  root: number
  dirtyEdges?: boolean
  /** Lamps and lit windows of the shape, for the light they leave in the air. */
  embers: Float32Array
  /** Marks triangles that rays pass, by their place in the index. */
  gone?: (triangle: number) => boolean
}
/** Triangles that a ray meets in place of those of a mesh. */
export type Solid = { position: ArrayLike<number>; index: ArrayLike<number> }
type Placement = {
  shape: Shape
  matrices: Float32Array
  count: () => number
  mesh?: AbstractMesh
  base?: number
}
type Job = { work: Slices<() => void>; enter?: () => void }
type Drawing = Silhouette & { embers: Float32Array; trace: () => void; count: () => number }

// A parallel map needs only occupied faces. Keep luminous faces for haze
// even when the painter omits a label's transparent support from the map.
function* silhouette(position: ArrayLike<number>, index: ArrayLike<number>, paint: Painter) {
  const kindling = new Kindling()
  const p: Paint = { r: 0, g: 0, b: 0, rough: .6, metal: 0, glow: 0 }
  let opaque: Uint32Array | undefined, used = 0
  for (let i = 0; i < index.length; i += 3) {
    if (i && i % (3 * 16384) === 0) yield
    p.glow = p.metal = 0
    p.rough = .6
    p.clear = false
    paint(i / 3, index, p)
    if (p.glow > 0) kindling.add(position, index[i] * 3, index[i + 1] * 3, index[i + 2] * 3,
      [p.r, p.g, p.b], luminanceOf(p.glow))
    if (p.clear) {
      if (!opaque) {
        opaque = new Uint32Array(index.length)
        while (used < i) { opaque[used] = index[used]; used++ }
      }
    } else if (opaque) {
      opaque[used++] = index[i]
      opaque[used++] = index[i + 1]
      opaque[used++] = index[i + 2]
    }
  }
  return { position, index: opaque ? opaque.subarray(0, used) : index, embers: kindling.take() }
}

/** All solid geometry a ray can meet, in the site's own metres. */
export class Web {
  private readonly scene: Scene
  // IDs identify coats across repacks. Only live shapes own triangle buffers.
  private nextId = 0
  private readonly shapes = new Set<Shape>()
  private readonly still = new Set<Placement>()
  private readonly drawings = new Set<Drawing>()
  private fixed = 0
  private snowSurvey = false
  private readonly movers = new Set<Placement>()
  private readonly coats = new Set<{ mesh: AbstractMesh; start: () => void }>()
  private readonly missing = new WeakMap<AbstractMesh, (triangle: number) => boolean>()
  private readonly districts = new WeakMap<Node, number>()
  deckHeight = 0
  private streetBase?: number
  readonly terminalBounds = new Float32Array(6)

  // Only the terminal drops as one piece at the horizon. Fixed streets
  // remain on the survey, while the live ray's origin follows the deck.
  get streetRise() {
    return this.streetBase === undefined ? 0 : this.streetBase - this.deckHeight
  }
  private readonly waiting = new Set<Job>()
  // A batch only becomes part of the ray scene once its last shape is
  // ready. Until then shaders can use the previous complete texture.
  private readonly prepared = new Set<Job>()
  private readonly late = new Set<Job>()
  private readonly arrived = new Set<Job>()
  private readonly hidden = new Map<TransformNode, Set<Job>>()
  private data = new Float32Array(0)
  private stale = false
  private changedRoof = false
  /** The same texture and numeric root can carry a new set of solids.
   * Roof and sunlight maps only depend on stationary placements. */
  revision = 0
  staticRevision = 0
  private stillRoot = 0
  texture?: RawTexture
  moving = 0
  triangles = 0
  private readonly use: Use
  constructor(scene: Scene, use: Use = 'paths') {
    this.use = use
    this.scene = scene
    const limit = use === 'paths' ? MOVERS : 0
    this.liveBox = new Float32Array(limit * 6)
    this.liveRaw = new Float32Array(limit * 16)
    this.poses = new Float32Array(limit * 16)
  }
  get usable() {
    return (!!this.texture || !!this.drawings.size) && !this.stale
  }
  get ready() {
    // An open landscape can be fully lit without a single ray query.
    const empty = this.use === 'survey' && !this.shapes.size && !this.stale
    return (empty || this.usable) && !this.waiting.size && !this.prepared.size
  }
  /** The first exposed frame also needs late solids. In flight the
   * previous complete tree carries the view while a new batch arrives. */
  get complete() {
    return this.ready && !this.late.size && !this.arrived.size
  }
  get root() {
    return this.drawings.size ? -1 : this.stillRoot
  }

  /** A moving ship alone casts no permanent rooftop or sun map. */
  get hasStatic() {
    return this.still.size > 0 || this.drawings.size > 0
  }
  surveySource() {
    const revision = this.staticRevision
    return this.drawings.size ? { revision, drawings: this.drawings }
      : { revision, root: this.root, texture: this.texture!.getInternalTexture()! }
  }

  /** Rays miss what is built under this node until `show`. */
  hide(node: TransformNode) {
    if (this.hidden.has(node)) return
    const jobs = new Set<Job>()
    this.hidden.set(node, jobs)
    // A flight can leave before the port has finished preparing.
    node.onDisposeObservable.addOnce(() => {
      jobs.clear()
      if (this.hidden.get(node) === jobs) this.hidden.delete(node)
    })
  }
  /** Build the trees of what is hidden under it, a few milliseconds at a time. */
  *prepare(node: TransformNode): Slices<void> {
    const jobs = this.hidden.get(node)
    if (!jobs) return
    for (const job of jobs) {
      while (jobs.has(job) && !job.enter) {
        const piece = job.work.next()
        if (piece.done) job.enter = piece.value
        yield
      }
    }
  }
  /** Let rays meet the prepared shapes. Transfer unfinished jobs without restarting them. */
  show(node: TransformNode) {
    const jobs = this.hidden.get(node)
    if (!jobs) return
    this.hidden.delete(node)
    for (const job of jobs) {
      if (job.enter) {
        job.enter()
        job.enter = undefined
      } else this.waiting.add(job)
    }
    jobs.clear()
  }
  /** Where a mesh waits if it is hidden. One hidden node can lie in another. */
  private stageOf(mesh: AbstractMesh) {
    if (this.hidden.size)
      for (let node = mesh.parent; node; node = node.parent) {
        const stage = this.hidden.get(node as TransformNode)
        if (stage) return stage
      }
  }

  private shape(
    mesh: AbstractMesh,
    paint: Painter,
    placement: Omit<Placement, 'shape'>,
    solid?: Solid,
  ) {
    const position = solid?.position ?? mesh.getVerticesData('position'),
      index = solid?.index ?? mesh.getIndices()
    if (!position || !index?.length) return () => {}
    const entries = placement.mesh ? this.movers : this.still
    let entry: Placement | undefined
    let drawing: Drawing | undefined
    const build = function* (this: Web): Slices<() => void> {
      if (!placement.mesh && this.use === 'survey' && !this.snowSurvey) {
        const sheet = yield* silhouette(position, index, paint)
        return () => {
          // Snow may start while a chart is still hidden. Let the same
          // cancellable job build the true solid before it joins that chart.
          if (this.snowSurvey) return trace()
          drawing = { ...sheet, matrices: placement.matrices, count: placement.count, trace }
          this.drawings.add(drawing)
          this.triangles += index.length / 3
          this.changedRoof = this.stale = true
        }
      }
      const boxes = triangleBounds(position, index)
      const tree = yield* growTree(boxes, 4)
      const n = index.length / 3
      const triangles = new Float32Array(n * 12)
      const low: Shape['low'] = [Infinity, Infinity, Infinity],
        high: Shape['high'] = [-Infinity, -Infinity, -Infinity]
      const p: Paint = { r: 0, g: 0, b: 0, rough: 0.6, metal: 0, glow: 0 }
      const kindling = drawing ? undefined : new Kindling()
      const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
      for (let i = 0; i < n; i++) {
        if (i % 16384 === 16383) yield
        const t = tree.order[i],
          k = i * 12
        const a = index[t * 3] * 3,
          b = index[t * 3 + 1] * 3,
          c = index[t * 3 + 2] * 3
        p.glow = p.metal = 0
        p.rough = 0.6
        p.clear = false
        paint(t, index, p)
        for (let j = 0; j < 3; j++) {
          triangles[k + j] = position[a + j]
          triangles[k + 4 + j] = p.clear ? 0 : position[b + j] - position[a + j]
          triangles[k + 8 + j] = p.clear ? 0 : position[c + j] - position[a + j]
          low[j] = Math.min(low[j], boxes[t * 6 + j])
          high[j] = Math.max(high[j], boxes[t * 6 + 3 + j])
        }
        triangles[k + 3] = byte(p.r) * 65536 + byte(p.g) * 256 + byte(p.b)
        triangles[k + 7] = Math.round(p.metal * 2) + Math.min(0.98, Math.max(0.02, p.rough))
        triangles[k + 11] = p.glow
        if (p.glow > 0) kindling?.add(position, a, b, c, [p.r, p.g, p.b], luminanceOf(p.glow))
      }
      const embers = drawing?.embers ?? kindling!.take()
      return () => {
        const shape = { id: this.nextId++, tree, low, high, triangles, root: 0, embers,
          gone: placement.mesh && this.missing.get(placement.mesh) }
        entry = { shape, ...placement }
        entries.add(entry)
        this.shapes.add(shape)
        if (drawing) {
          this.drawings.delete(drawing)
          drawing = undefined
        } else {
          if (!placement.mesh) this.changedRoof = true
          this.triangles += n
        }
        this.stale = true
      }
    }.bind(this)
    const stage = solid ? undefined : this.stageOf(mesh)
    const job: Job = { work: build() }
    const trace = () => {
      job.work = build()
      this.waiting.add(job)
    }
    const queue = solid ? this.late : (stage ?? this.waiting)
    queue.add(job)
    // A mesh can retire while queued, prepared, awaiting its batch, or already live.
    return () => {
      if (!entry) {
        if (drawing && this.drawings.delete(drawing)) {
          this.triangles -= index.length / 3
          this.changedRoof = this.stale = true
        }
        queue.delete(job)
        this.waiting.delete(job)
        this.prepared.delete(job)
        this.arrived.delete(job)
        job.enter = undefined
        return
      }
      if (!entries.delete(entry)) return
      this.shapes.delete(entry.shape)
      if (!placement.mesh) this.changedRoof = true
      this.triangles -= entry.shape.triangles.length / 12
      entry = undefined
      this.stale = true
    }
  }

  /** Fixed shapes that give light, with their places on the site. */
  *glowing() {
    for (const { embers, matrices, count } of this.drawings)
      if (embers.length) yield { embers, matrices, count: count() }
    for (const { shape, matrices, count } of this.still)
      if (shape.embers.length) yield { embers: shape.embers, matrices, count: count() }
  }

  /** Fixed copies of a mesh. Matrices are site-local and column-major. */
  fix(mesh: AbstractMesh, matrices: Float32Array, paint: Painter) {
    if (!matrices.length) return
    const copy = matrices.slice()
    // Fixed roofs and their shadows share the flat survey. Convert before
    // packing so geometry, lamps, inverse poses and bounds all agree. The
    // presentation's horizon drop must never invalidate this static map.
    const base = this.surveyBase(mesh)
    if (base !== undefined)
      for (let i = 13; i < copy.length; i += 16) copy[i] -= base
    const retire = this.shape(mesh, paint, { matrices: copy, base, count: () => copy.length / 16 })
    this.fixed++
    mesh.onDisposeObservable.addOnce(() => {
      this.fixed--
      retire()
    })
  }
  /** Street and rail assets publish heights above sea level. The terminal
   * and air traffic already measure from the port datum. */
  aboveSeaLevel(root: TransformNode, base: number) {
    this.districts.set(root, base)
  }
  private surveyBase(mesh: AbstractMesh) {
    for (let node = mesh.parent; node; node = node.parent) {
      const base = this.districts.get(node)
      if (base !== undefined) return base
    }
  }

  /** Copies that move. The caller keeps `matrices` current. A `solid` of its own is
   * built over the next frames, and rays go on without it until then. */
  follow(
    mesh: AbstractMesh,
    matrices: Float32Array,
    count: () => number,
    paint: Painter,
    solid?: Solid,
  ) {
    const placement = { matrices, base: this.surveyBase(mesh), count, mesh }
    if (this.use === 'paths') return this.shape(mesh, paint, placement, solid)
    // Probe lighting reads only stationary shadows. Keep the live pose,
    // defer even reading the mesh until an actual snow sheet needs it.
    let drop: (() => void) | undefined
    const coat = { mesh, start: () => { drop = this.shape(mesh, paint, placement, solid) } }
    this.coats.add(coat)
    return () => {
      this.coats.delete(coat)
      drop?.()
    }
  }

  /** Snow uses object-local outlines. The player's hull and parked
   * vehicles can accumulate snow independently. Keep a finished outline
   * on a thaw, since its geometry survives changes of weather. */
  requestCoats(ship: TransformNode, hull: boolean, parked: boolean, drifts = parked) {
    // A first snowfall requires arbitrary rays for drifts. Keep the
    // projected site until every corresponding solid can publish together.
    // During approach the weather is available before the site. Build the
    // correct representation once, without waking parked vehicles early.
    // Hidden and prepared buildings may already own real trees. Do
    // not mix two incomplete representations if they thaw on approach.
    if (!drifts && !this.fixed) this.snowSurvey = false
    if (this.use === 'survey' && drifts && !this.snowSurvey) {
      this.snowSurvey = true
      for (const drawing of this.drawings) drawing.trace()
    }
    if (!hull && !parked) return
    for (const coat of this.coats) {
      if (!(coat.mesh.isDescendantOf(ship) ? hull : parked)) continue
      this.coats.delete(coat)
      coat.start()
    }
  }

  /** Let rays pass some triangles of a mesh that is followed, without a new tree. */
  thin(mesh: AbstractMesh, gone?: (triangle: number) => boolean) {
    if (gone) this.missing.set(mesh, gone)
    else this.missing.delete(mesh)
    for (const { mesh: own, shape: s } of this.movers) {
      if (own !== mesh) continue
      s.gone = gone
      if (!this.texture || this.stale || !s.root) {
        s.dirtyEdges = true
        continue
      }
      const at = s.root + s.tree.count * 4
      // A caller can reuse a predicate after mutating the set of missing parts.
      // Only write triangles whose edges actually changed.
      const [first, end] = Web.edges(s, this.data, at)
      if (end > first) this.send(at + first * 3, (end - first) * 3)
    }
  }
  private static edges({ triangles, tree, gone }: Shape, data: Float32Array, at: number) {
    let first = tree.order.length,
      end = 0
    for (let i = 0; i < tree.order.length; i++) {
      const clear = gone?.(tree.order[i])
      for (let edge = 4; edge <= 8; edge += 4)
        for (let j = 0; j < 3; j++) {
          const src = i * 12 + edge + j,
            dst = at * 4 + src
          const value = clear ? 0 : triangles[src]
          if (data[dst] === value) continue
          data[dst] = value
          first = Math.min(first, i)
          end = i + 1
        }
    }
    return [first, end]
  }
  private send(from: number, texels: number) {
    writeTexels(this.texture!, this.data, from, texels)
  }

  /** Trees of the solids that belong to a node, for rays in its own axes. */
  rootsOf(node: TransformNode): [number, number] | undefined {
    let first = 0
    for (const p of this.movers) {
      if (!p.mesh?.isDescendantOf(node) || !p.count()) continue
      if (first) return [first, p.shape.root]
      first = p.shape.root
    }
    return first ? [first, 0] : undefined
  }
  // Queries include actors beyond the GPU budget. Read the live draw pose
  // even before a refit and round to exactly the height used by the tree.
  private height(p: Placement, at: number) {
    const y = p.matrices[at + 13]
    return p.base !== undefined ? Math.fround(y - this.deckHeight) : y
  }

  /** Copy of a moving solid with at least `radius`, nearest to a site point. */
  nearestMover(x: number, y: number, z: number, radius: number, reach: number) {
    let best = reach,
      pick: { p: Placement; at: number } | undefined
    for (const p of this.movers) {
      const { low, high } = p.shape
      const size = Math.hypot(high[0] - low[0], high[2] - low[2]) / 2
      // The ship is a mover too, but it has a sheet of its own.
      if (size < radius || size > 90 || p.mesh?.name.startsWith('Kestrel')) continue
      const count = p.count()
      for (let i = 0; i < count; i++) {
        const m = p.matrices,
          o = i * 16
        const d = Math.hypot(m[o + 12] - x, this.height(p, o) - y, m[o + 14] - z) - size
        if (d < best) {
          best = d
          pick = { p, at: o }
        }
      }
    }
    if (!pick) return
    const s = pick.p.shape
    const span = Math.max(s.high[0] - s.low[0], s.high[2] - s.low[2]) + 0.5
    const low: [number, number] = [(s.low[0] + s.high[0] - span) / 2, (s.low[2] + s.high[2] - span) / 2]
    return {
      id: 'solid ' + pick.p.shape.id,
      matrix: Array.from({ length: 16 }, (_, k) => k === 13 ? this.height(pick!.p, pick!.at) : pick!.p.matrices[pick!.at + k]),
      coat: { roots: [s.root, 0] as [number, number], low, span },
    }
  }

  private record(p: Placement, m: Float32Array, o: number, out: Float32Array, at: number, box: Float32Array, b: number) {
    const s = p.shape
    // Rows of the inverse affine transform, then the shape's root.
    const a = m[o],
      c = m[o + 4],
      e = m[o + 8],
      f = m[o + 1],
      g = m[o + 5],
      h = m[o + 9],
      k = m[o + 2],
      l = m[o + 6],
      n = m[o + 10]
    const A = g * n - h * l,
      B = h * k - f * n,
      C = f * l - g * k
    const det = a * A + c * B + e * C
    const v = Math.abs(det) > 1e-12 ? 1 / det : 0
    const rows = [
      A * v,
      (e * l - c * n) * v,
      (c * h - e * g) * v,
      B * v,
      (a * n - e * k) * v,
      (e * f - a * h) * v,
      C * v,
      (c * k - a * l) * v,
      (a * g - c * f) * v,
    ]
    const x = m[o + 12],
      y = m[o + 13],
      z = m[o + 14]
    for (let r = 0; r < 3; r++) {
      out[at + r * 4] = rows[r * 3]
      out[at + r * 4 + 1] = rows[r * 3 + 1]
      out[at + r * 4 + 2] = rows[r * 3 + 2]
      out[at + r * 4 + 3] = -(rows[r * 3] * x + rows[r * 3 + 1] * y + rows[r * 3 + 2] * z)
    }
    out[at + 12] = s.root
    out[at + 13] = p.shape.id
    if (v) transformBounds(s.low, s.high, m, o, box, b)
    else for (let q = 0; q < 6; q++) box[b + q] = m[o + 12 + (q % 3)]
  }

  private pack() {
    // The bottom-level trees dwarf the placement tree. Assign each a
    // persistent texel address. Appending a district then only overwrites
    // the old placement table and uploads the new tail of the texture.
    // Zero is the absent root. Surveys never allocate world-space mover rows.
    const first = this.use === 'paths' ? MOVERS * 8 : 4
    let compact = first, retained = first, fresh = 0, total = 0
    for (const s of this.shapes) {
      const size = s.tree.count * 4 + s.triangles.length / 4
      compact += size
      if (s.root) retained = Math.max(retained, s.root + size)
      else fresh += size
    }
    for (const p of this.still) total += p.count()
    // There are at most as many four-texel nodes as placements (plus
    // the empty root). A relocation also reclaims every abandoned gap.
    const capacity = this.data.length / 4
    const need = compact + total * 8 + 4
    const reuse = !!this.texture && capacity >= 32 * WIDTH &&
      need >= capacity * .63 && retained + fresh + total * 8 + 4 <= capacity

    let texels = reuse ? retained : first
    for (const s of this.shapes) {
      if (reuse && s.root) continue
      s.root = texels
      texels += s.tree.count * 4 + s.triangles.length / 4
    }

    const box = new Float32Array(total * 6),
      raw = new Float32Array(total * 16)
    // The same tree, including its traversal order, serves both physical
    // maps and the view. Tag a spare channel on each fixed placement and
    // keep the union of the deck-local boxes for the view's second query.
    const bounds = this.terminalBounds
    bounds.fill(Infinity, 0, 3)
    bounds.fill(-Infinity, 3)
    this.streetBase = undefined
    let k = 0
    for (const p of this.still) {
      if (p.base !== undefined) this.streetBase = p.base
      for (let i = 0; i < p.count(); i++, k++) {
        this.record(p, p.matrices, i * 16, raw, k * 16, box, k * 6)
        raw[k * 16 + 14] = p.base === undefined ? -1 : 1
        if (p.base === undefined) for (let j = 0; j < 3; j++) {
          bounds[j] = Math.min(bounds[j], box[k * 6 + j])
          bounds[j + 3] = Math.max(bounds[j + 3], box[k * 6 + j + 3])
        }
      }
    }
    if (!Number.isFinite(bounds[0])) bounds.fill(0)
    const top = buildTree(box, 1)
    const items = texels
    texels += total * 4
    this.stillRoot = texels
    texels += top.count * 4

    // Grow large scenes by at most 24 MiB. A small/empty port immediately
    // releases that slack. Never use spare capacity beyond the device limit.
    const maxRows = Math.min(8192, this.scene.getEngine().getCaps().maxTextureSize)
    const extra = texels >= 32 * WIDTH ? Math.min(768 * WIDTH, Math.ceil(texels * .2)) : 0
    const rows = Math.max(Math.ceil(texels / WIDTH), Math.min(maxRows, Math.ceil((texels + extra) / WIDTH)))
    const data = reuse ? this.data : new Float32Array(rows * WIDTH * 4)
    for (const s of this.shapes) {
      const tri = s.root + s.tree.count * 4
      if (reuse && s.root < retained) {
        if (s.dirtyEdges) {
          const [begin, end] = Web.edges(s, data, tri)
          if (end > begin) this.send(tri + begin * 3, (end - begin) * 3)
        }
      } else {
        linkTree(s.tree, data, s.root, tri, 3)
        data.set(s.triangles, tri * 4)
        if (s.gone) Web.edges(s, data, tri)
      }
      s.dirtyEdges = false
    }
    top.order.forEach((id, i) => data.set(raw.subarray(id * 16, id * 16 + 16), (items + i * 4) * 4))
    linkTree(top, data, this.stillRoot, items, 4)
    if (reuse) {
      if (texels > retained) this.send(retained, texels - retained)
      this.refreshMovers(false)
    } else {
      this.texture?.dispose()
      this.data = data
      this.refreshMovers(true)
      // Flight rebuilds after device loss. WebGPU initializes the unused
      // growth reserve to zero, so never stage up to 24 MiB of empty rows.
      // Babylon-managed restoration still needs the whole CPU array.
      const engine = this.scene.getEngine()
      const partial = engine.isWebGPU && engine.doNotHandleContextLost && Math.ceil(texels / WIDTH) < rows
      this.texture = new RawTexture(
        partial ? null : data,
        WIDTH,
        rows,
        Constants.TEXTUREFORMAT_RGBA,
        this.scene,
        false,
        false,
        Texture.NEAREST_SAMPLINGMODE,
        Constants.TEXTURETYPE_FLOAT,
      )
      this.texture.name = 'Light • solid geometry'
      if (partial) this.send(0, texels)
    }
    this.revision++
    if (this.changedRoof) this.staticRevision++
    this.changedRoof = false
    this.stale = false
  }

  private readonly liveBox: Float32Array
  private readonly liveRaw: Float32Array
  private readonly poses: Float32Array
  private actors?: Tree
  private builtCost = 0
  private refreshMovers(packing: boolean) {
    if (this.use === 'survey') return
    let n = 0,
      changed = packing
    for (const p of this.movers) {
      if (n === MOVERS) break
      const count = Math.min(p.count(), MOVERS - n)
      for (let i = 0; i < count; i++, n++) {
        // Matrices are mutated in place. Compare the twelve affine elements
        // and the shape, even if the total actor count stayed the same.
        const at = n * 16,
          src = i * 16
        let dirty = packing || n >= this.moving || this.liveRaw[at + 12] !== p.shape.root || this.liveRaw[at + 13] !== p.shape.id
        for (let k = 0; k < 16; k++) {
          if ((k & 3) === 3) continue
          const value = k === 13 ? this.height(p, src) : p.matrices[src + k]
          if (value !== this.poses[at + k]) dirty = true
          // Preserve signed zero when another element triggers a refit.
          this.poses[at + k] = value
        }
        if (!dirty) continue
        // The pose cache carries the same corrected translation for the
        // transformed bounds and the inverse rows sent to the shader.
        this.record(p, this.poses, at, this.liveRaw, at, this.liveBox, n * 6)
        changed = true
      }
    }
    if (!changed && n === this.moving) return
    this.moving = n
    if (!n) {
      this.actors = undefined
      return
    }
    // Nearby traffic generally stays together. Reuse the partition, never
    // yesterday's bounds or poses. Rebuild if its cost rises or the fleet
    // changes size. A shrinking fleet also sets a tighter cost baseline.
    const boxes = this.liveBox.subarray(0, n * 6)
    let top = this.actors
    if (!top || top.order.length !== n || refitInstances(top, boxes) > 1.18 * this.builtCost) {
      this.actors = top = buildTree(boxes, 1)
      this.builtCost = refitInstances(top, boxes)
    }
    const items = MOVERS * 4
    for (let i = 0; i < n; ++i) {
      const from = top.order[i] * 16, out = items * 4 + i * 16
      for (let k = 0; k < 16; ++k) this.data[out + k] = this.liveRaw[from + k]
    }
    linkTree(top, this.data, 0, items, 4)
    if (!packing) {
      this.send(0, top.count * 4)
      this.send(items, n * 4)
    }
  }
  private advance(queue: Set<Job>, end: number) {
    for (const job of queue) {
      while (queue.has(job)) {
        if (performance.now() >= end) return
        const piece = job.work.next()
        if (!piece.done) continue
        if (!queue.delete(job)) break
        job.enter = piece.value
        const batch = queue === this.waiting ? this.prepared : this.arrived
        batch.add(job)
      }
    }
  }
  private install(batch: Set<Job>) {
    for (const job of batch) {
      job.enter!()
      job.enter = undefined
    }
    batch.clear()
  }
  /** Hidden construction turns can finish CPU trees without changing
   * placement identities, publishing a partial roof or touching the GPU. */
  stageForLaunch(budget: number, late = budget) {
    if (!this.waiting.size && !this.late.size) return
    const start = performance.now()
    this.advance(this.waiting, start + budget)
    if (!this.waiting.size) this.advance(this.late, start + late)
  }
  /** Advance construction by a few milliseconds, then refresh the movers.
   * A late tower must never make an existing ship or roof disappear from
   * the light and weather passes while its tree is being built. */
  update(budget = 6, populate = false, deferUpload = false) {
    this.stageForLaunch(budget, populate ? budget : 4)
    if (!this.waiting.size) {
      if (this.prepared.size) this.install(this.prepared)
      if (!this.late.size && this.arrived.size) this.install(this.arrived)
    }
    // During initial assembly the ship, apron, traffic and streets can
    // otherwise each allocate another complete texture and roof survey.
    // Preserve their insertion order. A stale texture is never usable.
    if (populate && (deferUpload || this.waiting.size || this.late.size)) return false
    if (!this.shapes.size) {
      if (this.stale || this.texture) this.release()
      return this.ready
    }
    if (this.stale) this.pack()
    else this.refreshMovers(false)
    return this.ready
  }
  private release() {
    this.texture?.dispose()
    this.texture = undefined
    this.data = new Float32Array(0)
    this.stillRoot = this.moving = 0
    this.streetBase = undefined
    this.actors = undefined
    this.revision++
    if (this.changedRoof) this.staticRevision++
    this.changedRoof = false
    this.stale = false
  }
  dispose() {
    this.release()
    this.late.clear()
    this.prepared.clear()
    this.arrived.clear()
    this.waiting.clear()
    for (const jobs of this.hidden.values()) jobs.clear()
    this.hidden.clear()
    this.coats.clear()
    this.movers.clear()
    this.still.clear()
    this.drawings.clear()
    this.shapes.clear()
    this.triangles = 0
    if (webs.get(this.scene) === this) webs.delete(this.scene)
  }
}

const webs = new WeakMap<Scene, Web>()
export const webOf = (scene: Scene) => webs.get(scene)
export function openWeb(scene: Scene, use: Use = 'paths') {
  const web = new Web(scene, use)
  webs.set(scene, web)
  scene.onDisposeObservable.addOnce(() => web.dispose())
  return web
}
