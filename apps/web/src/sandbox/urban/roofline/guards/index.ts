import { type Coating, type V, Y, unit } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type House, zinc, length } from '../../commons/district'
import type { Point } from '../../commons/plans'
import { terraces } from '../setback/berths'
import { upright, scupper, type Frame } from './fittings'
import { railing, type Section } from './profile'

type Span = [number, number]
type Mask = (b: House, a: Point, c: Point) => Span[]
type Inset = (i: number, amount: number) => Point
const opposite = ([a, b, c]: V): V => [-a, -b, -c]

// Structural axes of the roof are the controlling dimensions. Continue
// each layer across the bisector at a real corner. At a party wall cut
// it square to the track, so the entire return respects the wall mask.
export function guards(
  b: House,
  lip: number,
  rise: number,
  drain: number,
  inset: Inset,
  exposed: Mask,
) {
  const { d, top, outline } = b
  const { fine, t } = d
  const count = outline.length
  const center = lip * 0.497
  const line = railing(b, rise)
  const plots = line.plots ? terraces(b) : []
  const axes = outline.map((_, i) => {
    const a = inset(i, center),
      c = inset((i + 1) % count, center)
    const w = length(a, c)
    const spans = exposed(b, a, c).filter(([l, r]) => (r - l) * w > 0.117)
    return { a, c, w, spans }
  })
  return (i: number) => {
    const j = (i + 1) % count
    const { a, c, w, spans } = axes[i]
    const side: V = [(c[0] - a[0]) / w, 0, (c[1] - a[1]) / w]
    const inner: V = [side[2], 0, -side[0]]
    const at = (x: number, u: number, h: number): V => [
      a[0] + side[0] * x + inner[0] * u,
      top + h,
      a[1] + side[2] * x + inner[2] * u,
    ]
    const f: Frame = { d, at, side, inner, line }
    const corner = (n: number, u: number, h: number): V => {
      const [x, z] = inset(n, u)
      return [x, top + h, z]
    }
    // No superimposed decals. The low point of the sloped coping has
    // a shadow gap, a cast-iron trap and a bevel to the stone walk.
    const course = (u: number, h: number, v: number, k: number, m: Coating, normal: V) => {
      t.face([corner(i, u, h), corner(j, u, h), corner(j, v, k), corner(i, v, k)], m, normal)
    }
    course(0, 0, 0, rise - 0.028, b.belt, opposite(inner))
    if (fine) {
      course(0, rise - 0.028, 0.031, rise, zinc, Y)
      course(0.031, rise, lip - 0.022, rise - 0.034, d.ice ? d.p.rib : d.concrete, Y)
      course(lip - 0.022, rise - 0.034, lip, rise - 0.057, line.saddle, Y)
      course(lip, rise - 0.057, lip, 0.033, d.iron, inner)
      course(lip, 0.033, lip + 0.027, 0.008, zinc, Y)
      course(lip + 0.027, 0.008, lip + 0.062, 0.008, d.p.dark, Y)
      course(lip + 0.062, 0.008, lip + 0.074, 0.016, line.saddle, Y)
      course(lip + 0.074, 0.016, drain - 0.019, 0.016, metal.grate(0x454b49), Y)
      course(drain - 0.019, 0.016, drain, 0, zinc, Y)
    } else {
      course(0, rise - 0.028, lip, rise - 0.045, d.concrete, Y)
      course(lip, rise - 0.045, lip, 0, d.iron, inner)
      course(lip, 0, drain, 0, d.iron, Y)
    }
    const previous = axes[(i + count - 1) % count]
    const follows = previous.spans.some(([, r]) => r === 1)
    const leads = axes[j].spans.some(([l]) => l === 0)
    const plot = plots.findIndex((q) => q.edge === i)
    const code = line.plots?.[plot]
    const goal = plots[plot]
    const station = goal ? (goal.x - a[0]) * side[0] + (goal.z - a[1]) * side[2] : -1
    for (const [l, r] of spans) {
      const start = l === 0 && follows,
        end = r === 1 && leads
      const left = l * w,
        right = r * w
      const close = (x: number, u: number, h: number): V => {
        if (x === 0) return corner(i, center + u, h)
        if (x === w) return corner(j, center + u, h)
        return at(x, u, h)
      }
      const width = right - left
      const profile = ({ path, open, radiusAt }: Section) => {
        const L = path.map(([u, y]) => close(left, u, y))
        const R = path.map(([u, y]) => close(right, u, y))
        const radial =
          radiusAt === undefined
            ? undefined
            : path.map(([u, y]) => unit([inner[0] * u, y - radiusAt, inner[2] * u]))
        const n = path.length
        for (let k = 0; k < n - (open ? 1 : 0); k++) {
          const next = (k + 1) % n
          const h = path[k][1] - path[next][1],
            u = path[next][0] - path[k][0]
          const normal: V = [inner[0] * h, u, inner[2] * h]
          const smooth = radial ? [radial[k], radial[k], radial[next], radial[next]] : undefined
          t.face([L[k], R[k], R[next], L[next]], path[k][2], normal, smooth)
        }
        if (!start) t.face(L, line.post, opposite(side))
        if (!end) t.face(R, line.post, side)
      }
      for (const shape of line.rail) profile(shape)
      // Shared turn posts and terminal sockets. Keep a shielded drain
      // facing the protected tenant frontage instead of lighting every bay.
      const primary = code !== undefined && station >= left && station <= right
      const pitch = primary ? (line.trade ? 2.64 : 2.914) : d.ice ? 3.32 : 3.683
      const run = Math.ceil(width / pitch)
      const offset = Math.min(width * 0.246, 0.087)
      const first = start ? 0 : left + offset
      const last = end ? w : right - offset
      const step = (last - first) / run
      const drainAt = Math.floor((station - first) / step)
      for (let k = 0; k <= run; k++) {
        if (end && k === run) continue
        const x = first + step * k
        const tie = k === 0 || k === run
        const local = primary && Math.abs(x - station) <= goal.a + 0.18
        upright(
          f,
          x,
          fine && local,
          fine && local && (tie || k === drainAt),
          fine && local && k === drainAt ? code : undefined,
        )
        if (code !== undefined && local && k === drainAt && k < run && step > 1.712)
          scupper(f, x + step * 0.5, step, lip, rise, code)
      }
    }
  }
}
