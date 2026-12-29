import {
  add,
  beside,
  child,
  clamp,
  cos,
  cross,
  dot,
  mix,
  pow,
  sin,
  size,
  smooth,
  turn,
  unit,
  type Key,
  type P,
} from './exact.ts'
import { bell, draw, noise } from './swift.ts'
import type { Genome } from './genome.ts'
import { rind } from './bark.ts'
import { blade, lay, leafletOf, settle, spread, type Mesh } from './leaf.ts'

// Growth. A plant is a tree of axes. Every axis draws from its own address,
// and side branches never change the axis they sit on. So the first orders of
// a plant are the plant as seen from afar: detail falls off by growing less,
// and a distant tree is the same tree, not a picture of another one.

/** What the place does to a plant. */
export type Setting = {
  /** Which way light comes from, as felt over a day, and how much. */
  toLight: P
  light: number
  /** Mean wind, and how much it dwarfs and flags growth. */
  wind: P
  gravity: number
  /** 0 seedling to 1 old. */
  age: number
  vigour: number
  /** Crowns next to this one: branches that reach into them stay short. */
  neighbours?: readonly { at: P; radius: number; height: number }[]
  slope?: P
}
export type Axis = {
  order: number
  key: Key
  points: P[]
  radii: number[]
  vigour: number
  along: P
  /** The axis it sits on, and where along it. */
  stem?: Axis
  share?: number
  /** Thin way of a flat stem. */
  face?: P
  /** Flower stalks and packed spikes are axes too. */
  part?: 'stalk' | 'cob' | 'tassel'
  /** Dead wood: share without bark, broken end, on the ground. */
  bare?: number
  snapped?: boolean
  lying?: boolean
}
export type Leaf = {
  at: P
  along: P
  face: P
  length: number
  key: Key
  age: number
  sun: number
  kind: 'leaf' | 'petal' | 'spine' | 'seed' | 'disc'
  /** 0 rolled up to 1 open. */ open?: number
}
export type Plant = {
  axes: Axis[]
  leaves: Leaf[]
  height: number
  radius: number
  genome: Genome
  /** Leaves that grew and are not in the list, see `sample`. */ skipped: number
  /** Width of the needles of a twig drawn as one ribbon, per needle. */ full?: number
  /** How much longer than grown its leaves are, to stand for those left out. */
  swollen?: number
  /** Whole flowers, for those who draw each as one card. */ heads?: Head[]
}
export type Head = { at: P; up: P; size: number; key: Key; petals: number }

/** Plants that carry heavy wood for years, so weight and light shape it. */
export const timber = (g: Genome) =>
  g.height_m > 4.5 && g.wood > 0.3 && g.orders >= 1.5 && g.pinch <= 0.3 && g.swell <= 0.5
/** Pieces of a branch that is this share of the longest. */
export const parts = (g: Genome, order: number, share: number) =>
  timber(g)
    ? Math.round(order === 1 ? 4 + 8 * Math.min(1, share) : order === 2 ? 3 + 6 * Math.min(1, share * 1.6) : 3)
    : Math.max(2, Math.min(9, Math.round(2 + share * 7)))
/** How a branch of a tree turns, `u` of the way along it, against its own mean:
 * young ends grow towards the light, while the old wood behind them has sunk
 * under the weight that it carries. `age` 0 to 1, `share` of the longest. */
export function burden(g: Genome, u: number, age: number, share: number) {
  const free = 1 - 0.75 * g.apical
  return {
    rise: mix(1, 0.1 + 2.1 * u * u, free),
    sag: 4.4 * free * age * Math.min(1, share) * u * (1 - u) * (1.35 - 0.5 * g.wood),
  }
}
/** Length and angle of a branch on the trunk. Without one leader, a few limbs
 * outgrow the others, and those leave at a slant that can hold them. */
export function limbs(g: Genome, kb: Key) {
  if (!timber(g)) return { long: 1, angle: 1 }
  const free = 1 - g.apical
  return {
    long: draw(kb, 12) < 0.55 * free ? 0.3 + 0.4 * draw(kb, 13) : Math.min(1.12, 1 + 0.25 * free * bell(kb, 14)),
    angle: 1 - 0.22 * free,
  }
}
/** Radius at the foot of a branch: wood as thick as its length needs. */
export const girthOf = (g: Genome, here: number, radius: number, long: number, length: number, height: number) =>
  Math.min(
    here * 0.72,
    Math.max(
      radius * 0.62 * pow(long / length, 0.95) + height * 0.00035,
      timber(g) ? long * 0.0125 * (1 - 0.75 * g.apical) : 0,
    ),
  )

/** Place of a leaf among all of its plant, 0 to 1: the first in a list. */
export const rankOf = (leaf: Key) => draw(leaf, 92)
/** `orders`: how far growth is followed. `keep`: share of leaves grown, each
 * then larger by the root of what is left out, so the crown keeps its cover.
 * `sample`: only leaves of a lower `rankOf` are listed, the others are counted. */
