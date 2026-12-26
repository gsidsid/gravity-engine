import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Kindling, luminanceOf } from './embers'
import type { Slices } from '../view/slices'
import { buildTree, growTree, transformBounds, triangleBounds, type Tree } from './bvh'

const WIDTH = 2048
// The first rows are rewritten every frame. Vehicles, cranes, shuttles and
// the ship live there, each with one node and one placement record.
const MOVERS = 2048
const LIVE_ROWS = (MOVERS * 8) / WIDTH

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
  tree: Tree
  low: [number, number, number]
  high: [number, number, number]
  triangles: Float32Array
  root: number
  /** Lamps and lit windows of the shape, for the light they leave in the air. */
  embers: Float32Array
  /** Marks triangles that rays pass, by their place in the index. */
  gone?: (triangle: number) => boolean
}
/** Triangles that a ray meets in place of those of a mesh. */
export type Solid = { position: ArrayLike<number>; index: ArrayLike<number> }
type Placement = { shape: number; matrices: ArrayLike<number>; count: () => number; mesh?: AbstractMesh }

/** All solid geometry a ray can meet, in the site's own metres. */
export class Web {
  private readonly scene: Scene
  private readonly shapes: Shape[] = []
  private readonly still: Placement[] = []
  private readonly movers = new Set<Placement>()
  private readonly waiting: Slices<() => void>[] = []
  private readonly late: Slices<() => void>[] = []
  private readonly arrived: (() => void)[] = []
  /** What waits under each hidden node: trees to build, and built ones to let in. */
  private readonly hidden = new Map<TransformNode, { builds: (() => Slices<() => void>)[]; entrances: (() => void)[] }>()
  private data = new Float32Array(0)
  private stale = false
  private stillRoot = 0
  texture?: RawTexture
  moving = 0
  triangles = 0
  constructor(scene: Scene) {
    this.scene = scene
  }
  get ready() {
    return !!this.texture && !this.waiting.length && !this.stale
  }
  get root() {
    return this.stillRoot
  }

  /** Rays miss what is built under this node until `show`. */
  hide(node: TransformNode) {
    this.hidden.set(node, { builds: [], entrances: [] })
  }
  /** Build the trees of what is hidden under it, a few milliseconds at a time. */
  *prepare(node: TransformNode): Slices<void> {
    const stage = this.hidden.get(node)
    for (let build = stage?.builds.shift(); build; build = stage!.builds.shift()) {
      stage!.entrances.push(yield* build())
      yield
    }
  }
  /** Let rays meet all that was hidden under it, in one step. */
  show(node: TransformNode) {
    const stage = this.hidden.get(node)
    this.hidden.delete(node)
    for (const build of stage?.builds ?? []) this.waiting.push(build())
    for (const enter of stage?.entrances ?? []) enter()
  }
  /** Where a mesh waits if it is hidden. One hidden node can lie in another. */
  private stageOf(mesh: AbstractMesh) {
    if (this.hidden.size)
      for (let node = mesh.parent; node; node = node.parent) {
        const stage = this.hidden.get(node as TransformNode)
        if (stage) return stage
      }
  }

