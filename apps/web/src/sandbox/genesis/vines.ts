import { add, bell, beside, child, clamp, cos, cross, dot, draw, rise, sin, unit, type Key, type P } from './exact.ts'
import type { Genome } from './genome.ts'
import type { Axis } from './grow.ts'
import { shows, type Sheet } from './quads.ts'

// Where it never freezes or dries, light is what plants fight for, and the
// cheapest way up to it is somebody else's trunk. Ropes of wood lead from the
// ground into the crown, thin roots hang down from the boughs, and leaves climb
// the bark. The climate that a kind of tree lives in says how much of this its
// trees carry.

export const climbed = (g: Genome) => rise(g.wet, 0.62, 0.86) * rise(g.warm_k, 291, 297)
type Host = {
  key: Key
  genome: Genome
  height: number
  axes: readonly Axis[]
  /** Quads that may be spent. */
  room: number
  fine: boolean
}

/** A thin stem or root. Three sides look round at the width of a wrist. */
export function strand(out: Sheet, own: Key, points: P[], radius: (t: number) => number, tone: number, last = 0) {
  const sides = 3,
    { put } = out,
    code = Math.floor(draw(own, 80) * 65535)
  let a = beside(unit(add(points[1], points[0], -1))),
    from: { p: P; n: P }[] | undefined
  points.forEach((p, i) => {
    const way = unit(add(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)], -1)),
      t1 = i / (points.length - 1),
      t0 = (i - 1) / (points.length - 1)
    a = unit(add(a, way, -dot(a, way)))
    const b = cross(way, a)
    const now = Array.from({ length: sides + 1 }, (_, k) => {
      const t = ((k % sides) * 6.283185307179586) / sides
      const n = add([a[0] * cos(t), a[1] * cos(t), a[2] * cos(t)], b, sin(t))
      return { p: add(p, n, radius(t1) * (1 + 0.25 * bell(own, 100 + i))), n }
    })
    if (from)
      for (let k = 0; k < sides && out.left() > last; k++) {
        put(from[k].p, from[k].n, shows.bark, tone, k / sides, t0, code, 3, 0.6)
        put(from[k + 1].p, from[k + 1].n, shows.bark, tone, (k + 1) / sides, t0, code, 3, 0.6)
        put(now[k + 1].p, now[k + 1].n, shows.bark, tone, (k + 1) / sides, t1, code, 3, 0.6)
        put(now[k].p, now[k].n, shows.bark, tone, k / sides, t1, code, 3, 0.6)
      }
    from = now
  })
}