export function grow(
  g: Genome,
  key: Key,
  at: Setting,
  height: number,
  orders = 9,
  keep = 1,
  sample = 1,
  /** Only for the packed crown. Omitted points and leaves do not contribute to its radius. */
  crown?: { room: number; bare: number; needles: boolean },
): Plant {
  const out: Plant = { axes: [], leaves: [], skipped: 0, height, radius: 0, genome: g }
  const buds: (() => void)[] = []
  let population = 0
  const tapers: number[][] = []
  const levels = Math.min(orders, Math.floor(g.orders + 0.5))
  if (crown && (levels !== 3 || g.orders !== 3 || g.bloom !== 0 || keep !== 1))
    throw new Error('Unexpected packed crown')
  const pull = at.gravity / 9.81
  const windy = size(at.wind)
  const larger = Math.min(3.4, Math.sqrt(1 / keep))

  // A crown holds about as much leaf as the ground below it can light, so the
  // number of leaves on a twig grows with the square of its length. Past what
  // is worth growing one by one, each leaf gets larger instead. Stems of one
  // clump share the ground, and so the light.
  const twig =
    g.orders >= 0.5
      ? (height * g.reach * pow(g.ratio, Math.max(0, Math.round(g.orders) - 1)) * 0.6) / g.leaf_m
      : 0
  const want = Math.max(
    1,
    (twig * twig) / (62 * g.slim * (g.leaflets >= 2 ? 2.4 : 1) * Math.max(1, g.stems)),
  )
  const about =
    g.stems * g.units * g.whorl * pow(5 * g.crowd, Math.max(0, g.orders - 1)) * 4 * g.leaves * g.tuft
  const more = Math.min(want, Math.max(1, 160000 / about), 9),
    full = Math.min(4, Math.sqrt(want / more))
  out.full = Math.min(4, Math.sqrt(want))
  const small = Math.min(1.6, full) * Math.min(1.25, pow(height / g.height_m, 0.3))
  out.swollen = small
  const toX = at.toLight[0] * (0.18 * g.seek),
    toY = at.toLight[1] * (0.18 * g.seek),
    toZ = at.toLight[2] * (0.18 * g.seek)
  const [upX, upY, upZ] = add([0, 1, 0], at.toLight, 0.6 * g.seek)

  /** Share of light left at a point of the crown. */
  const lit = (p: P) => {
    let l = at.light
    if (!at.neighbours) return l
    for (const n of at.neighbours) {
      const x = p[0] - n.at[0],
        z = p[2] - n.at[2],
        d = Math.sqrt(x * x + z * z)
      l *=
        1 -
        0.75 * smooth((n.radius * 1.25 - d) / n.radius) * smooth((n.height - p[1]) / (0.35 * n.height))
    }
    return l
  }
  const tree = timber(g)
  const pads = g.pinch > 0.3,
    juicy = g.swell > 0.5
  function axis(
    order: number,
    k: Key,
    base: P,
    along: P,
    length: number,
    radius: number,
    vigour: number,
    plane: P,
    stem?: Axis,
    share?: number,
  ) {
    const steps =
      order === 0
        ? Math.max(2, Math.round(g.units))
        : parts(g, order, length / (height * g.reach))
    // The last shoot of a conifer is one ribbon from foot to tip.
    // Walk every bend but only store the two points that form the chord.
    const ribbon = crown?.needles && order === levels && order === 3 && !g.leaves && !g.bloom
    const taper = !crown || juicy || pads ? undefined :
      (tapers[steps] ??= Array.from({ length: steps }, (_, i) => pow(1 - (i + 1) / (steps + 0.25), g.taper)))
    const points: P[] = [base],
      radii = [juicy || pads ? girth(g, order, 0, radius, length) : radius]
    let d = along,
      p = base
    const s = length / steps
    const light = order ? lit(add(base, along, length * 0.7)) : 1
    const heavy = length / (height * g.reach),
      age = order === 1 ? 1 - (share ?? 0) : 0.35
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      // A jointed stem is stiff between its nodes and only bends in them.
      const w =
        (order === 0 ? g.kink * (tree && t > g.bare ? 0.55 + 0.3 * (1 - g.apical) : 0.55) : g.kink) *
        (1 - 0.6 * g.joint) *
        (tree && order ? Math.min(1.2, 6 / steps) : 1)
      const load = tree && order ? burden(g, t, age, heavy) : undefined,
        lift = load ? load.rise * (order > 1 ? 0.6 : 1) : 1
      let next: P = [
        d[0] + w * noise(k, i * 0.83, 0.2, 0.7) * 1.3,
        d[1] + w * noise(k, i * 0.83, 5.2, 0.7) * 1.1,
        d[2] + w * noise(k, i * 0.83, 9.2, 0.7) * 1.3,
      ]
      const rate = order === 0 ? 1 / Math.sqrt(steps) : 3 / steps
      next = add(next, [0, 1, 0], g.up * 0.42 * rate * (order ? lift : 1.6))
      next = add(next, at.toLight, g.seek * 0.33 * rate * (order ? lift : 0.35))
      if (load) next = add(next, [0, -1, 0], (load.sag * pull) / steps)
      // A trunk that leans grows stronger wood on one side, which draws it back
      // until its weight stands over the foot.
      if (tree && !order) next = add(next, [base[0] - p[0], 0, base[2] - p[2]], (3.2 * rate) / height)
      // Weight bends long thin branches, more under strong gravity.
      const lever = order
        ? (length / Math.max(1e-4, radius)) * 0.0062
        : (height / Math.max(1e-4, radius)) * 0.0009
      next = add(
        next,
        [0, -1, 0],
        Math.min(1.1, g.weep * pull * lever * t * rate * (1.35 - g.wood) * 1.4) * (order ? 1 : 0.4),
      )
      next = add(next, at.wind, 0.05 * rate * (1.2 - 0.6 * g.wood))
      d = unit(next)
      p = add(p, d, s)
      if (ribbon && i + 1 < steps) continue
      points.push(p)
      radii.push(juicy || pads
        ? girth(g, order, (i + 1) / steps, radius, length)
        : radius * (taper ? taper[i] : pow(1 - (i + 1) / (steps + 0.25), g.taper)))
      out.radius = Math.max(out.radius, Math.sqrt(p[0] * p[0] + p[2] * p[2]))
    }
    const self: Axis = { order, key: k, points, radii, vigour, along, stem, share }
    if (g.flatten > 0.2) self.face = plane
    out.axes.push(self)
    if (ribbon) return
    // Each piece of the axis is straight, so its direction, and a direction at
    // a right angle to it, are worked out once for all that sits on it.
    const pieces: { d: P; e: P }[] = []
    const piece = (i: number) => {
      const d = unit(add(points[i + 1], points[i], -1))
      return (pieces[i] = { d, e: beside(d) })
    }
    const on = (t: number): { p: P; d: P; e: P; r: number } => {
      const f = Math.min(steps - 1e-6, Math.max(0, t * steps)),
        i = Math.floor(f)
      const a = points[i],
        b = points[i + 1],
        { d, e } = pieces[i] ?? piece(i)
      return { p: add(a, add(b, a, -1), f - i), d, e, r: mix(radii[i], radii[i + 1], f - i) }
    }

    if (order < levels) {
      const nodes =
        order === 0
          ? steps
          : Math.max(
              2,
              Math.round(
                4.6 *
                  g.crowd *
                  (tree ? 1.4 - 0.4 * g.apical : 1) *
                  (0.5 + 0.6 * light) *
                  Math.min(1, 0.45 + (length / (height * g.reach)) * 0.9),
              ),
            )
      let spin = draw(k, 900) * 6.283185
      for (let i = 0; i < nodes; i++) {
        const kn = child(k, 1000 + i)
        const from = pads ? 0.62 : order === 0 ? g.bare * (0.9 + 0.2 * draw(kn, 0)) : 0.14
        let t = from + (0.99 - from) * ((i + 0.25 + 0.6 * draw(kn, 1)) / nodes)
        // Buds sit on nodes.
        if (g.joint > 0.3 && order === 0) t = Math.max(1, Math.round(t * steps)) / steps - 1e-4
        const here = on(t)
        const base = order === 0 ? g.whorl : g.flat > 0.5 ? 1.5 : 1.15
        const many = Math.floor(base + draw(kn, 2))
        spin += g.spiral * (order ? 1 : 1) + 0.18 * bell(kn, 3)
        for (let j = 0; j < many; j++) {
          const kb = child(kn, 10 + j)
          // Old low branches in the dark die and drop.
          // Side shoots near the trunk are in the shade and stay short.
          const open = tree ? mix(0.35 + 0.65 * smooth(t / 0.45), 1, g.apical) : 1
          const shape = pads ? 1 : order === 0 ? crownShape(g, t) : pow(1 - 0.82 * t, 0.85) * open
          const limb = order ? undefined : limbs(g, kb)
          let long =
            (pads ? length * g.ratio * 1.15 : order === 0 ? height * g.reach : length * g.ratio) *
            shape *
            (1 + 0.16 * bell(kb, 1)) *
            (limb?.long ?? 1) *
            vigour
          const round = spin + ((j + 0.14 * bell(kb, 2)) * 6.283185) / Math.max(1, many)
          let e: P
          const angle = clamp(g.fork - g.close * t + 0.11 * bell(kb, 3), 0.08, 2.2) * (limb?.angle ?? 0.8)
          // Shoots of a limb spread sideways, where the light is.
          if (tree && order && draw(kb, 4) < Math.max(0.65, g.flat)) {
            const [dx, , dz] = here.d
            const level: P = dx * dx + dz * dz > 0.02 ? unit([dz, 0, -dx]) : here.e
            e = turn(level, here.d, ((i + j) % 2 ? 0 : 3.1416) + 0.4 * bell(kb, 5))
          } else if (order && draw(kb, 4) < g.flat)
            e = turn(
              plane,
              here.d,
              (i + j) % 2 ? 1.5708 + 0.25 * bell(kb, 5) : -1.5708 + 0.25 * bell(kb, 5),
            )
          else e = turn(here.e, here.d, round)
          let way = unit(
            add(
              [here.d[0] * cos(angle), here.d[1] * cos(angle), here.d[2] * cos(angle)],
              e,
              sin(angle),
            ),
          )
          // Buds on the underside turn up to the light, unless their wood hangs.
          if (tree && order && way[1] < here.d[1])
            way = unit(
              add(way, [0, 1, 0], clamp(1 - 1.1 * g.weep) * (1 - 0.6 * g.apical) * (here.d[1] - way[1])),
            )
          const l = lit(add(here.p, way, long * 0.6))
          const lee = windy > 0 ? 1 + 0.045 * dot(way, at.wind) : 1
          long *= mix(0.35, 1.08, smooth(l * 1.25)) * clamp(lee, 0.3, 1.4)
          if (order === 0 && t < 0.5 && draw(kb, 6) < (0.55 - l) * 1.6) continue
          if (draw(kb, 7) < 0.045) long *= 0.35 // broken
          if (long < height * 0.004) continue
          const r = pads
            ? (radius * long) / length
            : juicy
              ? here.r * mix(0.7, 0.95, draw(kb, 8))
              : girthOf(g, here.r, radius, long, length, height)
          const side = unit(cross(way, here.d))
          axis(
            order + 1,
            kb,
            add(here.p, way, here.r * (pads ? 0.85 : juicy ? 0.6 : 0.4)),
            way,
            long,
            r,
            mix(1, 0.92, order),
            pads ? unit(turn(side, way, 0.55 * bell(kb, 9))) : side,
            self,
            t,
          )
        }
      }
    }
    // Leaves sit on the last two orders, denser towards the light.
    const last = order >= Math.min(levels, Math.floor(g.orders + 0.5) - (g.orders > 1.5 ? 1 : 0))
    if (last && g.leaves > 0.12) {
      if (crown) {
        // Packed trees only bear leaves on orders two and three. Their
        // bud keys give an exact count before any geometry is made.
        emit(true)
        buds.push(emit)
      } else emit()
    }
    function emit(countOnly = false) {
      // Stalks of leaves twist until the blades lie flat to the sky.
      const level = tree && g.slim > 0.15 && g.leaflets < 2
      const share = order === Math.floor(g.orders + 0.5) ? 1 : 0.45
      const spots = levels < Math.floor(g.orders + 0.5) ? steps * 2 : steps
      let spin = draw(k, 901) * 6.283185
      for (let i = 0; i < spots; i++) {
        const many = g.leaves * share * (0.65 + 0.5 * light)
        const kn = child(k, 2000 + i)
        for (let j = 0; j < Math.floor(many + draw(kn, 0)); j++) {
          const kl = child(kn, 10 + j)
          if (keep < 1 && draw(kl, 60) > keep) continue
          spin += g.spiral
          const tufts = Math.max(1, Math.round(g.tuft * more * (0.8 + 0.4 * draw(kl, 5)) * (keep < 1 ? Math.sqrt(keep) : 1)))
          if (countOnly) {
            population += tufts
            continue
          }
          let first = 0
          if (crown && sample < 1) {
            while (first < tufts && rankOf(child(kl, 70 + first)) >= sample) first++
            out.skipped += first
            if (first === tufts) continue
          }
          let t = clamp((i + (j + draw(kl, 1)) / Math.max(1, many)) / spots, 0.03, 1)
          if (g.joint > 0.3) t = Math.max(1, Math.round(t * steps)) / steps - 1e-4
          const young = t
          if (g.holds < 0.98) t = 1 - g.holds * (1 - t)
          if (order === 0 && g.holds >= 0.98 && t < g.bare * 0.6) continue
          // Leaves that died and never let go hang below the crown.
          const dead = g.skirt > 0.15 && young < g.skirt * 0.6
          const here = on(t)
          const age = dead
            ? 1
            : clamp(
                1.1 * (1 - (g.holds < 0.98 ? 0.35 + 0.65 * young : t)) * draw(kl, 2) +
                  0.35 * draw(kl, 3) -
                  0.35 +
                  0.5 * (1 - at.vigour),
              )
          const e = turn(here.e, here.d, spin + 0.3 * bell(kl, 4))
          const ripe = mix(0.8, 1.05, 1 - age),
            set = 0.72 + 0.4 * sin(Math.min(1, 0.2 + t) * 2.6),
            open = dead
              ? 2.35
              : mix(
                  g.lean * (1.15 - 0.35 * t),
                  g.lean * (1.95 - 1.7 * young),
                  g.holds < 0.98 ? 1 - 0.7 * g.holds : 0,
                )
          const curled = g.coil > 0.2 && young > 0.72 && draw(kl, 6) < g.coil
          const unrolled = curled ? 0.15 + 0.75 * draw(kl, 7) : 1
          const [dx, dy, dz] = here.d
          // This runs once for every leaf of a plant, up to half a million
          // times, so it is written out in plain numbers.
          for (let q = first; q < tufts; q++) {
            const kq = child(kl, 70 + q)
            if (sample < 1 && (!crown || q > first) && rankOf(kq) >= sample) {
              out.skipped++
              continue
            }
            let ex = e[0],
              ey = e[1],
              ez = e[2]
            if (tufts > 1) {
              const w = ((q + 0.4 * bell(kq, 1)) * 6.283185) / tufts
              const c = cos(w),
                s = sin(w),
                k = (ex * dx + ey * dy + ez * dz) * (1 - c)
              const x = ex * c + (dy * ez - dz * ey) * s + dx * k,
                y = ey * c + (dz * ex - dx * ez) * s + dy * k
              ez = ez * c + (dx * ey - dy * ex) * s + dz * k
              ex = x
              ey = y
            }
            const a = clamp((curled ? open * 0.3 : open) + 0.16 * bell(kq, 2), 0.05, 2.7),
              ca = cos(a),
              sa = sin(a)
            let x = dx * ca + ex * sa,
              y = dy * ca + ey * sa,
              z = dz * ca + ez * sa
            let l = Math.sqrt(x * x + y * y + z * z) || 1
            x = x / l + toX
            y = level ? (y / l) * 0.4 - 0.12 + 0.4 * toY : y / l + toY
            z = z / l + toZ
            l = Math.sqrt(x * x + y * y + z * z) || 1
            x /= l
            y /= l
            z /= l
            // The upper side turns to the light.
            const ux = upY * z - upZ * y,
              uy = upZ * x - upX * z,
              uz = upX * y - upY * x
            let fx = y * uz - z * uy,
              fy = z * ux - x * uz,
              fz = x * uy - y * ux
            l = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1
            fx /= l
            fy /= l
            fz /= l
            const roll = 0.33 * bell(kq, 3),
              c = cos(roll),
              s = sin(roll),
              k = (fx * x + fy * y + fz * z) * (1 - c)
            const face: P = [
              fx * c + (y * fz - z * fy) * s + x * k,
              fy * c + (z * fx - x * fz) * s + y * k,
              fz * c + (x * fy - y * fx) * s + z * k,
            ]
            const long =
              g.leaf_m *
              (1 + 0.17 * bell(kq, 4)) *
              ripe *
              set *
              larger *
              small *
              (curled ? 0.45 + 0.5 * unrolled : 1)
            const leaf: Leaf = {
              at: here.p,
              along: [x, y, z],
              face,
              length: long,
              key: kq,
              age,
              sun: light,
              kind: 'leaf',
            }
            if (curled) leaf.open = unrolled
            out.leaves.push(leaf)
            const far = here.p[0] * here.p[0] + here.p[2] * here.p[2]
            if (long > 0.1 * height)
              out.radius = Math.max(out.radius, Math.sqrt(far) + long * Math.sqrt(x * x + z * z))
          }
        }
      }
    }
    const blooms = g.bloom * (order === levels || g.spike > 0.5 ? 1 : 0.2) * smooth(light * 1.6 - 0.3)
    if (blooms > 0.03 && draw(k, 902) < blooms * (g.stems > 12 ? 0.45 : 1)) {
      if (g.scape > 0.15 && (order === 0 || g.orders < 2)) {
        // A bare stalk lifts the flowers above the leaves.
        const end = on(1),
          long = g.scape * g.leaf_m * small * (1 + 0.15 * bell(k, 903))
        const up = stalk(k, end.p, end.d, long, Math.max(0.0012, long * 0.009), self)
        flower(k, up, long, g.cob > 0.25 ? out.axes[out.axes.length - 1] : self)
      } else flower(k, on, length, self)
    }
  }
  type On = (t: number) => { p: P; d: P; e: P; r?: number }
  /** A thin stalk that rises and nods. Returns places along it. */
  function stalk(
    k: Key,
    base: P,
    along: P,
    long: number,
    radius: number,
    stem: Axis | undefined,
    nod = 0.12,
    part: 'stalk' | 'cob' | 'tassel' = 'stalk',
  ): On {
    const n = long > 0.12 ? 9 : 4,
      points = [base],
      radii = [radius]
    let d = along,
      p = base
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      d = unit(
        add(
          add(
            [
              d[0] + 0.12 * noise(k, i * 0.7, 1.2, 0.4),
              d[1],
              d[2] + 0.12 * noise(k, i * 0.7, 6.2, 0.4),
            ],
            [0, 1, 0],
            nod > 0.3 ? 0 : 0.14,
          ),
          [0, -1, 0],
          nod * t * pull,
        ),
      )
      p = add(p, d, long / n)
      points.push(p)
      radii.push(part === 'cob' ? radius : radius * (1 - (0.45 * (i + 1)) / n))
    }
    out.axes.push({
      order: levels + 1,
      key: child(k, 77),
      points,
      radii,
      vigour: 1,
      along,
      stem,
      share: 1,
      part,
    })
    out.radius = Math.max(out.radius, Math.sqrt(p[0] * p[0] + p[2] * p[2]))
    return (t) => {
      const f = Math.min(n - 1e-6, Math.max(0, t * n)),
        i = Math.floor(f),
        way = unit(add(points[i + 1], points[i], -1))
      return { p: add(points[i], add(points[i + 1], points[i], -1), f - i), d: way, e: beside(way) }
    }
  }
  /** How the flowers of one shoot stand together. */
  function flower(k: Key, on: On, length: number, stem: Axis) {
    const tip = on(1)
    if (g.cob > 0.25) {
      const long = Math.min(length * 0.5, g.petal_m * 14) * g.cob,
        // The stalk goes on through the club and ends in a thin spike above it.
        top = 1 - 0.3 * Math.min(0.6, long / length),
        steps = 6
      const at = Array.from({ length: steps + 1 }, (_, i) => on(top - ((1 - i / steps) * long) / length))
      out.axes.push({
        order: levels + 1,
        key: child(child(k, 5), 77),
        points: at.map((o) => o.p),
        radii: at.map(() => g.petal_m * (0.6 + 0.5 * g.cob)),
        vigour: 1,
        along: at[0].d,
        stem,
        share: 1,
        part: 'cob',
      })
      return
    }
    if (g.plume > 0.25) {
      // A loose head: thin branches that shorten upwards, hung with seed.
      const many = Math.round(12 + 34 * g.plume)
      for (let i = 0; i < many; i++) {
        const kb = child(k, 3100 + i),
          t = 1 - 0.2 * pow(1 - (i + draw(kb, 0)) / many, 1.1),
          here = on(t),
          long = Math.min(0.3 * length, g.petal_m * 12) * (0.35 + 4 * (1 - t)) * (1 + 0.2 * bell(kb, 1))
        const way = unit(add(here.d, turn(here.e, here.d, i * 2.399963), 0.65))
        const at_ = stalk(kb, here.p, way, long, Math.max(0.0004, long * 0.006), stem, 0.75, 'tassel')
        const seeds = Math.round(7 + 9 * g.plume)
        for (let q = 0; q < seeds; q++) {
          const ks = child(kb, q),
            s = at_(0.15 + (0.85 * (q + 0.5)) / seeds)
          const w = unit(add(s.d, turn(s.e, s.d, q * 2.399963), 0.5))
          out.leaves.push({
            at: s.p,
            along: w,
            face: unit(cross(w, cross([0.1, 1, 0], w))),
            length: g.petal_m * (0.8 + 0.4 * draw(ks, 0)) * 1.6,
            key: ks,
            age: 0.5 + 0.5 * draw(ks, 1),
            sun: 1,
            kind: 'seed',
          })
        }
      }
      return
    }
    if (g.umbel > 0.25) {
      // Stalks from one point, longer outside, so the flowers make a plate.
      const rays = Math.round(9 + 17 * g.umbel),
        long = Math.min(0.45 * length, g.petal_m * 16)
      const place = (kr: Key, from: P, up: P, size_: number, n: number, deep: boolean) => {
        for (let i = 0; i < n; i++) {
          const ki = child(kr, 3200 + i),
            far = Math.sqrt((i + 0.4) / n)
          const w = unit(
            add(
              [up[0] * cos(far * 0.95), up[1] * cos(far * 0.95), up[2] * cos(far * 0.95)],
              turn(beside(up), up, i * 2.399963),
              sin(far * 0.95),
            ),
          )
          const end = stalk(
            ki,
            from,
            w,
            size_ * (0.8 + 0.35 * far) * (1 + 0.08 * bell(ki, 0)),
            size_ * 0.008,
            stem,
            0.02,
          )(1)
          if (deep) place(ki, end.p, unit(add(end.d, up, 0.8)), size_ * 0.2, 9, false)
          else head(ki, end.p, unit(add(end.d, up, 0.7)))
        }
      }
      place(k, tip.p, tip.d, long, rays, g.umbel > 0.6)
      return
    }
    const many = g.spike > 0.5 ? Math.round(3 + 9 * g.spike) * (g.scape > 0.15 ? 3 : 1) : 1
    for (let i = 0; i < many; i++) {
      const here = on(many === 1 ? 1 : 1 - (0.34 * i) / many)
      const way = many === 1 ? here.d : unit(add(here.d, turn(here.e, here.d, i * 2.4), 1.1))
      head(child(k, 3000 + i), add(here.p, way, many === 1 ? 0 : g.petal_m * 0.5), way)
    }
  }
  /** One flower: petals in turns around a middle. */
  function head(kf: Key, c: P, up: P) {
    const n = Math.max(3, Math.round(g.petals + 0.25 * bell(kf, 0)))
    const open = 1.15 + 0.2 * bell(kf, 1),
      side = beside(up)
    ;(out.heads ??= []).push({ at: c, up, size: g.petal_m, key: kf, petals: n })
    for (let q = 0; q < n; q++) {
      const kq = child(kf, q)
      // Many petals stand in more than one ring.
      const ring = g.disc > 0.25 ? 0 : Math.floor(q / 9),
        a = open * (1 - 0.28 * ring)
      const e = turn(
        side,
        up,
        ((q + ring * 0.5 + 0.1 * bell(kq, 0)) * 6.283185) / Math.min(n, g.disc > 0.25 ? 99 : 9),
      )
      const way = unit(add([up[0] * cos(a), up[1] * cos(a), up[2] * cos(a)], e, sin(a)))
      const from = g.disc > 0.25 ? add(c, e, g.petal_m * 0.25 * g.disc) : c
      out.leaves.push({
        at: from,
        along: way,
        face: unit(cross(way, cross(up, way))),
        length: g.petal_m * (1 + 0.1 * bell(kq, 2)),
        key: kq,
        age: draw(kf, 5),
        sun: 1,
        kind: 'petal',
      })
    }
    if (g.petal_m > 0.004)
      out.leaves.push({
        at: c,
        along: side,
        face: up,
        length: g.petal_m * (g.disc > 0.25 ? 0.42 * g.disc : 0.14),
        key: child(kf, 99),
        age: 0,
        sun: 1,
        kind: 'disc',
      })
  }
  const stems = Math.max(
    1,
    Math.round(
      g.stems * (0.75 + 0.5 * draw(key, 1)) * (keep < 1 && g.stems > 6 ? Math.max(0.2, keep) : 1),
    ),
  )
  const mat = g.mat > 0.15 ? g.mat : 0
  for (let i = 0; i < stems; i++) {
    const k = child(key, 10 + i)
    const a = i * 2.399963 + 0.5 * bell(k, 0)
    const far = stems > 1 ? Math.sqrt((i + 0.4) / stems) : 0
    const lean = g.splay * far * (1 + 0.2 * bell(k, 1)) + 0.035 * bell(k, 2)
    const way = unit([cos(a) * sin(lean), cos(lean), sin(a) * sin(lean)])
    const foot: P = [
      cos(a) * far * height * (0.08 + 4 * mat) * Math.min(1, stems / 6),
      0,
      sin(a) * far * height * (0.08 + 4 * mat) * Math.min(1, stems / 6),
    ]
    const long = height * (stems > 1 ? mix(1.05, 0.62, far) * (1 + 0.13 * bell(k, 3)) : 1)
    axis(0, k, foot, way, long, long * g.stout * mix(0.9, 1.25, at.age), 1, beside(way))
  }
  if (crown && population) {
    const fits = crown.room / population
    // Same full sample as the original retry, without growing the wood twice.
    const target = sample < 1 && fits > 0.95 * sample ? 1 : sample
    // A bare tree counts fallen and skipped leaves differently. Otherwise
    // the first room leaves suffice, provided we never split a tied rank
    // in leafage's 20-bit sort. The margin only reduces the chance of a retry.
    const bucket = 1048576
    const limit = Math.ceil(bucket * 1.14 * fits) / bucket
    sample = crown.bare > 0 || population >= bucket ? target : Math.min(target, limit)
    for (const emit of buds) emit()
    if (sample < target && out.leaves.length <= crown.room) {
      sample = target
      out.leaves.length = out.skipped = 0
      for (const emit of buds) emit()
    }
  }
  return out
}
/** Radius of a stem that stores water, or of a pad, at a share of its length. */
function girth(g: Genome, order: number, t: number, radius: number, length: number) {
  if (g.pinch > 0.3) {
    const m = 0.62,
      u = t < m ? 1 - t / m : (t - m) / (1 - m)
    return radius * mix(1, Math.max(t < m ? 0.3 : 0.02, Math.sqrt(Math.max(0, 1 - u * u))), g.pinch)
  }
  const cap = Math.min(1, ((1 - t) * length) / Math.min(radius, 0.6 * length)),
    low = Math.min(1, (t * length) / (radius * 1.6))
  return (
    radius *
    (1 - 0.35 * g.taper * t) *
    Math.sqrt(Math.max(0.0004, 1 - (1 - cap) * (1 - cap))) *
    mix(order ? 0.62 : 0.68, 1, smooth(low))
  )
}
/** Length of branches along the stem: a cone, a ball or a vase. */
function crownShape(g: Genome, t: number) {
  const u = clamp((t - g.bare) / (1.0001 - g.bare))
  const cone = pow(1 - u, 0.92) * smooth(0.55 + u * 9)
  const peak = 0.12 + 0.75 * g.middle
  const ball = u < peak ? 0.45 + 0.55 * smooth(u / peak) : pow(1 - (u - peak) / (1 - peak), 0.62)
  return Math.max(0.03, mix(ball, cone, g.apical * (1 - g.middle * 0.7)))
}

