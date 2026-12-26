import {
  Shell,
  X,
  Y,
  add,
  cross,
  mul,
  sub,
  tau,
  unit,
  type Axes,
  type Coating,
  type V,
} from '../../vessel/geometry'

export const up: Axes = [Y, X, [0, 0, -1]]
export const slate: Coating = [0x33404a, 0.55, 0]
export const ash: Coating = [0xbe8050, 0.423, 2]
export const teak: Coating = [0x895335, 0.47, 2]
export const linen: Coating = [0xd1c3a2, 0.794, 3]
export const enamel: Coating = [0xdfdcd0, 0.36, 0]
export const stone: Coating = [0xb2a892, 0.81, 11]
export const basalt: Coating = [0x42434a, 0.44, 11]
export const nickel: Coating = [0xbbc3bf, 0.293, 1]
export const bronze: Coating = [0xc29159, 0.291, 1]
export const gasket: Coating = [0x1c252b, 0.71, 0]
export const lamp: Coating = [0xffdb96, 0.17, 4]
export const ceramic: Coating = [0xe9dfca, 0.21, 13]
export const lacquer: Coating = [0x45716e, 0.207, 13]
export const heat: Coating = [0xff6031, 0.328, 12]
export const both = [-1, 1]

// A smoothly sampled, indexed surface with actual curvature in both
// directions. u and v remain true material coordinates on the finished part.
export function patch(
  g: Shell,
  paint: Coating,
  w: number,
  h: number,
  at: (u: number, v: number) => V,
  flip = false,
) {
  const base = g.pos.length / 3
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      const u = i / w,
        v = j / h,
        e = 0.00037
      const a = sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v))
      const b = sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)))
      g.vertex(at(u, v), unit(flip ? cross(b, a) : cross(a, b)), paint, u, v)
      if (i && j) {
        const f = base + j * (w + 1) + i,
          x = f - 1,
          y = f - w - 1,
          k = y - 1
        if (flip) g.idx.push(k, y, x, x, y, f)
        else g.idx.push(k, x, y, x, f, y)
      }
    }
}

type Path = (u: number) => V
// Transport a consistent frame along the centreline, including over bends
// passing the zenith. This joins the sections without spherical end beads.
export function tube(
  g: Shell,
  paint: Coating,
  n: number,
  m: number,
  path: Path,
  r: (f: number) => number,
  tip = true,
) {
  let last: V | undefined
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      o = path(f)
    const tangent = unit(sub(path(Math.min(1, f + 0.001)), path(Math.max(0, f - 0.001))))
    const a = unit(cross(tangent, last ?? (Math.abs(tangent[1]) > 0.91 ? X : Y)))
    const b = unit(cross(a, tangent))
    last = b
    const k = g.pos.length / 3
    for (let j = 0; j < m; j++) {
      const q = (tau * j) / m,
        l = add(mul(a, Math.cos(q)), mul(b, Math.sin(q)))
      const x = k + j,
        y = k + ((j + 1) % m)
      g.vertex(add(o, mul(l, r(f))), l, paint, f, j / m)
      // a x b points down the tangent. Face the outside clockwise.
      if (i) g.idx.push(x - m, y - m, x, x, y - m, y)
    }
    if (tip && (i === 0 || i === n)) {
      for (let j = 2; j < m; j++)
        if (!i) g.idx.push(k, k + j, k + j - 1)
        else g.idx.push(k, k + j - 1, k + j)
    }
  }
}

export function cubic(a: V, b: V, c: V, d: V): Path {
  return (u) => {
    const f = 1 - u
    return add(
      add(mul(a, f * f * f), mul(b, 3 * u * f * f)),
      add(mul(c, 3 * u * u * f), mul(d, u * u * u)),
    )
  }
}

export function pan(
  g: Shell,
  paint: Coating,
  at: V,
  w: number,
  l: number,
  h: number,
  r: number,
  c = 0.016,
) {
  // Continuous bevel through a cut corner. The underside is slightly
  // inset to carry a shadow gap or permit a flush toe light.
  g.loft(
    paint,
    [
      [0, w - r * 0.053, l - r * 0.053, r * 0.917],
      [Math.min(h * 0.26, c), w, l, r],
      [h - c, w, l, r],
      [h, w - c, l - c, r - c * 0.447],
    ],
    at,
    up,
  )
}
export function rotateAt(x: number, y: number, z: number, turn: number) {
  const c = Math.cos(turn),
    s = Math.sin(turn)
  return (a: number, b: number, d: number): V => [x + c * a + s * d, b + y, z + c * d - s * a]
}
