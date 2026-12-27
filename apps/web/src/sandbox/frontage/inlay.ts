import { metal } from '../port/metalwork'
import { type Works, coat } from '../port/kit'
import { type V, Y } from '../vessel/geometry'
import { finish } from './stock'

// A coplanar inlay is a partition of the load-bearing surface. Offset
// decals only millimetres apart lose depth precision from a kilometre up.
// These strips cut away the covered area instead. Lamp wells have no backing
// face at all. Use convex masks with the final cut made by the fixture.
export type Plan = [x: number, z: number]
type Cell = { points: Plan[]; color: number; treatment: number; bounds: number[] }
const eps = 0.000001
function side([a, b]: Plan, [c, d]: Plan, [x, z]: Plan) {
  return (c - a) * (z - b) - (d - b) * (x - a)
}
export function area(poly: Plan[]) {
  let sum = 0
  for (let i = 2; i < poly.length; i++) sum += side(poly[0], poly[i - 1], poly[i])
  return 0.5 * sum
}
function clean(poly: Plan[]) {
  const points: Plan[] = []
  if (poly.length < 3) return []
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j],
      b = poly[(j + 1) % poly.length]
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > eps) points.push(a)
  }
  if (points.length < 3 || Math.abs(area(points)) < eps) return []
  for (let j = points.length - 1; j >= 0 && points.length > 3; j--) {
    if (
      Math.abs(
        side(
          points[(j + points.length - 1) % points.length],
          points[j],
          points[(j + 1) % points.length],
        ),
      ) < eps
    )
      points.splice(j, 1)
  }
  if (area(points) < 0) points.reverse()
  return points
}

function contour(path: Plan[]) {
  if (path.some(([x, z]) => !Number.isFinite(x) || !Number.isFinite(z)))
    throw new Error('The inlay requires finite survey points')
  const mask = clean(path)
  // The clipping planes must enclose every vertex. Refuse a folded
  // strip rather than replacing it with overlapping or missing paint.
  for (let i = 0; i < mask.length; i++) {
    const a = mask[i],
      b = mask[(i + 1) % mask.length]
    if (mask.some((p) => side(a, b, p) < -eps))
      throw new Error('Split a folded inlay into convex pieces')
  }
  return mask
}

function bounds(p: Plan[]) {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity
  for (const [x, z] of p) {
    if (x < minX) minX = x
    if (z < minZ) minZ = z
    if (x > maxX) maxX = x
    if (z > maxZ) maxZ = z
  }
  return [minX, maxX, minZ, maxZ]
}

function bisect(poly: Plan[], a: Plan, b: Plan) {
  const inside: Plan[] = [],
    outside: Plan[] = []
  let p = poly[poly.length - 1]
  let u = side(a, b, p)
  for (const q of poly) {
    const v = side(a, b, q)
    if ((u < -eps && v > eps) || (u > eps && v < -eps)) {
      const t = u / (u - v)
      const junction: Plan = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
      inside.push(junction)
      outside.push(junction)
    }
    if (v >= -eps) inside.push(q)
    if (v <= eps) outside.push(q)
    p = q
    u = v
  }
  return { inside: clean(inside), outside: clean(outside) }
}
function carve(subject: Plan[], mask: Plan[]) {
  let inside = subject
  const fringe: Plan[][] = []
  for (let j = 0; j < mask.length; j++) {
    const part = bisect(inside, mask[j], mask[(j + 1) % mask.length])
    if (!part.inside.length) return { inside: [], fringe: [subject] }
    if (part.outside.length) fringe.push(part.outside)
    inside = part.inside
  }
  return { inside, fringe }
}

export class Inlay {
  readonly perimeter: Plan[]
  cells: Cell[]
  private apertures = false
  constructor(perimeter: Plan[], color: number) {
    this.perimeter = contour(perimeter)
    if (!this.perimeter.length) throw new Error('The apron needs a finite bearing surface')
    this.cells = [
      { points: this.perimeter, treatment: finish.plate, color, bounds: bounds(this.perimeter) },
    ]
  }
  cut(poly: Plan[], color: number | null, treatment = finish.paint) {
    const mask = contour(poly)
    if (!mask.length) return
    if (color !== null && this.apertures)
      throw new Error('Cut lights and tie-down sockets after all surface paint')
    if (color === null) this.apertures = true
    const [x, u, z, v] = bounds(mask)
    const kept: Cell[] = []
    for (const cell of this.cells) {
      const [a, b, c, d] = cell.bounds
      if (a >= u - eps || b <= x + eps || c >= v - eps || d <= z + eps) {
        kept.push(cell)
        continue
      }
      const { inside, fringe } = carve(cell.points, mask)
      if (!inside.length) kept.push(cell)
      else for (const points of fringe) kept.push({ ...cell, points, bounds: bounds(points) })
    }
    if (color !== null) {
      const { inside } = carve(mask, this.perimeter)
      if (inside.length) kept.push({ points: inside, color, treatment, bounds: bounds(inside) })
    }
    this.cells = kept
  }
  stroke(a: Plan, b: Plan, width: number, color: number, treatment = finish.paint) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      length = Math.hypot(dx, dz)
    if (length < eps) return
    const x = (0.5 * width * dz) / length,
      z = (-0.5 * width * dx) / length
    this.cut(
      [
        [a[0] - x, a[1] - z],
        [a[0] + x, a[1] + z],
        [b[0] + x, b[1] + z],
        [b[0] - x, b[1] - z],
      ],
      color,
      treatment,
    )
  }
  render(g: Works, deckID = 0, cleared?: (x:number,z:number)=>boolean) {
    const groups = new Map<number, Cell[]>()
    for (const cell of this.cells) {
      if (!groups.has(cell.treatment)) groups.set(cell.treatment, [])
      groups.get(cell.treatment)!.push(cell)
    }
    for (const [process, rows] of groups) {
      g.articulated(
        process,
        () => {
          for (const { points, color } of rows) {
            const surface =
              process === finish.nonslip || process === finish.carrier ? metal.grit(color) : coat(color)
            const draw=()=>g.g.face(points.map(([x,z]):V=>[x,0,z]),surface,Y)
            if(cleared){
              let x=0,z=0
              for(const [a,b] of points){x+=a;z+=b}
              if(cleared(x/points.length,z/points.length)){
                g.heatedFloor(draw)
                continue
              }
            }
            draw()
          }
        },
        deckID ? 0.15 + 0.02 * deckID : 0.09,
      )
    }
  }
}

export function octagon(x: number, z: number, a: number, b: number, cut: number): Plan[] {
  if (!cut)
    return [
      [x - a, z - b],
      [x + a, z - b],
      [x + a, z + b],
      [x - a, z + b],
    ]
  return [
    [x - a + cut, z - b],
    [x + a - cut, z - b],
    [x + a, z - b + cut],
    [x + a, z + b - cut],
    [x + a - cut, z + b],
    [x - a + cut, z + b],
    [x - a, z + b - cut],
    [x - a, z - b + cut],
  ]
}