/** `twigs`: draw needles as one ribbon per twig, as seen from a few metres. */
export type Detail = {
  sides: number
  rows: number
  wide: number
  bark: boolean
  twigs?: boolean
  /** Cut bark this fine, in metres, on the thick stems. */ rind?: number
}
export const near: Detail = { sides: 9, rows: 14, wide: 2, bark: true }
/** Surface of a plant, for the offline pictures, ray tracing and tests.
 * `part` starts with the kind: 0 bark, 1 leaf, 2 green stem, 3 petal, 4 spine,
 * 5 seed and dry flowers, 6 middle of a flower, 7 bare dead wood, 8 wool. For
 * bark the last two are the share of young bark laid open, and of crack. */
export function skin(p: Plant, d: Detail): Mesh {
  const out: Mesh = {
    positions: [],
    normals: [],
    indices: [],
    part: [],
    along: d.rows > 5 ? [] : undefined,
  }
  const g = p.genome
  const top = p.axes.reduce((m, x) => (x.part ? m : Math.max(m, x.order)), 0)
  const needles = !!d.twigs && g.slim < 0.06 && g.tuft > 1 && g.orders >= 1.5
  for (const x of p.axes) {
    if (needles && x.order > 0 && x.order >= top - 1) {
      const long = size(add(x.points[x.points.length - 1], x.points[0], -1)) + g.leaf_m
      const half =
        Math.min(0.4 * long, g.leaf_m * 1.25 * (p.full ?? 1) * sin(Math.min(1.5, g.lean))) +
        (x.order < top ? 0 : 0.01)
      const age = clamp(0.45 * draw(x.key, 40) - 0.2)
      for (const roll of [0.5 * bell(x.key, 41), 1.5708 + 0.5 * bell(x.key, 42)]) {
        const way = unit(add(x.points[x.points.length - 1], x.points[0], -1))
        const face = turn(unit(cross(way, cross([0, 1, 0], way))), way, roll)
        const b = blade(
          {
            ...g,
            slim: half / long,
            widest: 0.4,
            tip: 0.5,
            heart: 0,
            lobes: 0,
            teeth: 0,
            bite: 0,
            fold: 0.1,
            curl: 0.12,
            ripple: 0.3,
          },
          child(x.key, 43 + Math.round(roll)),
          age,
          x.vigour,
        )
        lay(
          out,
          b,
          x.points[0],
          way,
          face,
          long,
          3,
          0.75 + 0.45 * draw(x.key, 44) * (x.order === top ? 1 : 0.8),
          1,
        )
      }
      if (x.order === top) continue
    }
    limb(out, g, x, p.height, d)
  }
  for (const l of p.leaves) {
    if (needles && l.kind === 'leaf') continue
    const tone = 0.8 + 0.4 * draw(l.key, 40)
    if (l.kind === 'disc') {
      dome(out, l, d, tone)
      continue
    }
    if (l.kind === 'petal' || l.kind === 'seed') {
      const seed = l.kind === 'seed'
      const b = blade(
        {
          ...g,
          slim: seed ? 0.2 : clamp(2 / Math.min(g.petals, g.disc > 0.25 ? 99 : 9), 0.12, 0.42),
          widest: 0.62,
          tip: 0.6,
          heart: 0,
          lobes: 0,
          cut: 0,
          teeth: 0,
          bite: 0,
          fold: 0.1,
          curl: -0.3,
          ripple: 0.12,
          thick: 0,
          roll: 0,
          split: 0,
          parallel: 0,
        },
        l.key,
        l.age * 0.4,
        1,
      )
      const from = out.part.length
      lay(out, b, l.at, l.along, l.face, l.length, seed ? 2 : Math.max(3, d.rows >> 1), tone, 1)
      for (let i = from; i < out.part.length; i += 4) out.part[i] = seed ? 5 : 3
      continue
    }
    if (g.leaflets >= 2) {
      // From afar the last division closes into one blade.
      const deep = Math.round(g.again)
      if (deep > 1 && d.rows < 4)
        divided(
          out,
          { ...g, slim: 0.24, widest: 0.35, tip: 1, lobes: 0 },
          l,
          { ...d, rows: 2 },
          tone,
          deep - 1,
        )
      else divided(out, g, l, d, tone, deep)
    } else {
      const simple = g.slim < 0.06
      const stem = simple ? 0 : l.length * g.stalk
      if (stem && d.rows > 5)
        stalk(out, [l.at, add(l.at, l.along, stem)], l.length * 0.011 * (1 + g.stalk), tone, l.age)
      const at = stem ? add(l.at, l.along, stem * 0.97) : l.at
      const b = blade(g, l.key, l.age, l.sun)
      if (l.open !== undefined) b.roll = Math.max(b.roll, 0.95 * (1 - l.open))
      if (g.palm > 0.5) {
        // The stalk rises to the light and the blade hangs or lies on it.
        const level = b.shield > 0.12 ? unit(add([0, 1, 0], l.along, 0.35)) : l.face
        const out_ = add(l.along, level, -dot(l.along, level))
        const ahead = b.shield > 0.12 ? (size(out_) > 1e-3 ? unit(out_) : beside(level)) : l.along
        spread(
          out,
          b,
          at,
          ahead,
          level,
          l.length,
          Math.max(2, d.rows >> 1),
          d.rows > 5 ? Math.max(4, Math.min(16, d.rows)) : 3,
          tone,
        )
      } else
        lay(
          out,
          b,
          at,
          l.along,
          l.face,
          l.length,
          simple ? Math.max(2, Math.round(d.rows * Math.min(1, 0.2 + l.length * 1.6))) : d.rows,
          tone,
          simple ? 1 : d.wide,
        )
    }
  }
  return out
}
// A divided leaf: each leaflet is a leaf again, with its own address, and may
// be divided in turn.
function divided(out: Mesh, g: Genome, l: Leaf, d: Detail, tone: number, depth: number) {
  const n = Math.max(3, Math.round(g.leaflets + 0.6 * bell(l.key, 50)))
  const side = cross(l.along, l.face)
  const fan = g.fan > 0.5
  let along = l.along,
    face = l.face
  const bare = Math.max(0, g.stalk - 0.16) * l.length
  let p = bare ? add(l.at, along, bare) : l.at
  const steps = Math.max(1, Math.floor(n / 2))
  const rib: P[] = bare ? [l.at, p] : [p]
  const curl = g.curl + 0.18 * bell(l.key, 51),
    open = l.open ?? 1
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // A young frond is a spiral that unrolls from its foot.
    const shut = open < 1 ? smooth((t - open) / Math.max(0.05, 1 - open) + 0.35) : 0
    if (!fan && i) {
      const w = (-curl * 1.5 * (1 - shut)) / steps + (shut * 11) / (steps * (1.25 - 0.9 * open))
      along = unit(turn(along, side, w))
      face = unit(cross(side, along))
      p = add(p, along, ((l.length * 0.96) / steps) * (1 - 0.75 * shut * (0.4 + 0.6 * t)))
      rib.push(p)
    }
    for (const s of i === steps ? [0] : [-1, 1]) {
      const k = child(l.key, 60 + i * 2 + (s > 0 ? 1 : 0))
      if (draw(k, 0) < 0.03 + 0.1 * l.age) continue
      const angle = fan ? (s * (steps - i) * 2.6) / n : s * (1.25 - 0.45 * t + 0.07 * bell(k, 1))
      let way = unit(
        add([along[0] * cos(angle), along[1] * cos(angle), along[2] * cos(angle)], side, sin(angle)),
      )
      // A stiff rib folds its leaflets up, and long soft ones hang.
      way = unit(
        add(
          add(way, face, 0.55 * g.fold - 0.4 * shut),
          [0, -1, 0],
          g.weep * 0.35 * Math.abs(sin(angle)),
        ),
      )
      const flat = unit(add(face, way, -dot(face, way)))
      const shape = fan
        ? 1 - 0.3 * Math.abs(angle)
        : t < 0.3
          ? 0.55 + 1.5 * t
          : pow(1.02 - t, 0.75) * 1.28
      const long =
        l.length *
        (fan ? 0.9 : leafletOf(g)) *
        shape *
        (1 + 0.09 * bell(k, 2)) *
        (s === 0 && !fan ? 0.9 : 1) *
        (1 - 0.8 * shut)
      if (long < l.length * 0.02) continue
      if (depth > 1 && long > l.length * 0.06)
        divided(
          out,
          { ...g, leaflets: Math.max(5, g.leaflets * 0.72), stalk: 0.16, fan: 0, curl: 0.15 },
          { ...l, at: p, along: way, face: flat, length: long, key: child(k, 5), open: undefined },
          d,
          tone * (0.93 + 0.14 * draw(k, 4)),
          depth - 1,
        )
      else {
        const small = g.again > 1.5
        lay(
          out,
          { ...blade(g, k, l.age, l.sun), curl: 0.3 + 0.2 * bell(k, 3) },
          p,
          way,
          flat,
          long,
          small || d.rows < 4 ? Math.max(2, d.rows >> 1) : Math.max(4, d.rows),
          tone * (0.93 + 0.14 * draw(k, 4)),
          1,
        )
      }
    }
  }
  stalk(out, rib, l.length * (depth > 1 ? 0.011 : 0.008), tone, l.age)
}
/** A thin round stalk along a line of points. */
function stalk(out: Mesh, line: P[], radius: number, tone: number, age: number) {
  let before = -1
  line.forEach((c, i) => {
    const along = unit(add(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)], -1))
    const a = beside(along),
      b = cross(along, a),
      first = out.positions.length / 3
    for (let k = 0; k < 3; k++) {
      const x = cos(k * 2.0943951),
        y = sin(k * 2.0943951),
        r = radius * (1 - (0.75 * i) / line.length)
      for (let z = 0; z < 3; z++) out.positions.push(c[z] + (a[z] * x + b[z] * y) * r)
      for (let z = 0; z < 3; z++) out.normals.push(a[z] * x + b[z] * y)
      out.part.push(1, tone * 1.25, age, 0)
    }
    if (before >= 0)
      for (let k = 0; k < 3; k++) {
        const q = (k + 1) % 3
        out.indices.push(before + k, first + k, before + q, before + q, first + k, first + q)
      }
    before = first
  })
}
/** The middle of a flower: a low dome of tiny florets. */
function dome(out: Mesh, l: Leaf, d: Detail, tone: number) {
  const n = d.rows > 5 ? 12 : 6,
    first = out.positions.length / 3,
    start = out.indices.length
  const b = cross(l.face, l.along)
  for (let j = 0; j <= 3; j++)
    for (let i = 0; i <= n; i++) {
      const a = ((i % n) * 6.283185) / n,
        r = (l.length * j) / 3,
        up = l.length * 0.45 * (1 - (j * j) / 9) + 0.0002
      for (let k = 0; k < 3; k++)
        out.positions.push(l.at[k] + (l.along[k] * cos(a) + b[k] * sin(a)) * r + l.face[k] * up)
      out.normals.push(...l.face)
      out.part.push(6, tone * (0.75 + 0.25 * j * draw(l.key, i + j * 20)), 0, 0)
      if (i && j) {
        const p = first + j * (n + 1) + i
        out.indices.push(p, p - 1, p - n - 1, p - 1, p - n - 2, p - n - 1)
      }
    }
  settle(out, first, start)
}

