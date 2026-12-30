import { add, at as address, bell, beside, child, clamp, cos, cross, dot, draw, mix, noise, pow, root, sin, size, smooth, turn, unit, type Key, type P } from './exact.ts'
import type { SpeciesStock } from './habitStock.ts'
import { individual, type Genome, type Species } from './genome.ts'
import { burden, girthOf, grow, limbs, parts, timber, type Setting } from './grow.ts'
import { grown, natives, organs, spread } from './natives.ts'

// Trees too far off to grow in full. Each is still the tree that stands there:
// its trunk and every branch come from the same keys as in `grow.ts`, but the
// twigs are left out. Two forms are made from those branches:
//
// boughs  16 bytes for each branch: foot, middle, tip, tone and the keys of
//         its two sprays. The graphics card draws the sprays from them.
// body    how far the crown reaches, by side and height. One quad per tree
//         finds the crown along the line of sight, from any direction.
//
// Plants without that loop (palms, bamboo, cacti) are measured on the grown
// plant and use the same table: long leaves, bunches of leaves, and stems.
//
// Beyond the reach of the memory for bodies the outline is a formula of the
// tree's own seed around the habit of its species.

/** The place and size of one tree, as in the plant records. */
export type Tree = { species: number; x: number; z: number; height: number; seed: number }
export type Bough = { foot: P; middle: P; tip: P; length: number; key: Key }

/** Most branches of a tree that are kept. */
export const most = 192
/** Fewer for plants told in pieces, which then need not be thinned out. */
export const few = 120
/** Most of these that are stems, where small leaves count as bunches. */
export const stalks = 44
/** Sides and heights of a body. */
export const sides = 16,
  levels = 24
/** A stored reach of 1 is this share of the height. */
export const widest = 1.25
/** The highest level stands at least at this share of the height: crowns rise
 * above the end of the trunk. A tree that rises further says so in its body. */
export const tallest = 1.1,
  highest = 1.9
/** Furthest that a trunk bends sideways, as a share of the height. */
export const bent = 0.4
/** Largest offset of the trunk of a tree, and of the foot and the bow of its
 * branches, as shares of the height. `far.test.mjs` holds the trees to it. */
export const held = { off: 0.4, bow: 0.32 } as const

export const fullness = (seed: number) => {
  const whole = 72.347 * seed
  return 0.665 + 0.691 * (whole - Math.floor(whole))
}
/** Same key, genes and setting as `pack.ts` gives the near tree. */
export function person(t: Tree, world: number) {
  const s = natives[t.species] as Species
  const key = address(child(root(world), 71), Math.round(t.x * 8), Math.round(t.z * 8))
  const g = individual(s, key, t.x, t.z)
  // The leaves of these are part of the shape.
  if (natives[t.species].form === 'boughs') g.leaves = 0
  g.bloom = 0
  g.orders = s.genome.orders
  g.reach = s.genome.reach * fullness(t.seed)
  const setting: Setting = { toLight: [0.12, 0.97, 0.2], light: 0.92, wind: [0.5, 0, 0.2], gravity: 9.81, age: clamp(t.height / g.height_m - 0.3), vigour: 0.8 }
  return { key, g, setting }
}

/** Trunk and first branches, as `grow` makes them, at a tenth of its time.
 * `far.test.mjs` holds the two together. */
