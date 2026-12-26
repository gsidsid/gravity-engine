import {
  add,
  at,
  beside,
  bell,
  child,
  clamp,
  cos,
  cross,
  dot,
  draw,
  exp,
  fractal,
  mix,
  noise,
  pow,
  rise,
  sin,
  TAU,
  unit,
  type Key,
  type P,
} from './exact.ts'
import type { Genome } from './genome.ts'
import { palette } from './grow.ts'
import { blade, lay, outline, type Mesh as Sheet } from './leaf.ts'
import type { Land, Leaf, Spot, Surface } from './sward.ts'
import type { Tone } from './world.ts'

// Soil and what falls on it. Soil is heaped from grains and crumbs of every
// size, cracked where fine wet ground dried, washed smooth where rain beats
// it. Leaves come from the trees that stand there, twigs and scraps from
// their wood. Each lies where the older ones below let it come to rest.

export type Earth = {
  /** Above the smooth ground, in metres. */
  height: number
  tone: P
  /** 0 to 1: a film of liquid that fills the pores. */
  wet: number
  rough: number
  /** 1 on a stone, 0 on soil. */
  stony: number
}
const sizes = [0.055, 0.026, 0.0125, 0.006, 0.0029, 0.0014]
const wide2 = sizes.map((s) => s * 1.16)

/** Fine relief and colour of bare ground. Detail below `fine` fades out. */
export function earth(key: Key, s: Spot, x: number, z: number, fine: number, humus = 0): Earth {
  const k = child(key, 31)
  // Rain on bare fine soil seals it. Roots, frost and worms break it up.
  const loosened = loose(key, s, x, z, humus)
  const dry = 1 - rise(s.moist, 0.15, 0.55)
  const sandy = clamp(s.sand)
  let height =
    (0.008 + 0.022 * loosened) *
    (1 - 0.7 * sandy) *
    fractal(child(k, 2), x / 0.31, 0.2, z / 0.31, 4, 0.55)
  let light = 1,
    stony = 0
  const rock: P = [0, 0, 0]
  // Larger lumps are bodies of their own, see `clods`.
  for (let o = 2; o < sizes.length; o++) {
    const c = wide2[o]
    const show = 1 - rise(fine / sizes[o], 0.25, 0.8)
    if (show <= 0) break
    const u = x / c + o * 7.31 - 0.5,
      v = z / c - o * 3.17 - 0.5
    const i = Math.floor(u),
      j = Math.floor(v)
    // Sorted sand keeps one size, crumbs come in all of them.
    const crumbs = loosened * (o < 3 ? 1 - 0.95 * sandy : 1) * [0, 0, 0.4, 0.8, 1.2, 1.3][o]
    const stones = s.stone * [0, 0, 0.16, 0.2, 0.2, 0.1][o] + 0.01
    let top = 0,
      shade = 0,
      pebble = 0
    const kq = child(k, 10 + o)
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++) {
        const q = at(kq, i + a, j + b)
        const what = draw(q, 0)
        if (what > crumbs + stones) continue
        const dx = u + 0.5 - (i + a + draw(q, 1)),
          dz = v + 0.5 - (j + b + draw(q, 2))
        const r = (what < stones ? 0.17 : 0.24) + (what < stones ? 0.33 : 0.26) * draw(q, 3)
        const l2 = dx * dx + dz * dz
        if (l2 > r * r) continue
        const isStone = what < stones
        // Corners: the grain is cut by three planes of its own.
        const way = TAU * draw(q, 4),
          cc = cos(way),
          ss = sin(way)
        const ex = (cc * dx + ss * dz) / r,
          ez = ((cc * dz - ss * dx) / r) * (1 + 0.7 * draw(q, 5))
        const cut = Math.max(
          ex * ex + ez * ez,
          isStone ? 0 : 0.9 * Math.max(Math.abs(ex + 0.3 * ez), 0.8 * Math.abs(ez - 0.4 * ex)),
        )
        const wobble = isStone ? 0.06 : 0.75
        const d = 1 - cut * (1 + wobble * noise(q, (dx * 9) / r / 3, 0.3, (dz * 9) / r / 3))
        if (d <= 0) continue
        const tall = r * c * (0.55 + 0.5 * draw(q, 6)) * (isStone ? 0.7 : 0.95)
        const h =
          tall *
          (isStone
            ? Math.sqrt(d) * 1.25 - 0.25
            : pow(d, 0.62) * (1 + (o < 4 ? 0.5 * noise(q, (dx * 4) / r, 5.3, (dz * 4) / r) : 0)))
        if (h > top) {
          top = h
          shade = 0.3 * bell(q, 7)
          pebble = isStone ? 1 : 0
          if (isStone)
            for (let n = 0; n < 3; n++)
              rock[n] = s.tone[n] * (0.75 + 0.9 * draw(q, 8)) * (1 + (1 - n) * 0.07 * bell(q, 9))
        }
      }
    if (top > 0) {
      height += top * show
      light *= 1 + (0.55 * shade + 0.1 * (o < 4 ? 1 : 0.4)) * show
      stony = Math.max(stony * (o > 2 && !pebble ? 0.9 : 1), pebble * show)
    }
  }
  // Fine ground that dried shrinks and splits into plates.
  const splits = s.clay * dry * (1 - loosened * 0.8) * (1 - sandy)
  if (splits > 0.05 && fine < 0.02) {
    const where = noise(child(k, 8), x / 0.27, 0, z / 0.27)
    const open = crack(child(k, 3), x, z, 0.09) * rise(splits + 0.5 * where, 0.12, 0.5)
    const small = crack(child(k, 4), x, z, 0.031) * rise(splits - 0.6 * where, 0.35, 0.8) * 0.5
    const deep = Math.max(open, small)
    height -= 0.013 * deep
    light *= 1 - 0.55 * deep
  }
  const grit = fine < 0.0016 ? noise(child(k, 5), x / 0.0016, 0, z / 0.0016) : 0
  height += 0.0004 * grit
  // Low places stay damp, crests dry out and turn pale.
  const damp = clamp(s.moist * 1.25 - 0.1 - 16 * height * (1 - s.moist))
  const dark = mix(1.12, 0.46, damp) * mix(1, 0.34, humus)
  const patch = 1 + 0.22 * fractal(child(k, 6), x / 0.45, 0.7, z / 0.45, 4) + 0.12 * grit
  const tone: P = [0, 0, 0]
  for (let n = 0; n < 3; n++) {
    const soil = s.tone[n] * [1.04, 0.98, 0.9][n] * light * dark
    tone[n] =
      mix(
        soil * (humus > 0 ? mix(1, [1.0, 0.86, 0.7][n], humus) : 1),
        rock[n] * mix(1.1, 0.6, damp),
        stony,
      ) * patch
  }
  return {
    height,
    tone,
    wet: rise(s.moist, 0.7, 1),
    rough: mix(0.95, 0.35, rise(s.moist, 0.75, 1)),
    stony,
  }
}
/** 1 in the crack between plates of width `c`, 0 on them. */
function crack(k: Key, x: number, z: number, c: number) {
  const u = x / c + 0.35 * noise(k, x / c / 0.9, 1.5, z / c / 0.9),
    v = z / c + 0.35 * noise(k, x / c / 0.9, 8.5, z / c / 0.9)
  const i = Math.floor(u),
    j = Math.floor(v)
  let near = 9,
    next = 9
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const q = at(k, i + a, j + b)
      const dx = i + a + 0.1 + 0.8 * draw(q, 0) - u,
        dz = j + b + 0.1 + 0.8 * draw(q, 1) - v
      const d = Math.sqrt(dx * dx + dz * dz)
      if (d < near) {
        next = near
        near = d
      } else if (d < next) next = d
    }
  const wide = 0.045 + 0.05 * noise(k, x / 0.2, 4.5, z / 0.2)
  return 1 - rise(next - near, wide * 0.4, wide * 1.6)
}

