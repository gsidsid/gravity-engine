/** Draws the ships, wrecks and debris of a shared world. All ships and pieces of one design
 * are one draw call, however many parts are damaged. */
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { gpu } from '../gpu/device'
import type { Scene } from '@babylonjs/core/scene'
import type { Projection } from '../../../host/sdk/flight.js'
import type { Debris } from '../../../host/sdk/generated/operations_pb.js'
import { bodies, debrisMotion, moved, runs, type Body, type Motion } from './bodies.ts'
import { geometry, neighbours, placed, turned, type Design, type Triple } from './design.ts'
import { MARKS, Wear, width } from './wear.ts'

const ROWS = 256
/** How long a mark, a torn edge and a fragment stay hot, in seconds. */
const COOLS = 2.2
const SHARDS = 4096
const SPARKS = 4096
const GONE = 14

/** All ships and pieces of one design. */
class Kind {
  readonly mesh: Mesh
  readonly next: [number, number][]
  private readonly rows: Float32Array
  private readonly texture: RawTexture
  private readonly across: number
  private matrices = new Float32Array(16 * ROWS)
  private count = 0
  constructor(
    readonly design: Design,
    id: number,
    scene: Scene,
  ) {
    this.next = neighbours(design)
    this.across = width(design.parts.length)
    this.rows = new Float32Array(4 * this.across * ROWS)
    this.texture = RawTexture.CreateRGBATexture(
      this.rows,
      this.across,
      ROWS,
      scene,
      false,
      false,
      Constants.TEXTURE_NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_FLOAT,
    )
    const { positions, normals, indices, wearPart } = geometry(design)
    const mesh = new Mesh(`design ${id}`, scene)
    const data = new VertexData()
    Object.assign(data, { positions, normals, indices })
    data.applyToMesh(mesh)
    mesh.setVerticesBuffer(new VertexBuffer(scene.getEngine(), wearPart, 'wearPart', { stride: 4 }))
    // Only the hull needs the local compiler for Wear's GLSL injections.
    const material = new PBRMaterial(`hull ${id}`, scene, true)
    material.metallic = 0.12
    material.roughness = 0.48
    material.albedoColor = Color3.White()
    material.backFaceCulling = false
    const wear = new Wear(material)
    wear.rows = this.texture
    mesh.material = material
    mesh.alwaysSelectAsActiveMesh = true
    const numbers = Float32Array.from({ length: ROWS }, (_, i) => i)
    mesh.thinInstanceSetBuffer('matrix', this.matrices, 16, false)
    mesh.thinInstanceSetBuffer('wearRow', numbers, 1, true)
    mesh.thinInstanceCount = 0
    this.mesh = mesh
  }
  begin() {
    this.count = 0
  }
  add(body: Body, place: Triple, turn: number[], atUs: bigint) {
    if (this.count === ROWS) return
    const { design, rows } = this
    const start = 4 * this.across * this.count
    const since = (us: bigint) => Math.max(0, Number(atUs - us) / 1e6)
    const fresh = body.bornUs ? Math.exp(-since(body.bornUs) / COOLS) : 0
    const has = (i: number) => i < 0 || !body.parts || body.parts.has(i)
    let own = 0
    design.parts.forEach((_, i) => {
      const at = start + 4 * i
      if (!has(i)) return void rows.fill(0, at, at + 4)
      const level = 4 * (body.packed ? own++ : i)
      const { levels } = body
      rows[at] = ((levels[level] ?? 0) + 256 * (levels[level + 1] ?? 0)) / 65535
      rows[at + 1] = (levels[level + 3] ?? 0) / 255
      const [front, back] = this.next[i].map((n) => !has(n))
      const glow = Math.min(1, Math.max(0, ((body.skinK?.[i] ?? 290) - 700) / 500))
      rows[at + 2] = Math.max(glow, front || back ? fresh : 0)
      rows[at + 3] = 1 + Number(front) + 2 * Number(back)
    })
    let at = start + 4 * design.parts.length
    rows.fill(0, at, at + 8 * MARKS)
    for (const mark of body.marks.slice(-MARKS)) {
      const part = design.parts[mark.part]
      if (!part || !has(mark.part)) continue
      const p = placed(part, mark.pointM)
      const n = turned(part.turn, mark.normal)
      const heat = mark.atUs ? Math.exp(-since(mark.atUs) / COOLS) : 0
      rows.set([...p, Math.max(mark.sizeM, 0.12), ...n, heat], at)
      at += 8
    }
    const [x, y, z, w] = turn
    const center = turned(turn, body.center ?? design.center)
    const matrix = Matrix.Compose(
      Vector3.One(),
      new Quaternion(x, y, z, w),
      new Vector3(place[0] - center[0], place[1] - center[1], place[2] - center[2]),
    )
    matrix.copyToArray(this.matrices, 16 * this.count++)
  }
  end() {
    this.mesh.thinInstanceCount = this.count
    this.mesh.setEnabled(this.count > 0)
    if (!this.count) return
    this.mesh.thinInstanceBufferUpdated('matrix')
    const texture = this.texture.getInternalTexture()
    const used = this.rows.subarray(0, 4 * this.across * this.count)
    const engine = gpu(this.mesh.getEngine())
    if (texture) engine.updateTextureData(texture, used, 0, 0, this.across, this.count)
  }
}