export function boughs(t: Tree, world: number): { trunk: P[]; radius: number; list: Bough[]; genome: Genome } {
  const { key, g, setting } = person(t, world)
  const H = t.height
  const bare = grow(g, key, setting, H, 0).axes[0]
  const steps = bare.points.length - 1,
    k = bare.key,
    list: Bough[] = []
  const [wx, , wz] = setting.wind,
    light = setting.light,
    [lx, ly, lz] = setting.toLight
  const reach = H * g.reach
  // Kinks of a branch thinner than its own needles are left out.
  const crooked = g.kink > 0.1
  let spin = draw(k, 900) * 6.283185
  for (let i = 0; i < steps; i++) {
    const kn = child(k, 1000 + i)
    const from = g.bare * (0.9 + 0.2 * draw(kn, 0))
    const t_ = from + (0.99 - from) * ((i + 0.25 + 0.6 * draw(kn, 1)) / steps)
    const f = Math.min(steps - 1e-6, Math.max(0, t_ * steps)),
      n = Math.floor(f)
    const a = bare.points[n],
      step = add(bare.points[n + 1], a, -1)
    const here = add(a, step, f - n),
      d = unit(step),
      thick = mix(bare.radii[n], bare.radii[n + 1], f - n)
    const many = Math.floor(g.whorl + draw(kn, 2))
    spin += g.spiral + 0.18 * bell(kn, 3)
    const shape = crownShape(g, t_)
    for (let j = 0; j < many; j++) {
      const kb = child(kn, 10 + j)
      const limb = limbs(g, kb)
      let long = reach * shape * (1 + 0.16 * bell(kb, 1)) * limb.long
      const round = spin + ((j + 0.14 * bell(kb, 2)) * 6.283185) / Math.max(1, many)
      const angle = clamp(g.fork - g.close * t_ + 0.11 * bell(kb, 3), 0.08, 2.2) * limb.angle
      const e = turn(beside(d), d, round)
      const way = unit(add([d[0] * cos(angle), d[1] * cos(angle), d[2] * cos(angle)], e, sin(angle)))
      const lee = 1 + 0.045 * (way[0] * wx + way[2] * wz)
      long *= mix(0.35, 1.08, smooth(light * 1.25)) * clamp(lee, 0.3, 1.4)
      if (draw(kb, 7) < 0.045) long *= 0.35
      if (long < H * 0.004) continue
      const radius = girthOf(g, thick, bare.radii[0], long, H, H)
      // The branch itself: `axis` of grow.ts for an order of 1.
      const n_ = parts(g, 1, long / reach),
        s = long / n_,
        rate = 3 / n_
      const lever = (long / Math.max(1e-4, radius)) * 0.0062,
        sag = g.weep * lever * rate * (1.35 - g.wood) * 1.4,
        rise = g.up * 0.42 * rate,
        seek = g.seek * 0.33 * rate,
        blow = 0.05 * rate * (1.2 - 0.6 * g.wood)
      const foot = add(here, way, thick * 0.4)
      let [px, py, pz] = foot,
        [dx, dy, dz] = way
      let middle: P = foot
      const heavy = timber(g)
      for (let q = 0; q < n_; q++) {
        const load = heavy ? burden(g, (q + 0.5) / n_, 1 - t_, long / reach) : { rise: 1, sag: 0 }
        if (crooked) {
          const w = g.kink * (1 - 0.6 * g.joint) * (heavy ? Math.min(1.2, 6 / n_) : 1)
          dx += w * noise(kb, q * 0.83, 0.2, 0.7) * 1.3
          dy += w * noise(kb, q * 0.83, 5.2, 0.7) * 1.1
          dz += w * noise(kb, q * 0.83, 9.2, 0.7) * 1.3
        }
        dx += lx * seek * load.rise + wx * blow
        dy += (rise + ly * seek) * load.rise - load.sag / n_ - Math.min(1.1, sag * ((q + 0.5) / n_))
        dz += lz * seek * load.rise + wz * blow
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz)
        dx /= l
        dy /= l
        dz /= l
        // The middle lies between two steps when their number is odd.
        const half = n_ / 2 - q
        if (half > 0 && half <= 1) middle = [px + dx * s * half, py + dy * s * half, pz + dz * s * half]
        px += dx * s
        py += dy * s
        pz += dz * s
      }
      list.push({ foot, middle, tip: [px, py, pz], length: long, key: kb })
    }
  }
  return { trunk: bare.points, radius: bare.radii[0], list, genome: g }
}
/** As in grow.ts. */
function crownShape(g: Genome, t: number) {
  const u = clamp((t - g.bare) / (1.0001 - g.bare))
  const cone = pow(1 - u, 0.92) * smooth(0.55 + u * 9)
  const peak = 0.12 + 0.75 * g.middle
  const ball = u < peak ? 0.45 + 0.55 * smooth(u / peak) : pow(1 - (u - peak) / (1 - peak), 0.62)
  return Math.max(0.03, mix(ball, cone, g.apical * (1 - g.middle * 0.7)))
}

