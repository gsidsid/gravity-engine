import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { departureFamilies, firstView, skyline } from './departure.ts'
import { packedFields } from './tileFields.ts'
import { GridTile, TileStream } from './tileStream.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import { GroundBounds, surveyBounds } from './bounds.ts'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import { provisionalTile, surveyPreview, type Survey, type SurveyGrid } from './preview'
import { approach, priority } from './prediction'
import { nearby, supported } from './nearby'
import { anticipate, type LensPath } from './lensPath.ts'
import { splitReach, surveyCone } from './surveyCone.ts'
import { flightArc } from './route'
import { delayedFamily, flightPressure, queueDelay } from './pressure.ts'
import { nextPreview } from './sweep'
import { project, transitions, writeHeights } from './morph'
import { excavate, type Cut } from '../berths/foundations'
import type { Drawn, Footings } from './footings'
import type { Sounding } from '../visibility/coast.ts'
import {
  cell,
  coarsened,
  coverage,
  midpointLoss,
  corners,
  detail,
  finest,
  quads,
  spacing,
  skirt,
  stepped,
  tileAddress,
  tileIndices,
  tileLattice,
  tilePositions,
  surveyLevel,
  touchesCoarser,
  type Covers,
  type Lookup,
  type TileData,
  type TileKey,
} from './tile'

// Babylon attempts to rebuild each geometry's buffers on context restore.
// All the regular geometries borrow this one buffer. Recreate it only once
// in the same handler as the shared index buffer.
class Lattice extends Buffer {
  override _rebuild() {}
  restore() { super._rebuild() }
}

/** Twelve packed channels including the four fade channels. Clipped
 * grids have their own positions and indices. */
const positionBytes = 3 * 4,
  budget = 160 * 1024 * 1024,
  reserve = 128
/** Jobs on their way at any moment, and starts across one render interval. */
const flying = 8,
  batch = 16
// Twenty sibling groups cost 19.2 MiB of the same 160 MiB allowance.
const closeFamilies = 20
// At very high time acceleration, wall time alone would keep an entire
// flight's discarded detail in the atlas. Finish a retreat over at most
// 2.4 km of travel, still limiting the change in any one render step.
const traversal = 3000
/** Seconds in which new ground goes over from the coarser tile that it replaces. */
const settle = 0.7
type Corner = { frame: number; now: number; aim: number }
type Address = ReturnType<typeof tileAddress>
function weight({ now }: Corner) {
  return now * now * (3 - 2 * now)
}

type Node = TileKey & {
  name: string
  provisional?: boolean
  size: number
  low: number
  high: number
  mesh?: Mesh
  bytes?: number
  border?: [Corner, Corner, Corner, Corner]
  retiring?: boolean
  /** Heights at the vertices, row by row. */
  heights?: Float32Array
  drawn?: Drawn
  position?: Float32Array
  shownLow?: number
  shownHigh?: number
  /** Maximum measured height lost on the next coarser grid. */
  error?: number
  /** For the four finer tiles, which fade into it. */
  covers?: Covers
  /** Waits for the coarser tile that this one fades into. */
  join?: (parent: Covers) => void
  asked: boolean
  ahead?: boolean
  visited?: number
  used: number
}

/** Ground in square tiles around the camera. With a measured lens the two
 * closest levels also sample the relief used by landing gear. */