export function vines(out: Sheet, { key: tree, genome: g, height: H, axes, room, fine }: Host) {
  const key = child(tree, 880),
    much = climbed(g) * (0.35 + 0.65 * draw(key, 0))
  const trunk = axes.find((x) => x.order === 0)
  if (much < 0.05 || H < 5 || !trunk) return
  const last = out.left() - room
  const { put } = out
  const boughs = axes.filter((x) => x.order === 1 && x.points[x.points.length - 1][1] > 0.3 * H)

  const rope = (own: Key, points: P[], radius: number) => strand(out, own, points, () => radius, 0.6, last)
  /** One leaf, hung from its foot. Only a card for a single leaf is never cut
   * off at its edge, and these are close to the eye. */
  function leaf(own: Key, at: P, way: P, face: P, size_: number, tone: number) {
    if (out.left() <= last) return
    const across = unit(cross(way, face)),
      code = Math.floor(draw(own, 80) * 65535),
      half = 0.5 * size_,
      // The veins meet a third up the card, where the stalk ends.
      from = add(at, way, -0.3 * size_),
      to = add(add(from, way, size_), face, -0.16 * size_)
    const lobes = 3 + Math.floor(3 * draw(tree, 81))
    put(add(from, across, -half), face, shows.fan, tone * 0.9, 0, 0, code, lobes, 1)
    put(add(from, across, half), face, shows.fan, tone * 0.9, 1, 0, code, lobes, 1)
    put(add(to, across, half), face, shows.fan, tone * 1.1, 1, 1, code, lobes, 1)
    put(add(to, across, -half), face, shows.fan, tone * 1.1, 0, 1, code, lobes, 1)
  }
  const blade = clamp(g.leaf_m, 0.07, 0.16) * (fine ? 1 : 2.1)

  // Ropes, from the ground to a bough
  const steps = fine ? 16 : 6
  const ropes = boughs.length ? Math.round(much * (fine ? 9 : 5) * draw(key, 1) + 0.5) : 0
  for (let j = 0; j < ropes; j++) {
    const own = child(key, 20 + j)
    const bough = boughs[Math.floor(draw(own, 0) * boughs.length)],
      n = bough.points.length - 1
    const top = bough.points[Math.max(1, Math.round(n * (0.25 + 0.6 * draw(own, 1))))]
    const out_ = 0.08 + 0.9 * draw(own, 2)
    const foot: P = [
      trunk.points[0][0] + top[0] * out_ + 0.5 * bell(own, 3),
      -0.3,
      trunk.points[0][2] + top[2] * out_ + 0.5 * bell(own, 4),
    ]
    // It hangs from its upper end, so it slackens near the ground.
    const slack = 0.45 * bell(own, 5),
      sway = 0.45 * bell(own, 6),
      bow = 1.3 + 1.6 * draw(own, 7),
      // Wide bends with smaller ones in them: wood has no corners.
      bend = (n: number, t: number) =>
        0.16 * sin(6.28 * (draw(own, n) + t * (1.2 + draw(own, n + 1)))) +
        0.07 * sin(6.28 * (draw(own, n + 2) + t * (2.6 + 1.5 * draw(own, n + 3))))
    const points = Array.from({ length: steps + 1 }, (_, i): P => {
      const t = i / steps,
        s = clamp(t) ** bow,
        loose = sin(3.14159265 * t) * (1 - 0.5 * t)
      return [
        foot[0] + (top[0] - foot[0]) * s + loose * (slack + bend(30, t)),
        foot[1] + (top[1] - foot[1]) * t,
        foot[2] + (top[2] - foot[2]) * s + loose * (sway + bend(50, t)),
      ]
    })
    rope(own, points, Math.max(0.0008 * H, 0.012 + 0.04 * draw(own, 8) ** 2))
    if (fine) {
      // Some ropes are in leaf along a part of them.
      const lush = Math.max(0, 1.6 * draw(own, 9) - 0.5),
        middle_ = draw(own, 10)
      for (let i = 0, many = 60 * lush; i < many; i++) {
        const kl = child(own, 600 + i),
          t = clamp(middle_ + 0.2 * bell(kl, 0), 0.06, 0.98) * steps,
          k = Math.min(steps - 1, Math.floor(t)),
          turn_ = 6.283185 * draw(kl, 1)
        const off: P = [cos(turn_), 0, sin(turn_)],
          way = unit([off[0], -0.5 - 0.9 * draw(kl, 2), off[2]])
        const at = add(add(points[k], add(points[k + 1], points[k], -1), t - k), off, blade * (0.3 + 0.7 * draw(kl, 3)))
        leaf(kl, at, way, unit(add([0, 1, 0], way, -way[1])), blade * (0.8 + 0.8 * draw(kl, 4)), 0.7 + 0.3 * draw(kl, 5))
      }
    }
  }
  // Roots that hang free, looking for the ground
  if (fine && boughs.length)
    for (let j = 0, many = Math.round(9 * much * draw(key, 2)); j < many; j++) {
      const own = child(key, 200 + j)
      const bough = boughs[Math.floor(draw(own, 0) * boughs.length)]
      const top = bough.points[Math.max(1, Math.floor(draw(own, 1) * bough.points.length))]
      const drop = top[1] * (0.25 + 0.7 * draw(own, 2)),
        aside = 0.12 * bell(own, 3)
      rope(
        own,
        [0, 0.35, 0.7, 1].map((t): P => [top[0] + aside * t * t, top[1] - drop * t, top[2] + 0.1 * bell(own, 4) * t]),
        0.005,
      )
    }
  // Leaves that climb the bark, thick below and thinning out on the way up
  const reach = Math.min(16, H * (0.2 + 0.55 * draw(key, 3))) * much,
    points = trunk.points,
    around = 2 * 3.14159265 * trunk.radii[0]
  const wish = Math.min(room, (reach * (around + 0.4) * 2.2) / (blade * blade))
  const side = 6.283185 * draw(key, 4)
  for (let j = 0; j < wish; j++) {
    const own = child(key, 400 + j)
    // More of them on the side where they came up, in strands that end at
    // different heights.
    const angle = side + 1.25 * bell(own, 1),
      strand_ = 0.62 + 0.26 * sin(3 * angle + 6.28 * draw(key, 5)) + 0.12 * sin(7 * angle + 6.28 * draw(key, 6)),
      h = reach * strand_ * draw(own, 0) ** 1.25,
      // Leaves grow larger where the strand is thick.
      grown = 0.75 + 0.5 * sin(1.1 * h + 2 * angle + 6.28 * draw(key, 7)) ** 2
    let i = 0
    while (i < points.length - 2 && points[i + 1][1] < h) i++
    const span = Math.max(1e-6, points[i + 1][1] - points[i][1]),
      t = clamp((h - points[i][1]) / span)
    const middle = add(points[i], add(points[i + 1], points[i], -1), t),
      r = trunk.radii[i] + (trunk.radii[i + 1] - trunk.radii[i]) * t
    const off: P = [cos(angle), 0, sin(angle)],
      lift = 0.3 + 0.9 * draw(own, 2) ** 2,
      hang = 0.5 * bell(own, 3)
    // Leaves hang one over the other like tiles, some a hand away from the bark.
    const way = unit([off[0] * lift - off[2] * hang, -0.8, off[2] * lift + off[0] * hang])
    const face = unit(add(off, way, -dot(off, way)))
    const away = r + blade * (0.15 + 1.3 * draw(own, 4) ** 3)
    leaf(own, add(middle, off, away), way, face, blade * grown * (0.8 + 1.1 * draw(own, 5) ** 2), 0.62 + 0.3 * draw(own, 6))
  }
}
