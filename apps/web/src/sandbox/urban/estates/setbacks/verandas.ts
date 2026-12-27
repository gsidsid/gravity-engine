import { type Deck, ends, wood, porcelain, seal, stainless, copper, vestibule } from './deck'
import { metal } from '../../../port/metalwork'
import { Y, type Coating, type V } from '../../../vessel/geometry'

const sail = metal.grit(0xd0b48b)
const shade = metal.grit(0x6c8982)
const wine = metal.grit(0x945040)

// A tension awning between two sets of masts, high at the back left
// and front right. Catenary cuts along the edges leave each stay visible.
function sailcloth(d: Deck, x: number, z: number, u: number, v: number, m: Coating) {
  const { t, s, P, h, block } = d
  const n = s.near ? 9 : s.lod ? 4 : 2
  const high = Math.min(h - 0.083, 4.132),
    twist = high * 0.216
  const post = (a: number, b: number) => P(x + u * a, high - twist * (1 - a * b) * 0.5, z + v * b)
  const sheet = (a: number, b: number, offset = 0) => {
    const U = a * (1 - 0.12 * (1 - b * b)),
      V = b * (1 - 0.16 * (1 - a * a))
    return P(
      x + U * u,
      high - twist * ((1 - U * V) * 0.5 + 0.112 * (2 - a * a - b * b)) + offset,
      z + v * V,
    )
  }
  const patch = (grid: V[][], p: Coating, normal: V) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const a = grid[i][j],
          b = grid[i + 1][j],
          c = grid[i + 1][j + 1],
          l = grid[i][j + 1]
        t.face([a, b, c], p, normal)
        t.face([c, l, a], p, normal)
      }
  }
  const y = (x: number) => (x * 2) / n - 1
  const grid = (o: number) =>
    Array.from({ length: n + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => sheet(y(i), y(j), o)),
    )
  patch(grid(0), m, Y)
  if (s.lod) patch(grid(-0.041), s.soffit, [0, -1, 0])
  for (const a of ends)
    for (const b of ends) {
      const to = post(a, b),
        from = P(x + a * u, -0.04, z + b * v)
      if (!s.lod) {
        t.beam(s.p.frame, from, to, 0.122)
        continue
      }
      t.pipe(s.p.frame, from, to, 0.086, 6, 0.064)
      block(s.p.rib, x + a * u, 0.147, z + b * v, 0.327, 0.318, 0.31)
      if (s.near) {
        const cap = high - twist * (1 - a * b) * 0.5
        d.pipe(copper, x + a * u, 0, z + b * v, cap - 0.131, cap + 0.039, 0.102)
        d.pipe(s.p.light, x + a * u, 0, z + b * v, cap - 0.21, cap - 0.117, 0.096)
      }
    }
  if (!s.lod) return
  for (const side of ends)
    for (let i = 0; i < n; i++) {
      t.beam(s.p.flank, sheet(side, y(i)), sheet(side, y(i + 1)), 0.064)
      t.beam(s.p.flank, sheet(y(i), side), sheet(y(i + 1), side), 0.071)
    }
}