/** A plant overhead that sheds: its genes and its share of what comes down. */
export type Shedder = { genome: Genome; key: Key; share: number }
/** What lies on a square of ground: a surface that later pieces rest on. Its
 * grid is counted from the origin of the world, so neighbours share it. */
export type Bed = { i0: number; j0: number; n: number; cell: number; high: Float32Array }
export const bed = (x0: number, z0: number, span: number, cell: number, floor: Surface): Bed => {
  const i0 = Math.floor(x0 / cell),
    j0 = Math.floor(z0 / cell),
    n = Math.ceil(span / cell) + 2
  const high = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) high[j * n + i] = floor((i0 + i) * cell, (j0 + j) * cell)
  return { i0, j0, n, cell, high }
}
export function rests(b: Bed, x: number, z: number) {
  const u = clamp(x / b.cell - b.i0, 0, b.n - 1.001),
    v = clamp(z / b.cell - b.j0, 0, b.n - 1.001)
  const i = Math.floor(u),
    j = Math.floor(v),
    p = j * b.n + i
  return mix(
    mix(b.high[p], b.high[p + 1], u - i),
    mix(b.high[p + b.n], b.high[p + b.n + 1], u - i),
    v - j,
  )
}

export type Piece = Sheet & {
  along: number[]
  tones: number[]
  kinds: number[]
  /** Only from `leaves` with `plates`, three numbers a vertex: which shedder,
   * place on the leaf (60 t × 4 + side) and what tells it from others, 0 to 255. */
  cuts?: number[]
}
export const piece = (): Piece => ({
  positions: [],
  normals: [],
  indices: [],
  part: [],
  along: [],
  tones: [],
  kinds: [],
})
export const patch = 0.09
const layers = 4
/** Longest leaf of what falls. */
const reach = (from: readonly Shedder[]) =>
  1.25 * Math.max(0.02, ...from.map((f) => (f.genome.slim < 0.06 ? 0 : f.genome.leaf_m)))

/** Leaves on the ground of the square x0, z0 with side `span`. Leaves of one
 * layer rest on the layers below and never on each other. So a square is the
 * same whatever its neighbours, once each layer is laid one leaf further out. */
