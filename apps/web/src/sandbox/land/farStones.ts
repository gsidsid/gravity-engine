import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3, type Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { pipelineOf } from '../light/pipeline'
import { stones } from '../light/stones'
import {
  blockBytes,
  blockCorners,
  blockShader,
  blockTriangles,
  classes,
  dot,
  over,
  squareOf,
  widthsOf,
  type BlocksData,
  type BlocksKey,
} from './blocks'
import { fall } from './curve'
import { fading } from '../view/detail'

/** Triangles of all blocks around the camera, of which about a quarter are in
 * view. Where stones lie thicker, all of them go a little sooner. */
const budget = 1_600_000
const each = blockTriangles.length / 3
/** Squares kept on the graphics card. */
const keep = 900
/** Squares asked for at a time. */
const flying = 3
const deepest = () => fall(16_000)

type Square = BlocksKey & {
  name: string
  side: number
  low?: number
  high?: number
  mesh?: Mesh
  buffer?: Buffer
  count: number
  asked: boolean
  ready: boolean
  used: number
}

/** Loose rock beyond its triangles, down to a few pixels. */
export function createFarStones(
  root: TransformNode,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  aperture: Vector4,
  coordinate: readonly [(v: number) => number, (v: number) => number],
  ground: (x: number, z: number) => number | undefined,
  terrain: RawTexture,
  ask: (key: BlocksKey) => void,
) {
  const scene = root.getScene(),
    engine = scene.getEngine()
  const far = ['far0', 'far1', 'far2', 'far3']
  const material = new ShaderMaterial(
    'Far rock',
    scene,
    pipelineOf(scene) ? stones(blockShader) : blockShader,
    {
      ...common,
      attributes: ['corner', 'place', 'lie', 'turn', 'slope', 'wet', 'paint', 'sides', ...far],
      uniforms: [
        ...common.uniforms,
        ...['soil', 'arid', 'origin', 'aperture', 'smallest', 'detailGrain', 'extent'],
      ],
      samplers: [...common.samplers, 'terrain', 'cover', 'grit', 'rock_tone', 'rock_form'],
    },
  )
  material.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation
  material.setTexture('terrain', terrain).setVector4('aperture', aperture)
  // Blocks have no picture of their own, but the shader names both textures.
  material.setTexture('rock_tone', terrain).setTexture('rock_form', terrain)
  material.onBindObservable.add((mesh) => {
    material.getEffect().setVector3('origin', mesh.metadata.origin as Vector3)
  })
  const corners = new Buffer(engine, blockCorners, false, 4)
  const index = engine.createIndexBuffer(blockTriangles)

  const squares = new Map<string, Square>()
  const last = new Vector3(Infinity, 0, 0)
  let frame = 0,
    waiting = 0,
    stale = true,
    /** Above 1 where stones lie too thick to draw them all. */
    strain = 1,
    chosen = 0,
    shown = new Set<Square>()

  function square(level: number, x: number, z: number) {
    const name = `${level}:${x}:${z}`
    let s = squares.get(name)
    if (!s) {
      s = { level, x, z, name, side: squareOf(level), count: 0, asked: false, ready: false, used: frame }
      squares.set(name, s)
    }
    s.used = frame
    return s
  }
  function drop(s: Square) {
    s.mesh?.dispose()
    s.buffer?.dispose()
    squares.delete(s.name)
  }

  function receive(key: BlocksKey, d: BlocksData) {
    waiting--
    stale = true
    const s = squares.get(`${key.level}:${key.x}:${key.z}`)
    if (!s) return
    s.ready = true
    s.count = d.stones.length / blockBytes
    if (!s.count) return
    s.low = d.low
    s.high = d.high
    const rows = new Float32Array(d.stones.buffer, d.stones.byteOffset, d.stones.length / 4)
    for (let k = 0; k < rows.length; k += blockBytes / 4) {
      rows[k + 6] = coordinate[0](d.origin[0] + rows[k])
      rows[k + 7] = coordinate[1](d.origin[2] + rows[k + 2])
    }
    const shape = new Geometry('Far stones ' + s.name, scene)
    shape.setVerticesBuffer(corners.createVertexBuffer('corner', 0, 4), blockCorners.length / 4)
    const buffer = (s.buffer = new Buffer(engine, d.stones, false, blockBytes, false, true, true))
    const part = (kind: string, offset: number, size: number, type: number) =>
      shape.setVerticesBuffer(
        new VertexBuffer(engine, buffer, kind, {
          size,
          type,
          normalized: type !== VertexBuffer.FLOAT,
          offset,
          useBytes: true,
          stride: blockBytes,
          instanced: true,
        } as never),
      )
    part('place', 0, 4, VertexBuffer.FLOAT)
    part('lie', 16, 4, VertexBuffer.FLOAT)
    part('turn', 32, 4, VertexBuffer.BYTE)
    part('slope', 36, 2, VertexBuffer.BYTE)
    part('wet', 38, 2, VertexBuffer.UNSIGNED_BYTE)
    part('paint', 40, 4, VertexBuffer.UNSIGNED_BYTE)
    part('sides', 44, 4, VertexBuffer.UNSIGNED_BYTE)
    far.forEach((kind, i) => part(kind, 48 + 4 * i, 4, VertexBuffer.UNSIGNED_BYTE))
    index.references++
    shape.setIndexBuffer(index, blockCorners.length / 4, blockTriangles.length, false)
    const mesh = (s.mesh = new Mesh('Far stones ' + s.name, scene))
    mesh.parent = root
    mesh.isPickable = false
    mesh.material = material
    mesh.metadata = { skipRadiance: true, origin: Vector3.FromArray(d.origin) }
    shape.applyToMesh(mesh)
    // Babylon only makes this by itself for meshes that have positions.
    mesh.subMeshes = []
    new SubMesh(0, 0, blockCorners.length / 4, 0, blockTriangles.length, mesh, undefined, false)
    mesh.forcedInstanceCount = s.count
    // The ground drawn far away can lie higher or lower than the true one.
    const slack = 0.05 * s.side
    mesh.setBoundingInfo(
      new BoundingInfo(
        new Vector3(s.x * s.side - 8, d.low - slack - deepest(), s.z * s.side - 8),
        new Vector3((s.x + 1) * s.side + 8, d.high + slack, (s.z + 1) * s.side + 8),
      ),
    )
    mesh.setEnabled(false)
  }

  const wanted: { s: Square; rank: number }[] = []
  /** `smallest`: width over distance down to which stones have triangles. */
  function choose(eye: Vector3, smallest: number) {
    const least = fading.to * dot() * strain
    if (!stale && Vector3.DistanceSquared(eye, last) < 1 && Math.abs(least / chosen - 1) < 0.05) return
    last.copyFrom(eye)
    chosen = least
    frame++
    wanted.length = 0
    const next = new Set<Square>()
    for (let level = 0; level < classes; level++) {
      const side = squareOf(level),
        [wide, narrow] = widthsOf(level)
      const reach = wide / least,
        within = narrow / (over[1] * smallest)
      const from = (v: number) => Math.floor((v - reach) / side),
        to = (v: number) => Math.floor((v + reach) / side)
      for (let z = from(eye.z); z <= to(eye.z); z++)
        for (let x = from(eye.x); x <= to(eye.x); x++) {
          const gap = (v: number, k: number) => Math.max(k * side - v, v - (k + 1) * side, 0)
          const most = (v: number, k: number) => Math.max(Math.abs(k * side - v), Math.abs((k + 1) * side - v))
          const flat = Math.hypot(gap(eye.x, x), gap(eye.z, z))
          if (flat > reach) continue
          const known = squares.get(`${level}:${x}:${z}`)
          const guess = known?.high === undefined ? ground((x + 0.5) * side, (z + 0.5) * side) : undefined
          const top = known?.high ?? (guess ?? eye.y) + 0.5 * side,
            foot = known?.low ?? (guess ?? eye.y) - 0.5 * side
          if (Math.hypot(flat, Math.max(foot - eye.y, eye.y - top, 0)) > reach) continue
          // All of its stones are still drawn with their triangles.
          const deep = Math.max(Math.abs(foot - eye.y), Math.abs(eye.y - top))
          if (Math.hypot(most(eye.x, x), most(eye.z, z), deep) < within) continue
          const s = square(level, x, z)
          if (s.ready) next.add(s)
          else if (!s.asked) wanted.push({ s, rank: flat / side + 0.4 * level })
        }
    }
    for (const s of shown) if (!next.has(s)) s.mesh?.setEnabled(false)
    for (const s of next) if (!shown.has(s)) s.mesh?.setEnabled(true)
    shown = next
    if (!wanted.length && !waiting) {
      const sum = each * [...shown].reduce((n, s) => n + s.count, 0)
      const before = strain
      if (sum > budget) strain = Math.min(3, strain * 1.06)
      else if (sum < 0.7 * budget) strain = Math.max(1, strain / 1.06)
      stale = strain !== before
      if (stale) return
    }
    wanted.sort((a, b) => a.rank - b.rank)
    for (const { s } of wanted) {
      if (waiting >= flying) break
      s.asked = true
      waiting++
      ask({ level: s.level, x: s.x, z: s.z })
    }
    stale = wanted.length > 0
    if (squares.size > keep) {
      const old = [...squares.values()].filter((s) => s.used < frame && s.ready)
      old.sort((a, b) => a.used - b.used)
      for (const s of old.slice(0, squares.size - keep)) drop(s)
    }
  }
  return {
    material,
    receive,
    /** `eye` in site metres, and the least width over distance of a stone that
     * has its own triangles. */
    update(eye: Vector3, smallest: number) {
      choose(eye, smallest)
      material.setFloat('smallest', smallest).setFloat('detailGrain', dot() * strain)
    },
    /** Width over distance of a stone that is half gone. */
    get smallest() {
      return ((fading.from + fading.to) / 2) * dot() * strain
    },
    get complete() {
      return !stale && !waiting
    },
    get stats() {
      let count = 0,
        draws = 0
      for (const s of shown)
        if (s.count) {
          draws++
          count += s.count
        }
      const inView = [...shown].filter((s) => s.mesh && scene.frustumPlanes && s.mesh.isInFrustum(scene.frustumPlanes))
      return {
        squares: draws,
        stones: count,
        triangles: each * count,
        seen: inView.length,
        seenTriangles: each * inView.reduce((n, s) => n + s.count, 0),
        kept: squares.size,
        waiting,
        wanted: wanted.length,
        strain,
      }
    },
    dispose() {
      for (const s of [...squares.values()]) drop(s)
      corners.dispose()
      material.dispose()
    },
  }
}