// Limited to terraces with overhead room and an actual serving kiosk.
// The underside of the canopy is open in the temperate and dry climates.
function cafe(d: Deck, x: number, z: number) {
  const { s, pipe, seat } = d
  seat(x, z - 0.98, 1.672, 1)
  seat(x, z + 0.98, 1.672, -1)
  pipe(seal, x, 0, z, 0.02, 0.069, 0.31)
  pipe(stainless, x, 0, z, 0.062, 0.751, 0.084)
  if (s.near) pipe(stainless, x, 0, z, 0.64, 0.75, 0.081, 0.278)
  pipe(s.hot ? wood : porcelain, x, 0, z, 0.736, 0.795, 0.534)
  if (s.near) {
    pipe(copper, x + 0.233, 0, z - 0.031, 0.796, 0.995, 0.061, 0.086)
    pipe(s.p.glass, x + 0.233, 0, z - 0.031, 0.994, 0.999, 0.067)
  }
}
export function dining(d: Deck) {
  const { s, a, b, h, edge, block, floor } = d
  const left = -a + 0.46,
    right = a - 0.28
  const u = (right - left) * 0.381,
    x = left + u
  const w = Math.min(b * 0.741, 5.15)
  floor(s.hot ? s.concrete : wood, x, 0.023, -0.12 * b, 2 * u + 0.156, w * 2 + 0.33)
  sailcloth(d, x, -0.12 * b, u, w, s.hot ? sail : s.lease.use === 1 ? wine : shade)
  // Leave room for a server behind a freestanding counter. On a
  // narrower deck the worktop meets the sill of the hatch directly.
  const q = right - 0.947,
    x1 = q - (q - x - u >= 3.27 ? 1.864 : 0.848)
  const H = Math.min(h * 0.773, 2.707)
  block(s.p.frame, q, H * 0.5, 0.05, 0.93, H, 1.465 * w)
  block(s.p.glass, q - 0.469, H * 0.633, 0.05, 0.043, 0.381 * H, w * 1.27)
  block(s.p.shell, q - 0.091, H, 0.05, 1.437, 0.157, 1.59 * w)
  if (!s.lod) return
  if (s.near) {
    for (const k of ends)
      block(s.lining, q - 0.492, H * 0.58, 0.05 + k * w * 0.668, 0.134, 0.569 * H, 0.12)
    // The stainless service door opens on the perimeter walk, away
    // from the queue. Its high window keeps the counter in view.
    block(seal, q + 0.464, 1.116, 0, 0.07, 2.257, 1.158)
    block(stainless, q + 0.493, 1.102, 0, 0.059, 2.158, 1.012)
    block(s.p.glass, q + 0.526, 1.552, 0.102, 0.023, 0.649, 0.561)
    block(s.p.frame, q + 0.54, 1.04, -0.348, 0.062, 0.079, 0.197)
  }
  const span = 1.351 * w
  block(s.core, x1, 0.542, 0, 0.581, 1.097, span - 0.126)
  block(porcelain, x1, 1.136, 0, 0.779, 0.106, span)
  block(s.p.light, x1 - 0.302, 1.042, 0, 0.034, 0.039, span - 0.179)
  const n = Math.max(1, Math.min(5, Math.floor(u * 0.533)))
  for (let i = 0; i < n; i++) cafe(d, x + u * ((2 * (i + 0.5)) / n - 1), -0.12 * b)
  if (b - w + 0.12 * b > 2.71) {
    const z = b - 0.636
    block(s.p.rib, x - 0.362 * u, 0.312, z, 1.14 * u, 0.652, 0.936)
    edge(s.p.frame, x - 0.362 * u, 1.15 * u, z - 0.471, 0.371, 0.124)
    block(
      s.cold ? s.p.shell : metal.grit(0x485746),
      x - 0.362 * u,
      0.658,
      z,
      1.14 * u - 0.22,
      0.269,
      0.73,
    )
  }
}

