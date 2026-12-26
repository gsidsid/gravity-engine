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
import { row, side, smallest, split, stride, top, type RubbleData, type RubbleKey } from './rubble'
import { createFaces, type Faces, type Rocks } from './rockface'
import type { Seen } from '../genesis/patches'
import { fall } from './curve'
import { rubbleShader, shadeShader } from './rubble.glsl'
import { stones } from '../light/stones'
import { pipelineOf } from '../light/pipeline'

/** Tiles kept on the graphics card. */
const keep = 260
/** Triangles kept around the camera. About a quarter are in view. */
const budget = 800_000
/** How far stones sink at most when the camera is far from the ship. */
const deepest = () => fall(16_000)

type Node = RubbleKey & {
  name: string
  size: number
  low: number
  high: number
  meshes: Mesh[]
  rows?: RawTexture
  data?: RubbleData
  face?: ReturnType<Faces['add']>
  triangles: number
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
  fine: (x: number, z: number) => boolean,
  ask: (key: RubbleKey) => void,
) {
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
  const materials = [rock, shade]
  let faces: Faces | undefined
  const seen: Seen[] = []
  let drawn = 0,
    change = 0
  const nodes = new Map<string, Node>()
  let frame = 0,
    waiting = 0,
    issued = 0,
    disposed = false,
    shown = new Set<Node>(),
    stale = true,
    detail: number = split[0]
  const last = new Vector3(Infinity, 0, 0)
  const forward = Vector3.Forward(scene.useRightHandedSystem)
  const gaze = new Vector3(),
    lastGaze = new Vector3()

  for (const material of materials)
    material.onBindObservable.add((mesh) => {
      const n = mesh.metadata as { rows: RawTexture; origin: Vector3 }
      const effect = material.getEffect()
      effect.setTexture('stones', n.rows)
      effect.setVector3('origin', n.origin)
      if (material === shade) return
      const face = (mesh.metadata as { node: Node }).node.face
      effect.setFloat('faced', face ? 1 : 0)
      effect.setTexture('patches', face?.texture ?? n.rows)
      effect.setTexture('rock_tone', faces?.tone ?? n.rows)
      effect.setTexture('rock_form', faces?.form ?? n.rows)
    })

  function node(level: number, x: number, z: number, parent?: Node) {
    const name = `${level}:${x}:${z}`
    let n = nodes.get(name)
    if (!n) {
      n = {
        level,
        x,
        z,
        name,
        size: side * 2 ** level,
        low: parent?.low ?? 0,
        high: parent?.high ?? 4000,
        meshes: [],
        triangles: 0,
        asked: false,
        ready: false,
        used: frame,
      }
      nodes.set(name, n)
    }
    if (!n.ready && parent) {
      n.low = parent.low
      n.high = parent.high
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

  function receive(key: RubbleKey, d: RubbleData) {
    const n = nodes.get(`${key.level}:${key.x}:${key.z}`)
    if (!n?.asked || n.ready) return
    n.asked = false
    waiting--
    stale = true
    dispatch()
    if (n.used < frame) {
      nodes.delete(n.name)
      return
    }
    n.ready = true
    if (!d.stones.length) return
    n.low = d.low
    n.high = d.high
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
    const shape = new Geometry('Stones ' + n.name, scene)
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
    const bounds = new BoundingInfo(
      new Vector3((n.x - 0.02) * n.size - 3, d.low - deepest(), (n.z - 0.02) * n.size - 3),
      new Vector3((n.x + 1.02) * n.size + 3, d.high, (n.z + 1.02) * n.size + 3),
    )
    n.meshes = materials.map((material) => {
      const mesh = new Mesh(material.name + ' ' + n.name, scene)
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
    nodes.delete(n.name)
  }

  const wanted: { n: Node; rank: number }[] = []
  // Refill between frames. A camera move replaces only the unsent work.
  function dispatch() {
    while (waiting < 3 && issued < 6 && wanted.length) {
      const { n } = wanted.shift()!
      n.asked = true
      waiting++
      issued++
      ask({ level: n.level, x: n.x, z: n.z })
    }
  }
  /** Collect what to draw below a node. False if part of it is missing. */
  function visit(n: Node, eye: Vector3, out: Node[], group?: number, measured = true): boolean {
    // planet/stones.rs accepts origins in [-20000, 19900) on both axes.
    // A western or northern parent can start outside yet have valid children.
    const first = Math.min(n.x, n.z) * n.size
    if (first + n.size <= -20_000 || Math.max(n.x, n.z) * n.size >= 19_900) return true
    const partial = first < -20_000
    const d = distance(n, eye)
    const reach = 9 / smallest(detail)
    if (d > reach) return true
    // Cover the whole view first. Finer siblings share one rank because
    // none can replace the parent until the entire group has arrived.
    const rank = group ?? d / reach - 2
    // A parent's measured heights can put the entire branch out of reach.
    // Wait for those before requesting children, but use cached ones now.
    if (measured && !partial && !n.ready && !n.asked) wanted.push({ n, rank })
    if (n.level > 0 && (partial || d < detail * n.size)) {
      const at = out.length
      // Favour the nearest group and the view ahead by up to half a diagonal.
      const x = (n.x + 0.5) * n.size - eye.x,
        z = (n.z + 0.5) * n.size - eye.z
      const under = Math.floor(eye.x / n.size) === n.x && Math.floor(eye.z / n.size) === n.z
      const facing = under ? 1 : (x * gaze.x + z * gaze.z) / Math.max(1, Math.hypot(x, z))
      const priority = Math.max(rank, d / n.size - Math.SQRT1_2 * facing)
      let whole = true
      for (let k = 0; k < 4; k++) {
        const child = node(n.level - 1, 2 * n.x + (k & 1), 2 * n.z + (k >> 1), n)
        whole = visit(child, eye, out, priority, measured && (n.ready || partial)) && whole
      }
      if (whole) return true
      // Until all four quarters are here the coarse tile stays.
      out.length = at
    }
    if (partial) return true
    if (!n.ready) return false
    out.push(n)
    return true
  }

  /** Stones stand on the finest ground. Coarse ground, there while a place
   * loads, cuts the corners of a mountain and would leave them in the air. */
  function stand() {
    for (const n of shown) {
      const on = fine((n.x + 0.5) * n.size, (n.z + 0.5) * n.size)
      for (const mesh of n.meshes) if (mesh.isEnabled(false) !== on) mesh.setEnabled(on)
    }
  }
  /** Sharpen the rock that the camera sees, a little each frame. */
  function sharpen(eye: Vector3, pixel: number) {
    if (!faces) return
    seen.length = 0
    const planes = scene.frustumPlanes
    for (const n of shown) {
      if (!n.face || !n.data) continue
      const gap = distance(n, eye)
      if (9 < 40 * pixel * gap || (planes && !n.meshes[0].isInFrustum(planes))) continue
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
    choose(eye)
    stand()
    sharpen(eye, pixel)
  }
  function choose(eye: Vector3) {
    const still = !stale && Vector3.DistanceSquared(eye, last) < 1
    if (still && !wanted.length) return
    scene.activeCamera?.getDirectionToRef(forward, gaze)
    if (still && Vector3.DistanceSquared(gaze, lastGaze) < 0.03) return
    lastGaze.copyFrom(gaze)
    last.copyFrom(eye)
    frame++
    issued = waiting
    wanted.length = 0
    const out: Node[] = [],
      size = side * 2 ** top,
      reach = 9 / smallest(detail)
    const from = (v: number) => Math.floor((v - reach) / size),
      to = (v: number) => Math.floor((v + reach) / size)
    for (let z = from(eye.z); z <= to(eye.z); z++)
      for (let x = from(eye.x); x <= to(eye.x); x++) visit(node(top, x, z), eye, out)
    const next = new Set(out)
    for (const n of shown) if (!next.has(n)) for (const mesh of n.meshes) mesh.setEnabled(false)
    if (next.size !== shown.size || [...next].some((n) => !shown.has(n))) change++
    shown = next
    // Where stones lie thick, all of them are drawn a little coarser.
    if (!wanted.length && !waiting) {
      let sum = 0
      for (const n of shown) sum += n.triangles
      const before = detail
      if (sum > budget) detail = Math.max(split[1], detail * Math.max(0.8, Math.sqrt(budget / sum)))
      else if (sum < 0.6 * budget) detail = Math.min(split[0], detail * 1.08)
      if (detail !== before) {
        stale = true
        for (const material of materials) material.setFloat('smallest', smallest(detail))
        return
      }
    }
    wanted.sort((a, b) => a.rank - b.rank || b.n.level - a.n.level)
    stale = false
    dispatch()
    if (nodes.size > keep) {
      // Empty placeholders from zooming over a new area have no GPU cost.
      // Discard abandoned ones before evicting any completed tiles.
      const old: Node[] = []
      let resident = 0
      for (const n of nodes.values()) {
        if (n.ready) resident++
        if (n.used === frame || n.asked) continue
        if (n.ready) old.push(n)
        else nodes.delete(n.name)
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
      for (const n of nodes.values()) face(n)
    },
    get stats() {
      let triangles = 0,
        draws = 0
      for (const n of shown)
        if (n.meshes.length) {
          draws++
          triangles += n.triangles
        }
      return {
        tiles: draws,
        triangles,
        kept: nodes.size,
        waiting,
        wanted: wanted.length,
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
          Math.abs((n.x + 0.5) * n.size - east) < reach + n.size / 2 + 5 &&
          Math.abs((n.z + 0.5) * n.size - south) < reach + n.size / 2 + 5
        )
          yield n.data
    },
    get complete() {
      return !stale && !waiting && !wanted.length
    },
    dispose() {
      if (disposed) return
      disposed = true
      shown.clear()
      seen.length = wanted.length = waiting = 0
      for (const n of [...nodes.values()]) drop(n)
      faces?.dispose()
      for (const material of materials) material.dispose()
    },
  }
}