export function createTiles(
  scene: Scene,
  root: TransformNode,
  material: Material,
  exposure: (x: Float32Array) => Float32Array,
  ask: (key: TileKey) => void,
  dug: Cut[] = [],
  ledger?: Footings,
  survey?: Survey & {port?: boolean},
  geometry?: SurveyGrid,
  lens?: () => number,
) {
  const top = surveyLevel(survey?.port)
  const engine = scene.getEngine()
  const indices = tileIndices()
  const grid = ledger?.texture ? new Lattice(engine, tileLattice(), false, 3) : undefined
  const stream = material.metadata?.tileStream ? new TileStream(engine as WebGPUEngine) : undefined
  // Unusual surveys without an aligned axis retain explicit coordinates.
  const surfaceBytes = 12 * 4 + (ledger?.axis ? 0 : 2 * 4)
  const tileBytes = (surfaceBytes + (grid ? 0 : positionBytes)) * corners
  let gpuBytes = indices.byteLength + (grid ? corners * positionBytes : 0) + (stream?.byteLength ?? 0), resident = 0
  let index = engine.createIndexBuffer(indices)
  const nodes = new Map<Address, Node>()
  const morph = transitions<Node>(top, ledger?.animated ? n => !n.position && !!n.drawn?.source : undefined)
  // The slot token changes on release and on context restoration.
  let sounded: WeakMap<NonNullable<Drawn['source']>, Sounding> | undefined
  let preview = survey && surveyPreview<Node>(survey)
  let frame = 0,
    waiting = 0,
    prefetch = 0,
    covered = false,
    focused = false,
    disposed = false,
    shown = new Set<Node>(),
    stale = true
  const last = new Vector3(Infinity, 0, 0), previousEye = new Vector3(Infinity,0,0)
  const course = new Vector3(),
    zero = new Vector3()
  const forward = Vector3.Forward(scene.useRightHandedSystem)
  const direction = new Vector3(),
    lastGaze = new Vector3()
  // How much of the coarser tile each corner in view still shows, and where that
  // is to end. Tiles that share a corner share its value, so no border shows.
  const eases = new Map<Address, Corner>()
  let easing = false,
    clock = 0
  function ease(eye: Vector3) {
    const travel = Number.isFinite(previousEye.x) ? Vector3.Distance(eye, previousEye) : 0
    previousEye.copyFrom(eye)
    // More than one batch beyond the live target is a long trail of
    // retiring meshes. Halve its distance before memory pressure can
    // block an approaching family. Every shared edge keeps one clock.
    const trail = four + two > 4 * closeFamilies + batch ? traversal / 2 : traversal
    const t = performance.now(),
      seconds = Math.max(0, (t - clock) / 1000),
      distanceStep = travel / trail,
      step = Math.min(0.1, Math.max(seconds, distanceStep)) / settle
    clock = t
    morph.advance(seconds, preview ? -root.position.x : undefined, -root.position.z, distanceStep)
    if (!easing) return
    easing = false
    for (const c of eases.values()) {
      if (c.now === c.aim) continue
      c.now = c.now < c.aim ? Math.min(c.aim, c.now + step) : Math.max(c.aim, c.now - step)
      easing ||= c.now !== c.aim
    }
  }
  // Share the actual old and target charts used by the height transitions.
  // Each new corner starts on the drawn cover. Existing ones keep their
  // current weight, even across an interrupted zoom or a retiring family.
  function border(before: Set<Node>, target: Lookup, old?: Lookup) {
    function corner(level: number, i: number, j: number, c?: Corner) {
      const key = tileAddress(level, i, j)
      c ??= eases.get(key)
      if (c?.frame === frame) return c
      const size = 2 ** level, x = i * size, z = j * size
      const aim = touchesCoarser(target, level, x, z) ? 1 : 0
      if (!c) {
        const now = old ? Number(touchesCoarser(old, level, x, z)) : aim
        eases.set(key, c = { frame, now, aim })
      } else {
        c.frame = frame
        c.aim = aim
        if (!old) c.now = aim
      }
      return c
    }
    for (const n of before) if (!shown.has(n)) n.border = undefined
    for (const n of shown) {
      const { level, x, z, border } = n
      if (!border) {
        n.border = [corner(level, x, z), corner(level, x + 1, z),
          corner(level, x, z + 1), corner(level, x + 1, z + 1)]
      } else for (let k = 0; k < 4; k++) {
        if (border[k].frame !== frame) corner(level, x + (k & 1), z + (k >> 1), border[k])
      }
    }
    for (const [key, c] of eases) if (c.frame !== frame) eases.delete(key)
    easing = !!old
  }
  const byMesh = new Map<unknown, Node>()
  const bind = (selected: Material) => (mesh: unknown) => {
    const n = byMesh.get(mesh)
    const effect = selected.getEffect()
    if (!effect) return
    stream?.bind()
    const source = n && !n.position ? n.drawn?.source : undefined
    effect.setFloat2?.('surfaceAt', source?.[0] ?? -1, source?.[1] ?? -1)
    if (!n?.border) return void effect.setFloat4('eased', 0, 0, 0, 0)
    const [a, b, c, d] = n.border
    effect.setFloat3('tileAt', n.x * n.size, n.z * n.size, n.size)
    effect.setFloat4('eased', weight(a), weight(b), weight(c), weight(d))
  }
  let bound = material.onBindObservable.add(bind(material))
  const nameOf = (level: number, x: number, z: number) => `${level}:${x}:${z}`
  function node(level: number, x: number, z: number, parent?: Node) {
    const key = tileAddress(level, x, z)
    let n = nodes.get(key)
    if (!n) {
      n = {
        level,
        x,
        z,
        name: nameOf(level, x, z),
        size: quads * cell * 2 ** level,
        low: parent?.low ?? 0,
        high: parent?.high ?? 3000,
        asked: false,
        used: frame,
      }
      nodes.set(key, n)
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
          position: { data: tilePositions(n, d), width: 3 },
          normal: four(d.normal),
          climate: four(d.climate),
          pasture: four(d.pasture),
          arid: four(d.arid),
          earth: four(d.earth),
          state: four(d.state),
          shape: four(d.shape),
          burnt: four(d.burnt),
        },
        indices,
      },
      near,
    )
  }

  /** Gives the contact heights when a tile of the finest level comes in. */
  function receive(key: TileKey, d: TileData): ((x: number, z: number) => number) | undefined {
    const n = lookup(key.level, key.x, key.z)
    if (!n?.asked || n.mesh) return
    n.asked = false
    waiting--
    if (n.ahead) {
      n.ahead = false
      prefetch--
    }
    stale = true
    // Brief pull-ups can push the nearest grid outside the refinement
    // radius for one frame. A reply still on the flight line is useful.
    const family = n.used < frame && horizon > 1 && n.level < 0
      ? lookup(n.level + 1, n.x >> 1, n.z >> 1) : undefined
    if (n.used < frame && !(family && crossing(family, 0, 2) <= -.2)) {
      // The camera has left this ground. The CPU cache can retain the
      // result, but there is no reason to allocate GPU buffers now.
      nodes.delete(tileAddress(n.level, n.x, n.z))
      dispatch()
      return
    }
    install(n, d)
    dispatch()
    const heights = n.heights
    if (n.level === 0 && heights) return (x: number, z: number) => within(n, heights, x, z)
  }

  // A return to the last landing spot crosses a 2 m family in 120 ms
  // at full speed. Evict its last four contact families after other idle
  // meshes. They get no extra slots and still yield to active coverage.
  let restX = Infinity, restZ = Infinity
  function atRest(n: Node) {
    return n.level === -2 && Math.abs(n.x + .5 - restX) < 2 && Math.abs(n.z + .5 - restZ) < 2
  }
  const oldest = (a: Node, b: Node) => Number(atRest(a)) - Number(atRest(b)) || a.used - b.used

  function install(n: Node, d: TileData) {
    n.low = d.low
    n.high = d.high
    const hole = open(n, d)
    const count = hole?.columns.position ? hole.columns.position.length / 3 : corners
    const cost = hole
      ? hole.indices.length ? count * (surfaceBytes + positionBytes) + hole.indices.byteLength : 0
      : tileBytes
    // Responses can arrive between frames. Reserve their actual cost
    // (including clipped triangles) before allocating any graphics buffers.
    if (gpuBytes + cost > budget) {
      const spare = [...nodes.values()].filter(old => old.mesh && old.visited !== frame && !shown.has(old))
      spare.sort(oldest)
      for (const old of spare) {
        drop(old)
        if (gpuBytes + cost <= budget) break
      }
      if (gpuBytes + cost > budget) {
        // The packet remains in the CPU cache. Keep the live cover and
        // retry once a retreat has completed.
        return
      }
    }
    const mesh = stream && grid && !hole ? new GridTile('Ground ' + n.name, scene) : new Mesh('Ground ' + n.name, scene)
    if (stream && mesh instanceof GridTile) {
      mesh.stream = stream
      mesh.write = (data, at) => {
        const source = n.drawn?.source
        if (!source || !n.border) return false
        data[at] = n.x * n.size
        data[at + 1] = n.z * n.size
        data[at + 2] = n.size
        data[at + 4] = source[0]
        data[at + 5] = source[1]
        for (let i = 0; i < 4; i++) data[at + 8 + i] = weight(n.border[i])
        return true
      }
    }
    mesh.parent = root
    mesh.isPickable = false
    mesh.material = material
    const shape = new Geometry('Ground ' + n.name, scene)
    const bounds = surveyBounds(shape, new GroundBounds(mesh, n, d.low, d.high))
    const cut = <T extends Uint8Array | Int8Array>(kind: string, data: T): T => {
      const column = hole?.columns[kind]
      if (!column) return data
      // excavate() preserves the source grid verbatim and appends its
      // intersections. Copy the packed prefix in bulk. Only the new
      // fractional values need to be rounded back into signed/unsigned bytes.
      const Column = data.constructor as { new (length: number): T }
      const bytes = new Column(column.length)
      bytes.set(data)
      for (let i = data.length; i < column.length; i++) bytes[i] = Math.round(column[i])
      return bytes
    }
    const position = hole?.columns.position ?? d.position
    // A material field occupies four bytes per vertex. Each uses
    // its original signedness and normalization. One wrapper owns
    // each group and the remaining vertex attributes borrow it. All
    // the parent fields are replaced together, independently of the
    // eight permanent channels and the per-survey UV coordinates.
    function fields(columns: Record<string, Uint8Array | Int8Array>) {
      const values = Object.values(columns)
      const bytes = packedFields(values, count)
      const stride = 4 * values.length
      const stream = new Buffer(engine, bytes, false, stride, false, false, true)
      Object.keys(columns).forEach((kind, i) => {
        shape.setVerticesBuffer(
          new VertexBuffer(engine, stream, kind, {
            size: 4, type: values[i] instanceof Int8Array ? VertexBuffer.BYTE : VertexBuffer.UNSIGNED_BYTE,
            normalized: true, useBytes: true, offset: 4 * i, stride,
            takeBufferOwnership: i === 0,
          }),
          count,
        )
      })
    }
    // A successor chart may reuse the exact same worker packet. The
    // renderer alone owns the mutable copy used for geometry transitions.
    // An ordinary grid renders straight from the shared height texture.
    // A cut through a foundation has extra, non-lattice vertices.
    if (!hole && grid) {
      // This view does not own the buffer. Evicting a tile must not free it.
      shape.setVerticesBuffer(new VertexBuffer(engine, grid, 'position', { size: 3 }), count)
    } else {
      n.position = position?.slice() ?? tilePositions(n, d)
      shape.setVerticesBuffer(new VertexBuffer(engine, n.position, 'position', { updatable: true }), count)
    }
    if (!ledger?.axis) shape.setVerticesBuffer(
      new VertexBuffer(engine, exposure(position ?? n.position ?? tilePositions(n, d)), 'uv', { updatable: false }),
      count,
    )
    const own = {
      normal: cut('normal', d.normal),
      climate: cut('climate', d.climate),
      pasture: cut('pasture', d.pasture),
      arid: cut('arid', d.arid),
      earth: cut('earth', d.earth),
      state: cut('state', d.state),
      shape: cut('shape', d.shape),
      burnt: cut('burnt', d.burnt),
    }
    fields(own)
    const fade = (parent?: Covers) => {
      const far = coarsened(n, own, parent)
      fields(far)
    }
    // Excavated vertices use the interpolated attributes above.
    const coarse = hole || n.provisional ? undefined : lookup(n.level + 1, n.x >> 1, n.z >> 1)?.covers
    fade(coarse)
    // Several threads make the tiles, so a fine one can come before the coarse one.
    if (!coarse && !hole && !n.provisional && n.level < top)
      n.join = (parent) => {
        fade(parent)
        n.join = undefined
      }
    if (n.level > (lens ? finest : 0) && !n.provisional) {
      const { normal, pasture, arid, climate, state } = d
      n.covers = { normal, pasture, arid, climate, state }
      for (let k = 0; k < 4; k++)
        lookup(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1))?.join?.(n.covers)
    }
    if (hole) shape.setIndices(hole.indices, count)
    else {
      index.references++
      shape.setIndexBuffer(index, corners, 6 * (quads * quads + 4 * quads), false)
    }
    // A tile that lies wholly inside the works has nothing left to draw.
    if (!hole || hole.indices.length) shape.applyToMesh(mesh)
    else shape.dispose()
    mesh.setBoundingInfo(bounds)
    mesh.setEnabled(false)
    n.mesh = mesh
    byMesh.set(mesh, n)
    n.bytes = cost
    gpuBytes += n.bytes
    if (!n.provisional) resident++
    const heights = (n.heights = d.heights ?? new Float32Array((quads + 1) ** 2))
    if (d.position) for (let k = 0; k < heights.length; k++) heights[k] = d.position[3 * k + 1]
    let live = heights
    n.drawn = {
      level: n.level, x: n.x, z: n.z, shape: d.shape, climate: d.climate,
      get heights() { return this.spring?.read() ?? live },
      set heights(value) { live = value },
    }
    // Keep the original pointer and the actual drawing separate. A
    // transition or a restitched edge may be sampling other heights.
    if (!hole && !n.provisional && ledger) {
      const two = n.error = d.loss?.two ?? residual(n)
      const four = d.loss?.four ?? two + midpointLoss(heights, 2)
      mesh.metadata = { ...mesh.metadata, relief: {
        heights, drawn: n.drawn, two, four, eight: d.loss?.eight ?? four + midpointLoss(heights, 4),
      } }
    }
  }

  function drop(n: Node) {
    gpuBytes -= n.bytes ?? 0
    if (n.mesh && !n.provisional) resident--
    byMesh.delete(n.mesh)
    n.mesh?.dispose()
    if (n.drawn) ledger?.release(n.drawn)
    if (n.provisional) provisional.delete(n.name)
    else nodes.delete(tileAddress(n.level, n.x, n.z))
  }

  // At a low launch the first complete cover can still be 256–512 m
  // between knots, even though the survey already resolves the ridge.
  // Split just the visible family once, fixed to this chart. These leaves
  // have their own lifetime and can never satisfy a real packet request.
  const provisional = new Map<string, Node>()
  const substitute = new Map<string, Node[]>()
  const first = 2 // 32 m. At most 13 leaves per provisional branch.
  function seed(under: Node, x: number, z: number, data: Survey, field: SurveyGrid) {
    if (under.level <= first || !under.heights || gpuBytes + tileBytes * (3 * (under.level - first) + 1) > budget)
      return
    const spacing = cell << under.level, heights = under.heights
    const divide = (parent: TileKey): Node[] => {
      const level = parent.level - 1, size = quads * (cell << level)
      const leaves: Node[] = []
      for (let k = 0; k < 4; k++) {
        const i = 2 * parent.x + (k & 1), j = 2 * parent.z + (k >> 1)
        if (level > first && Math.floor(x / size) === i && Math.floor(z / size) === j) {
          leaves.push(...divide({ level, x: i, z: j }))
          continue
        }
        const name = nameOf(level, i, j)
        const tile: Node = {
          level, x: i, z: j, name, size, provisional: true, low: 0, high: 0, asked: false, used: frame,
        }
        const coarse = project(tile, under, heights)
        install(tile, provisionalTile(tile, data, field, coarse, spacing))
        provisional.set(name, tile)
        leaves.push(tile)
      }
      substitute.set(nameOf(parent.level, parent.x, parent.z), leaves)
      return leaves
    }
    divide(under)
  }

  type Request = { n: Node; rank: number }
  const wanted: Request[] = []
  // A tile can belong to the current eye, a projected zoom and a turn.
  // Give it the earliest deadline, with at most one unsent queue entry.
  const pending = new Map<Node, Request>()
  function enqueue(n: Node, rank: number) {
    if (n.mesh || n.asked) return
    const queued = pending.get(n)
    if (queued) queued.rank = Math.min(queued.rank, rank)
    else {
      const job = { n, rank }
      pending.set(n, job)
      wanted.push(job)
    }
  }
  const approaching: Node[] = []
  const plan: (Request & { priority: number })[] = []
  const later: Node[] = []
  const order = (a: Request, b: Request) => a.rank - b.rank || b.n.level - a.n.level
  let priorityCount = 0,
    issued = 0,
    demand = 0,
    active = 0,
    predict: ReturnType<typeof approach>
  let arriving = false, touch = 0, follow = 0
  let opening = true, sprint = false, previewedAhead = false
  let poised = false, departure = 0, approachView = false
  const openingRank = -.146
  let handover = false
  let departureMissing=0
  let runway:ReturnType<typeof departureFamilies> | undefined
  const ringRank = (distance: number) => -.32 + .05 * distance

  // While the single launch panel is opaque, reserve flight slots
  // for entire departure families. They are ordinary resident tiles,
  // so playback needs neither a cache copy nor an extra GPU upload.
  function prime(eye:Vector3,gaze:Vector3,clearance:number,fine:number,preparing:boolean) {
    // The panel can clear one frame before the first velocity sample.
    // Preserve the spare slots for that frame, even after dropping the
    // launch plan. A parked view resumes ordinary dispatch on the next update.
    handover = !preparing && !!runway?.length && !departureMissing
    departureMissing=0
    // Start port work as soon as the chart covers the eye. Wilderness
    // samples need the actual ground under the lens before choosing the
    // visible near band. Never hold a moving chart for a new departure.
    if(!preparing || !survey || !covered ||
        (survey.port ? !stationary : !lensReady || Math.hypot(course.x,course.z) >= cell*quads/2)) {
      runway=undefined
      return
    }
    if (!runway) {
      const stopped = !horizon && course.y === 0
      runway = survey.port
        ? departureFamilies(eye,gaze,clearance,fine)
        : firstView(eye,gaze,clearance,fine,ground,!horizon && course.y < 0,stopped)
      if (!survey.port) skyline(runway, eye, gaze, clearance, fine, !horizon && course.y < 0, stopped, course)
      // The low lateral forecasts reach beyond the current 4 m disk.
      // Complete their parent chain under the same reserve so a worker
      // pause cannot leave a resident 2 m family hidden by an 8 m mesh.
      if (!survey.port && (approachView || stopped) && clearance < fine / 8) for (const n of runway) {
        if (n.level >= 0) continue
        const x = n.x >> 1, z = n.z >> 1
        if (!runway.some(p => p.level === 0 && p.x === x && p.z === z))
          runway.push({level: 0, x, z, rank: 0})
      }
    }
    // Leave room for a bank across the course. Cover one family width
    // around a high eye, or half the diagonal at landing height where
    // 4 m siblings also need slots. Keep the rest of the ring for later.
    const flank = ringRank(clearance > fine ? 1 : Math.SQRT1_2)
    let extra=0
    for(const p of runway) {
      if(extra+4>reserve)break
      const parent=lookup(p.level,p.x,p.z)
      // Leave the near contact ring (-.149 to -.147) ahead of the
      // projected view if the pilot can still bank in any direction.
      const rank = !survey.port && poised && horizon ? openingRank : Math.min(flank,-.345+.000011*Math.max(0,p.rank))
      for(let k=0;k<4;k++){
        const n=node(p.level-1,2*p.x+(k&1),2*p.z+(k>>1),parent)
        if(n.visited!==frame) {
          n.visited=frame
          extra++
          active++
        }
        // Readiness counts complete mesh families, never jobs dispatched.
        // A partial family cannot replace its parent when the ship moves.
        if(!n.mesh) {
          departureMissing++
          enqueue(n, rank)
        }
      }
    }
    // While other launch stages finish, keep the two spare workers busy.
    // These requests never delay handover or enlarge the gate.
    if (!survey.port && !horizon && course.y <= 0 && !departureMissing && runway.length) {
      const length = Math.hypot(gaze.x, gaze.z)
      if (length < .05) return
      if (!course.y) {
        // At rest, fill the gap between the two rear diagonal forecasts
        // and the flanks of the launch view. Keep siblings together.
        if (clearance < fine / 8) for (const side of [-1, 1]) {
          const span = side * 2 * fine / length
          const x = Math.floor((eye.x + span * gaze.z) / (cell * quads))
          const z = Math.floor((eye.z - span * gaze.x) / (cell * quads))
          if (supported(0, x, z, false)) requestFamily(node(0, x, z), -.6)
        }
        return
      }
      // After a long first frame a fast craft can already be crossing
      // the sixth 4 m family. Follow its 16 m support as well.
      for (const level of [0, 2]) {
        const advance = (level ? 2.5 : 5.5) / (length * Math.hypot(1, .46))
        const size = cell * quads << level
        for (const turn of [.46, -.46]) {
          const x = Math.floor(eye.x / size + advance * (gaze.x + turn * gaze.z))
          const z = Math.floor(eye.z / size + advance * (gaze.z - turn * gaze.x))
          if (supported(level, x, z, false))
            requestFamily(node(level, x, z), -.6 + level * .01)
        }
      }
    }
  }

  // Refill between frames. Bound even a chain of immediate cache hits so
  // the next render can replace the unsent queue after a turn or a jump.
  function dispatch(slow = false) {
    while (waiting < flying && issued < 2 * batch) {
      const next = wanted[0]
      // The panel may have cleared between two replies. The next pose
      // supplies the pilot's real heading. Don't refill its slots from
      // the now obsolete opening view before that first update.
      if ((poised || !horizon) && stale && !survey?.port && runway?.length && !departureMissing &&
          engine.getRenderingCanvas()?.dataset?.launch !== 'preparing') return
      // Leave four slots open for the first measured bearing. Limit
      // speculative 2/4 m work first. Once the lens is ready, also limit
      // distant work on a slow queue. A parked crew that can deliver a
      // full family per update can still build the whole background.
      const idle = lensReady && !survey?.port && horizon === 1 ? 3 : flying - 4
      if (!survey?.port && !horizon && (handover || runway?.length && !departureMissing) && waiting >= 2) return
      // The last visible siblings are already in flight. Leave the
      // spare workers available for the first live turn.
      if (poised && !survey?.port && runway?.length && departureMissing && (!next || next.rank > openingRank)) return
      if (poised && waiting >= idle && (!next || next.rank > -.15)) {
        if (stale && lensReady) return
        if (!survey?.port && next && (next.n.level < 0 || lensReady && (horizon === 1 || slow))) return
      }
      // A late frame can exhaust a full batch while the workers are
      // still receiving results. Allow one more only on the swept path
      // of a low pass. A burst of cache hits stays at the ordinary cap.
      if (issued >= batch && (!closeHorizon || !next || next.rank > .21 ||
          performance.now() - clock < 80)) return
      // Keep one slot looking ahead while only distant scenery is missing.
      // Idle workers may take a whole family, leaving room for a reversal.
      // A high-speed descent can cross a whole family while its distant
      // support ring loads. Only a steep approach borrows extra slots.
      // Keep two free for direct requests from the ship and the eye.
      // Once the lens is ready, the departure ring and projected path
      // can fill idle slots before less urgent work around the flanks.
      const direct = lensReady && priorityCount && prefetch < (resolution || touch ? flying - 2 : 4) && (
        departure && (!next || next.rank > -.24) || horizon > 1 && (!next || next.rank > -.28)
      )
      const descent = priorityCount > 0 && prefetch < (touch ? flying - 2 : 4) &&
        (!next || next.rank > (arriving ? -0.5 : -0.15))
      const ahead = later.length && (direct || descent || (next ? !prefetch && focused && next.rank > 1 : prefetch < 4))
      if (ahead && priorityCount) priorityCount--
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
    if (!n.mesh || n.level <= 0) return
    if (departure && n.level <= 3 && last.y - n.high <= n.size * detail) {
      const rank = departureRank(n)
      if (Number.isFinite(rank)) {
        plan.push({ n, rank, priority: 7 })
        return
      }
    }
    if (!predict) return
    const at = predict(n, n.size * splitReach(n, last, lastGaze, cone, resolution))
    if (!Number.isFinite(at)) return
    // An approaching flank enters the visible band before the flight
    // line intersects it. Put the next second of visible splits ahead
    // of filler while leaving the direct and landing chains first.
    if (!parentTime && horizon === 1 && at <= horizon && !approachView && !stationary &&
        survey && !survey.port && resolution && n.level <= 3 && inView(n, .73, .69) &&
        crossing(n, Math.min(128, .125 * n.size), 2) > -.2)
      requestFamily(n, -.12 + .02 * at + .001 * n.level)
    if (horizon > 1) {
      const direct = crossing(n, 0)
      if (direct <= -.2) {
        plan.push({ n, rank: direct, priority: 7 })
        return
      }
    }
    const rank = Math.max(at, parentTime)
    // Reserve siblings needed for the actual descent before a wide ring
    // around it. Include the neighbours required by stepped() to draw the
    // family when the eye crosses the refinement threshold, plus one
    // finest cell of tiles to either side for levelling off into flight.
    const x = last.x + rank * course.x, z = last.z + rank * course.z
    const pad = n.size - quads * cell
    const intercept = course.y < -1 && x >= n.x * n.size - pad && z >= n.z * n.size - pad &&
      x < (n.x + 1) * n.size + pad && z < (n.z + 1) * n.size + pad
    // A wide support ring can consume every slot before a single finest
    // family reaches the landing site. Order direct siblings first, then
    // the two family widths a fast craft crosses when levelling off.
    let priority = Number(intercept)
    if (touch > 0) {
      const near = (seconds: number, extra: number) => {
        const dx = last.x + seconds * course.x - n.x * n.size
        const dz = last.z + seconds * course.z - n.z * n.size
        return dx >= -extra && dz >= -extra && dx < n.size + extra && dz < n.size + extra
      }
      const room = cell * quads
      // A steep re-entry can cross a chart axis before touchdown. Give
      // the families under the camera at each refinement boundary the
      // same priority as the destination, ordered by time of arrival.
      if (near(rank, 0) || near(touch, 0)) priority = 5
      else if (near(touch + follow, room)) priority = 4
      else if (near(touch, room)) priority = 3
      else if (near(touch + 2 * follow, room)) priority = 2
    }
    plan.push({ n, rank, priority })
    for (let k = 0; k < 4; k++) {
      const child = lookup(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1))
      if (child?.mesh) foresee(child, rank)
    }
  }

  // With no horizontal motion yet, prepare the nearest families in any
  // direction before distant scenery. The tilt of a downward-looking
  // camera gives its forward side a limited preference, never a veto.
  function departureRank(n: Node) {
    const gap = (v: number, i: number) => Math.max(i * n.size - v, v - (i + 1) * n.size, 0)
    const x = (n.x + .5) * n.size - last.x, z = (n.z + .5) * n.size - last.z
    const along = (x * lastGaze.x + z * lastGaze.z) / Math.max(1, Math.hypot(x, z))
    const d = Math.hypot(gap(last.x, n.x), gap(last.z, n.z)) / Math.min(departure, n.size)
    const rank = d * (1 - Math.max(-.35, Math.min(.35, 2 * along)))
    return rank < 2 ? ringRank(rank) : Infinity
  }

  // The parent triangle drops the middle knot of each edge and diagonal.
  // Measure the actual relief that would disappear, once per worker grid.
  function residual(n: Node) {
    if (n.error !== undefined) return n.error
    return n.error = midpointLoss(n.heights!)
  }

  // A forecast only needs an estimate of the apparent size. Reuse the
  // measured midpoint loss of a resident grid and give its nearer side
  // the benefit of the doubt. Never create a tile just to price it.
  function ridgePixels(level: number, x: number, z: number) {
    const n = lookup(level, x, z)
    if (!n?.heights || !resolution) return 0
    const distance = Math.hypot((x + .5) * n.size - last.x,
      .5 * (n.high + n.low) - last.y, (z + .5) * n.size - last.z)
    const range = Math.max(.25 * n.size, distance - .707 * n.size)
    return residual(n) / (resolution * range)
  }

  function inView(n: Node, cone: number, pad: number) {
    const x = (n.x + .5) * n.size - last.x, y = .5 * (n.low + n.high) - last.y,
      z = (n.z + .5) * n.size - last.z
    const ahead = x * lastGaze.x + y * lastGaze.y + z * lastGaze.z
    return ahead + pad * n.size >= cone * Math.hypot(x, y, z)
  }

  // A ridge or an excavated rim can still move by many pixels as the
  // camera crosses the ordinary split radius. Retain up to four already
  // drawn groups in front of the lens. Never start new work for a retreat.
  let retained = 0
  function keepRelief(n: Node, range: number) {
    if (!resolution || n.level > 2 || !n.mesh || range >= 1.4 * detail || retained >= 4 || shown.has(n))
      return false
    if (!inView(n, .75, .71)) return false
    let error = 0
    for (let k = 0; k < 4; k++) {
      const child = lookup(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1))
      if (!child?.heights || morph.shown.get(child)?.goal.tile !== child) return false
      error = Math.max(error, residual(child))
    }
    if (error < 2 * range * n.size * resolution) return false
    retained++
    return true
  }

  // In a fast climb the lens can see the next split over a ridge before
  // the aircraft's route intersects it. Reserve only a narrow strip at
  // the future sightline, with the direct contact corridor still first.
  function sightline(n: Node) {
    if (horizon <= 1 || survey?.port || !resolution || n.level < 2 || n.level > 4) return Infinity
    const reach = .85 * detail * n.size
    const x = last.x + 1.25 * course.x + lastGaze.x * reach - (n.x + .5) * n.size
    const z = last.z + 1.25 * course.z + lastGaze.z * reach - (n.z + .5) * n.size
    if (Math.max(Math.abs(x), Math.abs(z)) > .75 * n.size) return Infinity
    return -.25 + .015 * Math.hypot(x, z) / n.size
  }

  // Do not spend the altitude margin twice. A rising ridge or a banking
  // descent can cross a split while the linear intercept still misses it.
  // Ask for the direct siblings now and begin mixing a transition before
  // the eye reaches them. One narrow swept strip shares the normal slots.
  function leadFamily(n: Node, range: number) {
    if (!n.mesh || !resolution || !horizon || stationary || n.level > 4 ||
        range < detail || range > detail + 2 || n.level < 1) return false
    const span = 2
    const fall = Math.max(0, span * (-course.y + .5 * arc.drop * span))
    const edge = detail * n.size
    if (last.y - n.high > edge + fall + 64) return false
    const margin = Math.min(128, .125 * n.size)
    const start = Math.min(crossing(n, margin, span), sightline(n))
    if (start > -.2) return false
    const lead = settle * Math.max(0, -course.y + .5 * settle * arc.drop)
    if (start <= -.33 && range < 1.22 * detail && last.y - n.high < edge + lead)
      return true
    // Don't let a wide speculative plan or a full background queue
    // suppress this family. It is ready for, but still outside, the draw.
    requestFamily(n, Math.max(-.37, start))
    return false
  }

  function requestFamily(n: Node, rank: number) {
    for (let k=0; k<4; k++) {
      const child = node(n.level-1,2*n.x+(k&1),2*n.z+(k>>1),n)
      enqueue(child, rank)
    }
  }

  function lookup(level: number, x: number, z: number) {
    return nodes.get(tileAddress(level, x, z))
  }

  // Order complete sibling groups behind the flight corridor and the
  // centre sightline (rank -.15). The chase camera can be looking across
  // or even back along the course. Sweep its view over the next transition
  // so a visible mountainside does not wait behind distant unseen ground.
  function viewRank(n: Node, relative: number, reach: number) {
    // During a rapid climb the sides of the view cross several 16–64 m
    // bands before the next ordinary survey. Give those slopes a longer
    // sweep. Leave the more expensive fine groups to the flight corridor.
    const fast = horizon > 1
    // Build the visible shoulders in parallel with the contact grid
    // while the launch view is stationary. The direct chain still wins.
    if (approachView && !lensReady && n.level >= 0 && relative <= 1.2) {
      // At the corner of a coarse grid, an unseen diagonal can force
      // stepped() to withdraw visible siblings on both adjoining sides.
      if (n.level >= 4 && relative <= .18) return -.43
      // A near-hover can pivot in any direction. Keep the 4 m ring and
      // its immediate 8 m support ahead of invisible distant neighbours.
      const pivot = course.x * course.x + course.z * course.z < cell * cell
      if (pivot && (!n.level || n.level === 1 && relative <= .55) || inView(n, .82, .5)) return -.43
    }
    // Crossing a bank can repeatedly reorder a busy queue between
    // siblings. Completing the last one unlocks the whole 4 m or 8 m
    // surface. The first corner is submitted first within each family.
    if (fast && arc.sweep && !survey?.port && n.level === 1 && relative <= 1.15 && inView(n, .8, .33)) {
      // The bank can turn away midway through a visible 8 m family.
      // Once its second corner is on its way, finish alongside the
      // first .32–.5 s of flightPressure instead of stranding it.
      const second = lookup(0, 2 * n.x + 1, 2 * n.z)
      if (second?.mesh || second?.asked) return -1.64 + .03 * relative
    }
    if (lowPass && lensReady && n.level >= 0 && n.level <= 1 && relative <= 1.6 && inView(n, .62, 1)) {
      const first = lookup(n.level - 1, 2 * n.x, 2 * n.z)
      if (first?.mesh || first?.asked) return (n.level ? -.29 : -.28) + .016 * relative
      if (!n.level) {
        // A chase camera looking back across a bank can see the 4 m
        // hillside while the swept flight line runs away from it. Once
        // inside the split, give it the same turn as an open family.
        // Faster passes retain the original direct corridor priority.
        const across = relative <= 1 && course.x * lastGaze.x + course.z * lastGaze.z < 0 &&
          course.x * course.x + course.z * course.z <= (2 * quads * cell) ** 2
        return (across ? -.28 : -.18) + .015 * relative
      }
      if (relative < .92 && inView(n, .8, .45)) return -.21 + .015 * relative
    }
    // A visible ridge can block the finer grids already below it. At
    // a high hover, finish these families before guessing a departure.
    // Keep the 2/4 m departure reserves first on a low, fast takeoff.
    const hover = !horizon && departure && lensReady && metres >= cell && Math.abs(course.y) <= 1
    // The detached lens forecast starts at the 16 m family. Give the
    // visible 32 m support a turn before speculative side requests.
    const wide = detached && !opening && horizon === 1 && n.level === 3
    if (!survey?.port && n.level >= 2 && (hover || wide) && inView(n, .74, .71))
      return ringRank(.5 * relative)
    if (!resolution || horizon < 1 || relative > 1.5 ||
        (fast ? n.level < 2 || n.level > 4 : n.level > 3)) return Infinity
    // At rest the next bearing is unknown. Support turns on both sides
    // with 4 m meshes. Start with the nearest 2 m families in all
    // directions and the rest on the camera side of the ground.
    if (poised && focused && !survey?.port && n.level <= 0 && relative <= 1 &&
        (!n.level || relative < .35 || inView(n, 0, 0)))
      return -.149 + .002 * relative
    if (!lensReady || !inView(n, .73, fast ? 1 : .69)) return Infinity
    // Closest approach to the point just inside this level's split.
    // Measure the offset in tile widths so different levels can share
    // a queue. A tie favours the nearer, finer surface.
    const x = (n.x + .5) * n.size - last.x - .8 * reach * lastGaze.x
    const z = (n.z + .5) * n.size - last.z - .8 * reach * lastGaze.z
    const along = x * course.x + z * course.z
    const speed2 = course.x * course.x + course.z * course.z
    const time = Math.max(0, Math.min(fast ? 1 : .65, along / (1 + speed2)))
    const offset = Math.hypot(x - time * course.x, z - time * course.z) / n.size
    // The lens can look across the flight path. A 2 m family swept by
    // that sightline gets a turn before distant forecasts. Once started,
    // finish its four siblings together, behind the immediate eye and ship.
    if (nearLens && n.level === -1 && offset < Math.SQRT1_2) {
      const first = lookup(-2, 2 * n.x, 2 * n.z)
      return (first?.mesh || first?.asked ? -.28 : -.21) + .015 * relative
    }
    return -.149 + .014 * Math.min(offset, 1.6) + .012 * relative + (fast ? .005 : .001) * (n.level + 1)
  }
  let cone = -1
  function split(n: Node, range: number) {
    if (range >= detail) return false
    if (range <= .86 || cone < 0) return true
    if (Math.floor(-root.position.x / n.size) === n.x && Math.floor(-root.position.z / n.size) === n.z)
      return true
    // Each close family needs the diagonal shoulder of every ancestor.
    // A missing neighbour behind the eye can otherwise make stepped()
    // withdraw even the 2 m contact grid at rest. Sweep the shoulder
    // along the near trajectory, irrespective of the direction of view.
    if (crossing(n, n.size - quads * spacing(-1), Math.min(horizon, settle)) <= -.2) return true
    return range < splitReach(n, last, lastGaze, cone, resolution)
  }

  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[], rank = -1): boolean {
    active++
    n.visited = frame
    if (n.ahead) {
      n.ahead = false
      prefetch--
    }
    const range = distance(n, eye) / n.size
    // A missing sibling can hide a complete branch. Forecast the landing
    // mesh along the actual flight line even while its base is in transit.
    if (!n.level && closeHorizon && (horizon > 1 || closeHorizon >= 1) &&
        crossing(n, 0, Math.max(horizon, closeHorizon)) <= -.2) approaching.push(n)
    if (n.level > 0 && (split(n, range) || keepRelief(n, range) || leadFamily(n, range))) {
      const at = out.length
      // The child and all three siblings must arrive together. Keep the
      // coarser chain ahead of them and protect a ship behind the camera.
      const contains = (x: number, z: number) =>
        Math.floor(x / n.size) === n.x && Math.floor(z / n.size) === n.z
      // A high camera can otherwise rank a distant coarse family ahead
      // of the last contact siblings directly below it for many seconds.
      // Reserve the first places after the roots for both complete chains.
      // A fast opening can traverse the first family before its siblings
      // return. Order the family one transition ahead just before it.
      const lead = Math.min(horizon, settle)
      const early = opening && sprint && contains(eye.x + lead * course.x, eye.z + lead * course.z)
      const here = contains(eye.x, eye.z) || contains(-root.position.x, -root.position.z)
      const stand = departure && n.level <= 3 ? departureRank(n) : Infinity
      // At low altitude a fast turn can cross a coarse corner while the
      // 2 m cells are on their way. Include one 512 m strip of support
      // in the same forecast unless the relief one tile width away
      // falls below the lens threshold. Protect imminent crossings.
      const supportLead = lowPass && n.level <= 3 && closeHorizon > horizon &&
        queueTravel < cell * quads / 2 && (n.error === undefined || n.error >= n.size * resolution)
        ? Math.max(-.28, crossing(n, cell * quads, closeHorizon)) : Infinity
      const front = Math.min(viewRank(n, range / detail, detail * n.size), sightline(n), supportLead)
      // Include the 8 m parent for the full sweep of the finer contact
      // meshes. Otherwise they can arrive before it and remain hidden.
      let path = horizon
      if (n.level === 1 && closeHorizon > horizon) {
        if (lowPass) path = Math.max(1.4, closeHorizon)
        else if (!nearLens) path = 1.4
      }
      const group = early ? -0.51 : here ? -0.5 :
        Math.min(stand, front, crossing(n, support(n), path), Math.max(rank, priority(n, eye, range, lastGaze)))
      let whole = true
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        whole = visit(child, eye, out, group) && whole
      }
      if (whole) {
        // A complete set of children can arrive before the parent.
        // Ask for that parent on the way out, before a climb or a bank
        // needs it. Older versions only asked once the split had ended.
        if (!n.mesh && !n.asked && horizon && n.level < top && (
          here || range * n.size + 2 * Math.max(0, course.y) >= detail * n.size
        )) enqueue(n, here ? -.33 : Math.max(-.2, rank))
        return true
      }
      // Until all four quarters are here the coarse tile stays.
      out.length = at
    } else foresee(n)
    if (!n.mesh) {
      demand++
      enqueue(n, rank)
      // A retreat must never discard a complete finer grid just because
      // its replacement is still in flight. Otherwise one absent child
      // makes the whole neighbouring region jump back two levels.
      if (n.level > 0) {
        const at = out.length
        for (let k = 0; k < 4; k++) {
          const child = lookup(n.level-1, 2*n.x+(k&1), 2*n.z+(k>>1))
          if (!child?.mesh) {
            out.length = at
            return false
          }
          out.push(child)
        }
        for (let i = at; i < out.length; i++) {
          const child = out[i]
          child.used = frame
          if (child.visited !== frame) {
            child.visited = frame
            active++
          }
        }
        return true
      }
      return false
    }
    out.push(n)
    return true
  }

  // Ordinary 8 m coverage takes precedence, even in a backlog. Refine
  // complete families only, with a small allowance for the ground ahead.
  // Old meshes stay visible throughout a retreat or a missed prediction.
  let resolution = 0, metres = 0, four = 0, two = 0, lensReady = false
  function refine(base: Node[], eye: Vector3, strict: boolean) {
    if (!(resolution > 0)) return base
    const { four, two } = nearby(resolution)
    // A short lens can put the next 8 m tile outside the 4 m radius,
    // even diagonally beside the 2 m family under the eye. stepped()
    // would then withdraw that family forever. Only its four touching
    // 8 m parents need a split, including its own. At speed the stitched
    // shoulder already permits this step.
    const side = quads * spacing(-1)
    const x = Math.floor(eye.x / side), z = Math.floor(eye.z / side)
    const centre = strict ? lookup(-1, x, z) : undefined
    const close = centre?.mesh && distance(centre, eye) <= two && supported(-1, x, z, !!survey?.port)
    const supports = (n: Node) => close && !n.level &&
      n.x >= (x - 1) >> 1 && n.x <= (x + 1) >> 1 && n.z >= (z - 1) >> 1 && n.z <= (z + 1) >> 1
    const capacity = resident + Math.floor((budget - gpuBytes) / tileBytes)
    // Reserve the live retreat as well as the target. A 4× turn can
    // otherwise fill the atlas with several kilometres of hidden detail
    // before the approaching 8 m families can get their first slot.
    // Pending requests aren't resident. Reserve the in-flight batch and
    // the next frame, rather than charging every unissued distant packet
    // against close detail. install() still enforces the byte limit.
    const deferred = Math.min(reserve, Math.max(0, demand - waiting - batch))
    let room = capacity - active - batch + deferred
    for (const n of shown) if (n.visited !== frame) room--
    let families = closeFamilies
    const split = new Map<Node, Node[]>()
    const candidates: (Request & { standby: boolean })[] = []
    // A bank beyond the first second of flight can carry the lens over
    // a neighbouring 256 m boundary. Allow up to one quarter-width of
    // uncertainty. At high speeds the shorter direct path comes first.
    const margin = Math.max(0, closeHorizon - 1) * cell * quads / 8
    const corridor = (n: Node) => crossing(n, 0, Math.max(horizon, closeHorizon))
    // A banking descent can reach the 4 m or 2 m split while an entire
    // batch is still in flight. Trace only the families on that arc.
    // Keep speculative packets out of the draw until the usual split.
    const speed = Math.hypot(course.x, course.z)
    const steep = !survey?.port && horizon > 1 && course.y < -cell * quads / 2
    const descent = steep || speed > cell * quads / 2 && horizon === 1 &&
      course.y < -32 && course.y > -cell * quads
    function inbound(n: Node, reach: number) {
      if (!descent || eye.y < n.high + two || steep && !n.level) return Infinity
      const x = n.x * n.size - eye.x, z = n.z * n.size - eye.z
      const at = entry(x, z, x + n.size, z + n.size, 2)
      if (!(at > 0 && at <= 2)) return Infinity
      // Allow up to one family width after entry, capped by the forecast.
      const until = Math.min(2, at + n.size / speed)
      const low = eye.y + until * (course.y - .5 * arc.drop * until)
      // On a steep crossing the broad 4 m path is already in flight.
      // Reserve the finer ground where the climbing terrain meets the
      // descending lens, excluding grids beyond projected touchdown.
      if (steep) {
        if (at > 1.25 || eye.y + course.y * at < n.low - reach || low > n.high + reach) return Infinity
        return -.39 + .04 * at
      }
      return low < n.high + reach ? -.34 + .04 * at : Infinity
    }
    function consider(n: Node) {
      if (!supported(n.level, n.x, n.z, !!survey?.port)) return
      const reach = n.level === 0 ? four : two
      const gap = distance(n, eye)
      // A moving observer approaches a new family before all four
      // packets can arrive. Use the same bounded sweep as the base.
      const arrival = gap > reach && !supports(n) ? predict?.(n, reach) ?? Infinity : 0
      // Start before the transition, not at the projected split. A low,
      // fast launch can cross both fine families during a single long
      // frame. Reserve only the direct corridor, within the existing cap.
      const direct = corridor(n)
      const ahead = direct <= -.2 || !margin || !n.level || !nearLens ? direct : crossing(n, margin, closeHorizon)
      const rush = n.level === 0 ? closeHorizon : nearLens
      const parked = departure && !n.level && gap < 2.5 * reach && eye.y - n.high < reach
      const planned = inbound(n, reach)
      const standby = !parked && arrival > settle && !(rush && ahead <= -.2 && eye.y-n.high < reach)
      if (standby && !Number.isFinite(planned)) return
      // A stationary launch can already resolve the landing mesh. Complete
      // its path and the 4 m neighbours needed to support the 2 m split
      // before work in front of a camera that has not started moving yet.
      let rank = 0.05 + gap / reach + arrival
      if (stationary && ahead === -.45) rank = -.43
      else if (stationary && !n.level && crossing(n, quads * cell / 2) === -.45) rank = -.38
      else if (parked) rank = -.30 + .012 * gap / reach
      // Service by crossing time. A 2 m family immediately in front of
      // the pilot cannot wait for every 4 m family a kilometre ahead.
      else if (rush && (horizon > 1 || closeHorizon >= 1) && direct <= -.2) rank = direct + .01
      // Before the first turn is measured, finish the possible diagonal
      // family ahead of the centre sightline. The next pose takes over.
      else if (poised && nearLens && n.level < 0 && margin && ahead <= -.2)
        rank = -.16 + .04 * (ahead + .2)
      else if (ahead <= -.2 && horizon) rank = ahead + (n.level === 0 ? .21 : .41)
      // At street height stepped() can withdraw a complete 2 m family
      // for a missing diagonal 4 m neighbour. Rank both by when the eye
      // needs that family. Only reorder candidates already in this pass.
      if (portSweep && strict && eye.y - n.high < reach) {
        const at = n.level === 0 ? crossing(n, cell * quads / 2) : direct
        if (at <= -.2) rank = Math.min(rank, at + .01)
      }
      // Before the fast stitch takes over, even one 8 m neighbour
      // collapses the entire 2 m family at the eye. Keep its touching
      // 4 m supports ahead of speculative work within the same budget.
      if (!n.level && nearLens && speed <= cell * quads && crossing(n, quads * cell / 2, 0) === -.45)
        rank = Math.min(rank, -.2)
      candidates.push({ n, rank: Math.min(planned, rank, viewRank(n, gap / reach, reach)), standby })
    }
    for (const n of base) if (!n.level) consider(n)
    for (const n of approaching) if (!base.includes(n)) consider(n)
    while (families > 0 && candidates.length) {
      candidates.sort(order)
      const { n, rank, standby } = candidates.shift()!
      const children: Node[] = []
      let complete = true
      let cost = 4
      for (let k = 0; k < 4; k++) {
        const existing = lookup(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1))
        if (existing && shown.has(existing)) cost--
      }
      if (cost && room < cost) continue
      room -= cost
      families--
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        child.visited = frame
        active++
        children.push(child)
        if (!child.mesh) {
          complete = false
          demand++
          enqueue(child, rank)
        }
      }
      // Dispatch the next family in parallel, but do not draw it until
      // all four parents are resident. A late parent supplies its covers.
      // A standby family stays hidden until its actual split.
      if (complete && !standby && !(departure && !n.level && distance(n, eye) > four && !supports(n)))
        split.set(n, children)
      if (!n.level) for (const child of children)
        if (complete || descent || nearLens && crossing(child, margin, Math.max(horizon, closeHorizon)) <= -.2) consider(child)
    }
    if (!split.size) return base
    const out: Node[] = []
    for (const n of base) {
      const children = split.get(n)
      if (!children) out.push(n)
      else for (const t of children) {
        const leaves = split.get(t)
        if (leaves) out.push(...leaves)
        else out.push(t)
      }
    }
    return out
  }

  // Complete the siblings on a fast craft's course before more distant
  // scenery. Use the swept line: a single look-ahead point can jump past a
  // family, notably during a bank or just before a worker stalls.
  let lowPass = false, detached = false
  let portSweep = false
  let horizon = 0, closeHorizon=0, nearLens=false, sightX=0, sightZ=0, shoulder=2*cell*quads, stationary=false
  const arc = flightArc()
  let turning = false
  let delay = 0, queueTravel = 0
  function support(n: Node) {
    // The stitched shoulder can bridge three levels during a fast
    // launch. A level 4 split supports the 1,024 m family at the eye,
    // level 5 the 2,048 m family, and so on. A full one-level ring
    // eventually fills in, but need not delay those first families.
    // 2 m and 4 m tiles also need the 16 m and 32 m neighbours split.
    // Otherwise stepped() can reject a whole resident contact family at
    // a diagonal corner. The fast orbital corridor keeps its wider lead.
    if (sprint || horizon > 1) {
      const start = resolution && horizon === 1 ? 2 : 4
      return n.level < start ? 0 : n.size / 8
    }
    // With a 2 m lens the last 256 m family can reach across a seam
    // before its parent. Advance only the 32 m and coarser supports:
    // one missing diagonal there can withdraw several resident levels.
    return n.size - shoulder + (nearLens && n.level > 1 ? quads * spacing(-1) : 0)
  }
  function crossing(n: Node, pad = support(n), seconds = horizon) {
    const x=n.x*n.size-pad-last.x,z=n.z*n.size-pad-last.z
    const u=x+n.size+2*pad,v=z+n.size+2*pad
    if(x<=0&&u>0&&z<=0&&v>0)return -.45
    // Keep the families supporting the centre of the visible terrain next
    // after the craft's swept corridor, including at rest and after a turn.
    const seen=x<=sightX&&u>sightX&&z<=sightZ&&v>sightZ?-.15:Infinity
    const at = entry(x, z, u, v, seconds)
    return at < Infinity ? -.4 + .2 * at / Math.max(1, seconds) : seen
  }
  function entry(x: number, z: number, u: number, v: number, seconds: number) {
    if (turning && seconds) return arc.entry(x, z, u, v, seconds)
    if (!seconds || (!course.x && (x > 0 || u <= 0)) || (!course.z && (z > 0 || v <= 0))) return Infinity
    const start = Math.max(0, course.x ? (course.x<0?u:x)/course.x : 0, course.z ? (course.z<0?v:z)/course.z : 0)
    const end = Math.min(seconds, course.x ? (course.x<0?x:u)/course.x : seconds, course.z ? (course.z<0?z:v)/course.z : seconds)
    return start <= end ? start : Infinity
  }

  function flush() {
    for (const n of morph.changed) {
      const p = morph.shown.get(n)
      if (!p || !n.drawn) continue
      const previous = n.drawn.spring?.output ?? n.drawn.heights
      const unchanged = p.heights === n.heights && previous === n.heights
      n.drawn.heights = p.heights
      n.drawn.spring = p.spring
      if (unchanged) continue
      // A spring can update an existing height array in place.
      if (n.drawn.source) sounded?.delete(n.drawn.source)
      const low = Math.min(n.low, p.low),
        high = Math.max(n.high, p.high)
      if (n.mesh && (low !== (n.shownLow ?? n.low) || high !== (n.shownHigh ?? n.high))) {
        n.shownLow = low
        n.shownHigh = high
        n.mesh.setBoundingInfo(surveyBounds(n.mesh.geometry, new GroundBounds(n.mesh, n, low, high)))
      }
      if (n.position && n.mesh?.geometry) {
        writeHeights(n, n.position, p.heights)
        n.mesh.geometry.updateVerticesData('position', n.position)
      }
      // A retarget or handoff can replace the buffer in this very frame.
      // Only an ongoing step on the same array can reuse its other texels.
      ledger?.refresh?.(n.drawn, previous === p.heights ? p.sparse : undefined, true)
    }
    ledger?.finishHeights?.()
    morph.changed.clear()
  }

  /** `eye` in site metres, `velocity` in site metres per second. */
  function update(eye: Vector3, velocity = zero, gaze?: Vector3, path?: LensPath) {
    if (disposed) return
    ease(eye)
    if (!gaze) {
      scene.activeCamera?.getDirectionToRef(forward, direction)
      gaze = direction
    }
    const grain = lens?.() ?? 0
    const camera = scene.activeCamera
    const canvas = engine.getRenderingCanvas()
    const nextCone = camera && canvas && grain > 0 && gaze.lengthSquared() > .99
      ? surveyCone(camera.fov, canvas.width / canvas.height) : -1
    if (
      !stale && !path &&
      grain === resolution &&
      !morph.folding &&
      Vector3.DistanceSquared(eye, last) < 9 &&
      Vector3.DistanceSquared(velocity, course) < 1 &&
      nextCone === cone &&
      (cone < 0 && !wanted.length || Vector3.DistanceSquared(gaze, lastGaze) < 0.02)
    )
      return flush()
    const moved = covered && Vector3.DistanceSquared(eye, last) > 9
    const starting = Math.hypot(course.x, course.z) <= quads * cell
    const travel = Math.hypot(eye.x - last.x, eye.z - last.z)
    turning = arc.follow(course, velocity, travel)
    resolution = grain
    detached = Math.max(Math.abs(eye.x + root.position.x), Math.abs(eye.z + root.position.z)) > cell * quads
    cone = nextCone
    lastGaze.copyFrom(gaze)
    last.copyFrom(eye)
    course.copyFrom(velocity)
    const speed = Math.hypot(course.x,course.z)
    const preparing = engine.getRenderingCanvas()?.dataset?.launch === 'preparing'
    approachView = preparing && !!survey && !survey.port && resolution > 0 && speed > 1 && speed < cell * quads / 2
    frame++
    // Issued includes jobs carried over from the previous update.
    const completed = issued - waiting
    // Estimate metres per full queue of replies. If the next 2 m family
    // arrives sooner, reserve the slots for the existing direct forecast.
    queueTravel = issued >= flying && travel < cell * quads
      ? (queueTravel + travel) / (1 + completed / flying) : 0
    delay = survey?.port ? 0 : queueDelay(delay, travel, speed, issued, waiting, flying)
    issued = waiting
    demand = active = 0
    pending.clear()
    priorityCount = wanted.length = approaching.length = plan.length = later.length = 0
    const altitude=ground(eye.x,eye.z)
    // The finest family needs every touching sibling one level up.
    // On launch, reserve that shoulder even when the velocity is zero.
    const reach = resolution > 0 ? nearby(resolution) : undefined
    const clearance = eye.y - altitude
    if (survey && !survey.port && reach && clearance < reach.two && (preparing || speed <= 1)) {
      restX = 2 * Math.round(eye.x / (cell * quads / 2))
      restZ = 2 * Math.round(eye.z / (cell * quads / 2))
    }
    nearLens = !!reach && speed > cell*quads/2 && clearance < reach.two
    // At 4× flight speed cover four 1,024 m families along the curved
    // path. Keep the shorter lead at landing height, where 2 m grids
    // would otherwise displace the live contact chain.
    const sweep = !nearLens && speed > 2 * cell * quads ? 2 : 1
    horizon = speed > 1 ? sweep * Math.min(1, 4 * cell * quads / speed) : 0
    // Reserve the uncertain first heading for direct contact. Give the
    // visible sides a turn once motion is established and the 4 m band
    // extends well beyond the footprint of the aircraft.
    lowPass = !!reach && !survey?.port && !poised && horizon === 1 &&
      speed > cell * quads / 2 && clearance < .75 * reach.four
    portSweep = !!reach && !!survey?.port && horizon === 1 && clearance < reach.two &&
      Math.hypot(speed, course.y) <= cell * quads / 2
    const margin = horizon > 1 && course.y <= 0 ? 1.5 : 1
    closeHorizon = reach && speed > cell * quads / 2 && clearance < margin * reach.four
      ? Math.min(nearLens ? 2 : 1.25, (nearLens ? 2 : 3) * cell * quads / speed) : 0
    // A paused approach still carries its launch velocity. The motion
    // vector is useful for prefetch but the first picture comes first.
    stationary = !horizon || (!moved && !lensReady && speed < cell * quads / 2)
    departure = stationary && reach && clearance > reach.two ? Math.max(4 * cell * quads, 2 * clearance) : 0
    // Reserve the normal 8 m support first. A low stationary eye can
    // otherwise fill the queue with neighbours several levels out before
    // its centre has even reached the first complete contact family.
    shoulder = 2 * cell * quads
    // The same diagonal dependency recurs at every coarser split. Keep
    // the existing 256 m shoulder along the sweep, including after launch.
    if (focused && (stationary || portSweep) && reach && clearance < reach.four)
      shoulder = (clearance < reach.two ? .5 : 1) * cell * quads
    predict = approach(eye, velocity, altitude)
    // One second spans a contact tile on a steep 1× Kestrel descent.
    // Carry the temporary seam allowance through pull-up. Dropping it
    // there would hide a complete landing family at the worst moment.
    const dive = -course.y >= quads * cell && -course.y > speed
    arriving ||= dive
    // The lens may already have settled before the pilot takes control.
    // Re-enter the stitched shoulder on departure (or after a long pause)
    // until the ordinary support rings have caught up to the flight.
    // A stop or a repeated end pose can erase the forecast in one frame.
    // Keep the current shoulder until its ordinary neighbours catch up.
    const braking = !starting && speed <= 1
    // Use the same stitched edges during the opening as on the first
    // moving frame. The wider retreat can finish behind the lens.
    sprint ||= approachView || braking || !dive && speed > quads * cell && (opening || starting || !focused)
    touch = dive ? Math.min(22, Math.max(0, eye.y - altitude) / -course.y) : 0
    follow = speed > 1 ? Math.min(11, 2 * cell * quads / speed) : 0
    const look=Math.min(1400,Math.max(0,eye.y-altitude)/Math.max(.15,-gaze.y))
    sightX=look*gaze.x
    sightZ=look*gaze.z
    const found: Node[] = []
    covered = true
    retained = 0
    for (let z = -1; z < 1; z++)
      for (let x = -1; x < 1; x++) covered = visit(node(top, x, z), eye, found) && covered
    if (arriving && !dive && !demand) arriving = false
    if (!demand) sprint = false
    // Draw the complete wings before release with the same stitched
    // edges as the first moving frame, even if a rear neighbour lags.
    else if (approachView && focused || !survey?.port && runway?.length && lensReady && !departureMissing) sprint = true
    // A craft pitching over a ridge loses horizontal speed, but crosses
    // the detail boundary just as fast. Keep the stitched 2 m shoulder.
    const fast = Math.hypot(speed, course.y) > cell * quads
    // The orbital backdrop must never be replaced by a partial world.
    const stitched = arriving || sprint || horizon > 1
    const desired = covered ? refine(found, eye, !stitched && !fast) : []
    const chart = desired.length ? coverage(desired, top) : undefined
    const out = chart ? stepped(desired, (level,x,z)=>{
      const n=lookup(level,x,z)
      return n?.mesh?n:undefined
    }, top, stitched, fast, chart) : desired
    const under = out.find(
      (n) => Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z,
    )
    focused = !!under && (under.level <= 0 || distance(under, eye) >= detail * under.size)
    if (focused) opening = false
    // While the survey is standing in for a coarse tile, aim the moving
    // correction into the flight path. Keep the initial anchor and the
    // landing footprint directly beneath the eye.
    const lead = preview && covered && !focused && speed > 10 && moved
      ? Math.min(quads * cell / speed, Math.max(0, eye.y - altitude - 80) / 1700, 1)
      : 0
    const x = eye.x + lead * velocity.x, z = eye.z + lead * velocity.z
    // A hidden replacement chart inherits the current surface at handoff.
    // It needs neither provisional meshes nor an extra upload.
    if (opening && under && survey && geometry && !dug.length && !survey.port &&
        root.isEnabled() && eye.y - altitude < detail * ((quads * cell) << first)) {
      if (!shown.size && preview?.(under, eye.x, eye.z)) {
        const forward = Math.floor((eye.x + sightX) / under.size) === under.x &&
          Math.floor((eye.z + sightZ) / under.size) === under.z
        seed(under, forward ? eye.x + sightX : eye.x, forward ? eye.z + sightZ : eye.z, survey, geometry)
      }
      const at = !previewedAhead && nextPreview(under, eye, course, horizon)
      if (at) {
        const [x, z] = at
        const next = out.find(n => n.level > first && !substitute.has(n.name) &&
          Math.floor(x / n.size) === n.x && Math.floor(z / n.size) === n.z)
        if (next && preview?.(next, x, z)) {
          seed(next, x, z, survey, geometry)
          previewedAhead = true
        }
      }
    }
    const visual = provisional.size ? out.flatMap(n => substitute.get(n.name) ?? n) : out
    const current = visual === out ? under : visual.find(
      n => Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z,
    )
    const ahead = lead > 0 && visual.find(
      (n) => Math.floor(x / n.size) === n.x && Math.floor(z / n.size) === n.z,
    )
    const focus = focused ? undefined : ahead || current
    // A temporary survey can replace a coarse parent after balancing.
    // Only that path needs another index for the actual target.
    const charts = morph.choose(visual, preview?.(focus, ahead ? x : eye.x, ahead ? z : eye.z,
      focus?.provisional && under ? cell << under.level : undefined), preparing, visual === out ? chart?.at : undefined)
    flush()
    const next = charts ? new Set(morph.shown.keys()) : shown
    // A retreat retains the old fine mesh until its last vertex lies on
    // the coarser triangle. Reserve those slots before looking ahead.
    four = two = metres = 0
    lensReady = false
    let changed = false
    for (const [n, patch] of morph.shown) {
      const retiring = patch.goal.tile.level > n.level
      if (retiring !== !!n.retiring) {
        n.retiring = retiring
        changed = true
      }
      if (n.used !== frame) active++
      if (n.level === -1) four++
      if (n.level === -2) two++
      if (Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z) {
        metres = spacing(n.level)
        // The ordinary focus test ends at 8 m. Read the actual mesh under
        // the eye for the first picture, including both close levels. Never
        // wait for an impossible refinement beyond the contact lattice.
        lensReady = focused && !n.provisional && (n.level > 0
          ? distance(n, eye) >= detail * n.size
          : !(resolution > 0) || n.level <= finest ||
          !supported(n.level, n.x, n.z, !!survey?.port) ||
          distance(n, eye) > (n.level === 0 ? nearby(resolution).four : nearby(resolution).two)
        )
      }
    }
    if (charts) {
      let same = true
      for (const n of shown) if (!next.has(n)) { n.mesh?.setEnabled(false); same = false }
      for (const n of next) if (!shown.has(n)) { n.mesh?.setEnabled(true); same = false }
      if (!same) ledger?.show([...next].map((n) => n.drawn!))
      const before = shown
      shown = next
      if (!same || changed) border(before, charts.target, charts.old)
    }
    if (provisional.size) {
      for (const n of provisional.values()) if (!next.has(n)) drop(n)
      // A true descendant has taken over. Retreats must never reintroduce
      // an old survey or a partially retired family.
      for (const [name, leaves] of substitute)
        if (leaves.some(n => !provisional.has(n.name))) substitute.delete(name)
    }

    // A shallow, very fast descent can cross eight 256 m cells during
    // worker turnaround. Request their 4 m sibling groups while their
    // parents are still in flight. Keep the usual speculative budget.
    if (reach && horizon > 1 && course.y < -quads * cell / 2 && clearance <= reach.four - 2 * course.y) {
      const size = cell * quads
      const at = Math.min(2, Math.max(0, clearance) / -course.y)
      let previous: Node | undefined
      for (let i = 0; i <= 8; i++) {
        const rank = at + i * .5 * size / speed
        const x = Math.floor((eye.x + rank * course.x) / size)
        const z = Math.floor((eye.z + rank * course.z) / size)
        if (!supported(0, x, z, !!survey?.port)) continue
        const n = lookup(0, x, z)
        if (n && n !== previous) plan.push({ n, rank, priority: 6 })
        previous = n
      }
    }
    prime(eye,gaze,clearance,reach?.four??0,preparing)
    if (reach && !preparing && covered && !opening && !survey?.port && !stationary && speed > 2 * cell * quads &&
        (arc.sweep || clearance > reach.four || Math.abs(course.y) > .125 * speed)) {
      flightPressure(eye, course, lastGaze, reach, arc.sweep, arc.drop, ground,
        (level, x, z, rank) => requestFamily(node(level, x, z), rank),
        Math.abs(arc.rate) < .01 ? lookup : undefined, ridgePixels, delayedFamily(delay, flying))
    }
    if (reach && covered && !preparing && !opening) {
      if (path || detached) anticipate(path ?? [], root.position, course, !!survey?.port, reach, ground,
        (level,x,z,rank) => requestFamily(node(level,x,z), rank), detached)
    }
    wanted.sort(order)
    plan.sort((a,b) => b.priority - a.priority || order(a,b))
    const keep = resident + Math.floor((budget - gpuBytes) / tileBytes)
    const limit = Math.min(plan.length, Math.floor(Math.min(reserve, keep - active - waiting) / 4))
    for (let i = 0; i < limit; i++) {
      const { n } = plan[i]
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        if (!child.mesh && !child.asked) {
          later.push(child)
          if (plan[i].priority) priorityCount++
        }
      }
    }
    poised = !moved && !!reach && clearance < reach.two && speed < cell*quads/2
    stale = false
    dispatch(completed < 4)
    // Old empty requests must never evict a finished tile.
    if (nodes.size > keep / 2)
      for (const n of nodes.values()) if (n.used < frame && !n.mesh && !n.asked) nodes.delete(tileAddress(n.level, n.x, n.z))
    // Unsent keys have no GPU buffers. Only a resident mesh or a packet
    // in flight needs space. Keep warm neighbours until those slots fill.
    if (resident + waiting > keep || gpuBytes > budget) {
      const old = [...nodes.values()].filter((n) => n.used < frame && !n.asked && !shown.has(n))
      old.sort(oldest)
      for (const n of old) {
        if (resident + waiting <= keep && gpuBytes <= budget) break
        drop(n)
      }
    }
  }

  /** The ground at a place as well as it is known. */
  function ground(x: number, z: number) {
    for (let level = 0; level <= top; level++) {
      const size = quads * cell * 2 ** level
      const n = lookup(level, Math.floor(x / size), Math.floor(z / size))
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
    for (let level = lens ? finest : 0; level <= 0; level++) {
      const size = quads * spacing(level)
      const n = lookup(level, Math.floor(x / size), Math.floor(z / size))
      if (n && shown.has(n)) return true
    }
    return false
  }
  /** Contact height from the finest tiles, or nothing where none is loaded. */
  function height(x: number, z: number) {
    const size = quads * cell
    const n = lookup(0, Math.floor(x / size), Math.floor(z / size))
    if (!n?.heights) return
    return within(n, n.heights, x, z)
  }
  /** Used synchronously by one contact refill. A run along the rim stays
   * in the same level-zero tile for many samples. Never retain the lookup
   * across refills, which can straddle evictions and chart transfers. */
  function contactSampler() {
    const size = quads * cell
    let last: Node | undefined
    return (x: number, z: number) => {
      const i = Math.floor(x / size), j = Math.floor(z / size)
      if (!last || last.x !== i || last.z !== j) last = lookup(0, i, j)
      if (last?.heights) return within(last, last.heights, x, z)
    }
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
    grid?.restore()
    ledger?.restoreAxis?.()
    const lost = index
    index = engine.createIndexBuffer(indices)
    for (const n of [...nodes.values(), ...provisional.values()]) {
      if (n.drawn) ledger?.release(n.drawn)
      const shape = n.mesh?.geometry
      if (!shape || shape.getIndices()?.length) continue
      const placeholder = shape.getIndexBuffer()
      if (placeholder && placeholder !== lost) engine._releaseBuffer(placeholder)
      index.references++
      shape.setIndexBuffer(index, corners, indices.length, false)
    }
    ledger?.show([...shown].map((n) => n.drawn!))
  })
  return {
    update,
    receive,
    settled,
    // Same physical chart, same excavation, same axis profile. Retain all
    // sibling groups (including retiring ones), the live morph and atlas
    // slots, and every request in flight. Only the light survey moved.
    recenter(next: TransformNode, slopes: Material, window: NonNullable<typeof survey>, field: SurveyGrid) {
      if (!ledger?.axis || disposed || provisional.size) throw Error('Cannot reparent this terrain')
      material.onBindObservable.remove(bound)
      root = next
      material = slopes
      bound = material.onBindObservable.add(bind(material))
      survey = window
      geometry = field
      preview = surveyPreview<Node>(window)
      for (const n of nodes.values()) {
        if (!n.mesh) continue
        n.mesh.parent = root
        n.mesh.material = material
      }
    },
    get movable() { return !disposed && !!ledger?.axis && !provisional.size && !opening },
    height,
    contactSampler,
    fine,
    finestVisible(x: number, z: number) {
      const n = lookup(finest, x, z)
      if (n?.drawn?.source && !n.provisional && shown.has(n)) return n
    },
    showing(mesh: Mesh) {
      const n = byMesh.get(mesh)
      return !!n && shown.has(n) && n.mesh === mesh && !!n.drawn?.source &&
        mesh.position.x === 0 && mesh.position.y === 0 && mesh.position.z === 0
    },
    /** Radius of the square known to be deep in the live atlas. Include
     * the full morph and reject even one unknown slot. */
    below(x: number, z: number, reach: number, ceiling: number) {
      if (!covered || !shown.size || disposed) return 0
      reach = Math.min(reach, quads * cell * 2 ** top - Math.max(Math.abs(x), Math.abs(z)))
      for (const n of shown) {
        if (n.drawn?.source && (n.shownHigh ?? n.high) < ceiling) continue
        const left = n.x * n.size, back = n.z * n.size
        const gap = Math.max(left - x, back - z, x - left - n.size, z - back - n.size)
        if (gap >= reach) continue
        if (n.drawn?.source) {
          // A stitched edge inherits its whole neighbour's range, even
          // a distant mountain. Check the actual submitted heights.
          const h = n.drawn.heights
          if (h === n.heights && n.high < ceiling) continue
          let i = 0
          while (i < h.length && h[i] < ceiling) i++
          if (i === h.length) continue
        }
        reach = gap
        if (reach <= 0) return 0
      }
      return reach
    },
    /** Lowest vertex including the rim but before planetary curvature.
     * During a handoff use the live samples, not either end of the spring. */
    bottom(mesh: Mesh, ceiling: number, pass?: Sounding) {
      const n = byMesh.get(mesh)
      if (!n?.drawn?.source || n.position) return NaN
      const h = n.drawn.heights
      if (h === n.heights && n.high < ceiling) {
        if (pass) pass.peak = n.high
        return n.low
      }
      let low = Infinity, high = -Infinity
      for (let i = 0; i < h.length; i++) {
        if (!(h[i] < ceiling)) {
          sounded?.delete(n.drawn.source)
          return NaN
        }
        if (h[i] < low) low = h[i]
        if (h[i] > high) high = h[i]
      }
      if (pass?.ceiling === ceiling) {
        // The same knots also lie in nearby tiles' swept rectangles.
        // Reuse the complete test only for this camera measurement.
        pass.peak = high
        sounded ??= new WeakMap()
        sounded.set(n.drawn.source, pass)
      }
      return low - skirt * n.size / quads
    },
    /** All triangles in the swept rectangle must stay below the water.
     * A neighbouring tile may have a mountain well outside the rectangle.
     * Check only its overlapping knots, including the far interpolation edge. */
    offshore(west: number, north: number, east: number, south: number, ceiling: number, surveyed: number, pass?: Sounding) {
      const extent = quads * cell * 2 ** top
      if (!covered || !shown.size || disposed || !(west <= east && north <= south &&
        Math.min(surveyed, Math.max(-west, -north, east, south)) < extent)) return false
      for (const n of shown) {
        const left = n.x * n.size, back = n.z * n.size
        if (left > east || back > south || left + n.size < west || back + n.size < north) continue
        if (!n.drawn?.source) return false
        if (pass?.ceiling === ceiling && sounded?.get(n.drawn.source) === pass) continue
        const h = n.drawn.heights
        if (h === n.heights && n.high < ceiling) continue
        const step = n.size / quads
        const from = Math.max(0, Math.floor((west - left) / step))
        const last = Math.min(quads, Math.ceil((east - left) / step))
        const end = Math.min(quads, Math.ceil((south - back) / step))
        for (let j = Math.max(0, Math.floor((north - back) / step)); j <= end; j++)
          for (let i = from; i <= last; i++)
            if (!(h[j * (quads + 1) + i] < ceiling)) return false
      }
      return true
    },
    /** Whether the entire square samples high ground in the live height
     * texture. Missing tiles, including an exhausted slot map, are unknown. */
    above(x: number, z: number, reach: number, floor: number) {
      const extent = quads * cell * 2 ** top
      if (!covered || !shown.size || Math.max(Math.abs(x), Math.abs(z)) + reach >= extent) return false
      for (const n of shown) {
        const left = n.x * n.size, back = n.z * n.size
        if (left > x + reach || back > z + reach || left + n.size < x - reach || back + n.size < z - reach) continue
        if (!n.drawn?.source) return false
        if ((n.shownLow ?? n.low) > floor) continue
        // A skirt or a hollow outside the square can lower the bound.
        // Inspect only vertices of the triangles the water could reach.
        const h = n.drawn.heights
        const step = n.size / quads
        const from = Math.max(0, Math.floor((x - reach - left) / step))
        const last = Math.min(quads, Math.ceil((x + reach - left) / step))
        const end = Math.min(quads, Math.ceil((z + reach - back) / step))
        for (let j = Math.max(0, Math.floor((z - reach - back) / step)); j <= end; j++)
          for (let i = from; i <= last; i++)
            if (!(h[j * (quads + 1) + i] > floor)) return false
      }
      return true
    },
    handoff: {
      get shown() { return morph.shown },
      fits(previous: Pick<typeof morph, 'shown'>) {
        return morph.fits(previous.shown, -root.position.x, -root.position.z)
      },
      inherit(previous: Pick<typeof morph, 'shown'>) {
        morph.inherit(previous.shown)
        flush()
      },
    },
    // The displayed node can still be a coarse ancestor while one of
    // four finer siblings loads. Reuse the exact active contact lattice.
    displayedHeight(x: number, z: number) {
      for (let level = lens ? finest : 0; level <= top; level++) {
        const size = quads * cell * 2 ** level
        const i = Math.floor(x / size), j = Math.floor(z / size)
        const n = (provisional.size ? provisional.get(nameOf(level, i, j)) : undefined) ?? lookup(level, i, j)
        if (n?.drawn && shown.has(n)) return within(n, n.drawn.heights, x, z)
      }
    },
    get stats() {
      return {
        shown: shown.size,
        metres,
        four,
        two,
        kept: nodes.size,
        gpuBytes,
        waiting,
        wanted: wanted.length,
        stale: stale || wanted.length > 0 || later.length > 0,
        prefetch,
        moving: morph.moving,
        covered,
        focused,
        lensReady,
        departureMissing,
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
      for (const n of [...nodes.values(), ...provisional.values()]) drop(n)
      substitute.clear()
      shown.clear()
      morph.dispose()
      eases.clear()
      pending.clear()
      wanted.length = approaching.length = plan.length = later.length = 0
      covered = focused = lensReady = false
      waiting = prefetch = 0
      grid?.dispose()
      stream?.dispose()
      engine._releaseBuffer(index)
      gpuBytes = 0
      material.onBindObservable.remove(bound)
    },
  }
}