export function leaves(
  key: Key,
  land: Land,
  from: readonly Shedder[],
  floor: Surface,
  x0: number,
  z0: number,
  span: number,
  fine: (x: number, z: number) => number,
  cell = 0.004,
  /** Lay plates for a shader that cuts the outline of each leaf. */
  plates = false,
): { sheet: Piece; bed: Bed; count: number } {
  const k0 = child(key, 41)
  const long = reach(from),
    margin = Math.ceil(((layers + 1) * long) / cell) * cell
  const ground = bed(x0 - margin, z0 - margin, span + 2 * margin, cell, floor)
  const out = piece()
  if (plates) out.cuts = []
  // Large leaves cover the ground sooner.
  const size =
    from.reduce((s, f) => s + f.share * f.genome.leaf_m ** 2 * outline(f.genome)[0], 0) /
    from.reduce((s, f) => s + f.share, 1e-9)
  const fewer = plates ? clamp(0.0017 / Math.max(size, 1e-6), 0.2, 1.6) : 1
  // On a coarse bed a few points of a leaf touch every square below it.
  const coarse = cell >= 0.012
  const dyes = new Map(from.map((f) => [f, palette(f.genome, child(f.key, 12))]))
  let count = 0
  for (let l = 0; l < layers; l++) {
    const out_ = (layers - l) * long
    const i0 = Math.floor((x0 - out_) / patch),
      i1 = Math.ceil((x0 + span + out_) / patch),
      j0 = Math.floor((z0 - out_) / patch),
      j1 = Math.ceil((z0 + span + out_) / patch)
    const next = ground.high.slice()
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const k = child(at(k0, i, j), l)
        const cx = (i + 0.5) * patch,
          cz = (j + 0.5) * patch
        const s = land(cx, cz)
        if (s.shed <= 0) continue
        // Wind sweeps leaves into hollows and against what stops them.
        const drift =
          clamp(0.45 + 1.5 * fractal(child(key, 42), cx / 0.6, 0.1, cz / 0.6, 3)) *
          (1 - 0.7 * s.worn) *
          (1 - rise(s.slope, 0.6, 1.4))
        const many = s.shed * 3 * mix(0.12, 1.2, drift) * fewer
        const n = Math.floor(many + draw(k, 0))
        for (let m = 0; m < n; m++) {
          const q = child(k, 20 + m)
          const x = (i + draw(q, 0)) * patch,
            z = (j + draw(q, 1)) * patch
          let u = draw(q, 2)
          const f = from.find((w) => (u -= w.share) < 0) ?? from[from.length - 1]
          if (!f || f.genome.slim < 0.06) continue
          const g = f.genome
          // The lowest layer is last year's: broken, dark and flat.
          const old = clamp((layers - 1 - l) / (layers - 1) + 0.22 * bell(q, 3))
          const length = g.leaf_m * mix(0.6, 1.25, draw(q, 4))
          const seen = x >= x0 && z >= z0 && x < x0 + span && z < z0 + span
          const f0 = fine(x, z)
          const rows = Math.max(
            f0 < 0.015 ? 4 : 2,
            Math.min(44, Math.round(length / Math.max(f0 * 3, 0.0018))),
          )
          const b = blade(
            { ...g, curl: 0.12, ripple: g.ripple + 0.05 },
            q,
            0.35 + 0.5 * old * draw(q, 5),
            0.5,
          )
          const crisp = (1 - 0.75 * old) * (1 - 0.8 * rise(s.moist, 0.35, 0.8))
          // Dry leaves roll and cup, wet ones lie flat.
          b.curl = crisp * 1.0 * bell(q, 6) + 0.1
          b.fold = 0.1 + crisp * 0.6 * draw(q, 7)
          b.ripple = 0.06 + crisp * 0.22 * draw(q, 8)
          b.worn = 0.7 * old * pow(draw(q, 9), 2)
          const way = TAU * draw(q, 10)
          const over = draw(q, 11) < 0.55
          // Tilt it to what is below: from stalk to tip, and across.
          const c = cos(way),
            d = sin(way),
            w = length * g.slim * 0.8
          const hf = rests(ground, x, z),
            ht = rests(ground, x + c * length * 0.8, z + d * length * 0.8),
            hl = rests(ground, x + c * length * 0.45 - d * w, z + d * length * 0.45 + c * w),
            hr = rests(ground, x + c * length * 0.45 + d * w, z + d * length * 0.45 - c * w)
          const along = unit([c, (ht - hf) / (length * 0.8) + 0.05 * crisp * bell(q, 12), d] as P)
          const flat = unit([
            -d,
            ((hl - hr) / (2 * w + 1e-6)) * 0.8 + 0.1 * crisp * bell(q, 13),
            c,
          ] as P)
          let face = unit(cross(flat, along))
          if (face[1] < 0) face = [-face[0], -face[1], -face[2]]
          // Upside down, its curl turns up instead of down.
          if (over) {
            b.curl = -b.curl
            b.fold = -b.fold * 0.7
          }
          // Let a rough copy down until it touches in a few places. Its size
          // does not depend on the view, so neither does what lies on it.
          const foot0: P = [x, 0, z]
          const rough = piece()
          lay(
            rough,
            { ...b, bite: 0, worn: 0 },
            foot0,
            along,
            face,
            length,
            coarse ? 3 : 8,
            1,
            coarse ? 1 : 2,
          )
          const r0 = rough.positions
          const gaps: number[] = []
          for (let v = 0; v < r0.length; v += 3) gaps.push(rests(ground, r0[v], r0[v + 2]) - r0[v + 1])
          gaps.sort((a, e) => a - e)
          const lift = gaps[Math.floor(gaps.length * (0.78 + 0.12 * crisp))] + 0.0004
          for (let v = 0; v < r0.length; v += 3) {
            const below = rests(ground, r0[v], r0[v + 2]) + 0.0003
            const top = Math.min(Math.max(r0[v + 1] + lift, below), below + 0.02)
            const a = Math.round(r0[v] / cell) - ground.i0,
              e = Math.round(r0[v + 2] / cell) - ground.j0
            for (let c1 = e - 1; c1 <= e + 1; c1++)
              for (let c0 = a - 1; c0 <= a + 1; c0++)
                if (c0 >= 0 && c1 >= 0 && c0 < ground.n && c1 < ground.n)
                  next[c1 * ground.n + c0] = Math.max(next[c1 * ground.n + c0], top)
          }
          if (!seen) continue
          if (rows < b.teeth * 3) b.bite = 0
          const one: Piece = piece()
          // What lies on top still curls, what is below has been pressed flat.
          const bends = plates ? (l < 2 ? 1 : crisp > 0.35 ? 3 : 2) : rows
          if (plates) {
            b.plate = 1.2 * outline(g)[0]
            b.heart = 0
          }
          lay(one, b, foot0, along, face, length, bends, 1, f0 < 0.0012 ? 3 : f0 < 0.004 ? 2 : 1)
          const h = one.positions
          for (let v = 0; v < h.length; v += 3)
            h[v + 1] = Math.max(h[v + 1] + lift, rests(ground, h[v], h[v + 2]) + 0.0003)
          count++
          const inks = dyes.get(f)!
          const dye = dyeOf(inks.old, inks.leaf, old, over, q, s)
          if (!plates) tint(one, dye, out)
          else {
            // One tone for a leaf, darker below others. The shader adds veins.
            const mean = dye(0.5, 0.45, x, z).map((v) => v * (0.73 + 0.11 * l)) as P
            const who = from.indexOf(f),
              own = Math.floor(256 * draw(q, 40))
            for (let v = 0; v < h.length / 3; v++)
              out.cuts!.push(who, 4 * Math.round((60 * Math.floor(v / 3)) / bends) + (v % 3), own)
            tint(one, () => mean, out)
          }
          // The stalk.
          if (f0 < 0.002 && draw(q, 14) < 0.7) {
            const r = 0.0007
            const foot: P = [h[0], h[1] + r, h[2]]
            const pts: P[] = [foot]
            let turn = way + 3.14159 + 0.5 * bell(q, 15)
            for (let e = 0; e < 4; e++) {
              turn += 0.25 * bell(q, 16 + e)
              const a = pts[e]
              const px = a[0] + cos(turn) * length * 0.09,
                pz = a[2] + sin(turn) * length * 0.09
              pts.push([px, Math.max(a[1] - 0.001, rests(ground, px, pz) + r), pz])
            }
            tube(
              out,
              pts,
              pts.map(() => r),
              4,
              [inks.old[0] * 0.7, inks.old[1] * 0.6, inks.old[2] * 0.6],
              q,
              1,
            )
          }
        }
      }
    ground.high.set(next)
  }
  return { sheet: out, bed: ground, count }
}
/** Colour of a fallen leaf: from its last living colour through tan to dark
 * brown, paler where the underside shows. */
