import { Inlay, type Plan, octagon } from '../../../frontage/inlay'
import { finish } from '../../../frontage/stock'
import { coat } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { tau, Y, type V } from '../../../vessel/geometry'
import { type Yard, sides } from '../works'

// The hot well, cold pavement and rim lamps all belong to the same
// plane. In particular, a wheel can cross a tie-down without a step.
export const bone = 0xe9e4cd,
  rubber = 0x20262a
export function stone({ dry, ice }: Yard) {
  return {
    field: dry ? 0x938374 : ice ? 0x818e96 : 0x838b88,
    foot: dry ? 0xbaa58e : ice ? 0xa4b0b7 : 0xadb1aa,
    road: dry ? 0x5e544d : ice ? 0x4a5962 : 0x565f60,
    plate: dry ? 0x77685b : ice ? 0x67737c : 0x6c7674,
    bed: dry ? 0x514944 : ice ? 0x3f4c5b : 0x434e50,
    band: dry ? 0x833c27 : ice ? 0x2e404b : 0x125652,
    gold: dry ? 0xf5b734 : ice ? 0xff912e : 0xd69c44,
    lens: dry ? 0x92e2ee : ice ? 0xffca83 : 0x93efdd,
    lead: dry ? 0xffdb91 : ice ? 0xb4e9fe : 0xffdf98,
  }
}
type Palette = ReturnType<typeof stone>

// The folded bird from the hall is the aircraft aim point. The two
// brackets are parallel to the skids and the chevrons point towards
// the receiving apron. Different counts of flush bars identify the bays.
function target(d: Yard, p: Palette, x: number, perimeter: Plan[]) {
  const plate = new Inlay(perimeter, p.bed)
  const mark = (u: number, z: number, w: number, h: number, color: number, m = finish.paint) => {
    plate.cut(octagon(x + u, 356 + z, w / 2, h / 2, 0), color, m)
  }
  if (d.mid) {
    // Slip joints beneath the ceramic tiles. Restrict the kerfs to the
    // margins so that the centre mark stays readable from orbit.
    for (const s of sides) {
      for (const q of sides) {
        const A: Plan = [x + 12 * s, 356 + 22 * q],
          B: Plan = [x + 35 * s, 356 + 53 * q]
        plate.stroke(A, B, d.fine ? 0.104 : 0.24, rubber, finish.drainage)
        plate.stroke(
          [x + s * 37, 356 + q * 13],
          [x + s * 63, 356 + q * 22],
          0.184,
          rubber,
          finish.drainage,
        )
      }
      mark(s * 43.97, 0, 0.184, 65.1, rubber, finish.drainage)
    }
  }
  for (const s of sides) {
    const at = (u: number, v: number): Plan => [x + u * s, 356 + v]
    plate.cut([at(1.05, 17.8), at(22.2, -15.3), at(5.69, -7.05), at(1.05, 6.61)], bone)
    plate.cut([at(3.12, -7.76), at(16.69, -14.68), at(1.62, -15.05)], p.gold)
    plate.cut([at(0.02, -29.5), at(18.9, -20.5), at(18.9, -24.25), at(0.02, -34.45)], p.gold)
    mark(33.74 * s, 0, 3.61, 31.6, bone)
    mark(39.1 * s, 0, 7.2, 2.22, p.gold)
    for (const q of sides) mark(30.33 * s, q * 14.56, 8.14, 2.5, bone)
    if (d.mid) {
      for (let i = 0; i < 5; i++) mark(37.51 * s, (i - 2) * 5.63, i === 2 ? 6.15 : 2.33, 0.536, bone)
      for (const q of sides) {
        mark(30.25 * s, 18.136 * q, 6.16, 0.397, bone)
        mark(29.07 * s, 19.71 * q, 3.81, 0.342, p.gold)
      }
    }
    if (d.fine) {
      for (const q of sides) {
        mark(30.25 * s, 22.682 * q, 5.39, 2.673, rubber, finish.drainage)
        mark(30.25 * s, 22.682 * q, 4.94, 2.173, p.plate, finish.machined)
        for (let k = -4; k <= 4; k++)
          mark((30.25 + 0.475 * k) * s, 22.682 * q, 0.207, 1.603, rubber, finish.mooring)
      }
    }
  }
  for (let i = 0; i < (x < 0 ? 1 : 2); i++) {
    const z = 28.82 + i * 6.52
    mark(0, z, 19.36, 3.57, bone)
    // A phosphor core carries the bar count at night, well below the
    // intensity of the runway lamps. Wheel loads stay on the same slab.
    mark(0, z, 17.62, 1.09, p.lens, finish.signal)
  }
  for (const s of sides) {
    for (const q of sides) mark(33.74*s, q*10.43, .87, 7.84, p.lens, finish.signal)
  }
  mark(0, -43.5, 1.97, 12.26, bone)
  plate.render(d.g)
}