/** What a row of the table shows, for plants that are measured. */
export const piece = { bunch: 0, leaf: 1, stem: 2 } as const
type Piece = Bough & { show: number; roll: number; /** Half width in metres. */ half: number; tone: number; /** 0 young to 3 dead. */ old: number }
/** Largest reach of a foot, a span and a bow, as shares of the height. */
export const loose = { foot: 0.5, span: 1.2, bow: 0.3, roll: 1.6, wide: 2, radius: 0.12, high: 2 } as const

/** Palms, bamboo, cacti: grown as `dress.ts` grows them further off, then
 * told in as many pieces as the table has room for. */
export function pieces(t: Tree, world: number) {
  const { key, g, setting } = person(t, world)
  const s = natives[t.species],
    H = t.height,
    levels = Math.floor(g.orders + 0.5)
  const single = s.leaf === organs.frond || s.leaf === organs.fan
  // Small leaves count as bunches, so growing them would be wasted.
  if (!single) g.leaves = 0
  const plant = grow(g, key, setting, H, Math.max(1, levels - 1))
  const at = (p: P[], u: number): P => {
    const f = Math.min(p.length - 1.000001, u * (p.length - 1)),
      i = Math.floor(f)
    return mixed(p[i], p[i + 1], f - i)
  }
  /** Turn of a card around its length, from lying flat. */
  const lies = (way: P, side: P) => {
    const flat = unit(cross(way, Math.abs(way[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]))
    const a = Math.atan2(dot(side, cross(way, flat)), dot(side, flat))
    return a > 1.5707964 ? a - 3.1415927 : a < -1.5707964 ? a + 3.1415927 : a
  }
  const aged = (age: number) => (age > 0.96 ? 3 : Math.min(2, Math.round(age * age * 3)))
  const depth = (p: P) => 0.66 + 0.34 * clamp(size([p[0], p[1] - 0.35 * H, p[2]]) / (0.5 * H))
  const axes = plant.axes.filter((x) => !x.part && x.points.length > 1)
  const trunk = axes[0],
    lone = axes.filter((x) => x.order === 0).length < 2
  const stems: Piece[] = axes
    .filter((x) => !(lone && x === trunk))
    .map((x) => ({ foot: x.points[0], middle: at(x.points, 0.5), tip: x.points[x.points.length - 1], length: size(add(x.points[x.points.length - 1], x.points[0], -1)), key: x.key, show: piece.stem, roll: 0, half: Math.max(...x.radii), tone: 0.8, old: 0 }))
    .sort((a, b) => b.length * b.half - a.length * a.half)
  const leaves: Piece[] = []
  if (single)
    for (const l of plant.leaves) {
      if (l.kind !== 'leaf') continue
      const side = unit(cross(l.along, l.face)),
        stalk = g.stalk * l.length,
        tone = depth(l.at) * (0.92 + 0.16 * draw(l.key, 81))
      if (s.leaf === organs.fan) {
        const shield = g.shield > 0.12,
          hub = add(l.at, l.along, stalk),
          face: P = shield ? unit(add([0, 1, 0], l.along, 0.35)) : l.face,
          ahead: P = shield ? unit(add(l.along, face, -dot(l.along, face))) : l.along,
          deep = (shield ? 1.1 : 1.52) * l.length,
          foot = add(hub, ahead, -(shield ? 0.5 : 0.34) * deep),
          tip = add(foot, ahead, deep)
        leaves.push({ foot, middle: mixed(foot, tip, 0.5), tip, length: deep, key: l.key, show: piece.leaf, roll: lies(ahead, unit(cross(ahead, face))), half: 0.5 * deep, tone, old: aged(l.age) })
        if (stalk > 0.15 * l.length) stems.push({ foot: l.at, middle: mixed(l.at, hub, 0.5), tip: hub, length: stalk, key: l.key, show: piece.stem, roll: 0, half: Math.max(0.0007 * H, l.length * 0.011), tone: 0.8, old: 0 })
      } else {
        // The midrib bends as in `dress.ts`.
        const curl = (g.curl + 0.17 * bell(l.key, 10) + 0.4 * l.age) * 1.5
        const foot = add(l.at, l.along, Math.max(0, stalk - 0.16 * l.length))
        const spot = [foot]
        for (let i = 0; i < 4; i++) spot.push(add(spot[i], unit(turn(l.along, side, (-curl * (i + 0.5)) / 4)), 0.24 * l.length))
        leaves.push({ foot, middle: spot[2], tip: spot[4], length: l.length, key: l.key, show: piece.leaf, roll: lies(unit(add(spot[4], foot, -1)), side), half: 0.4 * l.length, tone, old: aged(l.age) })
      }
    }
  else if (s.leaf !== organs.none) {
    const top = Math.max(...axes.map((x) => x.order))
    for (const x of axes) {
      if (x.order < top && x.order < 1) continue
      const end = x.points[x.points.length - 1],
        foot = at(x.points, 1 - g.holds),
        way = unit(add(end, x.points[Math.max(0, x.points.length - 3)], -1)),
        tip = add(end, way, 0.75 * g.leaf_m)
      leaves.push({ foot, middle: g.holds > 0.6 ? at(x.points, 0.55) : mixed(foot, tip, 0.5), tip, length: size(add(tip, foot, -1)), key: x.key, show: piece.bunch, roll: 0.5 * bell(x.key, 70), half: 0.8 * g.leaf_m, tone: depth(end), old: 0 })
    }
  }
  // Thick stems first, then as many leaves as fit, which grow to keep the cover.
  const room = few - 1,
    held = stems.slice(0, leaves.length ? Math.max(room - leaves.length, Math.min(room >> 1, s.leaf === organs.strap ? 24 : stalks)) : room),
    left = room - held.length,
    step = Math.max(1, leaves.length / left)
  const chosen: Piece[] = []
  for (let i = 0; i < Math.min(left, leaves.length); i++) {
    const l = leaves[Math.floor(i * step)]
    chosen.push({ ...l, half: l.half * Math.min(2.5, Math.sqrt(step)) })
  }
  const count = s.leaf === organs.fan ? (g.fan > 0.5 && g.leaflets >= 2 ? Math.round(g.leaflets) : Math.max(1, Math.floor(g.lobes) | 1)) : s.leaf === organs.frond ? Math.max(3, g.leaflets / 2) : s.leaf === organs.none ? Math.round(g.ribs) : g.leaf_m
  return { trunk: lone ? trunk.points : [[0, 0, 0], [0, 0.5 * H, 0], [0, H, 0]] as P[], radius: lone ? trunk.radii[0] : 0, stems: held, leaves: chosen, count }
}

const store = (v: number, low: number, high: number, bits: number) => Math.round(clamp((v - low) / (high - low)) * (2 ** bits - 1))
/** Turns 0, 1, 2 ... into an order in which any first part is spread evenly. */
function mirrored(i: number) {
  let r = 0
  for (let b = 0; b < 8; b++) r |= ((i >> b) & 1) << (7 - b)
  return r
}
// Only the length determines this permutation. Reuse the common lengths
// across species, limiting this worker's cache to the mirrored byte range.
const orders: number[][] = []
function spreadOrder(length: number) {
  const saved = orders[length]
  if (saved) return saved
  const order = Array.from({ length }, (_, i) => i).sort((a, b) => mirrored(a) - mirrored(b))
  if (length <= 256) orders[length] = order
  return order
}
type Limbs = { count: number; table: Uint32Array; leaf: number }
type Crown = { body: Uint8Array }
export type Far = Limbs & Crown
export type Part = 'both' | 'body' | 'limbs'
export type Harvest = (Limbs | { table?: undefined }) & Partial<Crown>
/** One tree for the graphics card. `table` holds the trunk first and then the
 * branches, `body` two bytes for each side and height: reach and cover. */
export function pack(t: Tree, world: number, into?: Uint32Array): Far {
  return harvest(t, world, 'both', into)
}

/** The two atlases have independent lifetimes. Grow the exact same tree
 * for either, but only measure a crown or encode branches when requested. */
export function harvest(t: Tree, world: number, part: 'both', into?: Uint32Array): Far
export function harvest(t: Tree, world: number, part: 'body'): Crown
export function harvest(t: Tree, world: number, part: Part): Harvest
export function harvest(t: Tree, world: number, part: Part, into?: Uint32Array): Harvest {
  if (natives[t.species].form !== 'boughs') return measured(t, world, part, into)
  const { trunk, radius, list, genome: g } = boughs(t, world)
  const crown = part === 'limbs' ? undefined : body(list, trunk, radius, t.height,
    natives[t.species].leaf === 1, t.species < grown ? tallest : crest(list, t.height))
  if (part === 'body') return { body: crown }
  const table = into ?? new Uint32Array(most * 4)
  const H = 1 / t.height
  // The trunk at each quarter of its way, two times nine bits, and its height.
  const [ax, az, bx, bz, cx, cz, dx, dz] = [0.25, 0.5, 0.75, 1].flatMap((u) => {
    const f = u * (trunk.length - 1),
      i = Math.min(trunk.length - 2, Math.floor(f)),
      p = mixed(trunk[i], trunk[i + 1], f - i)
    return [p[0], p[2]].map((v) => store(v * H, -held.off, held.off, 9))
  })
  const rise = store(trunk[trunk.length - 1][1] * H, 0.5, 1.2, 10)
  table[0] = (ax | (az << 9) | (bx << 18) | ((rise & 31) << 27)) >>> 0
  table[1] = (bz | (cx << 9) | (cz << 18) | ((rise >> 5) << 27)) >>> 0
  table[2] = (store(radius * H, 0, loose.radius, 14) | (dx << 14) | (dz << 23)) >>> 0
  const order = spreadOrder(list.length)
  // The shader's count includes the trunk in slot zero, as for stems.
  const count = Math.min(order.length + 1, most)
  table[3] = count
  for (let i = 0; i < count - 1; i++) {
    const b = list[order[i]],
      q = (i + 1) * 4
    const out = clamp(Math.sqrt(b.tip[0] * b.tip[0] + b.tip[2] * b.tip[2]) / (t.height * g.reach))
    const tone = 0.62 + 0.36 * out + 0.1 * bell(b.key, 90)
    table[q] = (store(b.foot[0] * H, -held.off, held.off, 10) | (store(b.foot[2] * H, -held.off, held.off, 10) << 10) | (store(b.foot[1] * H, 0, 1.1, 12) << 20)) >>> 0
    let span = 0, bow = 0
    for (let k = 0; k < 3; k++) {
      span |= store((b.tip[k] - b.foot[k]) * H, -1, 1, 10) << (10 * k)
      const v = (b.middle[k] - 0.5 * (b.foot[k] + b.tip[k])) * H
      bow |= store(v, -held.bow, held.bow, 8) << (8 * k)
    }
    table[q + 1] = span
    table[q + 2] = (bow | (store(tone, 0.3, 1.3, 6) << 24)) >>> 0
    table[q + 3] = (Math.floor(draw(b.key, 81) * 65535) | (Math.floor(draw(b.key, 82) * 65535) << 16)) >>> 0
  }
  return { count, table, body: crown, leaf: g.leaf_m }
}

/** The same for a plant told in pieces. */
function measured(t: Tree, world: number, part: Part, into?: Uint32Array): Harvest {
  const { trunk, radius, stems, leaves, count } = pieces(t, world)
  // The order matters even when only the crown is wanted. Keep the same
  // floating-point accumulation order for fronds and stems in every pass.
  const order = spreadOrder(leaves.length)
  const rows = [...stems, ...order.map((i) => leaves[i])]
  const crown = part === 'limbs' ? undefined : body(rows, trunk, radius, t.height, true, crest(rows, t.height))
  if (part === 'body') return { body: crown }
  const table = into ?? new Uint32Array(most * 4),
    H = 1 / t.height
  const top = trunk[trunk.length - 1],
    middle = trunk[trunk.length >> 1]
  table[0] = store(middle[0] * H, -0.25, 0.25, 10) | (store(middle[2] * H, -0.25, 0.25, 10) << 10)
  table[1] = store(top[0] * H, -0.25, 0.25, 10) | (store(top[2] * H, -0.25, 0.25, 10) << 10) | (store(top[1] * H, 0.5, 1.2, 10) << 20)
  table[2] = store(radius * H, 0, loose.radius, 16)
  // Stems are never thinned out. The leaves behind them are, evenly.
  table[3] = rows.length + 1 + (stems.length << 16)
  rows.forEach((b, i) => {
    const q = (i + 1) * 4
    table[q] = (store(b.foot[0] * H, -loose.foot, loose.foot, 8) | (store(b.foot[2] * H, -loose.foot, loose.foot, 8) << 8) | (store(b.foot[1] * H, 0, loose.high, 11) << 16) | (store(b.roll, -loose.roll, loose.roll, 5) << 27)) >>> 0
    table[q + 1] = [0, 1, 2].reduce((w, k) => w | (store((b.tip[k] - b.foot[k]) * H, -loose.span, loose.span, 10) << (10 * k)), 0)
    table[q + 2] = ([0, 1, 2].reduce((w, k) => w | (store((b.middle[k] - 0.5 * (b.foot[k] + b.tip[k])) * H, -loose.bow, loose.bow, 7) << (7 * k)), 0) | (store(b.tone, 0.3, 1.3, 6) << 21) | (store(1.35 + 0.3 * bell(b.key, 73), 0.45, 2.25, 5) << 27)) >>> 0
    const wide = b.show === piece.stem ? store(b.half * H, 0, loose.radius, 12) : store((2 * b.half) / size(add(b.tip, b.foot, -1)), 0, loose.wide, 12)
    table[q + 3] = (Math.floor(draw(b.key, 81) * 65535) | (wide << 16) | (b.old << 28) | (b.show << 30)) >>> 0
  })
  return { count: rows.length + 1, table, body: crown, leaf: count }
}

/** Height of the highest leaf, as a share of the tree's, in the steps in which
 * a body holds it. */
function crest(list: (Bough & Partial<Piece>)[], height: number) {
  let y = 0
  for (const b of list) y = Math.max(y, b.middle[1], b.tip[1] + (b.half !== undefined ? (b.show === piece.leaf ? 0.1 : 0.3) * b.half : 0.25 * b.length))
  const step = (highest - tallest) / 255
  return tallest + step * Math.ceil(clamp(y / height + 0.03 - tallest, 0, highest - tallest) / step)
}

const samples = Array.from({ length: 6 }, (_, n) => {
  const t = (n + 0.7) / 5.7
  return { t, piece: pow(1.02 - t, 0.4), twig: pow(1.02 - t, 0.55), spread: smooth(0.25 + t * 2) }
})

/** Reach of the crown around the bent trunk by side and height, from the
 * sprays on its branches. The last bytes are the bend of the trunk and its
 * radius. */
function body(list: (Bough & Partial<Piece>)[], trunk: P[], radius: number, height: number, broad: boolean, top = tallest) {
  const reach = new Float32Array(sides * levels),
    mass = new Float32Array(sides * levels)
  const H = 1 / height
  const middle = trunk[trunk.length >> 1],
    end = trunk[trunk.length - 1]
  const bend = [2 * middle[0] - 0.5 * end[0], 2 * middle[2] - 0.5 * end[2], end[0], end[2]].map((v) => v * H)
  const width = broad ? 0.95 : 0.72
  const arc = new Float64Array(sides)
  for (const b of list)
    for (const sample of samples) {
      const { t } = sample
      const m = t < 0.5 ? mixed(b.foot, b.middle, t * 2) : mixed(b.middle, b.tip, t * 2 - 1)
      const y = m[1] * H,
        u = Math.min(1, y)
      const x = m[0] * H - 2 * u * (1 - u) * bend[0] - u * u * bend[2],
        z = m[2] * H - 2 * u * (1 - u) * bend[1] - u * u * bend[3]
      const r = Math.sqrt(x * x + z * z)
      // Side twigs are longest a third of the way out.
      const half = b.half !== undefined ? b.half * H * (b.show === piece.stem ? 1 : sample.piece) : 0.5 * width * b.length * H * sample.twig * sample.spread
      const high = Math.max(0.35 / levels, half * (broad ? 0.8 : 0.45))
      const wide = Math.atan2(half, Math.max(r, 0.004)),
        way = Math.atan2(z, x)
      const a0 = Math.floor(((way - wide) / 6.283185307 + 1) * sides),
        a1 = Math.ceil(((way + wide) / 6.283185307 + 1) * sides)
      const y0 = Math.max(0, Math.floor(((y - high) / top) * levels)),
        y1 = Math.min(levels - 1, Math.floor(((y + high) / top) * levels))
      // Every height sees the same angular profile. Keep double precision
      // up to the original writes to reach and mass.
      const last = Math.min(a1, a0 + sides - 1)
      for (let a = a0; a <= last; a++) {
        let off = Math.abs((((a + 0.5) / sides - 1) * 6.283185307 - way + 9.42477796) % 6.283185307 - 3.14159265)
        off = Math.max(0, off - 3.14159265 / sides)
        arc[a - a0] = 1 - Math.pow(off / Math.max(wide, 0.01), 2) * 0.5
      }
      for (let l = y0; l <= y1; l++) {
        const v = Math.abs(((l + 0.5) / levels) * top - y) / (high + (0.5 * top) / levels)
        for (let a = a0; a <= last; a++) {
          const c = l * sides + (a % sides)
          const here = Math.max(0, arc[a - a0] - 0.35 * v * v)
          reach[c] = Math.max(reach[c], (r + 0.25 * half) * here)
          mass[c] += here * 0.22
        }
      }
    }
  // Of plants told in pieces, how much of its outline each height fills.
  const filled = new Float32Array(levels)
  if (list[0]?.half !== undefined) {
    const area = new Float32Array(levels)
    for (const b of list)
      for (let n = 0; n < 6; n++) {
        const y = mix(b.foot[1], b.tip[1], (n + 0.5) / 6) + 2 * (b.middle[1] - 0.5 * (b.foot[1] + b.tip[1])) * (1 - Math.abs(n - 2.5) / 3)
        const l = Math.floor(clamp((y * H) / top, 0, 0.999) * levels)
        area[l] += ((b.length * H * 2 * b.half! * H) / 6) * (b.show === piece.stem ? 1 : b.show === piece.leaf ? 0.42 : 0.2)
      }
    for (let l = 0; l < levels; l++) {
      let sum = 0,
        around = 0
      for (let q = Math.max(0, l - 1); q <= Math.min(levels - 1, l + 1); q++) {
        sum += area[q]
        for (let a = 0; a < sides; a++) around += (reach[q * sides + a] * 2) / sides
      }
      filled[l] = 1 - Math.exp((-0.6 * sum) / Math.max(1e-4, (around * top) / levels))
    }
  }
  // The shader looks once, square to the line of sight. A branch that points
  // partly that way fills the outline there too.
  const own = reach.slice()
  for (let l = 0; l < levels; l++)
    for (let a = 0; a < sides; a++)
      for (let n = broad ? 2 : 1; n > 0; n--) {
        const by = (n > 1 ? 0.7 : broad ? 0.9 : 0.8) * Math.max(own[l * sides + ((a + n) % sides)], own[l * sides + ((a + sides - n) % sides)])
        reach[l * sides + a] = Math.max(reach[l * sides + a], by)
      }
  const out = new Uint8Array(sides * levels * 2 + 8)
  bend.forEach((v, i) => (out[sides * levels * 2 + i] = store(v, -bent, bent, 8)))
  out[sides * levels * 2 + 4] = store(radius * H, 0, loose.radius, 8)
  out[sides * levels * 2 + 5] = Math.round(((top - tallest) / (highest - tallest)) * 255)
  for (let i = 0; i < reach.length; i++) {
    out[i * 2] = Math.round(clamp(reach[i] / widest) * 255)
    out[i * 2 + 1] = Math.round(clamp(filled[Math.floor(i / sides)] || mass[i]) * 255)
  }
  // Half widths at the foot and the top of the narrowest card that holds the
  // crown with the twigs that stand out of it.
  const radii = new Float32Array(levels)
  for (let l = 0; l < levels; l++) {
    let far = 0
    for (let a = 0; a < sides; a++) far = Math.max(far, reach[l * sides + a])
    radii[l] = far
  }
  let best = Infinity
  for (let q = -6; q <= 6; q++) {
    const slope = q * 0.08
    let low = 0.03
    for (let l = 0; l < levels; l++) {
      const far = radii[l]
      if (far > 0) low = Math.max(low, far * 1.2 + 0.03 - slope * ((l + 0.5) / levels))
    }
    low = Math.max(low, 0.03 - slope)
    const area = low + 0.5 * slope
    if (area < best) {
      best = area
      out[sides * levels * 2 + 6] = Math.ceil(clamp(low / widest) * 255)
      out[sides * levels * 2 + 7] = Math.ceil(clamp((low + slope) / widest) * 255)
    }
  }
  return out
}
const mixed = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

/** A crown from the same genes while the worker measures the species.
 * A zero-filled texture would draw a bare trunk on the first approach. */
export function firstHabits() {
  const out = new Uint8Array(natives.length * levels * 4)
  natives.forEach(({ tree, form, genome: g }, i) => {
    if (!tree) return
    const width = spread[i], palm = form === 'fronds'
    const spire = form === 'boughs' && g.middle < 0.1
    // The top of a palm is a leaf length above the stem. On a spreading
    // tree the highest twigs are carried up by the outer boughs instead.
    const rise = palm ? 0.16 + g.leaf_m / g.height_m : Math.max(0, width - 0.26) * 1.5
    const top = Math.min(highest, tallest + rise)
    const base = palm ? 1 - 2.2 * width : g.bare - 0.4 * width
    const peak = palm ? 1 : base + (1 - base) * (spire ? 0.15 : 0.69)
    const end = Math.min(top, 1.06 + rise * 0.62)
    for (let l = 0; l < levels; l++) {
      const y = ((l + 0.5) * top) / levels
      const h = clamp(y < peak ? (y - base) / (peak - base) : (end - y) / (end - peak))
      const shape = spire ? h : Math.sqrt(h * (2 - h))
      const c = (l * natives.length + i) * 4
      out[c] = store(width * shape * (palm ? 1.15 : spire ? 0.85 : 0.58), 0, widest, 8)
      out[c + 1] = 64
      out[c + 2] = store(form === 'boughs' ? 6 * h : shape * shape, 0, 1, 8)
      out[c + 3] = store(top, tallest, highest, 8)
    }
  })
  return out
}

/** Mean reach by height of every species at a fullness of 1, and how much it
 * varies from side to side. This is what a species has in common, measured on
 * grown trees, for those too far off to have a body in memory. */
export function habits(world: number, each = 8) {
  const out = new Uint8Array(natives.length * levels * 4)
  natives.forEach((s, species) => {
    if (!s.tree) return
    const sum = new Float64Array(levels),
      square = new Float64Array(levels),
      cover = new Float64Array(levels)
    const some = Array.from({ length: each }, (_, i) => {
      const seed = (i + 0.5) / each
      const { body: b } = harvest({ species, x: 311 * i + 17, z: 197 * i - 90, height: Math.min(9, s.genome.height_m * 0.7) + (i % 5) * 1.6, seed }, world, 'body')
      return { b, seed, top: tallest + (b[levels * sides * 2 + 5] / 255) * (highest - tallest) }
    })
    // One top for all of them.
    const top = Math.max(...some.map((x) => x.top))
    for (const { b, seed, top: own } of some)
      for (let l = 0; l < levels; l++) {
        const from = Math.round(((l + 0.5) * top) / own - 0.5)
        if (from >= levels) continue
        for (let a = 0; a < sides; a++) {
          const r = ((b[(from * sides + a) * 2] / 255) * widest) / fullness(seed)
          sum[l] += r
          square[l] += r * r
          cover[l] += b[(from * sides + a) * 2 + 1] / 255
        }
      }
    const n = each * sides
    for (let l = 0; l < levels; l++) {
      const mean = sum[l] / n
      const c = (l * natives.length + species) * 4
      out[c] = Math.round(clamp(mean / widest) * 255)
      out[c + 1] = Math.round(clamp(Math.sqrt(Math.max(0, square[l] / n - mean * mean)) / Math.max(0.004, mean)) * 255)
      out[c + 2] = Math.round(clamp(cover[l] / n) * 255)
      out[c + 3] = Math.round(((top - tallest) / (highest - tallest)) * 255)
    }
  })
  return out
}

/** Mean crown for a world. Non-stock seeds and development builds keep
 * using the live survey. Decode into a fresh transferable on each call. */
export function crownSurvey(world: number, stock?: SpeciesStock) {
  if (stock?.world === world) {
    const pixels = Uint8Array.from(atob(stock.data), c => c.charCodeAt(0))
    if (pixels.length === natives.length * levels * 4) return pixels
  }
  return habits(world)
}
