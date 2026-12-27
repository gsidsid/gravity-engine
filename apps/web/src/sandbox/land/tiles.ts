import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import { fall } from './curve'
import { excavate, type Cut } from '../berths/foundations'
import type { Drawn, Footings } from './footings'
import { besideCoarser, cell, coarsened, corners, detail, quads, stepped, tileIndices, surveyLevel, type Covers, type TileData, type TileKey } from './tile'

/** Tiles kept on the graphics card, about 140 MB. */
const keep = 800
/** The shader lowers far ground. A box must hold it wherever the ship is. */
const deepest = () => fall(128_000)
/** Requests on their way at any moment. */
const flying = 8
/** Seconds ahead of the ship whose ground is loaded once all that is in view
 * is here. */
const ahead = [2, 5, 10, 18]
/** Seconds in which new ground goes over from the coarser tile that it replaces. */
const settle = 0.7
/** How far ahead that may be, in metres. Faster ships are high up, where the
 * ground in view is coarse and changes slowly. */
const reach = 12_000

type Node = TileKey & {
  name: string
  size: number
  low: number
  high: number
  mesh?: Mesh
  /** Heights at the vertices, row by row. */
  heights?: Float32Array
  /** For the four finer tiles, which fade into it. */
  covers?: Covers
  /** Waits for the coarser tile that this one fades into. */
  join?: (parent: Covers) => void
  asked: boolean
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
  port = false,
) {
  const top = surveyLevel(port)
  const engine = scene.getEngine()
  const index = engine.createIndexBuffer(tileIndices())
  const nodes = new Map<string, Node>()
  let frame = 0,
    waiting = 0,
    shown = new Set<Node>(),
    stale = true
  const last = new Vector3(Infinity, 0, 0)
  // How much of the coarser tile each corner in view still shows, and where that
  // is to end. Tiles that share a corner share its value, so no border shows.
  const eases = new Map<string, { now: number; aim: number }>()
  let easing = false,
    clock = 0
  function ease() {
    const t = performance.now(),
      step = Math.min(0.1, (t - clock) / 1000) / settle
    clock = t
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
    easing = true
  }
  const byMesh = new Map<unknown, Node>()
  const bound = material.onBindObservable.add((mesh) => {
    const effect = material.getEffect(),
      n = byMesh.get(mesh)
    if (!effect) return
    if (!n) return void effect.setFloat4('eased', 0, 0, 0, 0)
    const at = (x: number, z: number) => {
      const u = eases.get(nameOf(n.level, n.x + x, n.z + z))?.now ?? 0
      return u * u * (3 - 2 * u)
    }
    effect.setFloat3('tileAt', n.x * n.size, n.z * n.size, n.size)
    effect.setFloat4('eased', at(0, 0), at(1, 0), at(0, 1), at(1, 1))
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
    const near = dug.filter((c) => c.west < w + n.size && c.east > w && c.north < s + n.size && c.south > s)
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
          shape: four(d.shape),
          burnt: four(d.burnt),
        },
        indices: tileIndices(),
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
    stale = true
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
      return column ? ((data.constructor as unknown as { from(a: Float32Array, f: (v: number) => number): T }).from(column, Math.round)) : data
    }
    const position = hole?.columns.position ?? d.position
    const bytes = (data: Uint8Array | Int8Array, kind: string, type: number) =>
      shape.setVerticesBuffer(
        new VertexBuffer(engine, new Buffer(engine, data, false, 4, false, false, true), kind, {
          size: 4,
          type,
          normalized: true,
          useBytes: true,
          stride: 4,
          // Or nobody frees it when the tile goes.
          takeBufferOwnership: true,
        } as never),
        count,
      )
    shape.setVerticesBuffer(new VertexBuffer(engine, position, 'position', { updatable: false }), count)
    shape.setVerticesBuffer(new VertexBuffer(engine, exposure(position), 'uv', { updatable: false }), count)
    bytes(cut('normal', d.normal), 'normal', VertexBuffer.BYTE)
    bytes(cut('climate', d.climate), 'climate', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('pasture', d.pasture), 'pasture', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('arid', d.arid), 'arid', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('earth', d.earth), 'earth', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('state', d.state), 'state', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('shape', d.shape), 'shape', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('burnt', d.burnt), 'burnt', VertexBuffer.UNSIGNED_BYTE)
    const fade = (parent?: Covers) => {
      const far = coarsened(n, d, parent)
      // A tile with a hole has other vertices. It keeps its own covers.
      const fit = (data: Uint8Array | Int8Array) => (hole ? new Uint8Array(4 * count).fill(255) : data)
      bytes(fit(far.farNormal), 'farNormal', VertexBuffer.BYTE)
      for (const kind of ['farPasture', 'farArid', 'farState'] as const) bytes(fit(far[kind]), kind, VertexBuffer.UNSIGNED_BYTE)
    }
    const coarse = nodes.get(nameOf(n.level + 1, n.x >> 1, n.z >> 1))?.covers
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
      for (let k = 0; k < 4; k++) nodes.get(nameOf(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1)))?.join?.(n.covers)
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
    const heights = (n.heights = new Float32Array((quads + 1) ** 2))
    for (let k = 0; k < heights.length; k++) heights[k] = d.position[3 * k + 1]
    if (n.level === 0) {
      return (x: number, z: number) => within(n, heights, x, z)
    }
  }

  function drop(n: Node) {
    byMesh.delete(n.mesh)
    n.mesh?.dispose()
    ledger?.release(n)
    nodes.delete(n.name)
  }

  const wanted: { n: Node; rank: number }[] = []
  const later: { n: Node; rank: number }[] = []
  const place = new Vector3()
  // A finer child cannot show until its three siblings arrive. Give
  // the four the same priority. Finish the chain under the camera before
  // refining distant ridges, including after a rapid camera change.
  function want(n: Node, rank: number) {
    if (!n.asked) wanted.push({ n, rank })
  }
  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[], rank = -1): boolean {
    const range = distance(n, eye) / n.size
    if (n.level > 0 && range < detail) {
      const at = out.length
      let whole = true
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        // Each missing node enters the queue just once, in its own
        // visit. Two requests left a stale mesh drawn under its successor.
        whole = visit(child, eye, out, range) && whole
      }
      if (whole) return true
      // Until all four quarters are here the coarse tile stays.
      out.length = at
    }
    if (!n.mesh) {
      want(n, rank)
      return false
    }
    out.push(n)
    return true
  }

  /** Collect what a later place will need below a node. */
  function foresee(n: Node, eye: Vector3, seconds: number) {
    if (!n.asked && !n.mesh) later.push({ n, rank: seconds })
    if (n.level > 0 && distance(n, eye) < detail * n.size)
      for (let k = 0; k < 4; k++) foresee(node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n), eye, seconds)
  }

  /** `eye` in site metres, `velocity` in metres per second. */
  function update(eye: Vector3, velocity?: Vector3) {
    ease()
    if (!stale && !waiting && Vector3.DistanceSquared(eye, last) < 9) return
    last.copyFrom(eye)
    frame++
    wanted.length = 0
    const found: Node[] = []
    for (let z = -1; z < 1; z++) for (let x = -1; x < 1; x++) visit(node(top, x, z), eye, found)
    const out = stepped(found, (level, x, z) => {
      const n = nodes.get(nameOf(level, x, z))
      return n?.mesh ? n : undefined
    })
    const next = new Set(out)
    for (const n of shown) if (!next.has(n)) n.mesh?.setEnabled(false)
    for (const n of next) if (!shown.has(n)) n.mesh?.setEnabled(true)
    if (next.size !== shown.size || out.some((n) => !shown.has(n))) ledger?.show(out as Drawn[])
    const same = next.size === shown.size && out.every((n) => shown.has(n))
    const before = shown
    shown = next
    if (!same) border(before)
    // First cover the planet, then descend into the nearest blocks.
    wanted.sort((a, b) => a.rank - b.rank || b.n.level - a.n.level)
    // The way ahead comes after all of that, and soonest first.
    later.length = 0
    const speed = velocity?.length() ?? 0
    if (velocity && speed > 5 && wanted.length < flying)
      for (const seconds of ahead) {
        velocity.scaleToRef(Math.min(seconds, reach / speed), place).addInPlace(eye)
        // A ship on its way down slows before the ground.
        place.y = Math.max(place.y, Math.min(eye.y, ground(place.x, place.z) + 30))
        for (let z = -1; z < 1; z++) for (let x = -1; x < 1; x++) foresee(node(top, x, z), place, seconds)
      }
    later.sort((a, b) => a.rank - b.rank || b.n.level - a.n.level)
    for (const { n } of [...wanted, ...later]) {
      if (waiting >= flying) break
      if (n.asked || n.mesh) continue
      n.asked = true
      waiting++
      ask({ level: n.level, x: n.x, z: n.z })
    }
    stale = wanted.length + later.length > 0
    if (nodes.size > keep) {
      const old = [...nodes.values()].filter((n) => n.used < frame && n.mesh && !shown.has(n))
      old.sort((a, b) => a.used - b.used)
      for (const n of old.slice(0, nodes.size - keep)) drop(n)
    }
  }

  /** The ground at a place as well as it is known. */
  function ground(x: number, z: number) {
    for (let level = 0; level <= top; level++) {
      const size = quads * cell * 2 ** level
      const n = nodes.get(nameOf(level, Math.floor(x / size), Math.floor(z / size)))
      if (n?.mesh) return n.low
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
  function settled(use: (x: number, z: number, size: number, height: (x: number, z: number) => number) => void) {
    const size = quads * cell
    for (const n of nodes.values())
      if (n.level === 0 && n.heights) {
        const heights = n.heights
        use(n.x * size, n.z * size, size, (x, z) => within(n, heights, x, z))
      }
  }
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
        if (n?.heights && shown.has(n)) return within(n, n.heights, x, z)
      }
    },
    get stats() {
      return { shown: shown.size, kept: nodes.size, waiting, wanted: wanted.length, stale }
    },
    get complete() {
      return !stale && !waiting
    },
    dispose() {
      for (const n of [...nodes.values()]) drop(n)
      engine._releaseBuffer(index)
      material.onBindObservable.remove(bound)
    },
  }
}
