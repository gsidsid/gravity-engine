import { add, beside, child, clamp, cos, cross, dot, mix, pow, sin, size, smooth, turn, unit, type Key, type P } from './exact.ts'
import { bell, draw, noise } from './swift.ts'
import type { Genome } from './genome.ts'
import { blade, lay, type Mesh } from './leaf.ts'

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
export type Axis = { order: number; key: Key; points: P[]; radii: number[]; vigour: number; along: P }
export type Leaf = { at: P; along: P; face: P; length: number; key: Key; age: number; sun: number; kind: 'leaf' | 'petal' | 'spine' }
export type Plant = { axes: Axis[]; leaves: Leaf[]; height: number; radius: number; genome: Genome }

/** `orders`: how far growth is followed. `keep`: share of leaves grown, each
 * then larger by the root of what is left out, so the crown keeps its cover. */
export function grow(g: Genome, key: Key, at: Setting, height: number, orders = 9, keep = 1): Plant {
  const out: Plant = { axes: [], leaves: [], height, radius: 0, genome: g }
  const levels = Math.min(orders, Math.floor(g.orders + 0.5))
  const pull = at.gravity / 9.81
  const windy = size(at.wind)
  const larger = Math.min(3.4, Math.sqrt(1 / keep))

  const small = Math.min(1.25, pow(height / g.height_m, 0.3))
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
      l *= 1 - 0.75 * smooth((n.radius * 1.25 - d) / n.radius) * smooth((n.height - p[1]) / (0.35 * n.height))
    }
    return l
  }
  function axis(order: number, k: Key, base: P, along: P, length: number, radius: number, vigour: number, plane: P) {
    const steps = order === 0 ? Math.max(2, Math.round(g.units)) : Math.max(2, Math.min(9, Math.round(2 + (length / (height * g.reach)) * 7)))
    const points: P[] = [base],
      radii = [radius]
    let d = along,
      p = base
    const s = length / steps
    const light = order ? lit(add(base, along, length * 0.7)) : 1
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      const w = order === 0 ? g.kink * 0.55 : g.kink
      let next: P = [
        d[0] + w * noise(k, i * 0.83, 0.2, 0.7) * 1.3,
        d[1] + w * noise(k, i * 0.83, 5.2, 0.7) * 1.1,
        d[2] + w * noise(k, i * 0.83, 9.2, 0.7) * 1.3,
      ]
      const rate = order === 0 ? 1 / Math.sqrt(steps) : 3 / steps
      next = add(next, [0, 1, 0], g.up * 0.42 * rate * (order ? 1 : 1.6))
      next = add(next, at.toLight, g.seek * 0.33 * rate * (order ? 1 : 0.35))
      // Weight bends long thin branches, more under strong gravity.
      const lever = order ? (length / Math.max(1e-4, radius)) * 0.0062 : (height / Math.max(1e-4, radius)) * 0.0009
      next = add(next, [0, -1, 0], Math.min(1.1, g.weep * pull * lever * t * rate * (1.35 - g.wood) * 1.4) * (order ? 1 : 0.4))
      next = add(next, at.wind, 0.05 * rate * (1.2 - 0.6 * g.wood))
      d = unit(next)
      p = add(p, d, s)
      points.push(p)
      radii.push(radius * pow(1 - (i + 1) / (steps + 0.25), g.swell > 0.5 ? 0.18 : g.taper))
      out.radius = Math.max(out.radius, Math.sqrt(p[0] * p[0] + p[2] * p[2]))
    }
    out.axes.push({ order, key: k, points, radii, vigour, along })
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
      const nodes = order === 0 ? steps : Math.max(2, Math.round(4.6 * g.crowd * (0.5 + 0.6 * light) * Math.min(1, 0.45 + (length / (height * g.reach)) * 0.9)))
      let spin = draw(k, 900) * 6.283185
      for (let i = 0; i < nodes; i++) {
        const kn = child(k, 1000 + i)
        const from = order === 0 ? g.bare * (0.9 + 0.2 * draw(kn, 0)) : 0.14
        const t = from + (0.99 - from) * ((i + 0.25 + 0.6 * draw(kn, 1)) / nodes)
        const here = on(t)
        const base = order === 0 ? g.whorl : g.flat > 0.5 ? 1.5 : 1.15
        const many = Math.floor(base + draw(kn, 2))
        spin += g.spiral * (order ? 1 : 1) + 0.18 * bell(kn, 3)
        for (let j = 0; j < many; j++) {
          const kb = child(kn, 10 + j)
          // Old low branches in the dark die and drop.
          const shape = order === 0 ? crownShape(g, t) : pow(1 - 0.82 * t, 0.85)
          let long = (order === 0 ? height * g.reach : length * g.ratio) * shape * (1 + 0.16 * bell(kb, 1)) * vigour
          const round = spin + ((j + 0.14 * bell(kb, 2)) * 6.283185) / Math.max(1, many)
          let e: P
          const angle = clamp(g.fork - g.close * t + 0.11 * bell(kb, 3), 0.08, 2.2) * (order ? 0.8 : 1)
          if (order && draw(kb, 4) < g.flat) e = turn(plane, here.d, (i + j) % 2 ? 1.5708 + 0.25 * bell(kb, 5) : -1.5708 + 0.25 * bell(kb, 5))
          else e = turn(here.e, here.d, round)
          const way = unit(add([here.d[0] * cos(angle), here.d[1] * cos(angle), here.d[2] * cos(angle)], e, sin(angle)))
          const l = lit(add(here.p, way, long * 0.6))
          const lee = windy > 0 ? 1 + 0.045 * dot(way, at.wind) : 1
          long *= mix(0.35, 1.08, smooth(l * 1.25)) * clamp(lee, 0.3, 1.4)
          if (order === 0 && t < 0.5 && draw(kb, 6) < (0.55 - l) * 1.6) continue
          if (draw(kb, 7) < 0.045) long *= 0.35 // broken
          if (long < height * 0.004) continue
          const r = Math.min(here.r * 0.72, radius * 0.62 * pow(long / length, 0.95) + height * 0.00035)
          axis(order + 1, kb, add(here.p, way, here.r * 0.4), way, long, r, mix(1, 0.92, order), unit(cross(way, here.d)))
        }
      }
    }
    // Leaves sit on the last two orders, denser towards the light.
    const last = order >= Math.min(levels, Math.floor(g.orders + 0.5) - (g.orders > 1.5 ? 1 : 0))
    if (last && g.leaves > 0) {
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
          const t = clamp((i + (j + draw(kl, 1)) / Math.max(1, many)) / spots, 0.03, 1)
          if (order === 0 && t < g.bare * 0.6) continue
          const here = on(t)
          const age = clamp(1.1 * (1 - t) * draw(kl, 2) + 0.35 * draw(kl, 3) - 0.35 + 0.5 * (1 - at.vigour))
          const e = turn(here.e, here.d, spin + 0.3 * bell(kl, 4))
          const tufts = Math.max(1, Math.round(g.tuft * (0.8 + 0.4 * draw(kl, 5)) * (keep < 1 ? Math.sqrt(keep) : 1)))
          const ripe = mix(0.8, 1.05, 1 - age),
            set = 0.72 + 0.4 * sin(Math.min(1, 0.2 + t) * 2.6),
            open = g.lean * (1.15 - 0.35 * t)
          const [dx, dy, dz] = here.d
          // This runs once for every leaf of a plant, up to half a million
          // times, so it is written out in plain numbers.
          for (let q = 0; q < tufts; q++) {
            const kq = child(kl, 70 + q)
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
            const a = clamp(open + 0.16 * bell(kq, 2), 0.05, 2.4),
              ca = cos(a),
              sa = sin(a)
            let x = dx * ca + ex * sa,
              y = dy * ca + ey * sa,
              z = dz * ca + ez * sa
            let l = Math.sqrt(x * x + y * y + z * z) || 1
            x = x / l + toX
            y = y / l + toY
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
            const long = g.leaf_m * (1 + 0.17 * bell(kq, 4)) * ripe * set * larger * small
            out.leaves.push({ at: here.p, along: [x, y, z], face, length: long, key: kq, age, sun: light, kind: 'leaf' })
          }
        }
      }
    }
    const blooms = g.bloom * (order === levels || g.spike > 0.5 ? 1 : 0.2) * smooth(light * 1.6 - 0.3)
    if (blooms > 0.03 && draw(k, 902) < blooms * (g.stems > 12 ? 0.45 : 1)) flower(k, on, g.spike > 0.5 ? Math.round(3 + 9 * g.spike) : 1)
  }
  function flower(k: Key, on: (t: number) => { p: P; d: P }, many: number) {
    for (let i = 0; i < many; i++) {
      const kf = child(k, 3000 + i)
      const here = on(many === 1 ? 1 : 1 - (0.34 * i) / many)
      const out_ = many === 1 ? here.d : unit(add(here.d, turn(beside(here.d), here.d, i * 2.4), 1.1))
      const c = add(here.p, out_, many === 1 ? 0 : g.petal_m * 0.5)
      const n = Math.max(3, Math.round(g.petals + 0.25 * bell(kf, 0)))
      const open = 1.15 + 0.2 * bell(kf, 1)
      for (let q = 0; q < n; q++) {
        const kq = child(kf, q)
        const e = turn(beside(out_), out_, ((q + 0.1 * bell(kq, 0)) * 6.283185) / n)
        const way = unit(add([out_[0] * cos(open), out_[1] * cos(open), out_[2] * cos(open)], e, sin(open)))
        out.leaves.push({ at: c, along: way, face: unit(cross(way, cross(out_, way))), length: g.petal_m * (1 + 0.1 * bell(kq, 2)), key: kq, age: draw(kf, 5), sun: 1, kind: 'petal' })
      }
    }
  }
  const stems = Math.max(1, Math.round(g.stems * (0.75 + 0.5 * draw(key, 1)) * (keep < 1 && g.stems > 6 ? Math.max(0.2, keep) : 1)))
  for (let i = 0; i < stems; i++) {
    const k = child(key, 10 + i)
    const a = i * 2.399963 + 0.5 * bell(k, 0)
    const far = stems > 1 ? Math.sqrt((i + 0.4) / stems) : 0
    const lean = g.splay * far * (1 + 0.2 * bell(k, 1)) + 0.035 * bell(k, 2)
    const way = unit([cos(a) * sin(lean), cos(lean), sin(a) * sin(lean)])
    const foot: P = [cos(a) * far * height * 0.08 * Math.min(1, stems / 6), 0, sin(a) * far * height * 0.08 * Math.min(1, stems / 6)]
    const long = height * (stems > 1 ? mix(1.05, 0.62, far) * (1 + 0.13 * bell(k, 3)) : 1)
    axis(0, k, foot, way, long, long * g.stout * mix(0.9, 1.25, at.age), 1, beside(way))
  }
  return out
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
export type Detail = { sides: number; rows: number; wide: number; bark: boolean; twigs?: boolean }
export const near: Detail = { sides: 9, rows: 14, wide: 2, bark: true }
/** Surface of a plant, for the offline pictures, ray tracing and tests. */
export function skin(p: Plant, d: Detail): Mesh {
  const out: Mesh = { positions: [], normals: [], indices: [], part: [], along: d.rows > 5 ? [] : undefined }
  const g = p.genome
  const top = p.axes.reduce((m, x) => Math.max(m, x.order), 0)
  const needles = !!d.twigs && g.slim < 0.06 && g.tuft > 1 && g.orders >= 1.5
  for (const x of p.axes) {
    if (needles && x.order > 0 && x.order >= top - 1) {
      const long = size(add(x.points[x.points.length - 1], x.points[0], -1)) + g.leaf_m
      const half = g.leaf_m * 1.25 * sin(Math.min(1.5, g.lean)) + (x.order < top ? 0 : 0.01)
      const age = clamp(0.45 * draw(x.key, 40) - 0.2)
      for (const roll of [0.5 * bell(x.key, 41), 1.5708 + 0.5 * bell(x.key, 42)]) {
        const way = unit(add(x.points[x.points.length - 1], x.points[0], -1))
        const face = turn(unit(cross(way, cross([0, 1, 0], way))), way, roll)
        const b = blade({ ...g, slim: half / long, widest: 0.4, tip: 0.5, heart: 0, lobes: 0, teeth: 0, bite: 0, fold: 0.1, curl: 0.12, ripple: 0.3 }, child(x.key, 43 + Math.round(roll)), age, x.vigour)
        lay(out, b, x.points[0], way, face, long, 3, 0.75 + 0.45 * draw(x.key, 44) * (x.order === top ? 1 : 0.8), 1)
      }
      if (x.order === top) continue
    }
    const thick = x.radii[0] / p.height
    const ribs = g.swell > 0.5 ? Math.round(g.ribs) : 0
    const sides = ribs ? ribs * 4 : Math.max(3, Math.round(d.sides * Math.min(1.6, x.order === 0 ? 1.3 : 0.35 + thick * 90)))
    let before = -1
    let a = beside(unit(add(x.points[1], x.points[0], -1)))
    x.points.forEach((c, i) => {
      const along = unit(add(x.points[Math.min(x.points.length - 1, i + 1)], x.points[Math.max(0, i - 1)], -1))
      a = unit(add(a, along, -dot(a, along)))
      const b = cross(along, a)
      const first = out.positions.length / 3
      const flare = x.order === 0 && !ribs ? 1 + 0.7 * smooth(1 - (i / x.points.length) * 9) : 1
      for (let k = 0; k <= sides; k++) {
        const t = ((k % sides) * 6.283185307179586) / sides
        const e: P = [a[0] * cos(t) + b[0] * sin(t), a[1] * cos(t) + b[1] * sin(t), a[2] * cos(t) + b[2] * sin(t)]
        const rib = ribs ? 1 + 0.13 * cos(t * ribs) : 1 + (d.bark ? 0.16 * noise(x.key, e[0] * 2.2, i * 0.7, e[2] * 2.2) * flare : 0)
        const r = x.radii[i] * flare * rib
        out.positions.push(c[0] + e[0] * r, c[1] + e[1] * r, c[2] + e[2] * r)
        const s = ribs ? 0.13 * ribs * sin(t * ribs) : 0,
          q = cross(along, e),
          n = unit(add(e, q, s * 0.8))
        out.normals.push(...n)
        out.part.push(ribs ? 2 : 0, 0.75 + 0.25 * rib, 0, 0)
      }
      if (before >= 0)
        for (let k = 0; k < sides; k++)
          out.indices.push(before + k, first + k, before + k + 1, before + k + 1, first + k, first + k + 1)
      before = first
    })
    if (ribs && g.spines > 0.2) spines(out, x, ribs, a, g)
  }
  for (const l of p.leaves) {
    if (needles && l.kind === 'leaf') continue
    const tone = 0.8 + 0.4 * draw(l.key, 40)
    if (l.kind === 'petal') {
      const b = blade({ ...g, slim: 0.34, widest: 0.62, tip: 0.6, heart: 0, lobes: 0, cut: 0, teeth: 0, bite: 0, fold: 0.1, curl: -0.3, ripple: 0.12 }, l.key, l.age * 0.4, 1)
      const from = out.part.length
      lay(out, b, l.at, l.along, l.face, l.length, Math.max(3, d.rows >> 1), tone, 1)
      for (let i = from; i < out.part.length; i += 4) out.part[i] = 3
      continue
    }
    if (g.leaflets >= 2) divided(out, g, l, d, tone)
    else {
      const simple = g.slim < 0.06
      const stem = simple ? 0 : l.length * 0.16
      if (stem && d.rows > 5) stalk(out, [l.at, add(l.at, l.along, stem)], l.length * 0.011, tone, l.age)
      if (stem) l.at = add(l.at, l.along, stem * 0.97)
      lay(out, blade(g, l.key, l.age, l.sun), l.at, l.along, l.face, l.length, simple ? Math.max(2, Math.round(d.rows * Math.min(1, 0.2 + l.length * 1.6))) : d.rows, tone, simple ? 1 : d.wide)
    }
  }
  return out
}
// A divided leaf: each leaflet is a leaf again, with its own address.
function divided(out: Mesh, g: Genome, l: Leaf, d: Detail, tone: number) {
  const n = Math.round(g.leaflets + 0.6 * bell(l.key, 50))
  const side = cross(l.along, l.face)
  const fan = g.fan > 0.5
  let p = l.at,
    along = l.along,
    face = l.face
  const steps = Math.max(1, Math.floor(n / 2))
  const rib: P[] = [p]
  const curl = g.curl + 0.18 * bell(l.key, 51)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    if (!fan && i) {
      const w = (-curl * 1.5) / steps
      along = unit(turn(along, side, -w))
      face = unit(cross(side, along))
      p = add(p, along, (l.length * 0.96) / steps)
      rib.push(p)
    }
    for (const s of i === steps ? [0] : [-1, 1]) {
      const k = child(l.key, 60 + i * 2 + (s > 0 ? 1 : 0))
      if (draw(k, 0) < 0.03 + 0.1 * l.age) continue
      const angle = fan ? (s * (steps - i) * 2.6) / n : s * (1.25 - 0.45 * t + 0.07 * bell(k, 1))
      const way = unit(add([along[0] * cos(angle), along[1] * cos(angle), along[2] * cos(angle)], side, sin(angle)))
      const shape = fan ? 1 - 0.3 * Math.abs(angle) : (t < 0.3 ? 0.55 + 1.5 * t : pow(1.02 - t, 0.75) * 1.28)
      const long = l.length * (fan ? 0.9 : 0.36) * shape * (1 + 0.09 * bell(k, 2)) * (s === 0 && !fan ? 0.9 : 1)
      if (long < l.length * 0.02) continue
      lay(out, { ...blade(g, k, l.age, l.sun), curl: 0.3 + 0.2 * bell(k, 3) }, p, way, face, long, Math.max(4, d.rows), tone * (0.93 + 0.14 * draw(k, 4)), 1)
    }
  }
  stalk(out, rib, l.length * 0.008, tone, l.age)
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
function spines(out: Mesh, x: Axis, ribs: number, a: P, g: Genome) {
  for (let i = 1; i < x.points.length; i++)
    for (let r = 0; r < ribs; r++)
      for (let q = 0; q < 2; q++) {
        const k = child(child(x.key, 4000 + i * 2 + q), r)
        const c = add(x.points[i - 1], add(x.points[i], x.points[i - 1], -1), (q + 0.25 + 0.4 * draw(k, 0)) / 2)
        const along = unit(add(x.points[i], x.points[i - 1], -1))
        const e = turn(unit(add(a, along, -dot(a, along))), along, -(r * 6.283185) / ribs)
        const w = add(c, e, x.radii[i] * 1.11)
        const many = 2 + Math.floor(5 * g.spines * draw(k, 1))
        for (let s = 0; s < many; s++) {
          const ks = child(k, s)
          const way = unit(add(add(e, along, 0.7 * bell(ks, 0)), cross(along, e), 0.7 * bell(ks, 1)))
          const u = beside(way),
            l = x.radii[0] * (0.16 + 0.22 * draw(ks, 2)),
            f = out.positions.length / 3
          for (const [m, v] of [[-0.012, 0], [0.012, 0], [0, 1]]) {
            for (let z = 0; z < 3; z++) out.positions.push(w[z] + u[z] * m * l * 2 + way[z] * v * l)
            out.normals.push(...cross(u, way))
            out.part.push(4, 1, 0, 0)
          }
          out.indices.push(f, f + 1, f + 2)
        }
      }
}

