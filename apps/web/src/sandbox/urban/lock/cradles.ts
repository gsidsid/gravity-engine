import { tile } from '../../port/kit'
import { metal, formedTube, gland } from '../../port/metalwork'
import { letters } from '../../frontage/sign'
import { type V, type Coating, Y } from '../../vessel/geometry'
import { type Bank, sides, steel, edge, black, iron, brass, warm, cold } from './survey'
import { railing } from './ring'
import { plot } from './plan'

// Two pairs of smaller berths, staggered along the high passenger street.
// No other projection rises over them. A ship comes straight down onto
// the rail marks, and passengers walk aft through the break in the rail.
export function cradles(b: Bank, next: Bank) {
  const h = b.site.upper,
    v = 16.64
  // The berths have independent abutments. There is no deck spanning
  // all the gaps between them, and no floating guard rails either.
  for (let i = 0; i < b.count; i++) {
    const p = plot(b, i)
    if (p.use !== 'Q') continue
    const x = p.centre
    const w = Math.min(22, (p.r - p.l) * 0.463)
    if (!b.site.detail) {
      b.cut(
        x - w,
        x + w,
        [
          [h - 4.2, 1.2, iron],
          [h - 4.2, 12.9, steel],
          [h - 1.54, 17.12, b.site.livery],
          [h - 0.812, 17.39, steel],
          [h - 0.389, 17.39, edge],
          [h, 17.03, iron],
          [h, 1.2, iron],
        ],
        1.2,
      )
      for (const s of sides) {
        const u = x + s * w
        b.beam(b.site.counter, [u, h + 0.53, 6.4], [u, h + 0.53, v], 1.06, 0.29)
      }
    }
    railing(b, x - w, x - 5.62, h, v, b.site.counter)
    railing(b, x + 5.62, x + w, h, v, b.site.counter)
    dock(b, x, h)
  }
  if (!b.site.detail)
    b.site.g.g.beam(
      b.site.counter,
      b.at(b.stop, b.site.lower + 0.523, 21.931),
      next.at(-next.stop, b.site.lower + 0.523, 21.931),
      1.06,
      0.284,
    )
}

function dock(b: Bank, x: number, h: number) {
  const { g, skin, edge: accent, livery, lamp, detail, id } = b.site
  const t = g.g
  const point = (u: number, y: number, v: number) => b.at(x + u, h + y, v)
  if (!detail) {
    // The aft joint follows the surveyed 17.03 m coping exactly.
    const ring = (d: number, y: number, back = 17.03 + d): V[] => [
      point(-15 + d, y, back),
      point(15 - d, y, back),
      point(15 - d, y, 28.35 - 0.41 * d),
      point(11.92 - 0.41 * d, y, 31.43 - d),
      point(-11.92 + 0.41 * d, y, 31.43 - d),
      point(-15 + d, y, 28.35 - 0.41 * d),
    ]
    let last = ring(0, 0)
    const join = (p: V[], m: Coating, up = false) => {
      const n: V[] = [b.n(0, 0, -1), b.right, b.n(1, 0, 1), b.forward, b.n(-1, 0, 1), b.n(-1, 0, 0)]
      for (let i = up ? 0 : 1; i < 6; i++) {
        const j = (i + 1) % 6
        t.face([last[i], last[j], p[j], p[i]], m, up ? Y : n[i])
      }
      last = p
    }
    join(ring(0.57, 0), edge, true)
    join(ring(0.76, 0), lamp, true)
    join(ring(1.22, 0), iron, true)
    join(ring(1.53, 0), metal.grit(0xe4d1ae), true)
    t.face(last, metal.grit(0x484d50), Y)
    last = ring(0, 0)
    join(ring(0.04, -0.389, 17.39), livery)
    join(ring(0.163, -0.812, 17.39), steel)
    join(ring(1.23, -1.542, 17.12), iron)
    t.face(last, iron, [0, -1, 0])

    for (const s of sides) {
      const u = x + s * 10.37
      b.beam(steel, [u, h - 1.27, 28.73], [u, h - 7.36, 10.42], 1.02, 0.89)
      b.beam(accent, [u, h - 7.36, 10.42], [u, h - 1.27, 21.41], 0.43, 0.58)
      b.pipe(black, [u, h - 1.12, 28.51], [u, h - 1.48, 29.03], 0.774, 6)
      b.lamp(x + s * 11.03, h + 0.041, 30.78, lamp, 2.13)
    }
    // A real passenger vestibule projects through the street frontage.
    b.cut(
      x - 5.01,
      x + 5.01,
      [
        [h, 10.93, steel],
        [h + 0.31, 10.93, black],
        [h + 0.53, 10.683, tile.door],
        [h + 4.37, 10.683, accent],
        [h + 4.79, 12.4, skin],
        [h + 5.69, 12.4, steel],
        [h + 5.9, 11.98, iron],
        [h + 5.9, 5.03, black],
      ],
      5.03,
    )
    b.beam(lamp, [x - 4.72, h + 4.718, 12.398], [x + 4.72, h + 4.718, 12.398], 0.173, 0.2)
    return
  }
  // Pier services occupy the two stern corners. The uncoiled hose would
  // reach the central connector without running through the passenger walk.
  for (const s of sides) {
    const u = x + 12.42 * s
    b.cut(
      u - 0.914,
      u + 0.914,
      [
        [h, 19.99, iron],
        [h + 0.22, 20.02, accent],
        [h + 1.731, 19.84, steel],
        [h + 1.99, 19.52, skin],
        [h + 1.99, 17.49, iron],
      ],
      17.49,
    )
    b.panel(tile.vent, u - 0.663, u + 0.663, h + 0.733, h + 1.368, 19.983)
    const at = (o: number, y: number, v: number) => b.at(u + o, h + y, v)
    formedTube(
      t,
      black,
      [
        at(0, 0.48, 19.78),
        at(0, 0.48, 20.36),
        at(s * 1.14, 0.48, 20.36),
        at(s * 1.14, 0.48, 18.97),
        at(s * 1.14, 1.273, 18.97),
        at(0, 1.273, 18.97),
      ],
      0.077,
      0.197,
      9,
    )
    gland(t, at(s * 0.55, 0.48, 20.36), b.right, 0.074, 10)
    b.beam(iron, [u, h + 1.56, 18.4], [u, h + 2.31, 18.4], 0.23, 0.23)
    b.pipe(s > 0 ? cold : warm, [u, h + 2.29, 18.4], [u, h + 2.573, 18.4], 0.139, 10)
    for (const q of [-1, 0, 1]) {
      const v = 23.27 + q * 1.481
      b.beam(edge, [u + s * 0.04, h + 0.123, v], [u + s * 0.738, h + 0.123, v], 0.237, 0.496, 0.041)
      b.beam(brass, [u + s * 0.12, h + 0.237, v], [u + s * 0.678, h + 0.237, v], 0.051, 0.166)
    }
  }
  letters(
    g,
    b.site.route,
    point(0, 5.263, 12.437),
    b.right,
    [0, -1, 0],
    0.643,
    id === 1 ? 0xffc576 : 0xe9f7ee,
    true,
  )
}