/** Surface of one axis. Rings are placed where the form needs them: at the
 * nodes of a jointed stem, over the round top of a swollen one, between bumps,
 * and as close as asked for where bark is cut out. */
function limb(out: Mesh, g: Genome, x: Axis, height: number, d: Detail) {
  const steps = x.points.length - 1,
    foot = x.radii[0]
  const long = x.points.reduce((s, q, i) => (i ? s + size(add(q, x.points[i - 1], -1)) : 0), 0)
  const cob = x.part === 'cob',
    slim = !!x.part
  const juicy = g.swell > 0.5 && !slim,
    pads = g.pinch > 0.3 && !slim,
    fat = juicy || pads
  const ribs = juicy && !pads ? Math.round(g.ribs) : 0,
    warty = juicy && g.warts > 0.3 && ribs > 2
  const widest = fat ? x.radii.reduce((m, r) => Math.max(m, r), 0) : foot
  const cushion = Math.max(g.areole * widest, long / 60)
  const joints = g.joint > 0.25 && !slim && d.sides > 4
  const cut = !fat && !slim && d.rind && foot > d.rind * 5 ? d.rind : 0
  const at: number[] = []
  if (fat || cob) {
    const n =
        d.sides < 4
          ? steps
          : Math.min(
              160,
              Math.max(steps * 2, cob ? 14 : 12, warty ? (long / cushion) * (x.order > 1 ? 3 : 5) : 0),
            ),
      top = Math.min(0.5, foot / long)
    for (let i = 0; i < n; i++) at.push((i / n) * (1 - top))
    for (let i = 0; i <= 7; i++) at.push(1 - top + top * sin((i / 7) * 1.5707963))
  } else if (cut) for (let i = 0, n = Math.min(900, Math.ceil(long / cut)); i <= n; i++) at.push(i / n)
  else
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        near = Math.min(0.12 / steps, (1.1 * x.radii[i]) / long)
      if (joints && i && i < steps) at.push(t - near, t - near * 0.3, t, t + near * 0.5)
      else at.push(t)
    }
  const thick = foot / height
  const sides = cut
    ? Math.min(700, Math.ceil((6.283185 * foot) / cut))
    : ribs
      ? ribs * (d.sides > 4 && !warty ? 8 : 4)
      : fat
        ? 22
        : cob
          ? 9
          : slim
            ? 3
            : Math.max(3, Math.round(d.sides * Math.min(1.6, x.order === 0 ? 1.3 : 0.35 + thick * 90)))
  const smoothly = fat || cut > 0 || cob
  const middle = (t: number): P => {
    const f = Math.min(steps - 1e-6, Math.max(0, t * steps)),
      i = Math.floor(f),
      u = f - i
    const b = x.points[i],
      c = x.points[i + 1]
    if (!smoothly) return add(b, add(c, b, -1), u)
    const a = x.points[i - 1] ?? add(b, add(c, b, -1), -1),
      e = x.points[i + 2] ?? add(c, add(c, b, -1), 1)
    return [0, 1, 2].map(
      (k) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * u +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u * u +
          (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u * u * u),
    ) as P
  }
  const wide = (t: number) => {
    if (cob) return foot * Math.sqrt(Math.max(0.01, 1 - pow(Math.abs(2 * t - 1), 8)))
    if (fat) {
      // The foot radius is narrowed already, so undo that first.
      const r = foot / (pads ? girth(g, x.order, 0, 1, 1) : girth(g, x.order, 0, 1, 99))
      return girth(g, x.order, t, r, long)
    }
    const f = Math.min(steps - 1e-6, Math.max(0, t * steps)),
      i = Math.floor(f)
    return mix(x.radii[i], x.radii[i + 1], f - i)
  }
  const flat = x.face && pads ? 1 - g.flatten : 1
  const kind = cob
    ? 5
    : slim
      ? 1
      : fat || (g.joint > 0.25 && g.wood < 0.75) || (g.wood < 0.3 && height < 3)
        ? 2
        : 0
  let before = -1
  let a = x.face && pads ? x.face : beside(unit(add(x.points[1], x.points[0], -1)))
  const begin = out.positions.length / 3,
    start = out.indices.length
  const frames: { t: number; c: P; a: P; b: P; along: P; r: number }[] = []
  at.forEach((t, i) => {
    const c = middle(t),
      e0 = 1e-3
    const along = smoothly
      ? unit(add(middle(Math.min(1, t + e0)), middle(Math.max(0, t - e0)), -1))
      : unit(
          add(
            x.points[Math.min(steps, Math.floor(t * steps + 1.001))],
            x.points[Math.max(0, Math.ceil(t * steps - 1.001))],
            -1,
          ),
        )
    a = unit(add(a, along, -dot(a, along)))
    const b = cross(along, a)
    const radius = wide(t)
    frames.push({ t, c, a, b, along, r: radius })
    const first = out.positions.length / 3
    const flare =
      x.order === 0 && !fat && !joints && !slim && !x.lying
        ? 1 +
          (0.7 / (1 + 14 * thick)) *
            smooth(1 - (cut ? (t * long) / (foot * 4) : t * 9 * (steps / (steps + 1))))
        : 1
    // A node swells, and the sheath above it starts narrower.
    const near = t * steps - Math.round(t * steps),
      node =
        joints && t > 0.01 && t < 0.99
          ? smooth(1 - Math.abs(near) * steps * (long / steps / Math.max(1e-6, radius)) * 0.8) *
            (near >= -1e-9 && near < 1e-9 ? 0.2 : 0.06) *
            g.joint
          : 0
    for (let k = 0; k <= sides; k++) {
      const w = ((k % sides) * 6.283185307179586) / sides,
        cw = cos(w),
        sw = sin(w)
      const e: P = [a[0] * cw + b[0] * sw, a[1] * cw + b[1] * sw, a[2] * cw + b[2] * sw]
      let bump = 1 + node,
        tone = 1,
        fresh = 0,
        crack = 0,
        what = kind,
        lift = 0
      if (ribs) {
        const crest = Math.abs(cos(w * ribs * 0.5))
        bump = 1 - 0.3 * (1 - crest)
        tone = 0.72 + 0.32 * crest
        if (warty) {
          const v = (t * long) / cushion,
            q =
              Math.abs(cos(w * ribs * 0.5 + v * 1.5707963)) *
              Math.abs(cos(w * ribs * 0.5 - v * 1.5707963))
          bump = 0.8 + 0.24 * mix(crest, q, g.warts)
          tone = 0.7 + 0.35 * mix(crest, q, g.warts)
        }
        // Old skin at the foot turns to cork.
        if (x.order === 0) tone *= mix(1, 0.75, smooth(1 - t * 9))
      } else if (cut && !x.bare) {
        const q = rind(g, x.key, e[0] * radius, t * long, e[2] * radius + e[1] * radius, radius, cut)
        lift = q.lift
        tone = q.tone
        fresh = q.fresh
        crack = q.crack
        bump = 1 + 0.12 * noise(x.key, e[0] * 2.2, t * long * 1.3, e[2] * 2.2) * flare
      } else if (!smoothly && !joints)
        bump =
          1 +
          (d.bark && !slim ? 0.16 * noise(x.key, e[0] * 2.2, t * steps * 0.7, e[2] * 2.2) * flare : 0)
      if (joints) tone = near === 0 ? 0.55 : mix(1.05, 0.85, near - Math.floor(near))
      if (cob) tone = 0.55 + 0.35 * draw(x.key, k * 40 + i)
      if (x.bare && !slim) {
        // Bark lets go in sheets. The wood below dries, greys and splits.
        const off = noise(x.key, e[0] * 1.4 + 3, t * long * 1.1, e[2] * 1.4) * 0.8 + 0.5
        if (off < x.bare * 1.15) {
          what = 7
          const split = smooth((noise(x.key, e[0] * 9, t * long * 0.6, e[2] * 9 + 7) - 0.22) * 5)
          const grain = noise(x.key, e[0] * 26, t * long * 2.2, e[2] * 26)
          lift -= radius * (0.03 + 0.09 * split - 0.012 * grain)
          tone = (1 - 0.55 * split) * (1 + 0.28 * grain)
        } else if (cut) {
          const q = rind(g, x.key, e[0] * radius, t * long, e[2] * radius + e[1] * radius, radius, cut)
          lift = q.lift
          tone = q.tone * 0.8
          crack = q.crack
        }
      }
      let r = radius * flare * bump + lift
      // A broken end is a crown of splinters.
      let on = 0
      if (x.snapped && i === at.length - 1)
        on =
          radius *
          (0.4 +
            3.2 * draw(x.key, 5000 + (k % sides)) * smooth(0.5 + noise(x.key, e[0] * 2, 9, e[2] * 2)))
      if (x.snapped && i === at.length - 1) r *= 0.94
      const cs = flat === 1 ? 1 : flat
      for (let z = 0; z < 3; z++)
        out.positions.push(c[z] + (a[z] * cw * cs + b[z] * sw) * r + along[z] * on)
      out.normals.push(e[0], e[1], e[2])
      out.part.push(
        what,
        what === 0 && !cut ? 0.75 + 0.25 * bump : tone,
        what === 0 ? fresh : 0,
        what === 0 ? crack : 0,
      )
    }
    if (before >= 0)
      for (let k = 0; k < sides; k++)
        out.indices.push(
          before + k,
          first + k,
          before + k + 1,
          before + k + 1,
          first + k,
          first + k + 1,
        )
    before = first
  })
  if (x.snapped || (cut && !slim)) {
    // The open end: wood, or a hole where the stem is hollow.
    const f = frames[frames.length - 1],
      n = out.positions.length / 3,
      hole = x.snapped ? Math.max(g.hollow, 0.45) : g.hollow
    const deep = add(f.c, f.along, -f.r * 2.2 * hole)
    out.positions.push(...deep)
    out.normals.push(...f.along)
    out.part.push(7, 0.45, 0, 0)
    for (let k = 0; k < sides; k++) out.indices.push(before + k, n, before + k + 1)
  }
  if (smoothly || x.bare || joints || x.snapped) settle(out, begin, start, sides + 1)
  if (fat && g.spines > 0.15 && d.sides > 3)
    armour(out, g, x, frames, long, widest, ribs, warty, cushion, flat, d)
}

