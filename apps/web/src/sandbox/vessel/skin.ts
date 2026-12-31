import { type Shell, type V, type Coating, mul, sub, dot, cross, unit } from './geometry'
import { clamp, mix, type HullSection } from './shape'

export type Skin = (u: number, v: number, depth?: number) => V
export type Surface = (t: number) => HullSection
export type Region = [number, number, number, number]
export type Normal = V | ((u: number, v: number) => V)
type Mark = { row: number; reverse?: boolean }
export type Patch = { depth?: number; mark?: Mark; seam?: boolean }

export function region(fn: Skin, [u0, u1, v0, v1]: Region): Skin {
  return (u, v, d) => fn(mix(u0, u1, u), mix(v0, v1, v), d)
}

// A common physical offset along a section's local ellipse. This polar
// parameterization is well-conditioned at the crown, chine and keel.
export function pressure(get: Surface, s: number, offset?: (x: number) => number): Skin {
  return (x, a, d = 0) => {
    const { height, width, center, curvature: n } = get(x)
    const c = Math.cos(a),
      b = Math.sin(a)
    const r = Math.pow(Math.abs(c) ** n + Math.abs(b) ** n, -1 / n)
    return [
      x,
      center + (height * 0.5 * r + d) * c,
      s * ((offset?.(x) ?? 0) + (width * 0.5 * r + d) * b),
    ]
  }
}
export function outward(side: number, a: number): V {
  return [0, Math.cos(a), side * Math.sin(a)]
}

/** Continuous panels use one vertex at each grid intersection and share the
 * same differential normal across their edges. Mirrored shells flip winding.
 * A label may follow the very same profile, instead of floating over a curve. */
export function skin(
  g: Shell,
  m: Coating,
  fn: Skin,
  out: Normal,
  n: number,
  k: number,
  options: Patch = {},
) {
  const base = g.pos.length / 3,
    depth = options.depth ?? 0
  const mark = options.mark
  // The same positions serve as neighbour samples for interior normals.
  // One-sided samples at an edge still evaluate the analytic patch there.
  const grid = new Array<V>((k + 1) * (n + 1))
  for (let j = 0, index = 0; j <= k; j++)
    for (let i = 0; i <= n; i++, index++) grid[index] = fn(i / n, j / k, depth)
  const span = (a: V, b: V) => Math.hypot(...sub(b, a))
  let plate: V | undefined
  if (options.seam) {
    // Joints count along the middle of the patch and bend with it.
    let length = 0,
      height = 0
    const row = (k >> 1) * (n + 1),
      column = n >> 1
    for (let i = 0; i < n; i++) length += span(grid[row + i], grid[row + i + 1])
    for (let j = 0; j < k; j++) height += span(grid[j * (n + 1) + column], grid[(j + 1) * (n + 1) + column])
    plate = g.sheet(length, height)
  }
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / k
      const index = j * (n + 1) + i
      const p = grid[index]
      const du =
        i === 0
          ? sub(fn(0.001, v, depth), p)
          : i === n
            ? sub(p, fn(0.999, v, depth))
            : sub(grid[index + 1], grid[index - 1])
      const dv =
        j === 0
          ? sub(fn(u, 0.001, depth), p)
          : j === k
            ? sub(p, fn(u, 0.999, depth))
            : sub(grid[index + n + 1], grid[index - n - 1])
      const raw = cross(du, dv)
      const toward = typeof out === 'function' ? out(u, v) : out
      const flip = dot(raw, toward) > 0
      const N = dot(raw, raw) < 1e-22 ? unit(toward) : unit(flip ? raw : mul(raw, -1))
      const x = mark?.reverse ? 1 - u : u
      g.vertex(
        p,
        N,
        m,
        mark ? 0.004 + 0.992 * x : options.seam ? -5 - u : -1,
        mark ? (mark.row + 0.018 + 0.964 * v) / 8 : options.seam ? v : -1,
        plate,
      )
      if (!i || !j) continue
      const a = base + (j - 1) * (n + 1) + i - 1,
        b = a + 1,
        c = b + n + 1,
        d = c - 1
      if (flip) g.idx.push(a, c, b, a, d, c)
      else g.idx.push(a, b, c, a, c, d)
    }
}

/** Cut a recess and give it real side walls instead of a dark overlay. */
export function recess(
  g: Shell,
  m: Coating,
  fn: Skin,
  out: Normal,
  n: number,
  k: number,
  d: number,
  base = 0,
) {
  const p = fn(0.5, 0.5, base)
  for (const t of [0, 1]) {
    skin(g, m, (u, v) => fn(u, t, mix(base, d, v)), sub(p, fn(0.5, t, base)), n, 1)
    skin(g, m, (u, v) => fn(t, u, mix(base, d, v)), sub(p, fn(t, 0.5, base)), k, 1)
  }
  skin(g, m, fn, out, n, k, { depth: d })
}

export function trace(
  g: Shell, m: Coating, fn: (u: number) => V, r: number, steps = 12, sides = 6, lamp?: 'exposed',
) {
  // Store an exposed emitter's radius in the unused second UV coordinate.
  // The wingtip tube sits inside a sleeve. Widening it would reveal hidden light.
  const radius = lamp === 'exposed' && m[2] === 4 ? r : -1
  // Sweep along a smooth guide. The local frame is parallel transported
  // between samples so that even a helical hose has no abrupt twist.
  let prev: V = [0, 1, 0]
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      p = fn(t)
    const tangent = unit(sub(fn(clamp(t + 0.001)), fn(clamp(t - 0.001))))
    if (Math.abs(dot(prev, tangent)) > 0.995) prev = Math.abs(tangent[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
    const b = unit(cross(tangent, prev))
    const a = unit(cross(b, tangent))
    prev = a
    for (let j = 0; j < sides; j++) {
      const q = (j * Math.PI * 2) / sides,
        c = Math.cos(q),
        s = Math.sin(q)
      const N: V = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]
      const id = g.vertex([p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r], N, m, -1, radius)
      const next = id + ((j + 1) % sides) - j
      if (i) g.idx.push(id - sides, id, next, next, next - sides, id - sides)
    }
  }
}