// A covered pedestrian gallery with the gradient running away from
// circulation. On cold sites one side is closed to blown snow.
export function walk(d: Deck, drying: boolean) {
  const { t, s, a, b, edge, seat, block, P, floor, h } = d
  const from = -a + 0.273,
    to = drying ? a - 0.331 : 0.593 * a
  const l = to - from,
    w = Math.min((drying ? 0.671 : 0.568) * b, drying ? 4.986 : 2.712)
  const z = drying ? 0 : b - w - 0.262,
    rise = Math.min(h - 0.207, drying ? 3.334 : 3.741)
  const high = rise,
    low = rise - Math.min(w * 0.229, rise * 0.164)
  const n = Math.max(1, Math.round(l / (drying ? 6.221 : 5.286)))
  const cover = s.hot ? sail : drying ? metal.enamel(0x517269) : s.p.shell
  floor(s.soffit, (from + to) / 2, 0.019, z, l + 0.138, w * 1.92)
  for (let i = 0; i < n; i++) {
    const x = from + ((i + 0.5) * l) / n,
      L = l / (2 * n) - 0.088
    const a = x - L,
      r = x + L,
      gap = !drying && n >= 4 && i === n - 2
    if (!gap) {
      // A slatted drying frame on the louvered west edge, or a ribbed
      // translucent roof over the public walk. Each end drains into a leg.
      const blades = s.near && drying ? 11 : s.lod && drying ? 5 : 1
      const fill = drying ? 0.758 : 0.992
      for (let k = 0; k < blades; k++) {
        const A = a + ((r - a) * k) / blades,
          B = A + ((r - a) * fill) / blades
        const q = (x: number, j: number, o = 0) => P(x, low + (high - low) * j + o, z + w - 2 * w * j)
        t.face([q(A, 0), q(B, 0), q(B, 1), q(A, 1)], cover, Y)
        if (s.lod)
          t.face(
            [q(A, 0, -0.061), q(B, 0, -0.061), q(B, 1, -0.061), q(A, 1, -0.061)],
            s.core,
            [0, -1, 0],
          )
        if (s.near)
          for (const b of [A, B]) t.beam(stainless, q(b, 0, -0.024), q(b, 1, -0.024), 0.081, 0.07)
      }
      if (s.lod) {
        t.beam(s.p.frame, P(x, high - 0.153, z - w), P(x, low - 0.153, z + w), 0.211, 0.227)
        edge(s.p.flank, x, L * 2 + 0.14, z + w, low - 0.067, 0.16)
        edge(s.p.rib, x, L * 2 + 0.128, z - w, high - 0.072, 0.163)
      }
      for (const k of ends) {
        const d = (high + low) / 2 - (high - low) * 0.377 * k
        const post = s.lod ? d - 0.143 : d
        block(s.p.frame, x, (post - 0.014) / 2, z + w * k * 0.754, 0.163, post + 0.014, 0.183)
        if (s.near) {
          block(s.lining, x, 0.227, z + w * k * 0.754, 0.311, 0.465, 0.308)
          t.beam(
            s.p.rib,
            P(x, d - 0.721, z + w * k * 0.754),
            P(x, d - 0.115, z + w * k * 0.198),
            0.081,
            0.114,
          )
        }
      }
    }
    if (s.lod && s.cold && !gap) {
      // Glass sits in the sill, tucked into the eave. At the break
      // between gallery spans leave the passage open all the way down.
      const outer = z + w - 0.127
      block(s.p.glass, x, (low - 0.084) / 2, outer, L * 2, low - 0.148, 0.131)
      edge(stainless, x, L * 2 + 0.08, outer, 0.046, 0.112)
    }
    if (s.lod && drying) {
      block(s.p.rib, x, 0.412, z, 2 * L - 0.491, 0.86, 0.832 * w)
      block(seal, x, 0.836, z, 2 * L - 0.693, 0.028, 0.761 * w)
      if (s.near) for (const k of ends) edge(copper, x, 2 * L - 0.82, z + k * 0.241 * w, 0.929, 0.173)
    }
    if (!drying && i % 2 === 0)
      seat(x - 0.451 * L, z + Math.min(w * 0.421, w * 0.754 - 0.544), 1.815, -1)
  }
  if (!drying && a >= 11) vestibule(d, to + 1.93, Math.min(z, b - 1.76))
  if (!s.lod) return
  const path = drying ? w + 0.355 : z - w - 0.378
  block(s.p.frame, (from + to) / 2, 0.06, path, l, 0.138, 0.111)
  for (let i = 0; i < n; i++) {
    const u = from + ((i + 0.18) * l) / n
    edge(s.p.light, u, 0.633, path, 0.138, 0.04)
  }
}
