import { type V, Y } from '../../vessel/geometry'
import { type House, length, down, zinc } from '../commons/district'
import type { Point } from '../commons/plans'
import { grounds } from './setback/grounds'
import { guards } from './guards/index'

type Span = [number, number]

// On a party wall the rail is returned to a terminal post, not run
// through the neighbouring upper floor. The facade drawings are convex.
function exposed(b: House, a: Point, c: Point) {
  let runs: Span[] = [[0, 1]]
  for (const [index, [, sill, crown, ring]] of b.d.plan.houses.entries()) {
    if (index === b.index || sill > b.top + 1.16 || crown <= b.top) continue
    let lo = 0,
      hi = 1
    for (let j = 0; j < ring.length && lo < hi; j++) {
      const p = ring[j],
        q = ring[(j + 1) % ring.length]
      const normal = (u: Point) =>
        (p[1] - q[1]) * (u[0] - p[0]) + (q[0] - p[0]) * (u[1] - p[1]) - 0.193 * length(p, q)
      const A = normal(a),
        C = normal(c)
      if (A > 0 && C > 0) {
        lo = 1
        break
      }
      if (A > 0) lo = Math.max(lo, A / (A - C))
      if (C > 0) hi = Math.min(hi, A / (A - C))
    }
    if (lo >= hi) continue
    const remain: Span[] = []
    for (const [start, end] of runs) {
      if (start < lo) remain.push([start, Math.min(end, lo)])
      if (end > hi) remain.push([Math.max(start, hi), end])
    }
    runs = remain
  }
  return runs
}

// Continuous folds, including on oblique roofs. The cap has a positive
// fall into a dark recessed runoff strip. Every course owns its part of
// the top face so no decal can fight the roof in the distant atlas.
export function rim(b: House) {
  const { d, top, outline } = b
  const { t, p, fine, ice, dry } = d
  const deck = b.sun ? d.shadow : d.deck
  if (!d.mid) {
    t.face(b.points(top), deck, Y)
    return
  }
  const n = outline.length
  const inner = outline.map((p, i): Point => {
    const q = outline[(i + 1) % n],
      r = length(p, q)
    return [(q[1] - p[1]) / r, (p[0] - q[0]) / r]
  })
  const miter = inner.map(([x, z], i): Point => {
    const [a, c] = inner[(i + n - 1) % n],
      k = 1 + x * a + z * c
    return [(x + a) / k, (z + c) / k]
  })
  const inset = (i: number, u: number): Point => [
    outline[i][0] + miter[i][0] * u,
    outline[i][1] + miter[i][1] * u,
  ]
  const lip = ice ? 0.515 : dry ? 0.369 : 0.426
  const rise = ice ? 0.382 : dry ? 0.243 : 0.294
  const drain = lip + (ice ? 0.227 : dry ? 0.331 : 0.266)
  const eave = ice ? p.rib : dry ? d.concrete : b.shop ? b.belt : p.shell
  grounds(b, outline.map((_, i) => inset(i, drain)), deck)
  if (!b.open) {
    const edge = guards(b, lip, rise, drain, inset, exposed)
    for (let i = 0; i < n; i++) edge(i)
    return
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const point = (u: number, h: number, r: number): V => {
      const a = inset(i, u),
        c = inset(j, u)
      return [a[0] + (c[0] - a[0]) * r, top + h, a[1] + (c[1] - a[1]) * r]
    }
    const [x, z] = inner[i],
      n1: V = [-x, 0, -z],
      n2: V = [x, 0, z]
    const fold = (
      u: number,
      h: number,
      v: number,
      k: number,
      m: typeof eave,
      normal: V,
      l = 0,
      r = 1,
    ) => t.face([point(u, h, l), point(u, h, r), point(v, k, r), point(v, k, l)], m, normal)
    fold(0, 0, 0, rise, b.belt, n1)
    fold(0, rise, lip, rise - 0.037, eave, [x * 0.037, lip, z * 0.037])
    fold(lip, rise - 0.037, lip, 0, p.frame, n2)
    fold(lip, 0, drain, 0, d.iron, Y)
    if (!fine) continue
    const center = lip * 0.497
    const a = inset(i, center),
      c = inset(j, center)
    const w = length(a, c)
    for (const [start, end] of exposed(b, a, c)) {
      const run = w * (end - start)
      if (run < 0.525) continue
      const l = center - 0.073,
        r = center + 0.073
      // The closed rail follows the same mitre as the coping. Leave
      // only shared ends uncapped, and sink posts into the two flanges.
      const rail = (low: number, high: number) => {
        fold(l, low, l, high, p.frame, n1, start, end)
        fold(l, high, r, high, d.trellis, Y, start, end)
        fold(r, low, r, high, p.frame, n2, start, end)
        fold(l, low, r, low, d.iron, down, start, end)
        for (const at of [start, end]) {
          if (at === 0 || at === 1) continue
          const s = at === start ? -1 : 1
          t.face(
            [point(l, low, at), point(l, high, at), point(r, high, at), point(r, low, at)],
            p.rib,
            [s * (c[0] - a[0]), 0, s * (c[1] - a[1])],
          )
        }
      }
      rail(1.038, 1.13)
      rail(0.663, 0.713)
      const count = Math.ceil(run / 4.12)
      const left = start + 0.126 / w,
        right = end - 0.126 / w
      for (let k = 0; k <= count; k++) {
        const f = left + ((right - left) * k) / count
        t.beam(
          k === 0 || k === count ? zinc : p.rib,
          point(center, rise - 0.043, f),
          point(center, 1.069, f),
          0.095,
          0.084,
        )
      }
      if (i === b.street && run > 7.41) {
        const last = end - 0.871 / w
        t.beam(d.signal, point(l, 1.083, last - 1.692 / w), point(l, 1.083, last), 0.044, 0.053)
      }
    }
  }
}
