import {
  Shell,
  add,
  cross,
  dot,
  mul,
  sub,
  tau,
  unit,
  type Axes,
  type Coating,
  type V,
} from '../vessel/geometry'
import { finish, type Slices } from './slices'

// Curved airframes the way they are really made: a dark inner structure, and
// over it separate skins with rolled edges and true gaps between them.

export type Surface = { at: (u: number, v: number) => V; out: (u: number, v: number) => V }
/** x, half-width, height above and below the waist, waist, squareness above and below. */
export type Station = [
  x: number,
  w: number,
  t: number,
  b: number,
  y: number,
  above?: number,
  below?: number,
]

/** Monotone cubic through the rows of a table: smooth, and never overshoots. */
export function curve(rows: readonly (readonly number[])[]) {
  const x = rows.map((r) => r[0]),
    n = rows.length,
    wide = rows[0].length
  const slopes = Array.from({ length: wide }, (_, k) => {
    const d = Array.from({ length: n - 1 }, (_, i) => (rows[i + 1][k] - rows[i][k]) / (x[i + 1] - x[i]))
    return rows.map((_, i) => {
      if (!i) return d[0]
      if (i === n - 1) return d[n - 2]
      const [a, b] = [d[i - 1], d[i]]
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    })
  })
  // A net asks for the same section all the way around.
  const known = new Map<number, number[]>()
  return (at: number) => {
    const before = known.get(at)
    if (before) return before
    let i = 0
    while (i < n - 2 && at > x[i + 1]) i++
    const h = x[i + 1] - x[i],
      t = Math.max(0, Math.min(1, (at - x[i]) / h)),
      q = t * t,
      c = q * t
    const found = Array.from(
      { length: wide },
      (_, k) =>
        (2 * c - 3 * q + 1) * rows[i][k] +
        (c - 2 * q + t) * h * slopes[k][i] +
        (3 * q - 2 * c) * rows[i + 1][k] +
        (c - q) * h * slopes[k][i + 1],
    )
    known.set(at, found)
    return found
  }
}

/** Adds outward normals. `u` is any place where the section is not a point. */
export function surface(at: Surface['at'], u: number, low = -Infinity, high = Infinity): Surface {
  const e = 2e-3
  const raw = (u: number, v: number) => {
    const p = Math.max(low + e * 2, Math.min(high - e * 2, u))
    return cross(sub(at(p + e, v), at(p - e, v)), sub(at(p, v + e), at(p, v - e)))
  }
  const middle = mul(
    Array.from({ length: 8 }, (_, i) => at(u, i / 8)).reduce((a, b) => add(a, b)),
    1 / 8,
  )
  const sign = dot(raw(u, 0.13), sub(at(u, 0.13), middle)) < 0 ? -1 : 1
  return { at, out: (u, v) => unit(mul(raw(u, v), sign)) }
}

/** A body along x. `v` runs once around: 0 above, .25 starboard, .5 below. */
export function hull(stations: Station[]): Surface {
  const full = stations.map(([x, w, t, b, y, above = 2.4, below = above]) => [
    x,
    w,
    t,
    b,
    y,
    above,
    below,
  ])
  const row = curve(full)
  const at = (u: number, v: number): V => {
    const [, w, t, b, y, above, below] = row(u)
    const s = Math.sin(v * tau),
      c = Math.cos(v * tau)
    const n = c > 0 ? above : below,
      h = Math.max(1e-3, c > 0 ? t : b)
    const r = (Math.abs(c / h) ** n + Math.abs(s / Math.max(1e-3, w)) ** n) ** (-1 / n)
    return [u, y + r * c, r * s]
  }
  const ends = [stations[0][0], stations[stations.length - 1][0]]
  return surface(at, 0.5 * (ends[0] + ends[1]), ends[0], ends[1])
}

/** A wing, pylon or fin. `u` runs from root to tip, `v` around the section. */
export function foil(
  root: V,
  tip: V,
  chord: readonly [number, number],
  thick: readonly [number, number],
  bow = 0,
): Surface {
  const span = sub(tip, root),
    flat = unit(cross([1, 0, 0], span))
  const at = (u: number, v: number): V => {
    const k = 0.5 * (chord[0] + (chord[1] - chord[0]) * u),
      h = 0.5 * (thick[0] + (thick[1] - thick[0]) * u)
    const c = Math.cos(v * tau),
      s = Math.sin(v * tau)
    const y = h * s * (0.62 + 0.38 * c) * 1.5
    return add(add(root, mul(span, u)), add([k * c, 0, 0], mul(flat, y + bow * 4 * u * (1 - u))))
  }
  return surface(at, 0.5, 0, 1)
}

