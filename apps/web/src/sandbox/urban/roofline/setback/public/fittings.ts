import type { Terrace } from '../lot'
import { bronze, down, level, signs, seal, zinc, X, Y, Z } from '../../../commons/district'
import { metal } from '../../../../port/metalwork'
import { type Coating, type V } from '../../../../vessel/geometry'
import { sweep } from '../../../terminal/profiles'
import { inscription } from '../../../estates/front'

export const sail = metal.grit(0xd7cfb9)
export const slate = metal.carbon(0x243038)
export const verdigris = metal.satin(0x506a69)
export const amber = metal.optic(0xffdd9d)
export const indigo = metal.enamel(0x394655)
export const cinnabar = metal.enamel(0x984c3a)
export const aqua = metal.glass(0x46727a)
export const ash = metal.grit(0x987354)
export const bronzeWood = metal.grit(0x6d4935)
export const brass = metal.turned(0xb29870)
export const vertical: [V, V, V] = [Y, Z, X]

// Pressed / laminated profiles in plan. Roll the edge of a cushion, or
// rake a control face toward a reader without rotating its foundation.
export function slab(
  s: Terrace,
  skin: Coating,
  x: number,
  y: number,
  z: number,
  width: number,
  h: number,
  depth: number,
  radius: number,
  pitch = 0,
  round = 0,
) {
  const { d } = s
  if (!d.fine && !pitch) {
    d.box(skin, x, y, z, width, h, depth)
    return
  }
  const n = d.fine ? 2 : 1
  const r = Math.min(radius, 0.487 * width, 0.487 * depth)
  const loop = (rise: number, turn: number) => {
    const p: V[] = []
    for (let side = 0; side < 4; side++) {
      const u = (side === 0 || side === 3 ? 1 : -1) * (width * 0.5 - r)
      const v = (side < 2 ? 1 : -1) * (depth * 0.5 - r)
      for (let j = 0; j <= n; j++) {
        const a = (side + j / n) * Math.PI * 0.5
        const q = v + (r - turn) * Math.sin(a)
        p.push([x + u + (r - turn) * Math.cos(a), y + rise + pitch * q, z + q])
      }
    }
    return p
  }
  const rim = d.fine ? Math.min(0.445 * h, round, r * 0.732) : 0
  const courses = [loop(-h * 0.5, 0), loop(h * 0.5 - rim, 0)]
  if (rim) courses.push(loop(h * 0.5, rim))
  sweep(d.g, courses, [skin], skin)
}

// An extrusion runs along X. Each station owns both the shield and the
// soffit, so the return silhouette is intact all the way up the approach.
export type Station = [x: number, y: number, back: number, lip: number]
export function blade(
  s: Terrace,
  coat: Coating,
  stations: Station[],
  thickness = 0.122,
  lining = s.d.p.rib,
) {
  const { d } = s
  const rings: V[][] = stations.map(([x, y, b, l]) => [
    [x, y, b],
    [x, y, l],
    [x, y + thickness, l],
    [x, y + thickness, b],
  ])
  if (d.mid) {
    sweep(d.g, rings, [lining, d.iron, coat, d.p.frame], d.iron)
    return
  }
  for (let i = 1; i < rings.length; i++) {
    const l = rings[i - 1],
      r = rings[i]
    d.t.face([l[3], l[2], r[2], r[3]], coat, Y)
    d.t.face([l[1], l[2], r[2], r[1]], d.iron, Z)
  }
}

export function cheek(
  s: Terrace,
  m: Coating,
  x: number,
  y: number,
  z: number,
  depth: number,
  w = 0.194,
) {
  const { d } = s
  if (d.mid) {
    d.box(m, x, y / 2, z, w, y, depth, d.fine ? 0.027 : 0)
    if (d.fine) {
      d.box(seal, x, 0.028, z, w + 0.11, 0.057, depth + 0.067, 0.012)
      d.box(zinc, x, 0.22, z, w + 0.023, 0.066, depth + 0.021, 0.008)
    }
  } else {
    const q: V[] = [
      [x, 0, z - depth / 2],
      [x, 0, z + depth / 2],
      [x, y, z + depth / 2],
      [x, y, z - depth / 2],
    ]
    d.t.face(q, m, X)
    d.t.face(q, m, [-1, 0, 0])
  }
}

// Lower face only. The main lighting reader uses the actual emitting area
// of the insert, so an opaque die-cast housing masks the edge and top.
export function hood(s: Terrace, x: number, y: number, z: number, w: number, ink: Coating = amber) {
  const { d } = s
  d.box(slate, x, y - 0.043, z, w + 0.091, 0.113, 0.198, d.fine ? 0.019 : 0)
  d.t.face(level(x - w * 0.5, x + w * 0.5, y - 0.104, z - 0.059, z + 0.059), ink, down)
  if (d.fine)
    for (const k of signs)
      d.box(bronze, x + k * (w * 0.5 + 0.011), y - 0.054, z, 0.049, 0.113, 0.217, 0.009)
}

// The seat rails span the cast iron shoes. Timber battens follow the
// shallow seat pan and the reclined back. Arm rests sit above the outer legs.
export function settle(s: Terrace, x: number, z: number, w: number) {
  const { d } = s
  const { t, fine } = d
  for (const hand of signs) {
    const a = x + hand * (w * 0.5 - 0.213)
    if (!fine) {
      d.box(d.p.frame, a, 0.203, z, 0.101, 0.406, 0.476)
    } else {
      t.loft(
        d.p.frame,
        [
          [0, 0.276, 0.105, 0.042],
          [0.049, 0.262, 0.096, 0.042],
          [0.109, 0.077, 0.054, 0.023],
          [0.283, 0.069, 0.048, 0.026],
          [0.372, 0.257, 0.047, 0.023],
          [0.426, 0.254, 0.041, 0.021],
        ],
        [a, 0, z],
        vertical,
      )
      t.beam(zinc, [a, 0.373, z - 0.192], [a, 0.921, z - 0.348], 0.064, 0.051)
      t.beam(brass, [a, 0.441, z + 0.164], [a, 0.643, z + 0.221], 0.044, 0.037)
      slab(s, bronzeWood, a, 0.663, z - 0.027, 0.074, 0.045, 0.585, 0.035, -0.041)
    }
  }
  if (!fine) {
    d.box(ash, x, 0.426, z, w, 0.078, 0.533)
    d.box(bronzeWood, x, 0.724, z - 0.262, w, 0.589, 0.095)
    return
  }
  const wood = d.ice ? d.p.rib : ash
  for (let i = -2; i <= 2; i++) {
    const y = 0.427 + 0.004 * i * i
    slab(s, i === -2 ? bronzeWood : wood, x, y, z + 0.104 * i, w, 0.053, 0.097, 0.024, i * 0.049)
  }
  for (let i = 0; i < 4; i++) {
    const v = z - 0.201 - 0.031 * i
    t.loft(
      i === 3 ? bronzeWood : wood,
      [
        [-w / 2, 0.052, 0.026, 0.009],
        [w / 2, 0.052, 0.026, 0.009],
      ],
      [x, 0.552 + 0.111 * i, v],
    )
  }
}

export function placard(
  s: Terrace,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  paint: Coating,
) {
  if (!s.d.fine) return
  s.d.box(slate, x, y, z, w, 0.245, 0.041, 0.007)
  inscription(s.d.g, text, [x, y, z + 0.027], w - 0.069, 0.166, paint)
}
