import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import { fall } from './curve'
import { approach, priority } from './prediction'
import { transitions, writeHeights } from './morph'
import { excavate, type Cut } from '../berths/foundations'
import type { Drawn, Footings } from './footings'
import {
  besideCoarser,
  cell,
  coarsened,
  corners,
  detail,
  quads,
  tileIndices,
  top,
  type Covers,
  type TileData,
  type TileKey,
} from './tile'

/** Position and UV are five floats, the other eleven attributes four bytes each.
 * Include all four fade channels. Excavated grids have their own index buffers.
 * Leave room for the live view before reserving any projected families. */
const vertexBytes = 5 * 4 + 11 * 4,
  budget = 160 * 1024 * 1024,
  reserve = 128
/** The shader lowers far ground. A box must hold it wherever the ship is. */
const deepest = () => fall(75_000)
/** Jobs on their way at any moment, and starts across one render interval. */
const flying = 8,
  batch = 16
/** Seconds in which new ground goes over from the coarser tile that it replaces. */
const settle = 0.7
type Corner = { now: number; aim: number }
function weight({ now }: Corner) {
  return now * now * (3 - 2 * now)
}

type Node = TileKey & {
  name: string
  size: number
  low: number
  high: number
  mesh?: Mesh
  bytes?: number
  border?: [Corner, Corner, Corner, Corner]
  /** Heights at the vertices, row by row. */
  heights?: Float32Array
  drawn?: Drawn
  position?: Float32Array
  /** For the four finer tiles, which fade into it. */
  covers?: Covers
  /** Waits for the coarser tile that this one fades into. */
  join?: (parent: Covers) => void
  asked: boolean
  ahead?: boolean
  used: number
}

/** Ground in square tiles around the camera. Every level takes its vertices
 * from the contact lattice. The finest level is the contact mesh itself. */