/** The same numbers for everyone who has the same seed. */
function dice(seed: bigint) {
  let a = Number(seed & 0xffffffffn) ^ Number((seed >> 32n) & 0xffffffffn)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
interface Fragment {
  from: Triple
  velocity: Triple
  spin: Triple
  turn: number[]
  size: Triple
  shade: number
  lasts: number
}
interface Burst {
  motion: Motion
  shards: Fragment[]
  sparks: Fragment[]
}
function burst(d: Debris, design: Design): Burst {
  const motion = debrisMotion(d)
  const random = dice(d.seed)
  const parts = [...runs(d.piece?.parts ?? [])].filter((i) => design.parts[i])
  const center = d.piece?.centerM.length ? d.piece.centerM : design.center
  const way = (): Triple => {
    const z = 2 * random() - 1
    const a = 2 * Math.PI * random()
    const r = Math.sqrt(1 - z * z)
    return [r * Math.cos(a), r * Math.sin(a), z]
  }
  const make = (i: number, spark: boolean): Fragment => {
    const part = design.parts[i]
    const inside = part.half.map((h) => h * (2 * random() - 1))
    const p = placed(part, inside)
    const from = turned(motion.turn, [p[0] - center[0], p[1] - center[1], p[2] - center[2]])
    const [sx, sy, sz] = motion.spin
    const [x, y, z] = from
    const turning = [sy * z - sz * y, sz * x - sx * z, sx * y - sy * x]
    const out = way()
    const speed = spark ? 3 + 22 * random() ** 3 : 0.3 + 3.4 * random() ** 2
    const span = Math.min(1.3, Math.max(...part.half)) * (0.12 + 0.5 * random() ** 2)
    const spin = way().map((s) => s * 5 * random()) as Triple
    const tilt = [...way(), 2 * random() - 1]
    const long = Math.hypot(...tilt)
    return {
      from,
      velocity: out.map((o, k) => o * speed + turning[k] + motion.velocity[k]) as Triple,
      spin,
      turn: tilt.map((t) => t / long),
      size: spark ? [0.012, 0.012, 1] : [span, span * (0.35 + 0.6 * random()), span * 0.08],
      shade: random(),
      lasts: spark ? 0.35 + 1.9 * random() ** 2 : GONE * (0.6 + 0.4 * random()),
    }
  }
  const each = Math.min(14, Math.max(4, Math.ceil(260 / Math.max(1, parts.length))))
  const shards = parts.flatMap((i) => Array.from({ length: each }, () => make(i, false)))
  const sparks = parts.flatMap((i) => Array.from({ length: each * 2 }, () => make(i, true)))
  return { motion, shards: shards.slice(0, 700), sparks: sparks.slice(0, 900) }
}
function plate(scene: Scene) {
  // A bent, uneven piece of sheet metal.
  const outline = [
    [-1, -0.7],
    [0.1, -1],
    [0.9, -0.4],
    [0.6, 0.5],
    [-0.1, 0.8],
    [-0.8, 0.3],
  ]
  const positions = [0, 0, 1.6]
  for (const [x, y] of outline) positions.push(x, y, -1.8 * x * y)
  const indices: number[] = []
  for (let i = 1; i <= 6; i++) indices.push(0, i, (i % 6) + 1)
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals)
  const mesh = new Mesh('shards', scene)
  const data = new VertexData()
  Object.assign(data, { positions, indices, normals })
  data.applyToMesh(mesh)
  return mesh
}

export class FleetView {
  private readonly kinds = new Map<number, Kind>()
  private readonly bursts = new Map<bigint, Burst>()
  private readonly shards: Mesh
  private readonly sparks: Mesh
  private readonly shardAt = new Float32Array(16 * SHARDS)
  private readonly shardColor = new Float32Array(4 * SHARDS)
  private readonly sparkAt = new Float32Array(16 * SPARKS)
  private readonly sparkColor = new Float32Array(4 * SPARKS)
  private current: Body[] = []