/** Cushions of wool and spines. They follow the ribs, or stand in spirals
 * where there are none. Spines are leaves that gave up on being leaves. */
function armour(
  out: Mesh,
  g: Genome,
  x: Axis,
  frames: { t: number; c: P; a: P; b: P; along: P; r: number }[],
  long: number,
  widest: number,
  ribs: number,
  warty: boolean,
  cushion: number,
  flat: number,
  d: Detail,
) {
  const rows = Math.max(2, Math.round(long / cushion)),
    around = ribs || Math.max(4, Math.round((flat < 1 ? 4.4 : 6.283) / g.areole)),
    fine = d.sides > 6
  let f = 0
  for (let j = 0; j < rows; j++) {
    const t = Math.min(0.995, (j + 0.5) / rows)
    while (f < frames.length - 2 && frames[f + 1].t < t) f++
    const p = frames[f],
      q = frames[f + 1],
      u = clamp((t - p.t) / Math.max(1e-9, q.t - p.t))
    const r = mix(p.r, q.r, u),
      c = add(p.c, add(q.c, p.c, -1), u)
    const slope = clamp((q.r - p.r) / Math.max(1e-9, (q.t - p.t) * long), -4, 1)
    for (let i = 0; i < around; i++) {
      const k = child(child(x.key, 4000 + j), i)
      const stagger = warty || !ribs ? (j % 2) * 0.5 : 0
      const w = ((i + stagger + (ribs ? 0 : 0.12 * bell(k, 0))) * 6.283185) / around
      const cw = cos(w),
        sw = sin(w)
      const e: P = [0, 1, 2].map((z) => p.a[z] * cw * flat + p.b[z] * sw) as P
      const n = unit(
        add([0, 1, 2].map((z) => (p.a[z] * cw) / flat + p.b[z] * sw) as P, p.along, -slope),
      )
      const place = add(c, e, r * (warty ? 1.03 : 1))
      const side = beside(n),
        over = cross(n, side)
      const wool = widest * 0.05 * Math.min(1.2, 0.5 + g.areole)
      thorn(out, place, n, wool * 0.7, wool, 8, 5, 0.9 + 0.2 * draw(k, 1))
      const many = Math.round((fine ? 9 : 4) * g.spines * (0.7 + 0.6 * draw(k, 2))) + 1
      // New spines at the top are longest and brightest.
      const len = widest * g.thorn * (0.75 + 0.35 * t)
      for (let s = 0; s < many; s++) {
        const ks = child(k, s),
          mid = s < 1 + g.spines * 2,
          a = s * 2.399963 + 0.5 * bell(ks, 0),
          out_ = mid ? 0.35 + 0.25 * bell(ks, 1) : 1.15 + 0.15 * bell(ks, 1)
        const way = unit(
          add(
            add([n[0] * cos(out_), n[1] * cos(out_), n[2] * cos(out_)], side, sin(out_) * cos(a)),
            over,
            sin(out_) * sin(a),
          ),
        )
        const l = len * (mid ? 1.25 : 0.7) * (0.7 + 0.5 * draw(ks, 2))
        thorn(out, place, way, l, Math.max(widest * 0.006, l * 0.022), 4, 3, 0.75 + 0.5 * draw(ks, 3))
      }
    }
  }
}
/** A cone with an open foot. */
function thorn(
  out: Mesh,
  at: P,
  way: P,
  long: number,
  radius: number,
  kind: number,
  sides: number,
  tone: number,
) {
  const a = beside(way),
    b = cross(way, a),
    f = out.positions.length / 3
  for (let k = 0; k < sides; k++) {
    const c = cos((k * 6.283185) / sides),
      s = sin((k * 6.283185) / sides)
    for (let z = 0; z < 3; z++) out.positions.push(at[z] + (a[z] * c + b[z] * s) * radius)
    out.normals.push(a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s)
    out.part.push(kind, tone * 0.8, 0, 0)
    out.indices.push(f + k, f + ((k + 1) % sides), f + sides)
  }
  out.positions.push(at[0] + way[0] * long, at[1] + way[1] * long, at[2] + way[2] * long)
  out.normals.push(...way)
  out.part.push(kind, tone * 1.15, 0, 0)
}

