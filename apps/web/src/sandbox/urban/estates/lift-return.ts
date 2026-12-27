import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { down, type Drawing, type Point } from './drawing'

// A full-height service chase in the diagonal face between the rolled
// corners. The pipe runs through the foot and head of the rebate. Pressed
// saddles grip it at slab levels and terminate inside the splayed cheeks.
export function liftReturn(site: Drawing, a: Point, b: Point, lo: number, hi: number) {
  const { cold, hot, style, g, p, near } = site
  const t = g.g
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  const span = Math.hypot(dx, dz)
  const n: V = [-dz / span, 0, dx / span]
  const at = (x: number, y: number, d: number): V => [
    a[0] + dx * (0.5 + x / span) - d * n[0],
    y,
    a[1] + dz * (0.5 + x / span) - d * n[2],
  ]
  const foot = lo + 0.783,
    head = hi - 0.814
  const width = span * (hot ? 0.328 : cold ? 0.309 : 0.284)
  const depth = 0.182
  const cheek = (d: number) => width - 0.41 * d
  const strip = (l: number, d: number, r: number, v: number, m: Coating, y = foot, top = head) =>
    t.face([at(l, y, d), at(r, y, v), at(r, top, v), at(l, top, d)], m, n)
  const end = span * 0.5,
    seat = cheek(depth)
  strip(-end, 0, end, 0, p.frame, lo, foot)
  strip(-end, 0, end, 0, p.frame, head, hi)
  strip(-end, 0, -width, 0, p.frame)
  strip(-width, 0, -seat, depth, site.back)
  strip(-seat, depth, seat, depth, site.core)
  strip(seat, depth, width, 0, cold ? p.shell : p.flank)
  strip(width, 0, end, 0, p.frame)
  for (const y of [foot, head]) {
    t.face(
      [at(-width, y, 0), at(width, y, 0), at(seat, y, depth), at(-seat, y, depth)],
      y === foot ? p.rib : site.soffit,
      y === foot ? Y : down,
    )
  }

  // A traced supply/return pair on the ice shelf, a broad dust-proof
  // raceway in the desert, or an exposed spun rain leader in the valley.
  const front = cold ? 0.058 : hot ? 0.052 : 0.042
  if (hot) {
    strip(-0.115, depth, -0.091, front, site.back)
    strip(-0.091, front, 0.091, front, style.pier)
    strip(0.091, front, 0.115, depth, p.rib)
  } else {
    const radius = 0.104 - front
    for (const x of cold ? [-0.064, 0.064] : [0]) {
      const stock = x < 0 ? style.rail : cold ? metal.satin() : metal.satin(0x859597)
      t.pipe(stock, at(x, foot - 0.012, 0.104), at(x, head + 0.012, 0.104), radius, near ? 12 : 6)
    }
  }

  const lower = lo + 1.381
  const rise = hi - (cold ? 1.701 : 1.361) - lower
  const floors = Math.round(rise / 3.6)
  const transfer = Math.round(style.station * floors)
  const bolts = metal.turned(0xaaa99e)
  const half = cold ? 0.127 : hot ? 0.118 : 0.086
  for (let i = 0; i <= floors; i++) {
    const fixed = i === 0 || i === transfer || i === floors
    // A desert raceway beds directly on the rear wall, with a keeper
    // every second floor to let its cladding expand between the anchors.
    if (!fixed && (!near || (hot && i % 2))) continue
    const y = lower + (i * rise) / floors
    const h = fixed ? 0.126 : 0.049
    const thick = fixed ? 0.023 : 0.014
    const d = front + 0.005 - thick
    const heel = hot ? 0.132 : 0.108
    // The strap is a single folded plate. No hidden end caps or
    // coincident clamp blocks at the junctions between its three legs.
    const edge = (offset: number, top: number) => {
      const u = cheek(heel + offset) + 0.004
      return [
        at(-u, top, heel + offset),
        at(-half, top, d + offset),
        at(half, top, d + offset),
        at(u, top, heel + offset),
      ]
    }
    const bottom = edge(0, y - h),
      upper = edge(0, y + h)
    const heelLo = edge(thick, y - h),
      heelHi = edge(thick, y + h)
    for (let k = 0; k < 3; k++) {
      const j = k + 1
      t.face([bottom[k], bottom[j], upper[j], upper[k]], fixed ? style.rail : p.flank, n)
      t.face([upper[k], upper[j], heelHi[j], heelHi[k]], p.rib, Y)
      t.face([bottom[k], bottom[j], heelLo[j], heelLo[k]], site.soffit, down)
      t.face([heelLo[k], heelLo[j], heelHi[j], heelHi[k]], site.back, [-n[0], 0, -n[2]])
    }
    if (near && fixed) {
      for (const s of [-1, 1]) {
        const x = s * (half - 0.029)
        t.pipe(bolts, at(x, y, d + 0.003), at(x, y, d - 0.012), 0.017, 6)
      }
    }
  }
}
