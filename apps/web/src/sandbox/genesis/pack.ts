import { add, at as address, bell, child, clamp, cos, cross, dot, draw, mix, root, sin, size, unit, beside, type P } from './exact.ts'
import { plates } from './bark.ts'
import { individual } from './genome.ts'
import { grow, type Axis } from './grow.ts'
import { vines } from './vines.ts'
import { dress } from './dress.ts'
import { feet } from './feet.ts'
import { leafage, needleOf, type Leafage } from './leafage.ts'
import { natives, organs, spread } from './natives.ts'
import { sheet, stride } from './quads.ts'

// A grown tree for the graphics card. Limbs are real tubes of quads. Its leaves
// and needles are a list of their own, see `leafage.ts`. The other kinds are
// built in `dress.ts`.
export { stride }
export type Order = { id: number; species: number; x: number; z: number; height: number; fullness: number; fine: boolean; slot: number; quads: number; world: number; gravity?: number; /** Leaves that there is room for. */ leaves?: number; /** Share of them that has fallen. */ bare?: number }
export type Grown = { id: number; slot: number; quads: number; data: ArrayBuffer; reach: number; ms: number; leaves?: Leafage }

/** The share of its leaves that a kind last had room for, to grow no more. */
const shares = new Map<string, number>()

export function pack(o: Order): Omit<Grown, 'ms'> {
  const s = natives[o.species]
  // A tree is addressed by the place it stands on, so it is always the same.
  const key = address(child(root(o.world), 71), Math.round(o.x * 8), Math.round(o.z * 8))
  const g = individual(s, key, o.x, o.z)
  if (s.form !== 'boughs') return dress(o, s, g, key)
  const needles = s.leaf === organs.needles ? needleOf(s.genome) : 0
  if (needles) {
    g.leaves = 0
    // The shoots of the last years stand closer than older twigs do.
    g.crowd *= 1.3
    g.ratio *= 1.12
  }
  g.bloom = 0
  g.orders = 3
  g.reach = s.genome.reach * o.fullness
  const most = o.leaves ?? 4096,
    kind = `${o.species} ${most}`
  // Most leaves of a tree further off would be thrown away again. The guess
  // changes only the time this takes: one that is too low is made again.
  let sample = needles ? 1 : (shares.get(kind) ?? 1)
  const raise = () => grow(g, key, { toLight: [0.12, 0.97, 0.2], light: 0.92, wind: [0.5, 0, 0.2], gravity: o.gravity ?? 9.81, age: clamp(o.height / g.height_m - 0.3), vigour: 0.8 }, o.height, 9, 1, sample)
  let plant = raise()
  const fits = most / Math.max(1, plant.leaves.length + plant.skipped)
  if (sample < 1 && fits > 0.95 * sample) {
    sample = 1
    plant = raise()
  }
  if (!needles) shares.set(kind, Math.min(1, 1.5 * fits))
  const out = sheet(o.quads, o.height, o.slot),
    { data, put } = out
  const room = () => out.left() > 0
  function limb(x: Axis, sides: number, every: number, tone: number) {
    const ends = x.points.length - 1
    let pick = x.points.map((_, i) => i).filter((i) => (i % every === 0 && (i > 0 || x.order > 0)) || i === ends)
    // The lower trunk is seen from close by, so it bends in short steps.
    if (x.order === 0 && o.fine) pick = pick.flatMap((i) => (i < Math.min(6, ends) ? [i, i + 1 / 3, i + 2 / 3] : [i]))
    /** A smooth line through the points of the axis. */
    const on = (s: number): P => {
      const i = Math.floor(s),
        t = s - i
      if (!t) return x.points[i]
      const [p, q, r, z] = [-1, 0, 1, 2].map((k) => x.points[Math.max(0, Math.min(ends, i + k))])
      return [0, 1, 2].map((k) => q[k] + 0.5 * t * (r[k] - p[k] + t * (2 * p[k] - 5 * q[k] + 4 * r[k] - z[k] + t * (3 * (q[k] - r[k]) + z[k] - p[k])))) as P
    }
    const thick = (s: number) => mix(x.radii[Math.floor(s)], x.radii[Math.min(ends, Math.floor(s) + 1)], s % 1)
    const long = size(add(x.points[x.points.length - 1], x.points[0], -1))
    let a = beside(unit(add(x.points[1], x.points[0], -1)))
    let last: { p: P; n: P }[] | undefined
    const share = (i: number) => (i - pick[0]) / (ends - pick[0])
    const own = Math.floor(draw(x.key, 80) * 65535),
      [around, plated] = plates(g, x.radii[0], long)
    // A trunk counts its plates from the ground, so that they run on over the foot.
    let foot = 0,
      rows = plated
    pick.forEach((i, m) => {
      const along = unit(add(on(Math.min(ends, i + 1)), on(Math.max(0, i - 1)), -1))
      a = unit(add(a, along, -dot(a, along)))
      const b = cross(along, a)
      const flare = x.order === 0 && i < 3 ? 1 + 0.5 * (1 - i / 3) : 1
      const now: { p: P; n: P }[] = []
      for (let k = 0; k <= sides; k++) {
        const t = ((k % sides) * 6.283185307179586) / sides
        const n: P = [a[0] * cos(t) + b[0] * sin(t), a[1] * cos(t) + b[1] * sin(t), a[2] * cos(t) + b[2] * sin(t)]
        now.push({ p: add(on(i), n, thick(i) * flare * (1 + 0.12 * bell(x.key, k % sides))), n })
      }
      if (last)
        for (let k = 0; k < sides && room(); k++) {
          const t0 = (foot + plated * share(pick[m - 1])) / rows,
            t1 = (foot + plated * share(i)) / rows
          put(last[k].p, last[k].n, 0, tone, k / sides, t0, own, around, rows / 32)
          put(last[k + 1].p, last[k + 1].n, 0, tone, (k + 1) / sides, t0, own, around, rows / 32)
          put(now[k + 1].p, now[k + 1].n, 0, tone, (k + 1) / sides, t1, own, around, rows / 32)
          put(now[k].p, now[k].n, 0, tone, k / sides, t1, own, around, rows / 32)
        }
      else if (x.order === 0) {
        foot = feet(out, { key: x.key, genome: g, at: x.points[0], radius: x.radii[0], ring: now, own, tone, fine: o.fine, tall: o.height, around, rows: plated / long, above: plated })
        rows = foot + plated
      }
      last = now
    })
  }
  for (const x of plant.axes) {
    if (x.order === 0) limb(x, o.fine ? 11 : 5, o.fine ? 1 : 3, 0.8)
    else if (x.order === 1) limb(x, o.fine ? (needles ? 4 : 6) : 3, o.fine ? 2 : 4, needles ? 1 : 0.7)
  }
  // What climbs the tree, before thin twigs fill the room that is left.
  vines(out, { key, genome: g, height: o.height, axes: plant.axes, room: 0.16 * o.quads, fine: o.fine })
  // Needles bring the twigs that they stand on. Where a crown has more twigs than
  // there is room for, the thinnest are left to the leaves around them.
  if (o.fine) {
    const twigs = plant.axes.filter((x) => x.order === 2).sort((x, y) => y.radii[0] - x.radii[0]),
      every = needles ? 6 : twigs.length > 420 ? 3 : 2
    for (const x of twigs) limb(x, 3, every, 0.62)
  }
  const leaves = leafage(plant, o.height, most, needles, o.bare)
  return { id: o.id, slot: o.slot, quads: out.quads(), data, reach: mix(out.reach, spread[o.species] * o.fullness, 0.35), leaves }
}