export function createTiles(
  scene: Scene,
  root: TransformNode,
  material: Material,
  exposure: (x: Float32Array) => Float32Array,
  ask: (key: TileKey) => void,
  dug: Cut[] = [],
  ledger?: Footings,
) {
  const engine = scene.getEngine()
  const indices = tileIndices()
  const keep = Math.floor((budget - indices.byteLength) / (vertexBytes * corners))
  let gpuBytes = indices.byteLength
  let index = engine.createIndexBuffer(indices)
  const nodes = new Map<string, Node>()
  const morph = transitions<Node>()
  let frame = 0,
    waiting = 0,
    prefetch = 0,
    covered = false,
    focused = false,
    disposed = false,
    shown = new Set<Node>(),
    stale = true
  const last = new Vector3(Infinity, 0, 0)
  const course = new Vector3(),
    zero = new Vector3()
  const forward = Vector3.Forward(scene.useRightHandedSystem)
  const direction = new Vector3(),
    lastGaze = new Vector3()
  // How much of the coarser tile each corner in view still shows, and where that
  // is to end. Tiles that share a corner share its value, so no border shows.
  const eases = new Map<string, Corner>()
  let easing = false,
    clock = 0
  function ease() {
    const t = performance.now(),
      step = Math.min(0.1, (t - clock) / 1000) / settle
    clock = t
    morph.advance(step * settle)
    if (!easing) return
    easing = false
    for (const c of eases.values()) {
      if (c.now === c.aim) continue
      c.now = c.now < c.aim ? Math.min(c.aim, c.now + step) : Math.max(c.aim, c.now - step)
      easing ||= c.now !== c.aim
    }
  }
  function border(before: Set<Node>) {
    const corners_ = besideCoarser(shown),
      were = besideCoarser(shown, before)
    for (const name of eases.keys()) if (!corners_.has(name)) eases.delete(name)
    for (const [name, coarse] of corners_) {
      const aim = coarse ? 1 : 0,
        c = eases.get(name)
      if (c) c.aim = aim
      else eases.set(name, { now: were.get(name) ? 1 : 0, aim })
    }
    // Hold the shared corners only while visible. Avoid string keys and
    // map lookups in the draw call for every visible tile on every frame.
    for (const n of before) if (!shown.has(n)) n.border = undefined
    for (const n of shown) {
      if (n.border) continue
      const at = (x: number, z: number) => eases.get(nameOf(n.level, n.x + x, n.z + z))!
      n.border = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]
    }
    easing = true
  }
  const byMesh = new Map<unknown, Node>()
  const bound = material.onBindObservable.add((mesh) => {
    const effect = material.getEffect(),
      n = byMesh.get(mesh)
    if (!effect) return
    if (!n?.border) return void effect.setFloat4('eased', 0, 0, 0, 0)
    const [a, b, c, d] = n.border
    effect.setFloat3('tileAt', n.x * n.size, n.z * n.size, n.size)
    effect.setFloat4('eased', weight(a), weight(b), weight(c), weight(d))
  })

  const nameOf = (level: number, x: number, z: number) => `${level}:${x}:${z}`
  function node(level: number, x: number, z: number, parent?: Node) {
    const name = nameOf(level, x, z)
    let n = nodes.get(name)
    if (!n) {
      n = {
        level,
        x,
        z,
        name,
        size: quads * cell * 2 ** level,
        low: parent?.low ?? 0,
        high: parent?.high ?? 3000,
        asked: false,
        used: frame,
      }
      nodes.set(name, n)
    }
    n.used = frame
    return n
  }
  function distance(n: Node, eye: Vector3) {
    const gap = (v: number, a: number, b: number) => Math.max(a - v, v - b, 0)
    return Math.hypot(
      gap(eye.x, n.x * n.size, (n.x + 1) * n.size),
      gap(eye.y, n.low, n.high),
      gap(eye.z, n.z * n.size, (n.z + 1) * n.size),
    )
  }

  /** The tile without the ground that a port has dug away, if it has. */
  function open(n: Node, d: TileData) {
    const [w, s] = [n.x * n.size, n.z * n.size]
    const near = dug.filter(
      (c) => c.west < w + n.size && c.east > w && c.north < s + n.size && c.south > s,
    )
    if (!near.length) return
    const four = (data: ArrayLike<number>) => ({ data, width: 4 })
    return excavate(
      {
        vertices: {
          position: { data: d.position, width: 3 },
          normal: four(d.normal),
          climate: four(d.climate),
          pasture: four(d.pasture),
          arid: four(d.arid),
          earth: four(d.earth),
          state: four(d.state),
          burnt: four(d.burnt),
        },
        indices,
      },
      near,
    )
  }

  /** Gives the contact heights when a tile of the finest level comes in. */
  function receive(key: TileKey, d: TileData): ((x: number, z: number) => number) | undefined {
    const n = nodes.get(nameOf(key.level, key.x, key.z))
    if (!n?.asked || n.mesh) return
    n.asked = false
    waiting--
    if (n.ahead) {
      n.ahead = false
      prefetch--
    }
    stale = true
    if (n.used < frame) {
      // The camera has left this ground. The CPU cache can retain the
      // result, but there is no reason to allocate GPU buffers now.
      nodes.delete(n.name)
      dispatch()
      return
    }
    n.low = d.low
    n.high = d.high
    const mesh = new Mesh('Ground ' + n.name, scene)
    mesh.parent = root
    mesh.isPickable = false
    mesh.material = material
    const shape = new Geometry('Ground ' + n.name, scene)
    const hole = open(n, d)
    const count = hole?.columns.position ? hole.columns.position.length / 3 : corners
    const cut = <T extends Uint8Array | Int8Array>(kind: string, data: T): T => {
      const column = hole?.columns[kind]
      return column
        ? (data.constructor as unknown as { from(a: Float32Array, f: (v: number) => number): T }).from(
            column,
            Math.round,
          )
        : data
    }
    const position = hole?.columns.position ?? d.position
    const bytes = (data: Uint8Array | Int8Array, kind: string, type: number) =>
      shape.setVerticesBuffer(
        // Give Babylon ownership so eviction and late parent replacement
        // both release the underlying graphics buffer immediately.
        new VertexBuffer(engine, data, kind, {
          size: 4,
          type,
          normalized: true,
          useBytes: true,
          stride: 4,
        }),
        count,
      )
    // A successor chart may reuse the exact same worker packet. The
    // renderer alone owns the mutable copy used for geometry transitions.
    n.position = position.slice()
    shape.setVerticesBuffer(new VertexBuffer(engine, n.position, 'position', { updatable: true }), count)
    shape.setVerticesBuffer(
      new VertexBuffer(engine, exposure(position), 'uv', { updatable: false }),
      count,
    )
    const own = {
      normal: cut('normal', d.normal),
      climate: cut('climate', d.climate),
      pasture: cut('pasture', d.pasture),
      arid: cut('arid', d.arid),
      state: cut('state', d.state),
    }
    bytes(own.normal, 'normal', VertexBuffer.BYTE)
    bytes(own.climate, 'climate', VertexBuffer.UNSIGNED_BYTE)
    bytes(own.pasture, 'pasture', VertexBuffer.UNSIGNED_BYTE)
    bytes(own.arid, 'arid', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('earth', d.earth), 'earth', VertexBuffer.UNSIGNED_BYTE)
    bytes(own.state, 'state', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('burnt', d.burnt), 'burnt', VertexBuffer.UNSIGNED_BYTE)
    const fade = (parent?: Covers) => {
      const far = coarsened(n, own, parent)
      bytes(far.farNormal, 'farNormal', VertexBuffer.BYTE)
      for (const kind of ['farPasture', 'farArid', 'farState'] as const)
        bytes(far[kind], kind, VertexBuffer.UNSIGNED_BYTE)
    }
    // Excavated vertices use the interpolated attributes above. In particular
    // the level read by exp2 must stay a real level even at a cut edge.
    const coarse = hole ? undefined : nodes.get(nameOf(n.level + 1, n.x >> 1, n.z >> 1))?.covers
    fade(coarse)
    // Several threads make the tiles, so a fine one can come before the coarse one.
    if (!coarse && !hole && n.level < top)
      n.join = (parent) => {
        fade(parent)
        n.join = undefined
      }
    if (n.level > 0) {
      const { normal, pasture, arid, climate, state } = d
      n.covers = { normal, pasture, arid, climate, state }
      for (let k = 0; k < 4; k++)
        nodes.get(nameOf(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1)))?.join?.(n.covers)
    }
    if (hole) shape.setIndices(hole.indices, count)
    else {
      index.references++
      shape.setIndexBuffer(index, corners, 6 * (quads * quads + 4 * quads), false)
    }
    // A tile that lies wholly inside the works has nothing left to draw.
    if (!hole || hole.indices.length) shape.applyToMesh(mesh)
    else shape.dispose()
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(n.x * n.size, d.low - deepest(), n.z * n.size),
        new Vector3((n.x + 1) * n.size, d.high, (n.z + 1) * n.size),
      ),
    )
    mesh.setEnabled(false)
    n.mesh = mesh
    byMesh.set(mesh, n)
    n.bytes = mesh.geometry ? count * vertexBytes + (hole?.indices.byteLength ?? 0) : 0
    gpuBytes += n.bytes
    dispatch()
    const heights = (n.heights = new Float32Array((quads + 1) ** 2))
    for (let k = 0; k < heights.length; k++) heights[k] = d.position[3 * k + 1]
    n.drawn = { level:n.level, x:n.x, z:n.z, heights }
    if (n.level === 0) {
      return (x: number, z: number) => within(n, heights, x, z)
    }
  }

  function drop(n: Node) {
    gpuBytes -= n.bytes ?? 0
    byMesh.delete(n.mesh)
    n.mesh?.dispose()
    if (n.drawn) ledger?.release(n.drawn)
    nodes.delete(n.name)
  }

  type Request = { n: Node; rank: number }
  const wanted: Request[] = []
  const plan: Request[] = []
  const later: Node[] = []
  const order = (a: Request, b: Request) => a.rank - b.rank || b.n.level - a.n.level
  let issued = 0,
    demand = 0,
    active = 0,
    predict: ReturnType<typeof approach>

  // Refill between frames. Bound even a chain of immediate cache hits so
  // the next render can replace the unsent queue after a turn or a jump.
  function dispatch() {
    while (waiting < flying && issued < batch) {
      const next = wanted[0]
      // Keep one slot looking ahead while only distant scenery is missing.
      // Idle workers may take a whole family, leaving room for a reversal.
      const ahead = later.length && (next ? !prefetch && focused && next.rank > 1 : prefetch < 4)
      const n = ahead ? later.shift() : wanted.shift()?.n
      if (!n) return
      if (n.asked || n.mesh) continue
      n.asked = true
      if ((n.ahead = !!ahead)) prefetch++
      waiting++
      issued++
      ask({ level: n.level, x: n.x, z: n.z })
    }
  }

  // Only descend through *resident* families along the projected flight.
  // Build speculative nodes for the chosen families after ranking, never
  // for an entire second quadtree.
  function foresee(n: Node, parentTime = 0) {
    if (!predict || !n.mesh || !n.level) return
    const at = predict(n, n.size * detail)
    if (!Number.isFinite(at)) return
    const rank = Math.max(at, parentTime)
    plan.push({ n, rank })
    for (let k = 0; k < 4; k++) {
      const child = nodes.get(nameOf(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1)))
      if (child?.mesh) foresee(child, rank)
    }
  }

  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[], rank = -1): boolean {
    active++
    if (n.ahead) {
      n.ahead = false
      prefetch--
    }
    const range = distance(n, eye) / n.size
    if (n.level > 0 && range < detail) {
      const at = out.length
      // The child and all three siblings must arrive together. Keep the
      // coarser chain ahead of them and protect a ship behind the camera.
      const ship =
        Math.floor(-root.position.x / n.size) === n.x && Math.floor(-root.position.z / n.size) === n.z
      const group = Math.max(rank, ship ? range : priority(n, eye, range, lastGaze))
      let whole = true
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        whole = visit(child, eye, out, group) && whole
      }
      if (whole) return true
      // Until all four quarters are here the coarse tile stays.
      out.length = at
    } else foresee(n)
    if (!n.mesh) {
      demand++
      if (!n.asked) wanted.push({ n, rank })
      return false
    }
    out.push(n)
    return true
  }

  function flush(){
    for(const n of morph.changed){
      const p=morph.shown.get(n)
      if(!p||!n.drawn||!n.position)continue
      const unchanged = p.heights === n.heights && n.drawn.heights === n.heights
      n.drawn.heights=p.heights
      if(unchanged)continue
      if(n.mesh?.geometry){
        writeHeights(n,n.position,p.heights)
        n.mesh.geometry.updateVerticesData('position',n.position)
      }
      ledger?.refresh?.(n.drawn)
    }
    morph.changed.clear()
  }

  /** `eye` in site metres, `velocity` in site metres per second. */
  function update(eye: Vector3, velocity = zero, gaze?: Vector3) {
    if (disposed) return
    ease()
    if (!gaze) {
      scene.activeCamera?.getDirectionToRef(forward, direction)
      gaze = direction
    }
    if (
      !stale &&
      !morph.folding &&
      Vector3.DistanceSquared(eye, last) < 9 &&
      Vector3.DistanceSquared(velocity, course) < 1 &&
      (!wanted.length || Vector3.DistanceSquared(gaze, lastGaze) < 0.02)
    )
      return flush()
    lastGaze.copyFrom(gaze)
    last.copyFrom(eye)
    course.copyFrom(velocity)
    frame++
    issued = waiting
    demand = active = 0
    wanted.length = plan.length = later.length = 0
    predict = approach(eye, velocity, ground(eye.x, eye.z))
    const out: Node[] = []
    covered = true
    for (let z = -1; z < 1; z++)
      for (let x = -1; x < 1; x++) covered = visit(node(top, x, z), eye, out) && covered
    // The orbital backdrop must never be replaced by a partial world.
    if (!covered) out.length = 0
    focused = out.some(
      (n) =>
        Math.floor(eye.x / n.size) === n.x &&
        Math.floor(eye.z / n.size) === n.z &&
        (n.level === 0 || distance(n, eye) >= detail * n.size),
    )
    morph.choose(out)
    flush()
    const next = new Set(morph.shown.keys())
    // A retreat retains the old fine mesh until its last vertex lies on
    // the coarser triangle. Reserve those slots before looking ahead.
    for(const n of next)if(n.used!==frame)active++
    for (const n of shown) if (!next.has(n)) n.mesh?.setEnabled(false)
    for (const n of next) if (!shown.has(n)) n.mesh?.setEnabled(true)
    const same = next.size === shown.size && [...next].every((n) => shown.has(n))
    if (!same) ledger?.show([...next].map(n=>n.drawn!))
    const before = shown
    shown = next
    if (!same) border(before)

    wanted.sort(order)
    plan.sort(order)
    const limit = Math.min(plan.length, Math.floor(Math.min(reserve, keep - active - waiting) / 4))
    for (let i = 0; i < limit; i++) {
      const { n } = plan[i]
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        if (!child.mesh && !child.asked) later.push(child)
      }
    }
    stale = false
    dispatch()
    // Old empty requests must never evict a finished tile.
    if (nodes.size > keep / 2)
      for (const n of nodes.values()) if (n.used < frame && !n.mesh && !n.asked) nodes.delete(n.name)
    if (nodes.size > keep || gpuBytes > budget) {
      const old = [...nodes.values()].filter((n) => n.used < frame && !n.asked && !shown.has(n))
      old.sort((a, b) => a.used - b.used)
      for (const n of old) {
        if (nodes.size <= keep && gpuBytes <= budget) break
        drop(n)
      }
    }
  }

  /** The ground at a place as well as it is known. */
  function ground(x: number, z: number) {
    for (let level = 0; level <= top; level++) {
      const size = quads * cell * 2 ** level
      const n = nodes.get(nameOf(level, Math.floor(x / size), Math.floor(z / size)))
      if (n?.heights) return within(n, n.heights, x, z)
    }
    return 0
  }
  function within(n: Node, h: Float32Array, x: number, z: number) {
    const step = cell * 2 ** n.level
    const u = x / step,
      v = z / step,
      i = Math.floor(u),
      j = Math.floor(v)
    const k = i - n.x * quads + (j - n.z * quads) * (quads + 1)
    const a = u - i,
      b = v - j
    return a + b <= 1
      ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + quads + 1] * b
      : h[k + quads + 2] * (a + b - 1) + h[k + 1] * (1 - b) + h[k + quads + 1] * (1 - a)
  }
  /** Whether the ground here is drawn from every contact vertex. */
  function fine(x: number, z: number) {
    const size = quads * cell
    const n = nodes.get(nameOf(0, Math.floor(x / size), Math.floor(z / size)))
    return !!n && shown.has(n)
  }
  /** Contact height from the finest tiles, or nothing where none is loaded. */
  function height(x: number, z: number) {
    const size = quads * cell
    const n = nodes.get(nameOf(0, Math.floor(x / size), Math.floor(z / size)))
    if (!n?.heights) return
    return within(n, n.heights, x, z)
  }
  /** Pass on the contact heights of every finest tile that is here. */
  function settled(
    use: (x: number, z: number, size: number, height: (x: number, z: number) => number) => void,
  ) {
    const size = quads * cell
    for (const n of nodes.values())
      if (n.level === 0 && n.heights) {
        const heights = n.heights
        use(n.x * size, n.z * size, size, (x, z) => within(n, heights, x, z))
      }
  }
  // Babylon restores raw CPU indices itself. For setIndexBuffer it rebuilds
  // an empty placeholder, so replace it with one shared grid on restoration.
  const restored = engine.onContextRestoredObservable.add(() => {
    const lost = index
    index = engine.createIndexBuffer(indices)
    for (const n of nodes.values()) {
      if(n.drawn)ledger?.release(n.drawn)
      const shape = n.mesh?.geometry
      if (!shape || shape.getIndices()?.length) continue
      const placeholder = shape.getIndexBuffer()
      if (placeholder && placeholder !== lost) engine._releaseBuffer(placeholder)
      index.references++
      shape.setIndexBuffer(index, corners, indices.length, false)
    }
    ledger?.show([...shown].map(n=>n.drawn!))
  })
  return {
    update,
    receive,
    settled,
    height,
    fine,
    // The displayed node can still be a coarse ancestor while one of
    // four finer siblings loads. Reuse the exact active contact lattice.
    displayedHeight(x: number, z: number) {
      for (let level = 0; level <= top; level++) {
        const size = quads * cell * 2 ** level
        const n = nodes.get(nameOf(level, Math.floor(x / size), Math.floor(z / size)))
        if (n?.drawn && shown.has(n)) return within(n, n.drawn.heights, x, z)
      }
    },
    get stats() {
      return {
        shown: shown.size,
        kept: nodes.size,
        gpuBytes,
        waiting,
        wanted: wanted.length,
        stale: stale || wanted.length > 0 || later.length > 0,
        prefetch,
        moving: morph.moving,
        covered,
        focused,
        settled: covered && !demand,
      }
    },
    get complete() {
      return !stale && !waiting && !wanted.length && !later.length
    },
    dispose() {
      if (disposed) return
      disposed = true
      restored.remove()
      for (const n of [...nodes.values()]) drop(n)
      shown.clear()
      morph.dispose()
      eases.clear()
      wanted.length = plan.length = later.length = 0
      covered = focused = false
      waiting = prefetch = 0
      engine._releaseBuffer(index)
      gpuBytes = 0
      material.onBindObservable.remove(bound)
    },
  }
}