/** A body of revolution along an axis. `profile` lists places and radii. */
export function spun(centre: V, axes: Axes, profile: [number, number][]): Surface {
  // Parameter by length along the profile, so that a lip can fold back.
  let far = 0
  const rows = profile.map(([a, r], i) => {
    if (i) far += Math.hypot(a - profile[i - 1][0], r - profile[i - 1][1])
    return [far, a, r]
  })
  const row = curve(rows.map(([l, a, r]) => [l / far, a, r]))
  return surface(
    (u, v) => {
      const [, a, r] = row(u)
      return add(
        centre,
        add(
          mul(axes[0], a),
          add(mul(axes[1], r * Math.cos(v * tau)), mul(axes[2], r * Math.sin(v * tau))),
        ),
      )
    },
    0.04,
    0,
    1,
  )
}

export type Plate = { coat: Coating; lift?: number; gap?: number; edge?: number }
type Range = readonly [number, number]

export class Airframe extends Shell {
  /** Without `fine`, skins close up and the small fittings stay away. */
  readonly fine: boolean
  constructor(fine = true) {
    super(true)
    this.fine = fine
  }

  private triangle(a: number, b: number, c: number) {
    const p = (i: number): V => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]
    const n = cross(sub(p(b), p(a)), sub(p(c), p(a)))
    if (Math.hypot(...n) < 1e-7) return
    const o = [a, b, c].reduce(
      (s, i) => s + n[0] * this.norm[i * 3] + n[1] * this.norm[i * 3 + 1] + n[2] * this.norm[i * 3 + 2],
      0,
    )
    if (o > 0) this.idx.push(a, c, b)
    else this.idx.push(a, b, c)
  }
  private net(
    rows: number,
    columns: number,
    corner: (i: number, j: number) => [V, V, number?, number?],
    coat: Coating,
  ) {
    const base = this.pos.length / 3
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < columns; j++) {
        const [p, n, u, v] = corner(i, j)
        this.vertex(p, n, coat, u, v)
      }
    for (let i = 1; i < rows; i++)
      for (let j = 1; j < columns; j++) {
        const a = base + (i - 1) * columns + j - 1,
          b = a + columns
        this.triangle(a, b, b + 1)
        this.triangle(a, b + 1, a + 1)
      }
  }
  /** Enough steps for the bend and length between two places. */
  private steps(s: Surface, a: Range, b: Range, along: boolean) {
    let bend = 0,
      far = 0
    const n = 5
    for (const f of [0.2, 0.8]) {
      let turn = 0,
        length = 0,
        last: V | undefined,
        from: V | undefined
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const u = along ? a[0] + (a[1] - a[0]) * t : a[0] + (a[1] - a[0]) * f
        const v = along ? b[0] + (b[1] - b[0]) * f : b[0] + (b[1] - b[0]) * t
        const o = s.out(u, v),
          p = s.at(u, v)
        if (last && from) {
          turn += Math.acos(Math.max(-1, Math.min(1, dot(last, o))))
          length += Math.hypot(...sub(p, from))
        }
        last = o
        from = p
      }
      bend = Math.max(bend, turn)
      far = Math.max(far, length)
    }
    return { n: Math.max(1, Math.ceil(bend / (this.fine ? 0.25 : 0.45))), far }
  }

  /** The whole surface or a part of it in one piece. */
  skin(s: Surface, coat: Coating, a: Range, b: Range = [0, 1], lift = 0) {
    const cells = Math.max(1, Math.round((b[1] - b[0]) * 8))
    const across = cells * Math.ceil(this.steps(s, a, b, false).n / cells)
    const lengthwise = Math.max(2, Math.ceil(this.steps(s, a, b, true).n * 1.5))
    this.net(
      lengthwise + 1,
      across + 1,
      (i, j) => {
        const u = a[0] + ((a[1] - a[0]) * i) / lengthwise,
          v = b[0] + ((b[1] - b[0]) * j) / across
        const n = s.out(u, v)
        return [add(s.at(u, v), mul(n, lift)), n]
      },
      coat,
    )
  }

  /** One skin with rolled edges, held `lift` above the surface. `lean` moves
   * its far side along the surface, so that joints need not run square. */
  tile(
    s: Surface,
    a: Range,
    b: Range,
    { coat, lift = 0.05, gap = 0.022, edge = 0.03 }: Plate,
    lean: Range = [0, 0],
  ) {
    const along = this.steps(s, a, b, true),
      across = this.steps(s, a, b, false)
    if (along.far < 0.08 || across.far < 0.05) return
    const place = (p: number, q: number): Range => [
      a[0] + (a[1] - a[0]) * p + lean[0] * (1 - p) * q + lean[1] * p * q,
      b[0] + (b[1] - b[0]) * q,
    ]
    // Rows of the net: the foot, the shoulder, the rim and the field.
    const list = (n: number, far: number) => {
      const g = Math.min(0.3, gap / far),
        e = Math.min(0.12, edge / far),
        inside = Array.from({ length: n + 1 }, (_, i) => g + e + ((1 - 2 * (g + e)) * i) / n)
      if (!this.fine) return Array.from({ length: n + 1 }, (_, i) => ({ t: i / n, h: 0, side: 0 }))
      return [
        { t: g, h: 2, side: -1 },
        { t: g, h: 1, side: -1 },
        ...inside.map((t) => ({ t, h: 0, side: 0 })),
        { t: 1 - g, h: 1, side: 1 },
        { t: 1 - g, h: 2, side: 1 },
      ]
    }
    const p = list(along.n, along.far),
      q = list(across.n, across.far)
    const deep = [lift, lift - Math.min(lift * 0.6, edge * 0.7), -0.03]
    this.net(
      p.length,
      q.length,
      (i, j) => {
        const [u, v] = place(p[i].t, q[j].t),
          up = s.out(u, v)
        const h = Math.max(p[i].h, q[j].h)
        const here = s.at(u, v)
        let n = up
        if (h) {
          const away: V[] = []
          if (p[i].h === h) {
            const [x, y] = place(p[i].t - p[i].side * 0.02, q[j].t)
            away.push(unit(sub(here, s.at(x, y))))
          }
          if (q[j].h === h) {
            const [x, y] = place(p[i].t, q[j].t - q[j].side * 0.02)
            away.push(unit(sub(here, s.at(x, y))))
          }
          const side = unit(away.reduce((m, w) => add(m, w), [0, 0, 0] as V))
          n = h === 2 ? side : unit(add(side, up))
        }
        // The shader finds worn rims by these panel coordinates.
        const rim = (t: number, l: { t: number }[]) => (t - l[0].t) / (l[l.length - 1].t - l[0].t)
        return [add(here, mul(up, this.fine ? deep[h] : lift)), n, -2 - rim(p[i].t, p), rim(q[j].t, q)]
      },
      coat,
    )
  }

  /** Skins between breaks along and around. `pick` leaves gaps where it
   * returns nothing, where the frame shows. Both sides of the body match when `mirror` is set. */
  clad(...plan: Parameters<Airframe['cladding']>) {
    finish(this.cladding(...plan))
  }
  /** The same, with a pause after each ring of plates. */
  *cladding(
    s: Surface,
    us: readonly number[],
    vs: readonly number[],
    pick: (i: number, j: number) => Plate | undefined,
    under: Coating,
    { mirror = true, lean = (_i: number, _j: number): number => 0 } = {},
  ): Slices<void> {
    for (let i = 1; i < us.length; i++) {
      for (let j = 1; j < vs.length; j++) {
        // From afar the frame between the skins is not drawn, so holes in the
        // plating get a dark cover instead.
        const plate = pick(i - 1, j - 1) ?? (this.fine ? undefined : { coat: under, lift: 0 })
        if (!plate) continue
        const shift = (k: number, side: number) => lean(k, j - 1 + side)
        for (const side of mirror ? [1, -1] : [1]) {
          const u: Range = [us[i - 1] + shift(i - 1, 0), us[i] + shift(i, 0)]
          const l: Range = [shift(i - 1, 1) - shift(i - 1, 0), shift(i, 1) - shift(i, 0)]
          this.tile(s, u, [side * vs[j - 1], side * vs[j]], plate, l)
        }
      }
      yield
    }
  }

  /** A bent line or hose through points, with a smooth run between them. */
  hose(coat: Coating, points: V[], r: number, sides = 8) {
    if (!this.fine) return
    let far = 0
    const row = curve(
      points.map((p, i) => {
        if (i) far += Math.hypot(...sub(p, points[i - 1]))
        return [far, ...p]
      }),
    )
    const n = Math.max(3, points.length * 4)
    const centre = (t: number) => row(t * far).slice(1) as V
    this.net(
      n + 1,
      sides + 1,
      (i, j) => {
        const t = i / n,
          c = centre(t),
          axis = unit(sub(centre(Math.min(1, t + 0.01)), centre(Math.max(0, t - 0.01))))
        const a = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])),
          b = cross(axis, a)
        const o = add(mul(a, Math.cos((j / sides) * tau)), mul(b, Math.sin((j / sides) * tau)))
        return [add(c, mul(o, r)), o]
      },
      coat,
    )
  }
  /** The surface's own axes at a place: outward first, then along, then across. */
  frame(s: Surface, u: number, v: number): { at: V; axes: Axes } {
    const at = s.at(u, v),
      up = s.out(u, v)
    const fore = unit(sub(s.at(u + 0.01, v), s.at(u - 0.01, v)))
    return { at, axes: [fore, up, cross(fore, up)] }
  }
}