function dyeOf(
  old: P,
  live: P,
  age: number,
  over: boolean,
  q: Key,
  s: Spot,
): (along: number, across: number, x: number, z: number) => P {
  const tan: P = [
    mix(0.35, 0.15, draw(q, 30)),
    mix(0.215, 0.075, draw(q, 30)),
    mix(0.135, 0.038, 0.6 * draw(q, 30) + 0.4 * draw(q, 31)),
  ]
  const rot: P = [0.075, 0.045, 0.028]
  const colour = draw(q, 32) < 0.07 ? 0.5 : 0.05
  const left = (1 - age) * rise(draw(q, 33), 0.93, 1) * 0.7
  const wet = 1 - 0.5 * rise(s.moist, 0.3, 0.85)
  const lit = (0.72 + 0.56 * draw(q, 34)) * wet
  return (t, a, x, z) => {
    const spots = noise(q, t * 5, a * 2, 3.3) + 0.6 * noise(q, t * 14, a * 6, 7.7)
    const decay = clamp(age * 0.95 + 0.35 * spots + 0.25 * Math.abs(a) * age)
    const vein =
      Math.max(0, 1 - Math.abs(a) * 7) +
      0.8 * Math.max(0, 1 - 5 * Math.abs((((t - 0.3 * Math.abs(a)) * 9) % 1) - 0.5))
    const out: P = [0, 0, 0]
    for (let k = 0; k < 3; k++) {
      let c = mix(mix(tan[k], old[k], colour), live[k] * 1.1, left)
      c *= 1 + 0.25 * vein
      if (over) c = mix(c, [0.36, 0.25, 0.165][k], 0.4)
      out[k] = mix(c, rot[k], decay * 0.85) * lit * (1 + 0.16 * spots)
    }
    return out
  }
}
function tint(
  from: Piece,
  colour: (along: number, across: number, x: number, z: number) => P,
  to: Piece,
) {
  const first = to.positions.length / 3
  const n = from.positions.length / 3
  const ts = new Float32Array(n)
  for (let i = 0; i < from.along.length; i += 2) ts[from.along[i]] = from.along[i + 1]
  for (let i = 0; i < n; i++) {
    const p = i * 3
    to.positions.push(from.positions[p], from.positions[p + 1], from.positions[p + 2])
    to.normals.push(from.normals[p], from.normals[p + 1], from.normals[p + 2])
    const c = colour(ts[i], from.part[i * 4 + 3], from.positions[p], from.positions[p + 2])
    to.tones.push(c[0], c[1], c[2])
    to.part.push(1, 1, from.part[i * 4 + 2], from.part[i * 4 + 3])
    to.along.push(first + i, ts[i])
    to.kinds.push(0)
  }
  for (const i of from.indices) to.indices.push(first + i)
}
/** A bent stick with its own bumps. */
function tube(out: Piece, points: P[], radii: number[], sides: number, tone: P, key: Key, plain = 0) {
  let a = beside(unit(add(points[1], points[0], -1)))
  const first = out.positions.length / 3
  points.forEach((p, i) => {
    const along = unit(add(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)], -1))
    a = unit(add(a, along, -dot(a, along)))
    const b = cross(along, a)
    for (let s = 0; s <= sides; s++) {
      const w = ((s % sides) * TAU) / sides
      const n: P = [
        a[0] * cos(w) + b[0] * sin(w),
        a[1] * cos(w) + b[1] * sin(w),
        a[2] * cos(w) + b[2] * sin(w),
      ]
      const bump = plain ? 1 : 1 + 0.3 * noise(key, i * 0.9, (s % sides) * 0.8, 2.2)
      const q = add(p, n, radii[i] * bump)
      out.positions.push(...q)
      out.normals.push(...n)
      const l = plain ? 1 : 0.75 + 0.55 * (0.5 + noise(key, i * 1.7, (s % sides) * 1.9, 5.5))
      out.tones.push(tone[0] * l, tone[1] * l, tone[2] * l)
      out.kinds.push(0)
      out.part.push(0, 1, 0, 0)
      if (i && s < sides) {
        const v = first + i * (sides + 1) + s
        out.indices.push(v, v - sides - 1, v + 1, v + 1, v - sides - 1, v - sides)
      }
    }
  })
  // Broken ends.
  for (const e of [0, points.length - 1]) {
    const c = out.positions.length / 3
    out.positions.push(...points[e])
    const way = unit(add(points[e], points[e ? e - 1 : 1], -1))
    out.normals.push(...way)
    out.tones.push(0.42, 0.33, 0.22)
    out.kinds.push(0)
    out.part.push(0, 1, 0, 0)
    for (let s = 0; s < sides; s++)
      out.indices.push(c, first + e * (sides + 1) + s, first + e * (sides + 1) + s + 1)
  }
}

