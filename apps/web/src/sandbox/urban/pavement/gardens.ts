import { finish } from '../../frontage/stock'
import { octagon, type Plan } from '../../frontage/inlay'
import type { V, Coating } from '../../vessel/geometry'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Approach, fan, radius } from '../promenade/returns'
import type { Lines } from './lines'
import type { Footprint } from './survey'
import { hands, mix, palette, type Paint } from './surface'
import { course } from './finish'

// Everything is stationed along the walk. Positive depth is into the
// court, where the tree, refill station or intake gate actually stands.
function garden(g: Works, d: Lines, p: Paint, dx: number, dz: number, site: Approach) {
  const { pad, walk, entry, kind, inner, outer, inside, outside, spur, utility } = site
  const along = walk.u > walk.v
  const station = (p: Footprint) => (along ? dx * p.x : dz * p.z)
  const depth = (p: Footprint) => (along ? dz * p.z : dx * p.x)
  const half = (p: Footprint) => (along ? p.u : p.v)
  const reach = (p: Footprint) => (along ? p.v : p.u)
  const x = station(pad),
    z = depth(walk),
    a = half(pad),
    r = reach(pad)
  const far = depth(pad) - z + r
  const left = station(walk) - half(walk),
    right = station(walk) + half(walk)
  const at = (u: number, v: number): Plan => (along ? [u, z + v] : [z + v, u])
  const area = (points: Plan[], color: number, coat = finish.nonslip) =>
    d.cut(
      points.map(([u, v]) => at(u, v)),
      color,
      coat,
    )
  const line = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    w: number,
    color: number,
    coat = finish.paint,
  ) => d.stroke(at(ax, az), at(bx, bz), w, color, coat)

  const light = utility ? p.caution : kind === 'water' ? p.lamp : 0xffdfac
  const stone = utility
    ? mix(p.asphalt, p.paver, 0.46)
    : mix(p.paver, p.walk, kind === 'water' ? 0.42 : 0.77)
  const verge = utility ? p.shade : mix(p.shade, p.walk, 0.314)
  const rim = utility
    ? p.trim
    : kind === 'water'
      ? mix(p.dye[0], p.lamp, 0.34)
      : mix(p.trim, p.paint, 0.31)
  const path = utility ? mix(p.track, p.paver, 0.35) : mix(p.walk, p.trim, 0.17)
  const gate = kind === 'arbor' ? 1.59 : kind === 'lodge' ? 2.03 : utility ? 2.33 : 1.824

  // The sides of the cup are drained. Across the front the outer
  // channel turns into the walk instead of crossing the entrance.
  const mid = far - r
  for (const [inset, color, coat] of [
    [0, p.seam, finish.drainage],
    [0.172, verge, finish.extrusion],
    [0.271, stone, finish.nonslip],
  ])
    area(octagon(x, mid, a - inset, r - inset, 1.55 - inset * 0.58), color, coat)

  // The return is a 3.87 m ribbon. End at its near shore, not across
  // its centre. Round the flares into that ribbon and the opposite plaza.
  const stop = right - (outer ? 1.935 : 0)
  const start = left + (inner ? fan : 0.87),
    end = stop - (outer ? fan : 0.87)
  const spread = (s: number, open: boolean, w: number) => {
    const u = s < 0 ? start : end
    const length = open ? fan : 0.87
    const stages = open ? [0, 0.435, 0.815, 1] : [0, 1]
    const point = (t: number, side: number): Plan => {
      const tip = open ? radius + (w - radius) * t * t : radius - 0.725 * t
      return [u + s * length * t, side * tip]
    }
    for (let k = 1; k < stages.length; k++) {
      const lo = stages[k - 1],
        hi = stages[k]
      area([point(lo, -1), point(hi, -1), point(hi, 1), point(lo, 1)], path)
      for (const b of hands) {
        const [u, v] = point(lo, b),
          [x, y] = point(hi, b)
        // Both joints use this same cross-section even on a tight bend.
        area(
          [
            [u, v - b * 0.05],
            [x, y - b * 0.05],
            [x, y - b * 0.192],
            [u, v - b * 0.192],
          ],
          verge,
          finish.drainage,
        )
      }
    }
    // A tactile transverse stop only at a genuine junction.
    if (open) {
      const at = u + s * (length - 0.43)
      line(at, -w * 0.653, at, w * 0.653, 0.346, rim, course.stud)
      for (const k of hands)
        line(at - s * 0.29, k * 0.76, at - s * 0.96, k * 0.76, 0.091, light, finish.guide)
    } else {
      const at = u + s * (length - 0.173)
      line(at, -0.59, at, 0.59, 0.109, p.seam, finish.drainage)
    }
  }
  area(
    [
      [start, -radius],
      [end, -radius],
      [end, radius],
      [start, radius],
    ],
    path,
  )
  spread(-1, inner, inside)
  spread(1, outer, outside)
  const lip = radius - 0.121
  if (spur) {
    const axis = station(spur),
      tail = depth(spur) - z - reach(spur)
    const b = half(spur)
    // The branch lands on the far end of the actual fire-escape pad.
    // Its last 1.29 m are part of the shared junction, with no sill.
    area(
      [
        [axis - b, tail],
        [axis + b, tail],
        [axis + b, -lip],
        [axis - b, -lip],
      ],
      path,
    )
    if (tail < -radius - 0.36) {
      for (const s of hands) {
        const x = axis + s * (b - 0.144)
        line(x, tail, x, -radius, 0.116, verge, finish.drainage)
      }
    }
    if (start < axis - b) line(start, -lip, axis - b, -lip, 0.142, verge, finish.drainage)
    if (end > axis + b) line(axis + b, -lip, end, -lip, 0.142, verge, finish.drainage)
  } else line(start, -lip, end, -lip, 0.142, verge, finish.drainage)

  // Follow the actual front apron. A contrasting inlay widens on the
  // walking side and then meets the two corners of the projecting tongue.
  const threshold = utility ? 2.32 : kind === 'arbor' ? 1.88 : kind === 'lodge' ? 1.91 : 1.83
  area(
    [
      [entry - gate - 0.59, 0.53],
      [entry + gate + 0.59, 0.53],
      [entry + gate, threshold],
      [entry - gate, threshold],
    ],
    stone,
  )
  const xl = entry - gate - 0.52,
    xr = entry + gate + 0.52
  for (const s of hands) {
    const edge = s < 0 ? xl : xr
    const outside = s < 0 ? start : end
    if ((outside - edge) * s > 0.08) {
      line(edge, lip, outside, lip, 0.164, rim, course.stud)
      const n = Math.min(8, Math.ceil(Math.abs(edge - outside) / 10.6))
      for (let i = 0; i < n; i++) {
        const a = outside + (edge - outside) * ((i + 0.5) / n)
        const w = Math.min(0.355, Math.abs(edge - outside) * 0.2)
        line(a - w, lip, a + w, lip, 0.074, light, finish.guide)
      }
    }
    line(edge, 0.691, entry + s * gate, threshold - 0.061, 0.113, rim, finish.extrusion)
    if (utility)
      for (let k = 0; k < 3; k++) {
        const x = entry + s * (gate + 0.367 + k * 0.583)
        line(x, 0.706, x + s * 0.366, 1.474, 0.191, p.trim)
      }
  }
  line(entry - gate + 0.238, 0.891, entry + gate - 0.238, 0.891, 0.276, rim, course.stud)
  // A small chevron lies on the axis of the destination. It is legible
  // from either arm without an advertisement or another standing sign.
  for (const sign of hands) line(entry + sign * 0.405, -0.066, entry, 0.278, 0.109, rim)
  const point = (u: number, y: number, v: number): V =>
    along ? [dx * u, y, dz * (z + v)] : [dx * (z + v), y, dz * u]
  const normal = (u: number, y: number, v: number): V =>
    along ? [dx * u, y, dz * v] : [dx * v, y, dz * u]
  // A pair of cast retaining cheeks inside the 700 mm bed margins.
  // The walk remains flush and accessible along its entire length.
  for (const s of hands) {
    const u = x + s * (a - 0.32)
    const lo = 3.063,
      hi = far - 1.94
    const h = utility ? 0.439 : kind === 'water' ? 0.284 : kind === 'arbor' ? 0.362 : 0.407
    const concrete = metal.grit(mix(stone, p.shade, 0.28))
    const cap = utility
      ? metal.satin(rim)
      : p === palette('ice')
        ? metal.satin(p.paint)
        : metal.ceramic(rim)
    const reveal = metal.carbon(p.shade)
    const amber = metal.optic(light)
    // The top corners return along the rake of the cheek. Sweep two
    // convex sections with the same slope, leaving the drip underneath.
    function mould(profile: Plan[], finishes: Coating[], end: Coating) {
      const row = (side: number) =>
        profile.map(([x, y]) => point(u + s * x, y, (side < 0 ? lo : hi) - side * y * 0.817))
      const back = row(-1),
        front = row(1)
      g.g.face(back, end, normal(0, 0.817, -1))
      g.g.face(front, end, normal(0, 0.817, 1))
      for (let i = 0; i < finishes.length; i++) {
        const j = i + 1
        const n = normal((profile[i][1] - profile[j][1]) * s, profile[j][0] - profile[i][0], 0)
        g.g.face([back[i], front[i], front[j], back[j]], finishes[i], n)
      }
    }
    mould(
      [
        [-0.128, 0],
        [-0.128, 0.068],
        [-0.111, h - 0.153],
        [-0.081, h - 0.112],
        [0.113, h - 0.112],
        [0.13, 0],
      ],
      [reveal, concrete, reveal, reveal, concrete],
      concrete,
    )
    mould(
      [
        [-0.189, h - 0.112],
        [-0.189, h - 0.055],
        [-0.152, h],
        [0.136, h],
        [0.181, h - 0.043],
        [0.181, h - 0.112],
      ],
      [cap, cap, cap, cap, reveal],
      cap,
    )
    const strip = (a: number, b: number, c: number, e: number, m: Coating) =>
      g.g.face(
        [
          point(u + s * a, h - 0.112, c),
          point(u + s * b, h - 0.112, c),
          point(u + s * b, h - 0.112, e),
          point(u + s * a, h - 0.112, e),
        ],
        m,
        [0, -1, 0],
      )
    const lip = (h - 0.112) * 0.817
    strip(0.113, 0.181, lo + lip, hi - lip, concrete)
    const l = lo + lip,
      r = hi - lip
    const flare = utility ? 0.421 : 0.86
    strip(-0.189, -0.081, l, l + 0.533, reveal)
    strip(-0.189, -0.081, l + 0.533, l + 0.533 + flare, amber)
    strip(-0.189, -0.081, l + 0.533 + flare, r - 0.533 - flare, reveal)
    strip(-0.189, -0.081, r - 0.533 - flare, r - 0.533, amber)
    strip(-0.189, -0.081, r - 0.533, r, reveal)
  }
}

export function returnWalk(
  g: Works,
  d: Lines,
  p: Paint,
  dx: number,
  dz: number,
  sites: readonly Approach[],
) {
  for (const site of sites)
    if (site.pad.x * dx > 0 && site.pad.z * dz > 0) garden(g, d, p, dx, dz, site)
}