/** Linear colours of leaf, old leaf, bark and petal, from the genes. */
export function palette(g: Genome, key: Key) {
  const v = 1 + 0.09 * bell(key, 80)
  const light = mix(1.25, 0.42, g.dark) * v
  const leaf = [mix(0.17, 0.045, g.green), mix(0.2, 0.15, g.green), mix(0.035, 0.075, g.green)].map((c) => mix(c * light, 0.33, g.hairy * 0.55)) as P
  const old = [mix(0.42, 0.33, g.turned), mix(0.3, 0.12, g.turned), 0.045] as P
  const bark = [mix(0.16, 0.13, g.bark), mix(0.12, 0.075, g.bark), mix(0.09, 0.045, g.bark)].map((c) => c * mix(0.6, 2.6, g.pale * g.pale)) as P
  // Around the wheel, without the greens.
  const h = (g.hue + 0.02 * bell(key, 81)) * 5
  const wheel: P[] = [[0.75, 0.6, 0.3], [0.85, 0.52, 0.03], [0.72, 0.12, 0.05], [0.22, 0.12, 0.6], [0.55, 0.12, 0.42], [0.85, 0.82, 0.78]]
  const i = Math.min(4, Math.floor(Math.max(0, h)))
  const petal = wheel[i].map((c, q) => mix(c, wheel[i + 1][q], smooth(h - i))) as P
  return { leaf, old, bark, petal }
}