/** A chart of the ground needs just the leaves of the local plants. */
export function leafColour(g: Pick<Genome, 'dark' | 'pigment' | 'green' | 'hairy'>, key: Key) {
  const v = 1 + 0.09 * bell(key, 80)
  const light = mix(1.25, 0.42, g.dark) * v
  // Green plants leave green light over. Under another star, or with other
  // chemistry, what is left over is red, near black, or pale.
  const other: P[] = [
    [0, 0, 0],
    [0.3, 0.035, 0.075],
    [0.035, 0.022, 0.045],
    [0.42, 0.5, 0.55],
  ]
  const w = clamp(g.pigment < 0.12 ? 0 : g.pigment) * 3,
    j = Math.min(2, Math.floor(w))
  const green = [mix(0.17, 0.045, g.green), mix(0.2, 0.15, g.green), mix(0.035, 0.075, g.green)].map(
    (c) => mix(c * light, 0.33, g.hairy * 0.55),
  ) as P
  const tint = (i: number) => (i ? other[i] : green)
  return green.map((_, q) => mix(tint(j)[q], tint(j + 1)[q], smooth(w - j))) as P
}

/** Linear colours of leaf, old leaf, bark and petal, from the genes. */
export function palette(g: Genome, key: Key) {
  const leaf = leafColour(g, key)
  const old = [mix(0.42, 0.33, g.turned), mix(0.3, 0.12, g.turned), 0.045] as P
  const bark = [mix(0.16, 0.13, g.bark), mix(0.14, 0.075, g.bark), mix(0.122, 0.045, g.bark)].map(
    (c, q) => mix(c * mix(0.6, 2.6, g.pale * g.pale), [0.6, 0.57, 0.52][q], smooth(g.pale * 5 - 4)),
  ) as P
  // Around the wheel, without the greens.
  const h = (g.hue + 0.02 * bell(key, 81)) * 5
  const wheel: P[] = [
    [0.75, 0.6, 0.3],
    [0.85, 0.52, 0.03],
    [0.72, 0.12, 0.05],
    [0.22, 0.12, 0.6],
    [0.55, 0.12, 0.42],
    [0.85, 0.82, 0.78],
  ]
  const i = Math.min(4, Math.floor(Math.max(0, h)))
  const petal = wheel[i].map((c, q) => mix(c, wheel[i + 1][q], smooth(h - i))) as P
  // Seeds packed along a spike hide their pale stalks and are as dark as felt.
  const husk = Math.max(g.turned, smooth(g.cob * 3))
  const seed: P = [mix(0.3, 0.16, husk), mix(0.22, 0.085, husk), mix(0.13, 0.04, husk)].map((c) => c * mix(1, 0.32, smooth(g.cob * 3))) as P
  const middle: P = g.hue > 0.45 && g.hue < 0.65 ? [0.12, 0.07, 0.03] : [0.72, 0.42, 0.03]
  const inner = bark.map((c, q) => mix(c * 1.5, [0.42, 0.24, 0.12][q], 0.6)) as P
  return {
    leaf,
    old,
    dead: [0.2, 0.13, 0.065] as P,
    bark,
    petal,
    seed,
    middle,
    inner,
    wood: [0.23, 0.21, 0.185] as P,
    spine: [mix(0.62, 0.45, g.bark), mix(0.5, 0.2, g.bark), mix(0.3, 0.09, g.bark)] as P,
    wool: [0.55, 0.5, 0.42] as P,
  }
}
