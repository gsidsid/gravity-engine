// Surface tools for bent laminates, castings and soft trim. Dimensions are
// finished measurements. All normals follow the actual deformed surface.
import { metal } from '../../port/metalwork'
import {
  X, Y, Z, add, along, cross, dot, mul, sub, unit,
  type Coating, type Axes, type Shell, type V,
} from '../../vessel/geometry'

export const vertical: Axes = [Y, X, [0, 0, -1]]
export const front: Axes = [Z, X, Y]
export const lateral: Axes = [X, Y, Z]
export const tau = 2 * Math.PI
export const sides = [-1, 1] as const
export const carbon = metal.carbon(0x303638)
export const seal = metal.elastic(0x1b1f22)
export const steel = metal.satin(0x89857a)
export const alloy = metal.turned(0x848783)
export const mercury = metal.glass(0x426066)
const zinc = metal.satin(0x484e50)

export function shade(base: Coating, luminance: number, warm = 0): Coating {
  const clamp = (n: number) => Math.min(255, Math.max(0, Math.round(n)))
  const [rgb, roughness, kind] = base
  const r = clamp((rgb >>> 16) * luminance + warm)
  const g = clamp(((rgb >>> 8) & 255) * luminance + warm * 0.32)
  const b = clamp((rgb & 255) * luminance - warm * 0.59)
  return [(r << 16) + (g << 8) + b, roughness, kind]
}

type Finish = Coating | ((row: number, column: number, pos: V, normal: V) => Coating)

/** Share indices across the field, but terminate smooth normals at a fold or
 * real joint. A row is a contour. Closed contours omit their duplicate end. */
export function skin(g: Shell, rows: V[][], stock: Finish, loop = false, flip = false) {
  const count = rows[0].length, end = rows.length - 1, base = g.pos.length / 3
  for (let i = 0; i <= end; i++) {
    const r = rows[i]
    for (let k = 0; k < count; k++) {
      const prev = k ? k - 1 : loop ? count - 1 : 0
      const next = k === count - 1 ? (loop ? 0 : k) : k + 1
      const around = sub(r[next], r[prev])
      const rise = sub(rows[Math.min(end, i + 1)][k], rows[Math.max(0, i - 1)][k])
      const n = unit(flip ? cross(rise, around) : cross(around, rise))
      g.vertex(r[k], n, typeof stock === 'function' ? stock(i, k, r[k], n) : stock)
      if (i && (loop || k)) {
        const a = base + (i - 1) * count + prev, b = base + (i - 1) * count + k
        if (flip) g.idx.push(a, b, b + count, a, b + count, a + count)
        else g.idx.push(a, a + count, b + count, a, b + count, b)
      }
    }
  }
}

export function coordinate(center: V, axes: Axes, dist: number, x: number, y: number): V {
  return [
    center[0] + dist * axes[0][0] + x * axes[1][0] + y * axes[2][0],
    center[1] + dist * axes[0][1] + x * axes[1][1] + y * axes[2][1],
    center[2] + dist * axes[0][2] + x * axes[1][2] + y * axes[2][2],
  ]
}

// Cross section of a forged or injection-moulded body. The power controls
// the transition from elliptical (2) to flatter planes with generous radii.
export type Die = [distance: number, radiusA: number, radiusB: number,
  offsetA?: number, offsetB?: number, power?: number]
export function forge(g: Shell, stock: Coating, at: V, axes: Axes,
  cuts: Die[], facets: number, finish?: Finish) {
  const rows = cuts.map(([d, w, h, a = 0, b = 0, power = 3.5]) =>
    Array.from({ length: facets }, (_, j) => {
      const c = Math.cos(j * tau / facets), s = Math.sin(j * tau / facets)
      const r = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power)
      return coordinate(at, axes, d, a + w * r * c, b + h * r * s)
    }),
  )
  skin(g, rows, finish ?? stock, true)
  // A centroid fan avoids long razor triangles on a wide planar end.
  for (const s of sides) {
    const i = s < 0 ? 0 : cuts.length - 1
    const [d,,,a = 0, b = 0] = cuts[i]
    const normal = mul(axes[0], s)
    const center = g.vertex(coordinate(at, axes, d, a, b), normal, stock)
    for (const p of rows[i]) g.vertex(p, normal, stock)
    for (let k = 0; k < facets; k++) {
      const p = center + 1 + k, q = center + 1 + (k + 1) % facets
      if (s < 0) g.idx.push(center, p, q)
      else g.idx.push(center, q, p)
    }
  }
}

/** Axis of a turned screw is the normal OUT of its supporting surface.
 * The washer, outer head bevel and hexagonal drive have different finishes. */
export function socketHead(g: Shell, at: V, normal: V, r = .007, cap: Coating = steel) {
  const axis = along(at, add(at, normal))
  g.turn(zinc, at, [
    [-.23*r,.68*r],[-.23*r,1.13*r],[.134*r,1.13*r],[.18*r,.836*r],
  ], 12, axis)
  g.turn(cap, at, [
    [.116*r,.9*r],[.464*r,.874*r],[.591*r,.743*r],
  ], 12, axis)
  // Join a round shoulder to a recessed six-sided socket. The even
  // vertices lie at the corners of the drive and the odd ones bisect a flat.
  const land: V[] = [], drive: V[] = [], floor: V[] = []
  for(let k=0;k<12;k++){
    const angle = k*tau/12
    const point = (d:number, radius:number) => coordinate(at,axis,d*r,radius*r*Math.cos(angle),radius*r*Math.sin(angle))
    land.push(point(.591,.743))
    drive.push(point(.591,k%2 ? .372391 : .43))
    if(k%2===0)floor.push(point(.22,.43))
  }
  for(let j=0;j<12;j++){
    const q = (j+1)%12
    g.face([land[j],land[q],drive[q],drive[j]],cap,normal)
    if(j%2===0){
      const i=j/2
      g.face([drive[j],drive[(j+2)%12],floor[(i+1)%6],floor[i]],zinc,sub(at,drive[q]))
    }
  }
  g.face(floor,seal,normal)
}

/** Closely fitted bent tubing. Parallel transport keeps the section from
 * spinning when a run changes plane. Specify a full curve, including ends. */
export function strand(g: Shell, stock: Coating, points: V[], radius: number, facets = 8) {
  let side = along(points[0],points[1])[1]
  const rows = points.map((p, j) => {
    const tangent = unit(sub(points[Math.min(j + 1, points.length - 1)],points[Math.max(0,j - 1)]))
    side = unit(sub(side, mul(tangent, dot(tangent, side))))
    const frame: Axes = [tangent, side, cross(tangent, side)]
    return Array.from({length: facets}, (_, k) =>
      coordinate(p, frame, 0, Math.cos(tau*k/facets)*radius, Math.sin(tau*k/facets)*radius))
  })
  skin(g, rows, stock, true)
}

export function bezier(p: V, a: V, b: V, q: V, count: number) {
  return Array.from({length: count + 1}, (_, i): V => {
    const t = i/count, s = 1-t
    return add(add(mul(p, s*s*s), mul(a,3*t*s*s)), add(mul(b,3*t*t*s), mul(q,t*t*t)))
  })
}
