import type { Imprint } from './contact'
import type { ApronModel } from './apronModel'
import type { Prepared } from './prepared'
import { type V, add, mul, sub, along } from '../vessel/geometry'
import { Works, coat, tile, carbon, steel, aluminium, safety, blue } from './kit'
import { districts, type Footprint } from './layout'

export type Motion = (seconds: number) => Pose
export type Pose = [
  x: number,
  y: number,
  z: number,
  turn?: number,
  sx?: number,
  sy?: number,
  sz?: number,
  // Road slope in the vehicle frame, metres up per horizontal metre.
  crossfall?: number,
  grade?: number,
]
type Part = (g: Works) => void
type Drawing = { create: Part; model: ApronModel }
type Approach = (nearestSquared: number, required: boolean) => Prepared | undefined
export type BuiltPart = { part: Prepared, faces: Works['faces'] }
type Order = { create: Part; poses: Pose[] }
export const terraces = [...districts.westTerraces, ...districts.eastTerraces]
export const dawn = 0xffae5b,
  running = 0xffe1ac,
  marker = 0xff4022,
  arc = 0x8bd6ed
export const zinc = 0x89857a,
  armour = 0x6d6c62,
  deck = 0x686762,
  shale = 0x494a48

export function elevation(x: number, z: number) {
  return terraces.reduce(
    (max, [a, b, u, v, h]) => (Math.abs(a - x) < u && Math.abs(b - z) < v ? Math.max(max, h - 5) : max),
    0,
  )
}

export function place([x, z, rx, rz, h]: Footprint, u: number, v: number, y: number, turn = 0): Pose {
  const base = elevation(x, z)
  return [x, base, z, turn, rx / u, (h - base) / y, rz / v]
}

/** Write the matrix of a pose at `k`. */
export function pitch(pose: Pose, buffer: Float32Array, k: number) {
  const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] = pose
  const a = (turn * Math.PI) / 2,
    c = Math.cos(a),
    s = Math.sin(a)
  // Forward follows the road tangent. Up is normal to the
  // measured contact plane. Their cross product gives an
  // orthonormal axle direction on a banked hillside.
  const fall = pose[7] ?? 0,
    grade = pose[8] ?? 0
  const right = fall || grade
  const upScale = right ? 1 / Math.sqrt(1 + fall * fall + grade * grade) : 1
  const forward = grade ? 1 / Math.sqrt(1 + grade * grade) : 1
  const ux = -(c * fall + s * grade) * upScale
  const uz = (s * fall - c * grade) * upScale
  buffer[k] = (upScale * c - uz * grade) * forward * sx
  buffer[k + 1] = (uz * s - ux * c) * forward * sx
  buffer[k + 2] = (ux * grade - upScale * s) * forward * sx
  buffer[k + 4] = ux * sy
  buffer[k + 5] = upScale * sy
  buffer[k + 6] = uz * sy
  buffer[k + 8] = s * forward * sz
  buffer[k + 9] = grade * forward * sz
  buffer[k + 10] = c * forward * sz
  buffer[k + 12] = x
  buffer[k + 13] = y
  buffer[k + 14] = z
  buffer[k + 15] = 1
}
/** Matrices of several poses. */
export function stand(poses: Pose[]) {
  const buffer = new Float32Array(16 * poses.length)
  poses.forEach((pose, i) => pitch(pose, buffer, 16 * i))
  return buffer
}

// The coarse collision volumes and all structure positions are in metres.
// Geometry is shared per manufactured part, not per district. This also
// keeps shadow draws bounded as more floors and launch arms are fitted.
// This is only the plan, for any thread. ./raise.ts builds it.
export class Yard {
  /** Enclosed, repeated buildings with an opaque outer shell. */
  readonly skyline = new Set<string>()
  readonly imprints: Imprint[] = []
  readonly liftedImprints: { marks: Imprint[], height: () => number }[] = []
  private readonly orders = new Map<string, Order>()
  private readonly paths = new Map<string, Motion[]>()
  private readonly levels = new Map<string, { create: Part; radius: number; approach?: Approach; model?: ApronModel }>()
  // Absolute-time tracks make machinery reversible through replay seeks.
  // Only these prototypes need a writeable transform buffer or moving optics.
  readonly movingLights = new Works()
  readonly lights: Works
  private ready?: (name: string) => BuiltPart | undefined
  constructor(lights: Works, ready?: (name: string) => BuiltPart | undefined) {
    this.lights = lights
    this.ready = ready
  }
  /** Supply a more detailed prototype for individual nearby instances.
   * The original lamps remain authoritative so the lighting does not pop. */
  detail(name: string, drawing: Part | Drawing, radius = 150, approach?: Approach) {
    if (!this.orders.has(name) || radius <= 0 || !Number.isFinite(radius))
      throw new Error('Invalid yard detail range ' + name)
    this.levels.set(name, typeof drawing === 'function' ? { create: drawing, radius, approach } : { ...drawing, radius })
  }
  motion(name: string, create: Part, ...tracks: Motion[]) {
    // Multiple branches of a timetable may share the same prototype.
    // Its track index must remain aligned with each appended placement.
    const existing = this.paths.get(name)
    if (existing) existing.push(...tracks)
    else this.paths.set(name, tracks)
    this.order(name, create, ...tracks.map((f) => f(0)))
  }
  order(name: string, create: Part, ...poses: Pose[]) {
    let batch = this.orders.get(name)
    if (!batch) {
      batch = { create, poses: [] }
      this.orders.set(name, batch)
    }
    batch.poses.push(...poses)
  }
  *parts(skip?: ReadonlySet<string>) {
    for (const [name, { create, poses }] of this.orders) {
      if (!poses.length || skip?.has(name)) continue
      const g = new Works()
      const ready = this.ready?.(name)
      if (ready) {
        for (const lamp of ready.part.lamps) g.lamps.push(lamp)
        for (const face of ready.faces) g.faces.push(face)
      } else create(g)
      yield { name, g, poses, tracks: this.paths.get(name), detail: this.levels.get(name), prepared: ready?.part }
    }
  }
  /** Whether anything in it changes with time or distance. */
  get lively() {
    return this.levels.size > 0 || this.paths.size > 0
  }
  /** Let go of the plan once it stands, and keep the lamps. */
  clear() {
    this.ready = undefined
    this.skyline.clear()
    this.imprints.length = 0
    this.levels.clear()
    this.paths.clear()
    this.orders.clear()
  }
}

