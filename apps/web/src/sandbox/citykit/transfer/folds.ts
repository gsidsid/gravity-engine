import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z, mul } from '../../vessel/geometry'

// Local drawings are made from the outside. In plan the top of the drawing
// looks toward -Z. In elevation positive depth projects toward the viewer.
export type Point = [u: number, v: number]
export type Finish = Coating
export function plane(g: Works, u: V, v: V, n: V) {
  const at = (x: number, y: number, d: number): V => [
    x * u[0] + y * v[0] + d * n[0],
    x * u[1] + y * v[1] + d * n[1],
    x * u[2] + y * v[2] + d * n[2],
  ]
  const points = (p: Point[], d: number) => p.map(([x, y]) => at(x, y, d))
  const flat = (p: Point[], d: number, m: Finish) => g.g.face(points(p, d), m, n)
  const sheet = (id: number, rgb: number, l: number, r: number, b: number, h: number, d: number) =>
    g.sheet(id, rgb, [at(l, h, d), at(r, h, d), at(r, b, d), at(l, b, d)], n)
  // Bolt-on screens have a physical return to the frame. Use the plain
  // sheet only when it sits in a cutout with a shared edge.
  const applique = (id: number, rgb: number, l: number, r: number,
    b: number, h: number, d: number, mount = 0.146) => {
    const p = rect(l, r, b, h)
    for (let i = 0; i < p.length; i++) {
      const a = p[i], c = p[(i + 1) % p.length]
      g.g.face([
        at(...a, d - mount), at(...c, d - mount), at(...c, d), at(...a, d),
      ], metal.carbon(0x283338), at(c[1] - a[1], a[0] - c[0], 0))
    }
    sheet(id, rgb, l, r, b, h, d)
  }
  return { g, t: g.g, at, points, flat, sheet, applique, n, slab: 39.61 }
}
export type Plane = ReturnType<typeof plane>
export const facade = (g: Works) => plane(g, X, Y, Z)
export const deck = (g: Works) => plane(g, X, mul(Z, -1), Y)
export const rear = (g: Works) => plane(g, mul(X, -1), Y, mul(Z, -1))
export const flank = (g: Works, s: number) => plane(g, mul(Z, -s), Y, mul(X, s))

export function rect(l: number, r: number, b: number, h: number, cut = 0): Point[] {
  if (!cut) return [[l, b], [r, b], [r, h], [l, h]]
  const k = Math.min(cut, (h - b) * 0.47, (r - l) * 0.47)
  return [
    [l + k, b], [r - k, b], [r, b + k], [r, h - k],
    [r - k, h], [l + k, h], [l, h - k], [l, b + k],
  ]
}

// Exact offset intersections keep the diagonal web at the same rolling
// gauge as the horizontal chord. Paths use only axis and 45 degree runs.
function direction(a: Point, b: Point): Point {
  const x = b[0] - a[0], y = b[1] - a[1]
  const l = Math.hypot(x, y)
  return [x / l, y / l]
}
export function offset(p: Point[], amount: number, loop = false): Point[] {
  const n = p.length
  const runs = p.map((a, i) => direction(a, p[(i + 1) % n]))
  return p.map(([x, y], i) => {
    const [a, b] = runs[i || loop ? (i + n - 1) % n : 0]
    const [c, d] = runs[i < n - 1 || loop ? i : n - 2]
    const w = amount / (1 + a * c + b * d)
    return [x - (b + d) * w, y + (a + c) * w]
  })
}
function side(f: Plane, a: Point, b: Point, sign = 1) {
  return f.at((b[1] - a[1]) * sign, (a[0] - b[0]) * sign, 0)
}

export function skin(
  f: Plane,
  outer: Point[],
  base: number,
  inner: Point[],
  height: number,
  coat: Finish,
  edge?: Finish,
) {
  const p = f.points(outer, base)
  const q = f.points(inner, height)
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length
    // The terminal slab seals the undersides of the feet.
    if (Math.max(p[i][1], p[j][1], q[i][1], q[j][1]) < f.slab) continue
    const normal = base === height ? f.n : side(f, outer[i], outer[j], Math.sign(height - base))
    const diagonal = outer[i][0] !== outer[j][0] && outer[i][1] !== outer[j][1]
    f.t.face([p[i], p[j], q[j], q[i]], diagonal && edge ? edge : coat, normal)
  }
}

// A single outward-facing weather plate. The back is let into the next
// member unless the plate stands clear of it. The cut is a true 45° land.
export function plate(
  f: Plane, p: Point[], base: number, height: number, face: Finish, web: Finish,
  cut = 0, lip = face, back?: Finish,
) {
  if (back) f.t.face(f.points(p, base), back, mul(f.n, -1))
  const k = Math.min(cut, (height - base) * 0.75)
  skin(f, p, base, p, height - k, web)
  let cap = p
  if (k > 0) {
    cap = offset(p, k, true)
    skin(f, p, height - k, cap, height, lip)
  }
  f.flat(cap, height, face)
}

// Mitered open run, including its two returns and both end stops. The
// optional back closes the soffit on a projecting or suspended member.
export function rail(
  f: Plane, route: Point[], width: number, start: number, stop: number,
  trim: Finish, web: Finish, back?: Finish,
) {
  const a = offset(route, width / 2)
  const c = offset(route, -width / 2)
  const l = f.points(a, start), r = f.points(c, start)
  const L = f.points(a, stop), R = f.points(c, stop)
  for (let i = 1; i < route.length; i++) {
    const j = i - 1
    f.t.face([L[j], R[j], R[i], L[i]], trim, f.n)
    f.t.face([l[j], L[j], L[i], l[i]], web, side(f, route[j], route[i], -1))
    f.t.face([r[j], r[i], R[i], R[j]], web, side(f, route[j], route[i]))
    if (back) f.t.face([l[j], r[j], r[i], l[i]], back, mul(f.n, -1))
  }
  const last = route.length - 1
  for (const i of [0, last]) {
    if (Math.max(l[i][1], r[i][1], L[i][1], R[i][1]) < f.slab) continue
    const q = i === 0 ? 1 : last - 1
    f.t.face([l[i], r[i], R[i], L[i]], web,
      f.at(route[i][0] - route[q][0], route[i][1] - route[q][1], 0))
  }
}
