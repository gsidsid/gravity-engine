import {
  add,
  atan2,
  bell,
  child,
  clamp,
  cos,
  cross,
  draw,
  exp2,
  mix,
  rise,
  sin,
  smooth,
  turn,
  unit,
  type Key,
  type P,
} from './exact.ts'
import type { Axis, Plant } from './grow.ts'

// Dead wood is a plant plus time. Leaves go first, then twigs, then limbs,
// since a thin piece rots through sooner. Bark lets go in sheets. In the end
// the stem snaps and lies beside its stump. Warm wet ground does this in
// decades. In a cold desert the same tree stands for a thousand years.

export type Death = { years: number; kelvin: number; moist: number }
/** Years of standing in a mild wet forest that do the same. */
export const rot = (d: Death, wood: number) =>
  d.years *
  exp2(clamp((d.kelvin - 283) / 10, -4, 2)) *
  (0.03 + 0.97 * rise(d.moist, 0.02, 0.45)) *
  (1.5 - wood)
/** Rot that a piece of a radius in metres lasts. */
const lasts = (radius: number) => 1.5 + 420 * radius

export function decay(p: Plant, key: Key, d: Death): Plant {
  const age = rot(d, p.genome.wood)
  const out: Plant = { ...p, axes: [], leaves: [] }
  // Dead leaves hang on for a season or two.
  if (age < 1.5)
    for (const l of p.leaves)
      if (l.kind === 'leaf' && draw(l.key, 91) > age / 1.5) out.leaves.push({ ...l, age: 1 })
  const cut = new Map<Axis, Axis>()
  const fallen = new Map<Axis, (q: P) => P>()
  for (const x of p.axes) {
    const k = child(x.key, 95)
    const on = x.stem && cut.get(x.stem)
    if (x.stem && !on) continue
    const steps = x.points.length - 1
    // Where a piece gets thinner than what is left standing, it is gone.
    const luck = 0.65 + 0.7 * draw(k, 0)
    let end = steps
    while (end > 0 && lasts(x.radii[end]) * luck < age) end--
    if (end < 1) continue
    if (x.stem && on && x.share! * (x.stem.points.length - 1) > on.points.length - 1 + 0.01) {
      // It sat on the part above the break, which now lies on the ground.
      const move = fallen.get(x.stem)
      if (!move) continue
      const points = x.points.slice(0, end + 1).map(move)
      if (points[points.length - 1][1] < 0 || points[0][1] < 0) continue
      const y: Axis = {
        ...x,
        points,
        radii: x.radii.slice(0, end + 1),
        bare: peeled(age, k),
        snapped: end < steps,
      }
      out.axes.push(y)
      cut.set(x, y)
      fallen.set(x, move)
      continue
    }
    const move = x.stem?.order ? fallen.get(x.stem) : undefined
    let points = x.points.slice(0, end + 1)
    if (move) {
      points = points.map(move)
      if (points[points.length - 1][1] < 0) continue
      fallen.set(x, move)
    }
    const y: Axis = {
      ...x,
      points,
      radii: x.radii.slice(0, end + 1),
      bare: peeled(age, k),
      snapped: end < steps,
    }
    // The stem snaps where rot from the ground meets the weight above.
    if (x.order === 0 && age > lasts(x.radii[0]) * mix(0.35, 0.8, draw(k, 1)) && end > 2) {
      const at = Math.max(
        1,
        Math.min(end - 1, Math.round(end * (0.08 + 0.5 * draw(k, 2) * draw(k, 3)))),
      )
      const base = x.points[at],
        a = 6.283185 * draw(k, 4),
        way: P = [cos(a), 0, sin(a)]
      const up = unit(add(x.points[end], base, -1)),
        axis = unit(cross(up, way)),
        angle = 1.5707963 - 0.02 * bell(k, 5) - atan2(up[0] * way[0] + up[2] * way[2], up[1])
      const foot: P = [
        base[0] + way[0] * x.radii[0] * 2.5 - way[2] * x.radii[0] * 3,
        0,
        base[2] + way[2] * x.radii[0] * 2.5 + way[0] * x.radii[0] * 3,
      ]
      const lay = (q: P): P => {
        const r = turn(add(q, base, -1), axis, angle)
        return [foot[0] + r[0], foot[1] + r[1] + x.radii[at] * 0.8, foot[2] + r[2]]
      }
      const log = x.points.slice(at, end + 1).map(lay)
      // It lies along the ground, whatever bends it grew with.
      for (let i = 0; i < log.length; i++) log[i][1] = mix(log[i][1], x.radii[at + i] * 0.8, 0.9)
      if (age < lasts(x.radii[0]) * 1.6)
        out.axes.push({
          ...x,
          points: log,
          radii: x.radii.slice(at, end + 1),
          bare: clamp(peeled(age, k) + 0.1),
          snapped: true,
          order: 0,
          key: child(k, 7),
          lying: true,
        })
      y.points = x.points.slice(0, at + 1)
      y.radii = x.radii.slice(0, at + 1)
      y.snapped = true
      fallen.set(x, lay)
    }
    cut.set(x, y)
    out.axes.push(y)
  }
  out.radius = out.axes.reduce(
    (m, x) => x.points.reduce((n, q) => Math.max(n, Math.sqrt(q[0] * q[0] + q[2] * q[2])), m),
    0,
  )
  return out
}
const peeled = (age: number, k: Key) => smooth((age - 4 - 5 * draw(k, 6)) / 22)