export const snag = 0.25
/** Fallen twigs, each with its own bends, forks and broken ends. They lie on
 * the highest things below them and bridge the hollows. */
export function twigs(
  key: Key,
  land: Land,
  from: readonly Shedder[],
  low: Surface,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
  fine: (x: number, z: number) => number,
): Piece {
  const out = piece()
  const k0 = child(key, 43)
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++) {
      const k = at(k0, i, j)
      const s = land((i + 0.5) * snag, (j + 0.5) * snag)
      const n = Math.floor(s.shed * 3.6 * draw(k, 0) + draw(k, 1) * (s.shed > 0 ? 1 : 0))
      for (let m = 0; m < n; m++) {
        const q = child(k, 5 + m)
        // Many small ones, few large ones.
        const big = pow(draw(q, 0), 3.2)
        const r = 0.0007 + 0.0075 * big
        if (r * 3 < fine((i + 0.5) * snag, (j + 0.5) * snag)) continue
        const f = from[Math.floor(draw(q, 1) * from.length)]
        const bark = f ? palette(f.genome, q).bark : ([0.12, 0.09, 0.07] as P)
        const grey = draw(q, 2)
        const tone = bark.map(
          (c, e) =>
            mix(c * 1.1, [0.24, 0.21, 0.18][e], grey * 0.7) * (1 - 0.45 * rise(s.moist, 0.3, 0.8)),
        ) as P
        stick(
          q,
          (i + draw(q, 3)) * snag,
          (j + draw(q, 4)) * snag,
          TAU * draw(q, 5),
          r,
          mix(30, 95, draw(q, 6)) * r + 0.02,
          tone,
          0,
        )
      }
      function stick(
        q: Key,
        x: number,
        z: number,
        way: number,
        r: number,
        long: number,
        tone: P,
        order: number,
        y0?: number,
      ) {
        const steps = Math.max(4, Math.min(12, Math.round(long / 0.016)))
        const pts: P[] = [],
          radii: number[] = []
        let turn = way
        for (let e = 0; e <= steps; e++) {
          pts.push([x, low(x, z), z])
          radii.push(r * (1 - 0.6 * (e / steps)))
          turn += 0.16 * bell(q, 40 + e) + (draw(q, 60 + e) < 0.14 ? 0.5 * bell(q, 80 + e) : 0)
          x += (cos(turn) * long) / steps
          z += (sin(turn) * long) / steps
        }
        // A straight line over its two highest supports, then a little sag.
        let a = 0,
          b = 0
        const mid = steps / 2
        let ha = -1e9,
          hb = -1e9
        pts.forEach((p, e) => {
          if (e <= mid && p[1] > ha) {
            ha = p[1]
            a = e
          }
          if (e >= mid && p[1] > hb) {
            hb = p[1]
            b = e
          }
        })
        const slope = b > a ? clamp((hb - ha) / (b - a), -0.004, 0.004) : 0
        let over = -1e9
        pts.forEach((p, e) => (over = Math.max(over, p[1] - (ha + slope * (e - a)))))
        pts.forEach(
          (p, e) =>
            (p[1] = Math.max(
              p[1] + radii[e] * 0.6,
              mix(p[1], ha + slope * (e - a) + over, 0.72) + radii[e],
            )),
        )
        if (y0 !== undefined) pts[0][1] = y0
        tube(out, pts, radii, r > 0.002 ? 7 : 5, tone, q)
        if (order < 2 && long > 0.05)
          for (let e = 1; e < steps; e++)
            if (draw(q, 100 + e) < 0.3) {
              const side = draw(q, 120 + e) < 0.5 ? 1 : -1
              const at_ = pts[e]
              const dir = way + side * (0.6 + 0.5 * draw(q, 140 + e))
              stick(
                child(q, 300 + e),
                at_[0],
                at_[2],
                dir,
                radii[e] * 0.6,
                long * mix(0.08, 0.5, draw(q, 160 + e)) * (1 - e / steps + 0.2),
                tone,
                order + 1,
                at_[1],
              )
            }
      }
    }
  return out
}

