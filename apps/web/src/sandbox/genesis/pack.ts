import { add, at as address, bell, child, clamp, cos, cross, dot, draw, mix, root, sin, size, turn, unit, beside, type P } from './exact.ts'
import { plates } from './bark.ts'
import { individual } from './genome.ts'
import { grow, type Axis } from './grow.ts'
import { dress, needle } from './dress.ts'
import { feet } from './feet.ts'
import { grown, natives, spread } from './natives.ts'
import { sheet, stride } from './quads.ts'

// A grown tree as quads for the graphics card. Limbs are real tubes. The last
// twigs are one bent card each, and `spray.ts` draws their needles or leaves
// from a formula, with the key of that very twig. So no picture is shared.
// The other kinds are built in `dress.ts`.
export { stride }
export type Order = { id: number; species: number; x: number; z: number; height: number; fullness: number; fine: boolean; slot: number; quads: number; world: number; gravity?: number }
export type Grown = { id: number; slot: number; quads: number; data: ArrayBuffer; reach: number; ms: number }

export function pack(o: Order): Omit<Grown, 'ms'> {
  const s = natives[o.species]
  // A tree is addressed by the place it stands on, so it is always the same.
  const key = address(child(root(o.world), 71), Math.round(o.x * 8), Math.round(o.z * 8))
  const g = individual(s, key, o.x, o.z)
  if (o.species >= grown) return dress(o, s, g, key)
  g.leaves = 0
  g.bloom = 0
  g.orders = s.genome.orders
  g.reach = s.genome.reach * o.fullness
  const plant = grow(g, key, { toLight: [0.12, 0.97, 0.2], light: 0.92, wind: [0.5, 0, 0.2], gravity: 9.81, age: clamp(o.height / g.height_m - 0.3), vigour: 0.8 }, o.height, o.fine ? 2 : 1)
  const out = sheet(o.quads, o.height, o.slot),
    { data, put } = out
  const room = () => out.left() > 0
  function limb(x: Axis, sides: number, every: number, tone: number) {
    const pick = x.points.map((_, i) => i).filter((i) => (i % every === 0 && (i > 0 || x.order > 0)) || i === x.points.length - 1)
    const long = size(add(x.points[x.points.length - 1], x.points[0], -1))
    let a = beside(unit(add(x.points[1], x.points[0], -1)))
    let last: { p: P; n: P }[] | undefined
    const own = Math.floor(draw(x.key, 80) * 65535),
      [around, rows] = plates(g, x.radii[0], long)
    pick.forEach((i, m) => {
      const along = unit(add(x.points[Math.min(x.points.length - 1, i + 1)], x.points[Math.max(0, i - 1)], -1))
      a = unit(add(a, along, -dot(a, along)))
      const b = cross(along, a)
      const flare = x.order === 0 && i < 3 ? 1 + 0.5 * (1 - i / 3) : 1
      const now: { p: P; n: P }[] = []
      for (let k = 0; k <= sides; k++) {
        const t = ((k % sides) * 6.283185307179586) / sides
        const n: P = [a[0] * cos(t) + b[0] * sin(t), a[1] * cos(t) + b[1] * sin(t), a[2] * cos(t) + b[2] * sin(t)]
        now.push({ p: add(x.points[i], n, x.radii[i] * flare * (1 + 0.12 * bell(x.key, k % sides))), n })
      }
      if (last)
        for (let k = 0; k < sides && room(); k++) {
          const t0 = (m - 1) / pick.length,
            t1 = m / pick.length
          put(last[k].p, last[k].n, 0, tone, k / sides, t0, own, around, rows / 32)
          put(last[k + 1].p, last[k + 1].n, 0, tone, (k + 1) / sides, t0, own, around, rows / 32)
          put(now[k + 1].p, now[k + 1].n, 0, tone, (k + 1) / sides, t1, own, around, rows / 32)
          put(now[k].p, now[k].n, 0, tone, k / sides, t1, own, around, rows / 32)
        }
      else if (x.order === 0) feet(out, { key: x.key, genome: g, at: x.points[0], radius: x.radii[0], ring: now, own, tone, fine: o.fine, tall: o.height, around, rows: rows / long })
      last = now
    })
  }
  /** A card along the twig, bent where the twig bends. */
  function spray(x: Axis, roll: number, width: number, rows: number, organ: number, n: number) {
    const end = x.points.length - 1
    const long = size(add(x.points[end], x.points[0], -1))
    if (long < 1e-4) return
    const way = unit(add(x.points[end], x.points[0], -1))
    const flat = unit(cross(way, Math.abs(way[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]))
    const wide = turn(flat, way, roll)
    let normal = cross(wide, way)
    if (normal[1] < 0) normal = [-normal[0], -normal[1], -normal[2]]
    const own = Math.floor(draw(x.key, 80 + n) * 65535)
    // Deep inside the crown it is darker, and young tips are lighter.
    const p = x.points[end]
    const out = Math.sqrt(p[0] * p[0] + p[2] * p[2]) / (o.height * g.reach)
    const tone = 0.62 + 0.36 * clamp(out) + 0.1 * bell(x.key, 90)
    const half = 0.5 * width * long
    for (let i = 0; i < rows && room(); i++) {
      const at = (t: number): P => {
        const q = t * end,
          j = Math.min(end - 1, Math.floor(q))
        return add(x.points[j], add(x.points[j + 1], x.points[j], -1), q - j)
      }
      const t0 = i / rows,
        t1 = (i + 1) / rows
      const a = at(t0),
        b = at(t1)
      put(add(a, wide, -half), normal, 255, tone * (0.84 + 0.28 * t0), 0, t0, own, long / organ, width)
      put(add(a, wide, half), normal, 255, tone * (0.84 + 0.28 * t0), 1, t0, own, long / organ, width)
      put(add(b, wide, half), normal, 255, tone * (0.84 + 0.28 * t1), 1, t1, own, long / organ, width)
      put(add(b, wide, -half), normal, 255, tone * (0.84 + 0.28 * t1), 0, t1, own, long / organ, width)
    }
  }
  const leafy = s.leaf === 1
  const longest = o.height * g.reach
  for (const x of plant.axes) {
    if (x.order === 0) limb(x, o.fine ? 9 : 5, o.fine ? 2 : 5, 0.8)
    else if (x.order === 1 && o.fine) limb(x, leafy ? 4 : 3, 2, 0.66)
  }
  const wide = leafy ? 0.95 : 0.78
  for (const x of plant.axes) {
    const long = size(add(x.points[x.points.length - 1], x.points[0], -1))
    if (x.order === 2) spray(x, (leafy ? 1.1 : 0.42) * bell(x.key, 70), wide, long > 0.16 * longest ? 2 : 1, leafy ? g.leaf_m : g.leaf_m, 0)
    if (x.order === 1) {
      // From further off one branch is one or two cards of the same twigs.
      if (o.fine) spray(x, 0.4 * bell(x.key, 71), 0.3, 2, g.leaf_m, 0)
      else {
        const organ = leafy ? g.leaf_m * 2 : needle(g.leaf_m, long)
        spray(x, 0.35 * bell(x.key, 72), leafy ? 0.95 : 0.72, 3, organ, 1)
        spray(x, 1.35 + 0.3 * bell(x.key, 73), leafy ? 0.85 : 0.42, 2, organ, 2)
      }
    }
    if (x.order === 0) for (let i = 0; i < 2; i++) spray({ ...x, points: x.points.slice(-4) }, i * 1.57, 0.5, 2, g.leaf_m * (o.fine ? 1 : 2.4), 5 + i)
  }
  return { id: o.id, slot: o.slot, quads: out.quads(), data, reach: mix(out.reach, spread[o.species] * o.fullness, 0.35) }
}
