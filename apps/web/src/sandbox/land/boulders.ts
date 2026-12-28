import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3, type Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {
  coarsest,
  iceFields,
  largest,
  least,
  row,
  side,
  smallest,
  split,
  splitFor,
  stoneSpan,
  stride,
  top,
  widest,
  type RubbleData,
  type RubbleKey,
} from './rubble'
import type { LandData } from './field'
import { createFaces, type Faces, type Rocks } from './rockface'
import { prepareRockFace } from '../renderer/landing.ts'
import type { Seen } from '../genesis/patches'
import { fall } from './curve'
import { rubbleShader, shadeShader } from './rubble.glsl'
import { stones } from '../light/stones'
import { pipelineOf } from '../light/pipeline'
import { follow, grain } from '../view/detail'
import { forms } from '../view/forms'

/** Tiles kept on the graphics card. */
const keep = 260
// Several hundred cells can be empty in a single view. Remember recent
// answers across a return flight without keeping packets, nodes or meshes.
const emptyLimit = 2048
/** Triangles kept around the camera. About a quarter are in view. */
const budget = 800_000
const sizes = Array.from({ length: top + 1 }, (_, level) => side * 2 ** level)
const surveyed = 4096
// A chart extends at most 16,384 fine tiles either way. Use a separate
// signed 16-bit slot for each horizontal address, including the apron.
const address = (level: number, x: number, z: number) => (level * 65536 + x) * 65536 + z
/** How far stones sink at most when the camera is far from the ship. */
const deepest = () => fall(16_000)

type Node = RubbleKey & {
  id: number
  size: number
  low: number
  high: number
  // When cover passes from a coarser family, only the new widths grow in.
  from: number
  growth: number
  on: boolean
  refined?: number
  selected: number
  submitted: number
  meshes: Mesh[]
  rows?: RawTexture
  data?: RubbleData
  face?: ReturnType<Faces['add']>
  triangles: number
  widest?: number
  asked: boolean
  ready: boolean
  used: number
}