export const crumb = 1 / 24
/** Needles, and scraps of leaf and bark: blades that lie flat. */
export function* scraps(
  key: Key,
  land: Land,
  from: readonly Shedder[],
  low: Surface,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
  fine: (x: number, z: number) => number,
): Generator<Leaf> {
  const k0 = child(key, 44)
  let needles = 0
  for (const f of from) if (f.genome.slim < 0.06) needles += f.share
  const conifers = from.filter((f) => f.genome.slim < 0.06)
  const rot: P = [0.07, 0.042, 0.027]
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++) {
      const cx = (i + 0.5) * crumb,
        cz = (j + 0.5) * crumb
      const s = land(cx, cz)
      if (s.shed <= 0.01) continue
      const k = at(k0, i, j)
      const share = clamp(0.003 / Math.max(1e-6, fine(cx, cz)), 0.02, 1)
      const drift = clamp(0.6 + 1.2 * fractal(child(key, 45), cx / 0.35, 0, cz / 0.35, 3))
      const bits = s.shed * 24 * drift + needles * s.shed * 26 * drift
      const n = Math.floor(bits + draw(k, 0))
      for (let m = 0; m < n; m++) {
        const q = child(k, 1 + m)
        const rank = draw(q, 0)
        if (rank >= share) continue
        const x = (i + draw(q, 1)) * crumb,
          z = (j + draw(q, 2)) * crumb
        const needle = conifers.length > 0 && draw(q, 3) * (24 + needles * 26) < needles * 26
        const age = draw(q, 4)
        const lit = 0.7 + 0.6 * draw(q, 5)
        const swell = Math.min(6, 1 / share)
        const long = needle
          ? conifers[Math.floor(draw(q, 6) * conifers.length)].genome.leaf_m * mix(0.5, 1.2, draw(q, 7))
          : mix(0.002, 0.013, pow(draw(q, 7), 2))
        const dye: P = needle
          ? [0.29, 0.135, 0.05]
          : [mix(0.33, 0.19, draw(q, 8)), mix(0.21, 0.1, draw(q, 8)), mix(0.12, 0.05, draw(q, 9))]
        yield {
          x,
          y: low(x, z) + 0.0005 + 0.0015 * draw(q, 10),
          z,
          way: TAU * draw(q, 11),
          lean: 1.5 + 0.12 * bell(q, 12),
          bend: 0.25 * bell(q, 13),
          veer: needle ? 0.3 * bell(q, 14) : 0,
          snap: 1,
          drop: 0,
          twist: 0.5 * bell(q, 15),
          length: long,
          width: (needle ? 0.0011 : long * mix(0.25, 1.1, draw(q, 16))) * swell,
          fold: 0.4 * draw(q, 17),
          kind: needle ? 0 : 2,
          fresh: rot,
          old: [
            mix(dye[0], rot[0], age) * lit,
            mix(dye[1], rot[1], age) * lit,
            mix(dye[2], rot[2], age) * lit,
          ],
          age: 1,
          rank,
          own: draw(q, 18),
        }
      }
    }
}
export type { Tone }

