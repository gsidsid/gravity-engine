import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import type { Drawn, Footings } from './footings'
import { fall } from './curve'
import { cell, corners, quads, tileIndices, top, type TileData, type TileKey } from './tile'

/** Tiles kept on the graphics card, about 45 MB. */
const keep = 420
/** The shader lowers far ground. A box must hold it wherever the ship is. */
const deepest = fall(75_000)
/** Requests on their way at any moment. */
const flying = 4

type Node = TileKey & {
  name: string
  size: number
  low: number
  high: number
  mesh?: Mesh
  /** Heights at the vertices, row by row. */
  heights?: Float32Array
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
  ledger?: Footings,
) {
  const engine = scene.getEngine()
  const index = engine.createIndexBuffer(tileIndices())
  const nodes = new Map<string, Node>()
  let frame = 0,
    waiting = 0,
    detail = 1.9,
    shown = new Set<Node>(),
    stale = true
  const last = new Vector3(Infinity, 0, 0)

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

  /** Gives the contact heights when a tile of the finest level comes in. */
  function receive(key: TileKey, d: TileData): ((x: number, z: number) => number) | undefined {
    waiting--
    stale = true
    const n = nodes.get(nameOf(key.level, key.x, key.z))
    if (!n) return
    n.low = d.low
    n.high = d.high
    const mesh = new Mesh('Ground ' + n.name, scene)
    mesh.parent = root
    mesh.isPickable = false
    mesh.material = material
    const shape = new Geometry('Ground ' + n.name, scene)
    const bytes = (data: Uint8Array | Int8Array, kind: string, type: number) =>
      shape.setVerticesBuffer(
        new VertexBuffer(engine, new Buffer(engine, data, false, 4, false, false, true), kind, {
          size: 4,
          type,
          normalized: true,
          useBytes: true,
          stride: 4,
        } as never),
        corners,
      )
    shape.setVerticesBuffer(new VertexBuffer(engine, d.position, 'position', { updatable: false }), corners)
    shape.setVerticesBuffer(new VertexBuffer(engine, exposure(d.position), 'uv', { updatable: false }), corners)
    bytes(d.normal, 'normal', VertexBuffer.BYTE)
    bytes(d.climate, 'climate', VertexBuffer.UNSIGNED_BYTE)
    bytes(d.pasture, 'pasture', VertexBuffer.UNSIGNED_BYTE)
    bytes(d.arid, 'arid', VertexBuffer.UNSIGNED_BYTE)
    index.references++
    shape.setIndexBuffer(index, corners, 6 * (quads * quads + 4 * quads), false)
    shape.applyToMesh(mesh)
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(n.x * n.size, d.low - deepest, n.z * n.size),
        new Vector3((n.x + 1) * n.size, d.high, (n.z + 1) * n.size),
      ),
    )
    mesh.setEnabled(false)
    n.mesh = mesh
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
  function want(n: Node, eye: Vector3) {
    if (!n.asked) wanted.push({ n, rank: distance(n, eye) / n.size })
  }
  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[]): boolean {
    if (n.level > 0 && distance(n, eye) < detail * n.size) {
      const at = out.length
      let whole = true
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        if (!child.mesh) want(child, eye)
        whole = visit(child, eye, out) && whole
      }
      if (whole) return true
      // Until all four quarters are here the coarse tile stays.
      out.length = at
    }
    if (!n.mesh) {
      want(n, eye)
      return false
    }
    out.push(n)
    return true
  }

  /** `eye` in site metres. */
  function update(eye: Vector3) {
    if (!stale && !waiting && Vector3.DistanceSquared(eye, last) < 9) return
    last.copyFrom(eye)
    frame++
    wanted.length = 0
    const out: Node[] = []
    for (let z = -1; z < 1; z++) for (let x = -1; x < 1; x++) visit(node(top, x, z), eye, out)
    const next = new Set(out)
    for (const n of shown) if (!next.has(n)) n.mesh?.setEnabled(false)
    for (const n of next) if (!shown.has(n)) n.mesh?.setEnabled(true)
    if (next.size !== shown.size || out.some((n) => !shown.has(n))) ledger?.show(out as Drawn[])
    shown = next
    // Coarse tiles first, so that the view is whole early.
    wanted.sort((a, b) => b.n.level - a.n.level || a.rank - b.rank)
    for (const { n } of wanted) {
      if (waiting >= flying) break
      n.asked = true
      waiting++
      ask({ level: n.level, x: n.x, z: n.z })
    }
    stale = wanted.length > 0
    if (nodes.size > keep) {
      const old = [...nodes.values()].filter((n) => n.used < frame && n.mesh && !shown.has(n))
      old.sort((a, b) => a.used - b.used)
      for (const n of old.slice(0, nodes.size - keep)) drop(n)
    }
  }

  function within(n: Node, h: Float32Array, x: number, z: number) {
    const u = x / cell,
      v = z / cell,
      i = Math.floor(u),
      j = Math.floor(v)
    const k = i - n.x * quads + (j - n.z * quads) * (quads + 1)
    const a = u - i,
      b = v - j
    return a + b <= 1
      ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + quads + 1] * b
      : h[k + quads + 2] * (a + b - 1) + h[k + 1] * (1 - b) + h[k + quads + 1] * (1 - a)
  }
  /** Contact height from the finest tiles, or nothing where none is loaded. */
  function height(x: number, z: number) {
    const size = quads * cell
    const n = nodes.get(nameOf(0, Math.floor(x / size), Math.floor(z / size)))
    if (!n?.heights) return
    return within(n, n.heights, x, z)
  }
  /** Every tile of the finest level that is loaded, with its contact heights. */
  function finest(visit: (key: TileKey, height: (x: number, z: number) => number) => void) {
    for (const n of nodes.values()) {
      const h = n.level === 0 && n.heights
      if (h) visit(n, (x, z) => within(n, h, x, z))
    }
  }
  return {
    finest,
    update,
    receive,
    height,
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
