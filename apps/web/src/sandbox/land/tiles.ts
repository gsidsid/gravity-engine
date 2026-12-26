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
import { cell, corners, quads, tileIndices, top, type TileData, type TileKey } from './tile'
import { groundIndex } from './bands'
import { ridges } from './ridges'
import { terrainChanged } from './revisions'

/** Tiles kept on the graphics card, about 85 MB. */
const keep = 800
/** The shader lowers far ground. A box must hold it wherever the ship is. */
const deepest = fall(75_000)
/** A whole sibling group. Each reply immediately fills the free slot. */
const flying = 4
/** Seconds ahead of the ship whose ground is loaded once all that is in view
 * is here. */
const ahead = [2, 5, 10, 18]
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
  asked: boolean
  queued?: number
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
  const index = groundIndex(engine)
  const nodes = new Map<string, Node>()
  let frame = 0,
    waiting = 0,
    detail = 1.9,
    shown = new Set<Node>(),
    stale = true
  const last = new Vector3(Infinity, 0, 0)
  const forward = Vector3.Forward(scene.useRightHandedSystem)
  const gaze = new Vector3(),
    lastGaze = new Vector3()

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
    const ridge = !hole && n.level === 0 ? ridges(d) : undefined
    const count = hole?.columns.position ? hole.columns.position.length / 3 : (ridge?.count ?? corners)
    const cut = <T extends Uint8Array | Int8Array>(kind: string, data: T): T => {
      const column = hole?.columns[kind]
      return column
        ? (data.constructor as unknown as { from(a: Float32Array, f: (v: number) => number): T }).from(
            column,
            Math.round,
          )
        : data
    }
    const surface = ridge ?? d
    const position = hole?.columns.position ?? surface.position
    const bytes = (data: Uint8Array | Int8Array, kind: string, type: number) =>
      shape.setVerticesBuffer(
        new VertexBuffer(engine, new Buffer(engine, data, false, 4, false, false, true), kind, {
          size: 4,
          type,
          normalized: true,
          useBytes: true,
          stride: 4,
        } as never),
        count,
      )
    shape.setVerticesBuffer(new VertexBuffer(engine, position, 'position', { updatable: false }), count)
    const uv = exposure(position)
    shape.setVerticesBuffer(
      new VertexBuffer(engine, ridge ? ridge.coordinates(uv) : uv, 'uv', {
        updatable: false,
        size: ridge ? 3 : 2,
      }),
      count,
    )
    bytes(cut('normal', surface.normal), 'normal', VertexBuffer.BYTE)
    bytes(cut('climate', surface.climate), 'climate', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('pasture', surface.pasture), 'pasture', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('arid', surface.arid), 'arid', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('earth', surface.earth), 'earth', VertexBuffer.UNSIGNED_BYTE)
    bytes(cut('state', surface.state), 'state', VertexBuffer.UNSIGNED_BYTE)
    if (hole) shape.setIndices(hole.indices, count)
    else if (ridge)
      shape.setIndexBuffer(
        groundIndex(engine, ridge.indices, ridge.lengths),
        count,
        ridge.indices.length,
        false,
      )
    else {
      index.references++
      shape.setIndexBuffer(index, corners, 6 * (quads * quads + 4 * quads), false)
    }
    // A tile that lies wholly inside the works has nothing left to draw.
    if (!hole || hole.indices.length) shape.applyToMesh(mesh)
    else shape.dispose()
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(n.x * n.size, d.low - deepest, n.z * n.size),
        new Vector3((n.x + 1) * n.size, d.high + (ridge?.maximum ?? 0), (n.z + 1) * n.size),
      ),
    )
    mesh.setEnabled(false)
    n.mesh = mesh
    dispatch()
    const heights = (n.heights = new Float32Array((quads + 1) ** 2))
    for (let k = 0; k < heights.length; k++) heights[k] = d.position[3 * k + 1]
    if (n.level === 0) {
      return (x: number, z: number) => within(n, heights, x, z)
    }
  }

  function drop(n: Node) {
    n.mesh?.dispose()
    ledger?.release(n)
    nodes.delete(n.name)
  }

  const wanted: { n: Node; rank: number }[] = []
  const later: { n: Node; rank: number }[] = []
  const place = new Vector3()
  // Refill a free worker between frames from the last view's queue. Moving
  // or turning replaces the unsent part, never the four jobs in flight.
  function dispatch() {
    while (waiting < flying && wanted.length) {
      const { n } = wanted.shift()!
      if (n.asked || n.mesh) continue
      n.asked = true
      waiting++
      ask({ level: n.level, x: n.x, z: n.z })
    }
  }
  // A finer child cannot show until its three siblings arrive. Give
  // the four the same priority. Finish the chain under the camera before
  // refining distant ridges, including after a rapid camera change.
  function want(n: Node, rank: number) {
    if (!n.asked) {
      n.queued = frame
      wanted.push({ n, rank })
    }
  }
  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[], rank = -1): boolean {
    const range = distance(n, eye) / n.size
    if (n.level > 0 && range < detail) {
      const at = out.length
      // Bias by at most half a tile diagonal, without delaying the group
      // under the ship if its centre is behind us. Keep coarser coverage first.
      const x = (n.x + 0.5) * n.size - eye.x,
        z = (n.z + 0.5) * n.size - eye.z
      const ship =
        Math.floor(-root.position.x / n.size) === n.x && Math.floor(-root.position.z / n.size) === n.z
      const facing = ship ? 1 : (x * gaze.x + z * gaze.z) / Math.max(1, Math.hypot(x, z))
      const priority = Math.max(rank, range - Math.SQRT1_2 * facing)
      let whole = true
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        // Each missing node enters the queue just once, in its own
        // visit. Two requests left a stale mesh drawn under its successor.
        whole = visit(child, eye, out, priority) && whole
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
    if (!n.asked && !n.mesh && n.queued !== frame) {
      n.queued = frame
      later.push({ n, rank: seconds })
    }
    if (n.level > 0 && distance(n, eye) < detail * n.size)
      for (let k = 0; k < 4; k++)
        foresee(node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n), eye, seconds)
  }

  /** `eye` in site metres, `velocity` in metres per second. */
  function update(eye: Vector3, velocity?: Vector3) {
    const stationary = !stale && Vector3.DistanceSquared(eye, last) < 9
    if (stationary && !wanted.length) return
    scene.activeCamera?.getDirectionToRef(forward, gaze)
    if (stationary && Vector3.DistanceSquared(gaze, lastGaze) < 0.03) return
    lastGaze.copyFrom(gaze)
    last.copyFrom(eye)
    frame++
    wanted.length = 0
    const out: Node[] = []
    for (let z = -1; z < 1; z++) for (let x = -1; x < 1; x++) visit(node(top, x, z), eye, out)
    const next = new Set(out)
    for (const n of shown) if (!next.has(n)) n.mesh?.setEnabled(false)
    for (const n of next) if (!shown.has(n)) n.mesh?.setEnabled(true)
    if (next.size !== shown.size || out.some((n) => !shown.has(n))) {
      ledger?.show(out as Drawn[])
      if (root.isEnabled()) terrainChanged(scene)
    }
    shown = next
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
        for (let z = -1; z < 1; z++)
          for (let x = -1; x < 1; x++) foresee(node(top, x, z), place, seconds)
      }
    later.sort((a, b) => a.rank - b.rank || b.n.level - a.n.level)
    for (const item of later) wanted.push(item)
    stale = false
    dispatch()
    // A direction change abandons speculative and visible requests alike.
    // Empty nodes should never evict a finished page from the GPU cache.
    if (nodes.size > keep / 2)
      for (const n of nodes.values()) if (n.used < frame && !n.mesh && !n.asked) nodes.delete(n.name)
    if (nodes.size > keep) {
      const old = [...nodes.values()].filter((n) => n.used < frame && !n.asked && !shown.has(n))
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
    },
  }
}