/** The surface underfoot: soil and stones, and the moss that covers them. */
export function footing(
  key: Key,
  s: Spot,
  mossy: (stony: number) => number,
  x: number,
  z: number,
  fine: number,
  humus: number,
) {
  const e = earth(key, s, x, z, fine, humus)
  const moss = mossy(e.stony)
  const over = rise(moss, 0.0005, 0.005)
  return {
    ...e,
    moss,
    height: e.height * (1 - 0.75 * over) + moss,
    tone: e.tone.map((v, k) => mix(v, [0.022, 0.026, 0.01][k], over)) as P,
  }
}

/** Share of the ground that is broken into crumbs. */
function loose(key: Key, s: Spot, x: number, z: number, humus: number) {
  return clamp(
    0.35 +
      0.75 * fractal(child(child(key, 31), 1), x / 0.7, 0, z / 0.7, 3) +
      0.35 * humus +
      0.4 * s.fresh -
      0.5 * s.worn,
  )
}
// A ball of eight faces, split until it is smooth enough.
const balls: { at: P[]; faces: number[] }[] = []
function ball(level: number) {
  while (balls.length <= level) {
    if (!balls.length) {
      balls.push({
        at: [
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
          [0, -1, 0],
          [0, 0, 1],
          [0, 0, -1],
        ],
        faces: [2, 4, 0, 2, 0, 5, 2, 5, 1, 2, 1, 4, 3, 0, 4, 3, 5, 0, 3, 1, 5, 3, 4, 1],
      })
      continue
    }
    const last = balls[balls.length - 1],
      points = last.at.slice(),
      faces: number[] = [],
      middle = new Map<number, number>()
    const half = (a: number, b: number) => {
      const id = Math.min(a, b) * 65536 + Math.max(a, b)
      let v = middle.get(id)
      if (v === undefined) {
        v = points.push(unit(add(points[a], points[b]))) - 1
        middle.set(id, v)
      }
      return v
    }
    for (let f = 0; f < last.faces.length; f += 3) {
      const [a, b, c] = [last.faces[f], last.faces[f + 1], last.faces[f + 2]]
      const x = half(a, b),
        y = half(b, c),
        z = half(c, a)
      faces.push(a, x, z, x, b, y, z, y, c, x, y, z)
    }
    balls.push({ at: points, faces })
  }
  return balls[level]
}
export const clump = 1 / 12
/** Clods and small stones, 3 mm to 6 cm: few large ones, many small ones.
 * Clods are lumps of crumbs that broke along flat faces and wore round. */