// Annular load plates are drawn in radial stations on straight chords,
// including the gaskets and glass. Every inner/outer join is shared.
export function landing(d: Yard, side: number) {
  const { g, ice, dry, mid, fine } = d,
    p = stone(d)
  const x = 196 * side,
    n = ice ? (mid ? 48 : 32) : dry ? 24 : 32
  const r = 112 / Math.cos(Math.PI / n)
  const at = (i: number, u: number): Plan => [
    x + Math.sin((tau * i) / n) * u,
    356 + Math.cos((tau * i) / n) * u,
  ]
  const edge = (i: number) =>
    118 / Math.max(Math.abs(Math.cos((tau * i) / n)), Math.abs(Math.sin((tau * i) / n)))
  target(
    d,
    p,
    x,
    Array.from({ length: n }, (_, i) => at(i, 55)),
  )
  const skin = (m: number, color: number, points: Plan[]) => {
    const stock =
      m === finish.optic ? metal.optic(color) : m === finish.nonslip ? metal.grit(color) : coat(color)
    g.articulated(m, () =>
      g.g.face(
        points.map(([a, b]): V => [a, 0, b]),
        stock,
        Y,
      ),
    )
  }
  for (let i = 0; i < n; i++) {
    const j = i + 1,
      q = i % (n / 4)
    const key = q === 0 || q === n / 4 - 1
    const knot = dry ? i % 3 === 1 : ice ? i % 6 < 2 : i % 4 === 1
    const value = (u: number, t: number): Plan => {
      const a = at(i, u),
        b = at(j, u)
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    }
    const tile = (u: number, v: number, color: number, m = finish.paint, l = 0, h = 1) =>
      skin(m, color, [value(u, l), value(u, h), value(v, h), value(v, l)])
    if (mid) tile(55, 56.3, p.plate, finish.machined)
    tile(mid ? 56.3 : 55, 58.8, key ? p.gold : bone)
    const socket = knot ? 78.65 : dry ? 69.55 : 73.85
    const lip = mid ? 0.009 : 0
    tile(58.8, socket, p.bed, finish.thermal, 0, 1 - lip)
    if (mid) tile(58.8, socket, rubber, finish.drainage, 1 - lip)
    tile(socket, socket + 1.16, knot ? p.gold : rubber, finish.extrusion)
    if (key) {
      const l = q === 0 ? 0 : 0.854
      tile(socket + 1.16, 91.63, bone, finish.paint, l, l + 0.146)
      tile(socket + 1.16, 91.63, p.band, finish.refractory, l ? 0 : 0.146, l ? 0.854 : 1)
    } else tile(socket + 1.16, 91.63, knot ? p.band : p.road, finish.refractory)
    if (mid) tile(91.63, 93.43, rubber, finish.drainage)
    tile(mid ? 93.43 : 91.63, 96.52, key ? bone : knot ? p.gold : p.field, finish.paint)
    if (mid) {
      tile(96.52, 104.61, p.plate, finish.nonslip, 0, 0.258)
      tile(96.52, 104.61, p.plate, finish.nonslip, 0.748, 1)
      tile(96.52, 99.267, p.plate, finish.nonslip, 0.258, 0.748)
      tile(101.694, 104.61, p.plate, finish.nonslip, 0.258, 0.748)
      if (fine) {
        tile(99.267, 101.694, rubber, finish.drainage, 0.258, 0.321)
        tile(99.267, 101.694, rubber, finish.drainage, 0.689, 0.748)
        for (let bolt = 0; bolt < 5; bolt++) {
          const u = 0.321 + bolt * 0.0736
          tile(99.267, 101.694, p.bed, finish.mooring, u, u + 0.061)
          tile(99.267, 101.694, p.field, finish.machined, u + 0.061, u + 0.0736)
        }
      } else tile(99.267, 101.694, p.bed, finish.mooring, 0.258, 0.748)
    } else tile(96.52, 104.61, p.plate, finish.nonslip)
    tile(104.61, 109.194, key ? bone : p.band, finish.edge)
    tile(109.194, r, key ? p.gold : bone)
    // White reference lamps flank each radial taxi line. The smaller
    // running lights give a single direction of rotation for each bay.
    const a = q === 0 ? 0.122 : q === n / 4 - 1 ? 0.574 : 0.339
    tile(r, r + 1.353, rubber, finish.edge, 0, a)
    tile(r, r + 1.353, key ? 0xffe9ba : p.lens, finish.optic, a, a + 0.299)
    tile(r, r + 1.353, rubber, finish.edge, a + 0.299)
    const [u, v] = value(r + 0.675, a + 0.1495)
    g.lamp([u, 0.03, v], key ? 0xffe9ba : p.lens, key ? 4.36 : 3.04, 3 + (side < 0 ? j / n : 1 - i / n))
    const base = r + 1.353
    tile(base, base + 1.692, key ? bone : knot ? p.band : p.road, finish.extrusion)
    const e = base + 1.692
    const a0 = at(i, e),
      a1 = at(j, e),
      b0 = at(i, edge(i)),
      b1 = at(j, edge(j))
    if (key) {
      const mix = (a: Plan, b: Plan, t: number): Plan => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
      ]
      const h = q === 0 ? 0.079 : 0.921
      const A = mix(a0, a1, h),
        B = mix(b0, b1, h)
      skin(q === 0 ? finish.paint : finish.nonslip, q === 0 ? p.gold : p.field, [a0, A, B, b0])
      skin(q === 0 ? finish.nonslip : finish.paint, q === 0 ? p.field : p.gold, [A, a1, b1, B])
    } else skin(finish.nonslip, p.field, [a0, a1, b1, b0])
  }
}