/** Loose rock around the camera, from tiles that are fixed to the ground. */
export function createBoulders(
  root: TransformNode,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  aperture: Vector4,
  coordinate: readonly [(v: number) => number, (v: number) => number],
  fine: (x: number, z: number, allowCoarse: boolean) => boolean,
  ask: (key: RubbleKey) => void,
  height?: (x: number, z: number) => number,
  data?: LandData,
) {
  const icy = data ? iceFields(data) : undefined
  const scene = root.getScene(),
    engine = scene.getEngine()
  const attributes = ['position', 'stone', 'normal', 'chart', 'paint'],
    options = {
      ...common,
      attributes,
      uniforms: [
        ...common.uniforms,
        'soil',
        'arid',
        'origin',
        'aperture',
        'smallest',
        'detailGrain',
        'twoForms',
        'entering',
        'extent',
        'faced',
      ],
      samplers: [...common.samplers, 'stones', 'cover', 'grit', 'patches', 'rock_tone', 'rock_form'],
    }
  const rock = new ShaderMaterial(
    'Loose rock',
    scene,
    pipelineOf(scene) ? stones(rubbleShader) : rubbleShader,
    options,
  )
  const shade = new ShaderMaterial('Shade of loose rock', scene, shadeShader, {
    ...options,
    needAlphaBlending: true,
  })
  // Triangles turn counter-clockwise seen from outside.
  rock.sideOrientation = shade.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation
  shade.zOffsetUnits = -4
  shade.disableDepthWrite = true
  const materials = [follow(rock), follow(shade)]
  let faces: Faces | undefined
  const seen: Seen[] = []
  let drawn = 0,
    change = 0
  const nodes = new Map<number, Node>()
  // One fixed stone survey per createBoulders. Only this exact level is
  // empty. Finer children may contain stones. Without a height sampler the
  // original packet's centre height still determines the vertical bounds.
  const empty = new Map<number, number>()
  let emptyHits = 0
  let frame = 0,
    waiting = 0,
    issued = 0,
    disposed = false,
    shown = new Set<Node>(),
    stale = true,
    detail = 1,
    step = 0,
    limit: number = split[0],
    width = 0,
    heightOfView = 0
  const last = new Vector3(Infinity, 0, 0)
  const forward = Vector3.Forward(scene.useRightHandedSystem)
  const gaze = new Vector3(),
    lastGaze = new Vector3(),
    right = Vector3.Right(),
    up = Vector3.Up(),
    across = new Vector3(),
    vertical = new Vector3(),
    lastUp = new Vector3()
  const planes = Array.from({ length: 4 }, () => new Vector3())
  // Siblings share corners on a 4 m lattice. Keep a bounded set of
  // heights and extents across a turn so a rejected node costs just
  // one lookup while the view fills, without retaining a mesh or job.
  const sampledAt = new Vector3(Infinity, 0, 0)
  const extents = new Map<number, [number, number]>()
  const elevations = new Map<number, number>()
  function elevation(x: number, z: number) {
    const k = x + z * 524288
    const old = elevations.get(k)
    if (old !== undefined) return old
    const y = height!(x, z)
    if (elevations.size < surveyed) elevations.set(k, y)
    return y
  }

  for (const material of materials)
    material.onBindObservable.add((mesh) => {
      const n = mesh.metadata as { rows: RawTexture; origin: Vector3 }
      const effect = material.getEffect()
      effect.setTexture('stones', n.rows)
      effect.setVector3('origin', n.origin)
      const tile = (mesh.metadata as { node: Node }).node
      effect.setFloat('twoForms', tile.data?.far ? 1 : 0)
      effect.setFloat2('entering', tile.from, tile.growth)
      if (material === shade) return
      const face = tile.face
      effect.setFloat('faced', face ? 1 : 0)
      effect.setTexture('patches', face?.texture ?? n.rows)
      effect.setTexture('rock_tone', faces?.tone ?? n.rows)
      effect.setTexture('rock_form', faces?.form ?? n.rows)
    })

  function node(level: number, x: number, z: number) {
    const id = address(level, x, z)
    let n = nodes.get(id)
    if (!n) {
      // Coarse packets measure only their few largest stones. Those may
      // all be down in a valley, hundreds of metres below a ridge in the
      // same square. Start each child from its own ground, empty ones too.
      const size = sizes[level]
      let low = 0,
        high = 4000
      const cached = extents.get(id)
      if (cached) {
        low = cached[0]
        high = cached[1]
      } else if (height) {
        const u = x * size,
          v = z * size
        const middle = elevation(u + size / 2, v + size / 2)
        low = high = middle
        for (let corner = 0; corner < 4; corner++) {
          const y = elevation(u + (corner & 1) * size, v + (corner >> 1) * size)
          low = Math.min(low, y)
          high = Math.max(high, y)
        }
        low -= 2 + size * 0.12
        high += 2 + size * 0.12
        if (extents.size < surveyed) extents.set(id, [low, high])
      }
      const centre = empty.get(id)
      if (!height && centre !== undefined) {
        low = centre - size
        high = centre + size
      }
      n = {
        level,
        x,
        z,
        id,
        size,
        low,
        high,
        from: 0,
        growth: 1,
        on: false,
        selected: 0,
        submitted: 0,
        meshes: [],
        triangles: 0,
        asked: false,
        ready: centre !== undefined,
        widest: centre !== undefined ? 0 : undefined,
        used: frame,
      }
    }
    return n
  }
  // The closest possible point in plan can reject a whole tile before
  // its five terrain samples. The vertical component can only add range.
  function beyond(eye: Vector3, x: number, z: number, size: number, reach: number) {
    const east = Math.max(0, Math.abs(eye.x - (x + 0.5) * size) - size / 2),
      south = Math.max(0, Math.abs(eye.z - (z + 0.5) * size) - size / 2)
    return east * east + south * south > reach * reach
  }
  function distance(n: Node, eye: Vector3) {
    const gap = (v: number, a: number, b: number) => Math.max(a - v, v - b, 0)
    const x = gap(eye.x, n.x * n.size, (n.x + 1) * n.size),
      y = gap(eye.y, n.low, n.high),
      z = gap(eye.z, n.z * n.size, (n.z + 1) * n.size)
    return Math.sqrt(x * x + y * y + z * z)
  }

  function receive(key: RubbleKey, d: RubbleData) {
    const n = nodes.get(address(key.level, key.x, key.z))
    if (!n?.asked || n.ready) return
    n.asked = false
    waiting--
    stale = true
    dispatch()
    // A late reply cannot publish a mesh. A measured absence is still
    // valid on the return leg. Filtered-out geometry may have real widths,
    // so zero indices alone are not evidence of an empty cell.
    if (!d.stones.length) {
      empty.set(n.id, d.origin[1])
      if (empty.size > emptyLimit) empty.delete(empty.keys().next().value!)
    }
    if (n.used < frame) {
      nodes.delete(n.id)
      return
    }
    n.ready = true
    n.widest = d.stones[11] ?? 0
    if (!height) {
      n.low = d.origin[1] - n.size
      n.high = d.origin[1] + n.size
    }
    if (!d.stones.length) return
    n.low = Math.min(n.low, d.low)
    n.high = Math.max(n.high, d.high)
    n.triangles = d.indices.length / 3
    if (!d.indices.length) return
    const count = d.stones.length / row
    for (let k = 0; k < count; k++) {
      d.stones[k * row + 18] = coordinate[0](d.origin[0] + d.stones[k * row])
      d.stones[k * row + 19] = coordinate[1](d.origin[2] + d.stones[k * row + 2])
    }
    n.rows = RawTexture.CreateRGBATexture(
      d.stones,
      row / 4,
      count,
      scene,
      false,
      false,
      Constants.TEXTURE_NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_FLOAT,
    )
    const name = `${n.level}:${n.x}:${n.z}`
    const shape = new Geometry('Stones ' + name, scene)
    const buffer = new Buffer(engine, d.vertices, false, stride, false, false, true)
    const part = (kind: string, offset: number, size: number, type: number, normalized: boolean) =>
      shape.setVerticesBuffer(
        new VertexBuffer(engine, buffer, kind, {
          size,
          type,
          normalized,
          offset,
          useBytes: true,
          stride,
          takeBufferOwnership: true,
        }),
        d.vertices.length / stride,
      )
    part('position', 0, 3, VertexBuffer.SHORT, true)
    part('stone', 6, 1, VertexBuffer.UNSIGNED_SHORT, false)
    part('normal', 8, 3, VertexBuffer.BYTE, true)
    part('chart', 11, 1, VertexBuffer.UNSIGNED_BYTE, false)
    part('paint', 12, 4, VertexBuffer.UNSIGNED_BYTE, true)
    shape.setIndices(d.indices)
    // Rows are widest first. A tower can overhang even an entire fine tile.
    const pad = Math.max(n.size * 0.02 + 3, d.stones[11])
    const bounds = new BoundingInfo(
      new Vector3(n.x * n.size - pad, d.low - deepest(), n.z * n.size - pad),
      new Vector3((n.x + 1) * n.size + pad, d.high, (n.z + 1) * n.size + pad),
    )
    n.meshes = materials.map((material) => {
      const mesh = new Mesh(material.name + ' ' + name, scene)
      mesh.parent = root
      mesh.isPickable = false
      mesh.material = material
      mesh.metadata = { skipRadiance: true, rows: n.rows, origin: Vector3.FromArray(d.origin), node: n }
      shape.applyToMesh(mesh)
      if (material === shade) {
        mesh.releaseSubMeshes()
        if (d.casting)
          new SubMesh(0, 0, d.vertices.length / stride, 0, d.casting, mesh, undefined, false)
      }
      mesh.setBoundingInfo(new BoundingInfo(bounds.minimum, bounds.maximum))
      mesh.setEnabled(false)
      return mesh
    })
    n.data = d
    face(n)
  }
  /** Hand the stones of a tile to the shared texture of rock faces. */
  function face(n: Node) {
    const shape = n.meshes[0]?.geometry
    if (!faces || !shape || !n.data || !n.rows) return
    n.face = faces.add(
      n.data.stones,
      n.data.ranges,
      shape.getVertexBuffer('position')!.getBuffer()!,
      shape.getIndexBuffer()!,
      n.rows,
    )
  }
  function drop(n: Node) {
    n.face?.drop()
    for (const mesh of n.meshes) mesh.dispose()
    n.rows?.dispose()
    nodes.delete(n.id)
  }

  const wanted: { n: Node; rank: number }[] = []
  let pending = 0
  // Only six jobs can start between two poses. Retain that prefix in
  // stable priority order and count the rest for readiness and telemetry.
  function request(n: Node, rank: number) {
    pending++
    let i = wanted.length
    while (i > 0) {
      const prior = wanted[i - 1]
      if (prior.rank < rank || (prior.rank === rank && prior.n.level >= n.level)) break
      i--
    }
    if (i >= 6) return
    wanted.splice(i, 0, { n, rank })
    if (wanted.length > 6) wanted.pop()
  }
  // Refill between frames. A camera move replaces only the unsent work.
  function dispatch() {
    while (waiting < 3 && issued < 6 && wanted.length) {
      const { n } = wanted.shift()!
      nodes.set(n.id, n)
      pending--
      n.asked = true
      waiting++
      issued++
      ask({ level: n.level, x: n.x, z: n.z })
    }
  }
  // A missing intermediate packet can be bypassed when the eye already
  // needs the children. Remember these branches across a quick retreat
  // until the replacement parent is actually resident.
  let branches = new Set<number>(), nextBranches = new Set<number>()
  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[], limitWidth: number, group?: number, measured = true): boolean {
    // The chart grows around a port. Retain children of a western or
    // northern parent whose own origin lies outside the contact bounds.
    const port = data?.port
    const low = port ? -131_072 : -20_000, high = port ? 131_072 : 19_900
    const first = Math.min(n.x, n.z) * n.size
    if (first + n.size <= low || Math.max(n.x, n.z) * n.size >= high) return true
    const partial = first < low
    const d = distance(n, eye)
    // Hold a ring for quick reversals. Spend the extra reach where the
    // lens can see it, including ground directly below a descending ship.
    const reach = limitWidth / smallest(detail)
    if (d > reach) return true
    const under = Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z
    if (width && detail > 1 && d > 0 && !under) {
      const x = (n.x + 0.5) * n.size - eye.x,
        y = (n.low + n.high) * 0.5 - eye.y,
        z = (n.z + 0.5) * n.size - eye.z
      // A cone around the diagonal can include a broad strip of ground
      // above the top edge, especially with the ship aimed downwards.
      // Keep the real four sides, with a guard for turning and overhang.
      for (const p of planes) {
        const edge = (Math.abs(p.x) + Math.abs(p.z)) * n.size / 2 +
          Math.abs(p.y) * (n.high - n.low) / 2 + limitWidth
        if (p.x * x + p.y * y + p.z * z < -edge) return true
      }
    }
    n.used = frame
    // Restore an empty node only after it passes the actual lens tests.
    // Retain its identity for the ordinary parent handoff and growth.
    if (n.ready && !n.data && !nodes.has(n.id)) {
      nodes.set(n.id, n)
      emptyHits++
    }
    // Let the family under the ship refine before the farthest roots.
    // Finer siblings share one rank because none can replace the parent
    // until the entire group has arrived.
    const rank = group ?? (2 * d) / reach - 1
    // The child contains all inherited widths as well as the new ones.
    // Skip the redundant packet well inside a split, keeping the direct
    // column and glacier towers for immediate ground contact.
    const direct = width > 0 && detail > 1 && n.level > 0 && n.level < top &&
      !under && !n.ready && !n.asked && d < (detail - .5) * n.size
    if (measured && !partial && !direct && !n.ready && !n.asked) {
      request(n, under ? -1 : rank)
    }
    const holding = !n.ready && branches.has(n.id)
    if (n.level > 0 && (partial || holding || d < detail * n.size)) {
      if (!partial && !direct && !holding && !n.ready) {
        let cached = false
        for (let k = 0; k < 4 && !cached; k++)
          cached = nodes.has(address(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1)))
        if (!cached) return false
      }
      const at = out.length
      // Favour the nearest group and the view ahead by up to half a diagonal.
      const x = (n.x + 0.5) * n.size - eye.x,
        z = (n.z + 0.5) * n.size - eye.z
      const facing = under ? 1 : (x * gaze.x + z * gaze.z) / Math.max(1, Math.sqrt(x * x + z * z))
      const priority = Math.max(rank, d / n.size - Math.SQRT1_2 * facing)
      let whole = true
      // Rows are sorted by diameter. Even an empty parent only excludes
      // stones at least as wide as its own cutoff. Finer stones and their
      // terrain heights are independent of those measured above.
      const childWidth = n.ready
        ? Math.min(limitWidth, Math.max(n.widest ?? 0, (least / side) * n.size))
        : limitWidth
      const childReach = childWidth / smallest(detail)
      for (let k = 0; k < 4; k++) {
        const u = 2 * n.x + (k & 1),
          v = 2 * n.z + (k >> 1)
        if (beyond(eye, u, v, n.size / 2, childReach)) continue
        const child = node(n.level - 1, u, v)
        whole = visit(child, eye, out, childWidth, priority, measured && (n.ready || partial || direct)) && whole
      }
      if (!n.ready && (direct || holding)) {
        if (out.length > at) nextBranches.add(n.id)
        return whole
      }
      if (whole || (n.ready && !n.data)) {
        if (n.data) n.refined = frame
        return true
      }
      // A pull-up can uncover an unsent sibling. Retain the previously
      // refined family through that refill. Otherwise an entire slope can
      // blink back to just its largest rock for a single missing quarter.
      if (n.ready && (n.refined === frame - 1 || branches.has(n.id))) {
        for (let i = at; i < out.length; i++) {
          if (!out[i].data) continue
          n.refined = frame
          return true
        }
      }
      // Until all four quarters are here the coarse tile stays.
      out.length = at
    }
    if (partial) return true
    if (!n.ready) return false
    out.push(n)
    return true
  }

  /** Both forms follow the same drawn triangle. A tile with no height
   * atlas still needs its fine ground before the rocks can appear. */
  function stand() {
    const advance = Math.min(50, Math.max(1, engine.getDeltaTime())) / 180
    for (const n of shown) {
      if (!n.data) continue
      const on = fine((n.x + 0.5) * n.size, (n.z + 0.5) * n.size, !!n.data.far || n.data.stones[11] > largest)
      if (on && !n.on && !n.from) {
        n.from = widest + 1
        n.growth = 0
      }
      if (on && n.growth < 1) n.growth = Math.min(1, n.growth + advance)
      // The selected eye stays within one metre until the next traversal.
      // A stationary scene only has to notice the ground becoming ready.
      if (n.selected === frame && on === n.on) continue
      n.on = on
      n.selected = frame
      // Horizontal distance is a lower bound even as the ground morphs
      // under the feet of stones, and even on the curved planet.
      const dx = Math.max(0, Math.abs(last.x - (n.x + 0.5) * n.size) - n.size / 2),
        dz = Math.max(0, Math.abs(last.z - (n.z + 0.5) * n.size) - n.size / 2)
      const gap = Math.max(0, Math.hypot(dx, dz) - 1)
      const width = smallest(detail) * gap
      const near = forms.stone.forms[0].until * step * gap
      n.submitted = 0
      for (let i = 0; i < n.meshes.length; i++) {
        const mesh = n.meshes[i]
        const sub = mesh.subMeshes[0]
        let enabled = false
        if (on && sub && (!i || n.submitted)) {
          const span = stoneSpan(n.data, i ? 1.6 * width : width, near, !!i)
          if (!i) n.submitted = span.count
          if (span.count) {
            sub.indexStart = span.first
            sub.indexCount = span.count
            enabled = true
          }
        }
        if (mesh.isEnabled(false) !== enabled) mesh.setEnabled(enabled)
      }
    }
  }
  /** Sharpen the rock that the camera sees, a little each frame. */
  function sharpen(eye: Vector3, pixel: number) {
    if (!faces) return
    seen.length = 0
    const planes = scene.frustumPlanes
    for (const n of shown) {
      if (!n.face || !n.data || !n.submitted) continue
      // A range ending in the far prefix never samples the face atlas.
      const { far } = n.data
      if (far && n.meshes[0].subMeshes[0].indexStart + n.submitted <= far[far.length - 1]) continue
      const gap = distance(n, eye)
      if (widest < 40 * pixel * gap || (planes && !n.meshes[0].isInFrustum(planes))) continue
      const [x, y, z] = n.data.origin
      const from = root.position
      n.face.look(
        [eye.x - x, eye.y - y, eye.z - z],
        gap,
        pixel,
        (a, b, c, half) =>
          !planes ||
          planes.every(
            ({ normal, d }) =>
              normal.x * (a + x + from.x) +
                normal.y * (b + y + from.y) +
                normal.z * (c + z + from.z) +
                d >
              -half,
          ),
        seen,
      )
    }
    drawn = faces.frame(seen)
  }

  /** `eye` in site metres, `pixel` the angle of one pixel. */
  function update(eye: Vector3, pixel: number) {
    if (disposed) return
    const target = scene.activeCamera ? splitFor() : 1
    if (grain() !== step) {
      step = grain()
      stale = true
    }
    const goal = Math.min(limit, target)
    if (!frame || Math.abs(goal - detail) > 0.015) {
      // A zoom or a crowded slope should change the apparent cutoff
      // gradually. Settle the initial view immediately.
      detail = frame ? detail + Math.max(-0.08, Math.min(0.08, goal - detail)) : goal
      stale = true
      for (const m of materials) m.setFloat('smallest', smallest(detail))
    }
    choose(eye, target)
    stand()
    sharpen(eye, pixel)
  }
  function choose(eye: Vector3, target: number) {
    const still = !stale && Vector3.DistanceSquared(eye, last) < 1
    const lens = scene.activeCamera
    lens?.getDirectionToRef(forward, gaze)
    lens?.getDirectionToRef(up, vertical)
    const height = lens ? Math.tan(lens.fov / 2) : 0
    const span = lens ? height * engine.getAspectRatio(lens) : 0
    if (
      still &&
      Math.abs(span - width) < 0.005 && Math.abs(height - heightOfView) < 0.005 &&
      Vector3.DistanceSquared(vertical, lastUp) < 0.0001 &&
      Vector3.DistanceSquared(gaze, lastGaze) < 0.0001
    )
      return
    width = span
    heightOfView = height
    if (lens) {
      lens.getDirectionToRef(right, across)
      // Keep enough room for the turn and lens changes allowed above.
      const turning = Vector3.DistanceSquared(gaze, lastGaze) > 0.0016
      const guard = (slope: number) => Math.tan(Math.min(1.56, Math.atan(slope) + (turning ? .07 : .02)))
      gaze.scaleToRef(guard(span), planes[0]).addToRef(across, planes[0])
      gaze.scaleToRef(guard(span), planes[1]).subtractToRef(across, planes[1])
      gaze.scaleToRef(guard(height), planes[2]).addToRef(vertical, planes[2])
      gaze.scaleToRef(guard(height), planes[3]).subtractToRef(vertical, planes[3])
      for (const p of planes) p.normalize()
    }
    lastUp.copyFrom(vertical)
    lastGaze.copyFrom(gaze)
    if (Vector3.DistanceSquared(eye, sampledAt) > (2 * sizes[top]) ** 2) {
      extents.clear()
      elevations.clear()
      sampledAt.copyFrom(eye)
    }
    last.copyFrom(eye)
    frame++
    issued = waiting
    pending = wanted.length = 0
    nextBranches.clear()
    const out: Node[] = []
    // Ordinary roots start one level lower. Never request or draw both
    // a glacier root and its rock-only children as independent families.
    const family = 2 ** (top - coarsest)
    function roots(level: number, width: number) {
      const size = sizes[level], reach = width / smallest(detail)
      const from = (v: number) => Math.floor((v - reach) / size),
        to = (v: number) => Math.floor((v + reach) / size)
      for (let z = from(eye.z); z <= to(eye.z); z++)
        for (let x = from(eye.x); x <= to(eye.x); x++) {
          if (level === top) {
            if (!icy?.(x, z)) continue
          } else if (icy?.(Math.floor(x / family), Math.floor(z / family))) continue
          if (beyond(eye, x, z, size, reach)) continue
          visit(node(level, x, z), eye, out, width)
        }
    }
    roots(coarsest, largest)
    if (icy) roots(top, widest)
    const previous = branches
    branches = nextBranches
    nextBranches = previous
    const next = new Set(out)
    for (const n of out) {
      if (!n.data || shown.has(n)) continue
      let u = n.x,
        v = n.z
      for (let level = n.level + 1; level <= top; level++) {
        u = Math.floor(u / 2)
        v = Math.floor(v / 2)
        const above = nodes.get(address(level, u, v))
        if (!above || !shown.has(above)) continue
        n.from = above.growth < 1 ? above.from : least * 2 ** level
        n.growth = above.growth < 1 ? above.growth : 0
        break
      }
    }
    for (const n of shown) if (!next.has(n)) for (const mesh of n.meshes) mesh.setEnabled(false)
    if (next.size !== shown.size || [...next].some((n) => !shown.has(n))) change++
    shown = next
    // React as soon as the resident tiles exceed the budget. Waiting for
    // the entire zoom to load first can cost hundreds of discarded jobs.
    // Finish one retreat before asking for another. Grow only at rest.
    if (detail <= limit + 0.015) {
      let sum = 0,
        active = 0
      for (const n of shown) sum += n.triangles
      for (const n of nodes.values()) if (n.used === frame && n.data) active++
      const pressure = Math.max(sum / budget, active / keep)
      if (pressure > 1)
        limit = Math.max(split[1], Math.min(limit, detail * Math.max(0.8, Math.sqrt(0.95 / pressure))))
      else if (!pending && !waiting && pressure < 0.6)
        limit = Math.min(split[0], limit * 1.08)
    }
    stale = Math.abs(Math.min(limit, target) - detail) > 0.015
    dispatch()
    if (nodes.size > keep) {
      // Empty records own no GPU storage. Keep the active ones for the
      // traversal and do not displace a real mesh to make room for one.
      const old: Node[] = []
      let resident = 0
      for (const n of nodes.values()) {
        if (!n.ready) continue
        if (!n.data && n.widest === 0) {
          if (n.used !== frame) nodes.delete(n.id)
          continue
        }
        resident++
        if (n.used !== frame) old.push(n)
      }
      if (resident > keep) {
        old.sort((a, b) => a.used - b.used)
        for (const n of old.slice(0, resident - keep)) drop(n)
      }
    }
  }
  for (const material of materials)
    material.setFloat('smallest', smallest(detail)).setVector4('aperture', aperture)
  return {
    materials,
    update,
    receive,
    /** Once the rocks are known, near stones get their full surface. */
    setRocks(rocks: Rocks, seed: number) {
      // Lost graphics are followed by a new scene with its own rocks.
      if (faces || engine.isWebGPU || engine.version < 2 || (engine as Engine)._gl.isContextLost())
        return
      faces = createFaces(scene, rocks, seed)
      if (data?.theme === 'badlands' && engine.getRenderingCanvas()?.dataset.launch === 'preparing') {
        const sandstone = rocks.names.indexOf('sandstone')
        const active = faces
        if (sandstone >= 0) prepareRockFace(root, () => disposed || active.rehearse(sandstone))
      }
      for (const n of nodes.values()) face(n)
    },
    get stats() {
      let triangles = 0,
        draws = 0
      for (const n of shown)
        if (n.submitted) {
          draws++
          triangles += n.submitted / 3
        }
      return {
        tiles: draws,
        triangles,
        kept: nodes.size,
        emptyCells: empty.size,
        emptyHits,
        waiting,
        wanted: pending,
        detail,
        near: seen.length,
        drawn,
      }
    },
    /** Width over distance of the smallest stone that is drawn now. */
    get smallest() {
      return smallest(detail)
    },
    /** Counts up whenever other tiles are drawn. */
    get change() {
      return change
    },
    /** Stones of the drawn tiles within a square around a place. */
    *around(east: number, south: number, reach: number) {
      for (const n of shown)
        if (
          n.data &&
          Math.abs((n.x + 0.5) * n.size - east) < reach + n.size / 2 + Math.max(5, n.data.stones[11]) &&
          Math.abs((n.z + 0.5) * n.size - south) < reach + n.size / 2 + Math.max(5, n.data.stones[11])
        )
          yield n.data
    },
    get busy() {
      return waiting !== 0
    },
    get complete() {
      return !stale && !waiting && !pending
    },
    dispose() {
      if (disposed) return
      disposed = true
      shown.clear()
      branches.clear()
      nextBranches.clear()
      empty.clear()
      emptyHits = 0
      extents.clear()
      elevations.clear()
      seen.length = wanted.length = pending = waiting = 0
      for (const n of [...nodes.values()]) drop(n)
      faces?.dispose()
      for (const material of materials) material.dispose()
    },
  }
}