// Horizontal octagonal terrace profiles. The offset of the centre changes
// between courses for cantilevers and leaning towers.
export type Course = [h: number, halfX: number, halfZ: number, chamfer: number, x?: number, z?: number]
export function course(g: Works, m: number, center: V, ...rows: Course[]) {
  g.g.loft(coat(m), rows, center, [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ])
}
export function slab(g: Works, m: number, p: V, size: V, k: number) {
  const [u, h, v] = mul(size, 0.5)
  course(g, m, p, [-h, u, v, k], [h, u, v, k])
}

export function facade(
  g: Works,
  id: number,
  at: V,
  span: number,
  h: number,
  axis: 'x' | 'z',
  s: number,
  tint = 0xffffff,
) {
  const [x, y, z] = at
  if (axis === 'x') {
    g.face(id, x, y, z, span, h, s, tint)
    return
  }
  const w = span * 0.5 * s,
    t = h * 0.5
  g.sheet(
    id,
    tint,
    [
      [x - w, y + t, z],
      [x + w, y + t, z],
      [x + w, y - t, z],
      [x - w, y - t, z],
    ],
    [0, 0, s],
  )
}

export function strip(g: Works, id: number, a: V, b: V, h: number, out: V) {
  const k: V = [0, h * 0.5, 0]
  g.sheet(id, 0xffffff, [add(a, k), add(b, k), sub(b, k), sub(a, k)], out)
}

export function truss(g: Works, a: V, b: V, rise: V, panels: number, thickness: number, color = steel) {
  const step = mul(sub(b, a), 1 / panels)
  g.beam(color, a, b, thickness)
  g.beam(color, add(a, rise), add(b, rise), thickness)
  for (let i = 0; i < panels; i++) {
    const p = add(a, mul(step, i))
    g.beam(color, p, add(p, rise), thickness * 0.63)
    g.beam(
      i % 5 ? color : aluminium,
      i % 2 ? add(p, rise) : p,
      i % 2 ? add(p, step) : add(add(p, rise), step),
      thickness * 0.69,
    )
  }
}

export function handrail(g: Works, a: V, b: V, n: number) {
  const top: V = [0, 1.196, 0]
  g.beam(steel, a, b, 0.199, 0.327)
  g.beam(safety, add(a, top), add(b, top), 0.119)
  for (let i = 0; i <= n; i++) {
    const p = add(a, mul(sub(b, a), i / n))
    g.beam(steel, p, add(p, top), 0.111)
  }
}
export function aerial(g: Works, p: V, h: number) {
  g.pipe(steel, p, add(p, [0, h, 0]), Math.min(0.81, h * 0.029), 7, 0.129)
  g.pipe(
    aluminium,
    add(p, [0, h * 0.673, 0]),
    add(p, [0, h * 0.799, 0]),
    Math.min(0.48, h * 0.021),
    7,
    0.291,
  )
  g.lamp(add(p, [0, h + 0.14, 0]), marker, 5.68, 1)
}
export function fan(g: Works, x: number, y: number, z: number, r: number) {
  g.box(steel, [x, y + 0.31 * r, z], [r * 2.193, r * 0.622, r * 2.17])
  g.roof(tile.turbine, x, y + 0.63 * r, z, 2 * r, 2 * r)
  g.box(blue, [x, y + 0.176 * r, z], [r * 2.287, r * 0.38, r * 2.264])
}
export function conduit(g: Works, points: V[], r: number, colour: number) {
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1],
      b = points[j],
      axis = along(a, b)
    const length = Math.hypot(...sub(a, b))
    g.g.turn(
      coat(colour),
      a,
      [
        [-0.43 * r, r],
        [length + 0.43 * r, r],
      ],
      10,
      axis,
    )
    for (const u of [r * 1.1, length - 0.92 * r])
      g.g.band(coat(carbon), a, u, u + 0.48 * r, r * 1.146, r * 0.933, 0, 10, axis)
  }
}