  private shape(mesh: AbstractMesh, paint: Painter, done: (id: number) => void, solid?: Solid) {
    const position = solid?.position ?? mesh.getVerticesData('position'),
      index = solid?.index ?? mesh.getIndices()
    if (!position || !index?.length) return
    const build = function* (this: Web): Slices<() => void> {
      const boxes = triangleBounds(position, index)
      const tree = yield* growTree(boxes, 4)
      const n = index.length / 3
      const triangles = new Float32Array(n * 12)
      const low: Shape['low'] = [Infinity, Infinity, Infinity],
        high: Shape['high'] = [-Infinity, -Infinity, -Infinity]
      const p: Paint = { r: 0, g: 0, b: 0, rough: 0.6, metal: 0, glow: 0 }
      const kindling = new Kindling()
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
        if (p.glow > 0) kindling.add(position, a, b, c, [p.r, p.g, p.b], luminanceOf(p.glow))
      }
      const embers = kindling.take()
      return () => {
        this.triangles += n
        this.shapes.push({ tree, low, high, triangles, root: 0, embers })
        done(this.shapes.length - 1)
        this.stale = true
      }
    }.bind(this)
    const stage = solid ? undefined : this.stageOf(mesh)
    if (solid) this.late.push(build())
    else if (stage) stage.builds.push(build)
    else this.waiting.push(build())
  }

  /** Fixed shapes that give light, with their places on the site. */
  *glowing() {
    for (const { shape, matrices, count } of this.still)
      if (this.shapes[shape].embers.length) yield { embers: this.shapes[shape].embers, matrices, count: count() }
  }

  /** Fixed copies of a mesh. Matrices are site-local and column-major. */
  fix(mesh: AbstractMesh, matrices: Float32Array, paint: Painter) {
    const copy = matrices.slice()
    let entry: Placement | undefined,
      gone = false
    // A place that is left behind must not throw shadows into the next one.
    mesh.onDisposeObservable.addOnce(() => {
      gone = true
      const at = entry ? this.still.indexOf(entry) : -1
      if (at < 0) return
      this.still.splice(at, 1)
      this.stale = true
    })
    this.shape(mesh, paint, (shape) => {
      if (gone) return
      entry = { shape, matrices: copy, count: () => copy.length / 16 }
      this.still.push(entry)
    })
  }
  /** Copies that move. The caller keeps `matrices` current. A `solid` of its own is
   * built over the next frames, and rays go on without it until then. */
  follow(mesh: AbstractMesh, matrices: Float32Array, count: () => number, paint: Painter, solid?: Solid) {
    let entry: Placement | undefined,
      gone = false
    this.shape(mesh, paint, (shape) => {
      if (gone) return
      entry = { shape, matrices, count, mesh }
      this.movers.add(entry)
    }, solid)
    return () => {
      gone = true
      if (entry) this.movers.delete(entry)
    }
  }

  /** Let rays pass some triangles of a mesh that is followed, without a new tree. */
  thin(mesh: AbstractMesh, gone?: (triangle: number) => boolean) {
    for (const { mesh: own, shape } of this.movers) {
      if (own !== mesh) continue
      const s = this.shapes[shape]
      s.gone = gone
      if (!this.texture || this.stale || !s.root) continue
      const at = s.root + s.tree.count * 4
      Web.fill(s, this.data, at)
      this.send(at, s.triangles.length / 4)
    }
  }
  private static fill({ triangles, tree, gone }: Shape, data: Float32Array, at: number) {
    data.set(triangles, at * 4)
    if (gone)
      for (let i = 0; i < tree.order.length; i++) {
        if (!gone(tree.order[i])) continue
        const k = at * 4 + i * 12
        data.fill(0, k + 4, k + 7)
        data.fill(0, k + 8, k + 11)
      }
  }
  private send(from: number, texels: number) {
    const first = Math.floor(from / WIDTH),
      rows = Math.ceil((from + texels) / WIDTH) - first
    ;(this.scene.getEngine() as Engine).updateTextureData(
      this.texture!.getInternalTexture()!,
      this.data.subarray(first * WIDTH * 4, (first + rows) * WIDTH * 4),
      0,
      first,
      WIDTH,
      rows,
    )
  }

  /** Trees of the solids that belong to a node, for rays in its own axes. */
  rootsOf(node: TransformNode): [number, number] | undefined {
    const roots: number[] = []
    for (const p of this.movers)
      if (p.mesh?.isDescendantOf(node) && p.count()) roots.push(this.shapes[p.shape].root)
    return roots.length ? [roots[0], roots[1] ?? 0] : undefined
  }
  /** Copy of a moving solid with at least `radius`, nearest to a site point. */
  nearestMover(x: number, y: number, z: number, radius: number, reach: number) {
    let best = reach,
      pick: { p: Placement; at: number } | undefined
    for (const p of this.movers) {
      const { low, high } = this.shapes[p.shape]
      const size = Math.hypot(high[0] - low[0], high[2] - low[2]) / 2
      if (size < radius || size > 90) continue
      for (let i = 0; i < p.count(); i++) {
        const m = p.matrices,
          o = i * 16
        // The ship is a mover too, but it has a sheet of its own.
        if (p.mesh?.name.startsWith('Kestrel')) continue
        const d = Math.hypot(m[o + 12] - x, m[o + 13] - y, m[o + 14] - z) - size
        if (d < best) {
          best = d
          pick = { p, at: o }
        }
      }
    }
    if (!pick) return
    const s = this.shapes[pick.p.shape]
    const span = Math.max(s.high[0] - s.low[0], s.high[2] - s.low[2]) + 0.5
    const low: [number, number] = [(s.low[0] + s.high[0] - span) / 2, (s.low[2] + s.high[2] - span) / 2]
    return {
      id: 'solid ' + pick.p.shape,
      matrix: Array.from({ length: 16 }, (_, k) => pick!.p.matrices[pick!.at + k]),
      coat: { roots: [s.root, 0] as [number, number], low, span },
    }
  }

  private record(p: Placement, i: number, out: Float32Array, at: number, box: Float32Array, b: number) {
    const m = p.matrices,
      o = i * 16,
      s = this.shapes[p.shape]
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
    const rows = [A * v, (e * l - c * n) * v, (c * h - e * g) * v, B * v, (a * n - e * k) * v, (e * f - a * h) * v, C * v, (c * k - a * l) * v, (a * g - c * f) * v]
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
    out[at + 13] = p.shape
    if (v) transformBounds(s.low, s.high, m, o, box, b)
    else for (let q = 0; q < 6; q++) box[b + q] = m[o + 12 + (q % 3)]
  }

  // Tree references become absolute texel addresses.
  private static link(tree: Tree, out: Float32Array, at: number, items: number, stride: number) {
    out.set(tree.nodes, at * 4)
    for (let i = 0; i < tree.count; i++)
      for (const side of [3, 7]) {
        const k = at * 4 + i * 16 + side
        const v = out[k]
        if (v >= 0) out[k] = at + v * 4
        else {
          const code = -v - 1
          out[k] = -((items + (code >> 3) * stride) * 8 + (code & 7)) - 1
        }
      }
  }

  private pack() {
    let texels = LIVE_ROWS * WIDTH
    const total = this.still.reduce((n, p) => n + p.count(), 0)
    const box = new Float32Array(total * 6),
      raw = new Float32Array(total * 16)
    const shapeAt = this.shapes.map((s) => {
      const at = texels
      texels += s.tree.count * 4 + s.triangles.length / 4
      s.root = at
      return at
    })
    let k = 0
    for (const p of this.still)
      for (let i = 0; i < p.count(); i++, k++) this.record(p, i, raw, k * 16, box, k * 6)
    const top = buildTree(box, 1)
    const items = texels
    texels += total * 4
    this.stillRoot = texels
    texels += top.count * 4
    const rows = Math.ceil(texels / WIDTH)
    const data = new Float32Array(rows * WIDTH * 4)
    this.shapes.forEach((s, i) => {
      const at = shapeAt[i],
        tri = at + s.tree.count * 4
      Web.link(s.tree, data, at, tri, 3)
      Web.fill(s, data, tri)
    })
    top.order.forEach((id, i) => data.set(raw.subarray(id * 16, id * 16 + 16), (items + i * 4) * 4))
    Web.link(top, data, this.stillRoot, items, 4)
    this.texture?.dispose()
    this.data = data
    this.texture = new RawTexture(
      data,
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
    this.stale = false
  }

  private readonly liveBox = new Float32Array(MOVERS * 6)
  private readonly liveRaw = new Float32Array(MOVERS * 16)
  /** Advance construction by a few milliseconds, then refresh the movers. */
  update(budget = 6) {
    const start = performance.now()
    while (this.waiting.length && performance.now() - start < budget) {
      const piece = this.waiting[0].next()
      if (!piece.done) continue
      this.waiting.shift()
      piece.value()
    }
    if (this.waiting.length || !this.shapes.length) return false
    // They enter together, so that the texture is made anew only once.
    while (this.late.length && performance.now() - start < 4) {
      const step = this.late[0].next()
      if (!step.done) continue
      this.arrived.push(step.value)
      this.late.shift()
    }
    if (!this.late.length) for (const enter of this.arrived.splice(0)) enter()
    if (this.stale) this.pack()
    let n = 0
    for (const p of this.movers) {
      const count = p.count()
      for (let i = 0; i < count && n < MOVERS; i++, n++)
        this.record(p, i, this.liveRaw, n * 16, this.liveBox, n * 6)
    }
    this.moving = n
    if (n && this.texture) {
      const top = buildTree(this.liveBox.subarray(0, n * 6), 1)
      const items = MOVERS * 4
      top.order.forEach((id, i) =>
        this.data.set(this.liveRaw.subarray(id * 16, id * 16 + 16), (items + i * 4) * 4),
      )
      Web.link(top, this.data, 0, items, 4)
      this.send(0, top.count * 4)
      this.send(items, n * 4)
    }
    return true
  }
  dispose() {
    this.texture?.dispose()
    this.late.length = this.arrived.length = this.waiting.length = 0
    this.hidden.clear()
    this.movers.clear()
    this.still.length = 0
    this.shapes.length = 0
  }
}

const webs = new WeakMap<Scene, Web>()
export const webOf = (scene: Scene) => webs.get(scene)
export function openWeb(scene: Scene) {
  const web = new Web(scene)
  webs.set(scene, web)
  scene.onDisposeObservable.addOnce(() => web.dispose())
  return web
}