  constructor(scene: Scene, designs: Record<string, Design>) {
    for (const [id, design] of Object.entries(designs))
      this.kinds.set(Number(id), new Kind(design, Number(id), scene))
    this.shards = plate(scene)
    const metal = new PBRMaterial('shards', scene)
    metal.metallic = 0.2
    metal.roughness = 0.5
    metal.backFaceCulling = false
    metal.twoSidedLighting = true
    this.shards.material = metal
    this.sparks = plate(scene)
    this.sparks.name = 'sparks'
    const light = new PBRMaterial('sparks', scene)
    light.unlit = true
    light.backFaceCulling = false
    this.sparks.material = light
    for (const [mesh, at, color] of [
      [this.shards, this.shardAt, this.shardColor],
      [this.sparks, this.sparkAt, this.sparkColor],
    ] as const) {
      mesh.alwaysSelectAsActiveMesh = true
      mesh.thinInstanceSetBuffer('matrix', at, 16, false)
      mesh.thinInstanceSetBuffer('color', color, 4, false)
      // One that has no size. The material looks at the first draw whether there are colors.
      mesh.thinInstanceCount = 1
    }
  }
  /** Every frame that arrives, in order. Debris is only told once. */
  take(view: Projection, atUs: bigint) {
    this.current = bodies(view, atUs, (id) => this.kinds.get(id)?.design.parts.length ?? 0)
    for (const [seed, d] of view.debris) {
      const kind = this.kinds.get(Number(d.piece?.design ?? 0))
      if (kind && !this.bursts.has(seed)) this.bursts.set(seed, burst(d, kind.design))
    }
    for (const [seed, b] of this.bursts)
      if (Number(atUs - b.motion.atUs) > GONE * 1e6) this.bursts.delete(seed)
  }
  forget() {
    this.bursts.clear()
    this.current = []
  }
  /** Draw these in place of what the last frame told. */
  pose(current: Body[]) {
    this.forget()
    this.current = current
  }
  places(atUs: bigint) {
    return this.current.map((b) => ({ key: b.key, design: b.design, ...moved(b.motion, atUs) }))
  }
  /** Draw everything at a time. `origin` is the place that the scene has at its zero. */
  draw(atUs: bigint, origin: Triple) {
    const local = (p: Triple): Triple => [p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]]
    this.kinds.forEach((k) => k.begin())
    for (const body of this.current) {
      const { place, turn } = moved(body.motion, atUs)
      this.kinds.get(body.design)?.add(body, local(place), turn, atUs)
    }
    this.kinds.forEach((k) => k.end())
    let shards = 0,
      sparks = 0
    const scale = new Vector3(),
      at = new Vector3(),
      turned = new Quaternion()
    const toward = new Vector3()
    for (const { motion, shards: plates, sparks: lights } of this.bursts.values()) {
      const t = Number(atUs - motion.atUs) / 1e6
      if (t < 0) continue
      const start = local(motion.place)
      for (const f of plates) {
        if (t > f.lasts || shards === SHARDS) continue
        const p = f.from.map((x, i) => start[i] + x + f.velocity[i] * t)
        const spun = moved(
          { atUs: 0n, place: [0, 0, 0], velocity: [0, 0, 0], turn: f.turn, spin: f.spin },
          BigInt(Math.round(t * 1e6)),
        ).turn
        const left = Math.min(1, (f.lasts - t) / 2)
        Matrix.ComposeToRef(
          scale.set(f.size[0] * left, f.size[1] * left, f.size[2] * left),
          turned.set(spun[0], spun[1], spun[2], spun[3]),
          at.set(p[0], p[1], p[2]),
          matrix,
        )
        matrix.copyToArray(this.shardAt, 16 * shards)
        const tone = f.shade < 0.35 ? 0.34 : f.shade < 0.6 ? 0.14 : 0.035
        this.shardColor.set([tone, tone * 0.97, tone * 0.93, 1], 4 * shards++)
      }
      for (const f of lights) {
        if (t > f.lasts || sparks === SPARKS) continue
        // Without air a spark flies straight on. It is drawn as long as it is fast.
        const own = f.velocity.map((v, i) => v - motion.velocity[i])
        const speed = Math.hypot(own[0], own[1], own[2])
        const p = f.from.map((x, i) => start[i] + x + f.velocity[i] * t)
        toward.set(own[0] / speed, own[1] / speed, own[2] / speed)
        Quaternion.FromUnitVectorsToRef(forward, toward, turned)
        const left = 1 - t / f.lasts
        Matrix.ComposeToRef(
          scale.set(0.022, 0.022, 0.02 * speed),
          turned,
          at.set(p[0], p[1], p[2]),
          matrix,
        )
        matrix.copyToArray(this.sparkAt, 16 * sparks)
        this.sparkColor.set([3 * left + 0.3, 1.15 * left * left, 0.24 * left ** 4, 1], 4 * sparks++)
      }
    }
    for (const [mesh, count] of [
      [this.shards, shards],
      [this.sparks, sparks],
    ] as const) {
      if (!count) mesh === this.shards ? this.shardAt.fill(0, 0, 16) : this.sparkAt.fill(0, 0, 16)
      mesh.thinInstanceCount = Math.max(1, count)
      mesh.thinInstanceBufferUpdated('matrix')
      mesh.thinInstanceBufferUpdated('color')
    }
  }
}
const matrix = new Matrix()
const forward = new Vector3(0, 0, 1)