export function clods(
  key: Key,
  land: Land,
  low: Surface,
  i0: number,
  j0: number,
  i1: number,
  j1: number,
  fine: (x: number, z: number) => number,
  humus = 0,
  /** How much of the soil a living carpet hides at a place, 0 to 1. */
  hidden: (s: Spot, x: number, z: number) => number = () => 0,
): Piece {
  const out = piece()
  const k0 = child(key, 46)
  for (let j = j0; j < j1; j++)
    for (let i = i0; i < i1; i++) {
      const cx = (i + 0.5) * clump,
        cz = (j + 0.5) * clump
      const s = land(cx, cz)
      const k = at(k0, i, j)
      const f = fine(cx, cz)
      const broken = loose(key, s, cx, cz, humus)
      // Lumps are soil, so bare rock has none, and roots and moss hold them fast.
      const earthy = rise(s.soil, 0.02, 0.25) * (1 - rise(s.stone, 0.35, 0.8)),
        open = 1 - 0.95 * hidden(s, cx, cz)
      const lumps =
          170 *
          broken *
          broken *
          (1 - 0.97 * s.sand) *
          (1 - 0.6 * rise(s.shed, 0.2, 0.8)) *
          earthy *
          open,
        stones = 30 * s.stone * open * (0.1 + 0.9 * earthy)
      // Rain and frost take large lumps apart, unless feet and wheels make new ones.
      const holds = mix(0.006, 0.03, Math.max(s.worn, s.fresh))
      const n = Math.floor(lumps + stones + draw(k, 0))
      for (let m = 0; m < n; m++) {
        const q = child(k, 1 + m)
        const isStone = draw(q, 0) * (lumps + stones) < stones
        // Numbers fall with the 2.4th power of size, as broken things do.
        const r = 0.002 * pow(1 - 0.9995 * draw(q, 1), -1 / 2.4)
        if (r < f * 0.8 || r > 0.045) continue
        if (!isStone && draw(q, 60) > exp(-r / holds)) continue
        const x = (i + draw(q, 2)) * clump,
          z = (j + draw(q, 3)) * clump
        const { at: points, faces } = ball(r > f * 16 ? 4 : r > f * 8 ? 3 : r > f * 3 ? 2 : 1)
        const long: P = [
          mix(0.8, 1.25, draw(q, 4)),
          mix(0.55, 0.95, draw(q, 5)),
          mix(0.75, 1.1, draw(q, 6)),
        ]
        const way = TAU * draw(q, 7),
          c = cos(way),
          d = sin(way)
        const cuts: { n: P; d: number }[] = []
        for (let e = 0; e < 9; e++)
          cuts.push({
            n: unit([bell(q, 20 + e * 3), bell(q, 21 + e * 3), bell(q, 22 + e * 3)]),
            d: mix(isStone ? 0.55 + 0.25 * s.sand : 0.5, 1, draw(q, 50 + e)),
          })
        const lit =
          (isStone ? mix(0.6, 1.5, draw(q, 8)) : mix(0.82, 1.18, draw(q, 8))) *
          mix(1.1, 0.55, clamp(s.moist * 1.1 - 6 * r)) *
          (isStone ? 1 : mix(1, 0.38, humus))
        const cast = 0.09 * bell(q, 9) * (isStone ? 1 : 0.5)
        const sunk = low(x, z) + r * long[1] * mix(0.05, 0.6, draw(q, 10))
        const first = out.positions.length / 3
        for (const p of points) {
          let l = 1
          for (const cut of cuts) {
            const e = dot(p, cut.n)
            if (e > cut.d) l = Math.min(l, cut.d / e)
          }
          const bump = noise(q, p[0] * 1.6, p[1] * 1.6, p[2] * 1.6),
            grain = r > f * 4 ? fractal(q, p[0] * 4.5 + 7, p[1] * 4.5, p[2] * 4.5, 3, 0.62) : 0
          l *= isStone ? 1 + 0.1 * bump : 1 + 0.3 * bump + mix(0.5, 0.26, rise(r, 0.004, 0.02)) * grain
          const a = p[0] * long[0] * l * r,
            b = p[2] * long[2] * l * r
          out.positions.push(x + c * a - d * b, sunk + p[1] * long[1] * l * r, z + d * a + c * b)
          const shade = lit * (1 + (isStone ? 0.2 : 0.7) * grain)
          for (let e = 0; e < 3; e++)
            out.tones.push(
              s.tone[e] *
                shade *
                (1 + (1 - e) * cast) *
                (isStone ? [0.95, 1, 1.03][e] : [1.04, 0.98, 0.9][e]),
            )
          out.kinds.push(0)
          out.part.push(0, 1, 0, 0)
        }
        const from = out.indices.length
        for (const v of faces) out.indices.push(first + v)
        // Few triangles are the broken faces themselves, many are a worn surface.
        if (r > f * 8) smoothNormals(out, first, from)
        else facets(out, from)
      }
    }
  return out
}
/** Gives every triangle from index `from` on corners of its own, so that it is flat. */
function facets(out: Piece, from: number) {
  const first = Math.min(...out.indices.slice(from)),
    corners = out.indices.splice(from)
  const take = (list: number[], wide: number) => {
    const had = list.splice(first * wide)
    for (const v of corners) for (let e = 0; e < wide; e++) list.push(had[(v - first) * wide + e])
  }
  take(out.positions, 3)
  take(out.tones, 3)
  take(out.kinds, 1)
  take(out.part, 4)
  corners.forEach((_, i) => out.indices.push(first + i))
  const p = out.positions
  for (let v = first; v < first + corners.length; v += 3) {
    const [a, b, c] = [v * 3, v * 3 + 3, v * 3 + 6]
    const n = unit(
      cross(
        [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]],
        [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]],
      ),
    )
    out.normals.push(...n, ...n, ...n)
  }
}
function smoothNormals(out: Piece, first: number, from: number) {
  const p = out.positions,
    n = new Float64Array(p.length - first * 3)
  for (let f = from; f < out.indices.length; f += 3) {
    const a = out.indices[f] * 3,
      b = out.indices[f + 1] * 3,
      c = out.indices[f + 2] * 3
    const m = cross(
      [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]],
      [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]],
    )
    for (const v of [a, b, c]) for (let e = 0; e < 3; e++) n[v - first * 3 + e] += m[e]
  }
  for (let v = 0; v < n.length; v += 3) out.normals.push(...unit([n[v], n[v + 1], n[v + 2]]))
}

/** Mean colour of the ground with its litter, where single leaves are too
 * small to see. */
export function carpet(
  key: Key,
  s: Spot,
  from: readonly Shedder[],
  soil: Tone,
  x: number,
  z: number,
): P {
  const out: P = [soil[0], soil[1], soil[2]]
  if (s.shed <= 0 || !from.length) return out
  const drift =
    clamp(0.45 + 1.5 * fractal(child(key, 42), x / 0.6, 0.1, z / 0.6, 3)) *
    (1 - 0.7 * s.worn) *
    (1 - rise(s.slope, 0.6, 1.4))
  let area = 0,
    fallen = 0
  for (const f of from) {
    fallen += f.share
    if (f.genome.slim >= 0.06)
      area += f.share * f.genome.leaf_m * f.genome.leaf_m * 0.86 * f.genome.slim * 1.35
  }
  const leaves =
    1 -
    pow(
      2,
      (-1.4427 * layers * s.shed * 3 * mix(0.12, 1.2, drift) * area) /
        (patch * patch) /
        Math.max(1e-6, fallen),
    )
  const scraps = 1 - pow(2, -0.6 * s.shed)
  const wet = 1 - 0.5 * rise(s.moist, 0.3, 0.85)
  for (let k = 0; k < 3; k++)
    out[k] = mix(mix(out[k], [0.15, 0.09, 0.05][k], scraps), [0.215, 0.132, 0.081][k] * wet, leaves)
  return out
}
