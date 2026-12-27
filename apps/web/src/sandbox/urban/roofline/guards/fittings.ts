import { metal } from '../../../port/metalwork'
import { type V, type Coating, Y } from '../../../vessel/geometry'
import { type District, seal, zinc, down } from '../../commons/district'
import type { Railing } from './profile'

// The same frame is used for oblique walls and normal returns.
export type Frame = {
  d: District
  at: (along: number, inward: number, h: number) => V
  inner: V
  side: V
  line: Railing
}

const negative = ([x, y, z]: V): V => [-x, -y, -z]

// Formed post terminating inside the two continuous members. Tight
// welded joints need no hidden caps. At a turn there is just one shared
// socket at the exact intersection of the two rail centrelines.
export function upright(f: Frame, x: number, shoe: boolean, anchor: boolean, marker?: number) {
  const { at, inner, side, line, d } = f
  const { post, shoulder, saddle, foot, trade } = line
  const y = shoulder - 0.057
  const w = trade || d.ice ? 0.047 : 0.036
  if (!d.fine) {
    // Three closed sides, including in the grazing view along the lane.
    const root = at(x, -0.047, y)
    const head = at(x, -0.027, foot + 0.017)
    const corner = (sign: number) => [
      at(x + sign * w, 0.039, y),
      at(x + sign * w, 0.027, foot + 0.017),
    ]
    const l = corner(-1),
      r = corner(1)
    d.t.face([l[0], r[0], r[1], l[1]], post, inner)
    d.t.face([root, head, l[1], l[0]], saddle, negative(side))
    d.t.face([root, head, r[1], r[0]], saddle, side)
    return
  }
  const ring = (h: number, width: number, a: number, b: number) => [
    at(x - width, a, h),
    at(x + width, a, h),
    at(x + width, b, h),
    at(x - width, b, h),
  ]
  let start = ring(y, w + 0.017, -0.035, 0.034)
  const surfaces = [negative(inner), side, inner, negative(side)]
  const sweep = (end: V[], front: Coating, edge: Coating) => {
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4
      d.t.face([start[j], start[k], end[k], end[j]], j % 2 === 1 ? edge : front, surfaces[j])
    }
    start = end
  }
  if (shoe) {
    sweep(ring(y + 0.091, w + 0.017, -0.043, 0.044), seal, line.enamel)
    sweep(ring(y + 0.126, w, -0.031, 0.035), saddle, zinc)
  }
  if (anchor) {
    sweep(ring(foot - 0.094, w, -0.025, 0.031), post, saddle)
    sweep(ring(foot - 0.072, w + 0.019, -0.045, 0.053), zinc, seal)
    sweep(ring(foot - 0.027, w + 0.019, -0.045, 0.053), line.enamel, post)
  }
  sweep(ring(foot + 0.016, w, -0.027, 0.026), post, saddle)
  if (marker !== undefined) keeper(f, x, foot - 0.05, marker)
}

// Removable keeper on the tensioning socket above each access trap.
// The stud has a recessed hex end. A broad amber surround identifies
// the works release. Other collars match the room's polished fittings.
function keeper(f: Frame, x: number, y: number, code: number) {
  const { d, at, line, inner } = f
  const industrial = code >= 10 && code < 20
  const trim = industrial ? metal.amber() : line.saddle
  const ring = (depth: number, w: number, h: number) => {
    const r = w * 0.668
    return [
      [-w, 0],
      [-r, h],
      [r, h],
      [w, 0],
      [r, -h],
      [-r, -h],
    ].map(([u, v]) => at(x + u, depth, y + v))
  }
  const surround = industrial ? 0.057 : code >= 20 ? 0.045 : 0.034
  let start = ring(0.049, surround, 0.019)
  const lip = (depth: number, w: number, h: number, finish: Coating) => {
    const end = ring(depth, w, h)
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6
      d.t.face([start[j], start[k], end[k], end[j]], finish, inner)
    }
    start = end
  }
  lip(0.063, surround * 0.92, 0.017, trim)
  lip(0.067, 0.011, 0.01, zinc)
  lip(0.058, 0.009, 0.008, line.post)
  d.t.face(start, seal, inner)
}

// A flush deck drain with a recessed reading light beneath the inner
// brow. The blades finish on the heel of the metal sill. Their tops sit
// below the optic and stay out of the walkway, including the returns.
export function scupper(f: Frame, x: number, gap: number, lip: number, rise: number, code: number) {
  const { d, at, side, inner, line } = f
  const { t, ice, dry } = d
  const k = lip * 0.503
  const h = rise - 0.062
  const span = Math.min(gap * 0.312, line.trade ? 0.62 : line.publicRoom ? 0.474 : 0.536)
  const u = x - span,
    v = x + span
  const tint = ice || code === 13 ? metal.optic(0xffb95a) : dry ? metal.optic(0xb1e4db) : d.signal
  const optic = h - 0.083
  const cross = (s: number) => [
    at(s, k - 0.012, optic),
    at(s, k - 0.012, h),
    at(s, k + 0.052, h),
    at(s, k + 0.119, h - 0.026),
    at(s, k + 0.124, h - 0.054),
    at(s, k + 0.102, optic),
  ]
  const a = cross(u),
    b = cross(v)
  if (!d.fine) {
    t.face([a[1], b[1], b[4], a[4]], line.saddle, Y)
    t.face([a[4], b[4], b[5], a[5]], line.post, inner)
    t.face([a[5], b[5], b[0], a[0]], tint, down)
    return
  }
  // The light is part of the soffit, with no metal behind its lens.
  t.face(a, d.iron, negative(side))
  t.face(b, d.iron, side)
  t.face([a[1], b[1], b[2], a[2]], zinc, Y)
  t.face([a[2], b[2], b[3], a[3]], line.saddle, Y)
  t.face([a[3], b[3], b[4], a[4]], line.post, inner)
  t.face([a[4], b[4], b[5], a[5]], seal, inner)
  const soffit = (x0: number, x1: number, g: number, j: number, m: Coating) => {
    t.face(
      [at(x0, k + g, optic), at(x1, k + g, optic), at(x1, k + j, optic), at(x0, k + j, optic)],
      m,
      down,
    )
  }
  const l = u + 0.061,
    r = v - 0.061
  soffit(u, v, -0.012, 0.067, seal)
  soffit(u, l, 0.067, 0.102, zinc)
  soffit(l, r, 0.067, 0.102, tint)
  soffit(r, v, 0.067, 0.102, zinc)

  const grille = (s: number) => [
    at(s, k - 0.009, 0.024),
    at(s, k - 0.009, optic),
    at(s, k + 0.062, optic),
    at(s, k + 0.036, 0.024),
  ]
  const A = grille(u + 0.017),
    B = grille(v - 0.017)
  t.face(A, line.post, negative(side))
  t.face(B, line.post, side)
  t.face([A[2], B[2], B[3], A[3]], metal.grate(0x242d30), inner)
  t.face([A[3], B[3], B[0], A[0]], seal, down)
  // Folded anti-litter vanes are omitted at heated melt-water traps.
  if (!ice)
    for (let j = 0; j < 5; j++) {
      const p = l + ((r - l) * (j + 0.5)) / 5
      const cant = (optic - 0.024) * 0.186
      const root = (s: number) => at(p + s, k + (s === 0 ? 0.047 : 0.036), 0.024)
      const head = (s: number) => at(p + s + cant, k + (s === 0 ? 0.071 : 0.062), optic)
      for (const e of [-0.012, 0.012]) t.face([root(e), root(0), head(0), head(e)], zinc, inner)
    }
}
