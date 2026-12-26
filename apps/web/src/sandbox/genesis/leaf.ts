import { child, clamp, cos, exp, pow, sin, smooth, type Key, type P } from './exact.ts'
import { bell, draw, noise } from './swift.ts'
import type { Genome } from './genome.ts'

// The outline of a leaf as a formula. The same few numbers drive the shader,
// so a leaf needs no picture: 16 bytes of genes and an address are enough for
// its outline, veins, damage and colour, and no two leaves are the same.

export type Blade = {
  key: Key
  slim: number
  widest: number
  tip: number
  heart: number
  lobes: number
  cut: number
  teeth: number
  bite: number
  fold: number
  curl: number
  ripple: number
  /** 0 fresh to 1 dying. */
  age: number
  /** Share eaten or torn. */
  worn: number
  shield: number
  parallel: number
  thick: number
  roll: number
  split: number
  /** Set where a shader cuts the outline: half width of the uncut plate. */
  plate?: number
}
/** Length of a leaflet in the middle of a frond, per length of the frond. One
 * whole leaflet beside the next leaves a little light between them. Those that
 * are cut again are small fronds and reach further. */
export const leafletOf = (g: Genome) =>
  g.again > 1.5 ? 0.36 : Math.min(0.36, 0.8 / (g.slim * Math.max(3, g.leaflets)))
/** Outline of a leaf in four numbers, for shaders: half width per length, lobes
 * on each side, how deep they are cut, and where it is widest. The leaflets of
 * a divided leaf are its lobes, cut down to the midrib. */
export const outline = (g: Genome): [number, number, number, number] =>
  g.leaflets > 2 ? [0.89 * leafletOf(g), g.leaflets / 2, 0.93, 0.5] : [g.slim, g.lobes, g.cut, g.widest]
/** Where a simple leaf is widest, and how it narrows to its tip. */
export const edgeOf = (g: Genome): [number, number] => [g.widest, 0.5 * g.tip + 0.12 * g.tip * g.tip]
/** How far leaves wither in a dry season, 0 to 1. Flesh holds its own water,
 * plants of dry country lose little, and wood brings some leaves through. */
export const wilts = (g: Genome) =>
  g.thick > 0.25 || g.swell > 0.3
    ? 0
    : smooth((g.wet - 0.08) / 0.32) * (1 - 0.6 * smooth((g.wood - 0.35) / 0.35))
export function blade(g: Genome, key: Key, age: number, sun: number): Blade {
  const v = (n: number, w: number) => 1 + w * bell(key, n)
  return {
    key,
    // Leaves in the shade grow wider and thinner, in the sun small and thick.
    slim: g.slim * v(1, 0.11) * (1.12 - 0.24 * sun),
    widest: clamp(g.widest + 0.035 * bell(key, 2), 0.1, 0.88),
    tip: g.tip * v(3, 0.12),
    heart: clamp(g.heart + 0.07 * bell(key, 4)),
    lobes: Math.max(0, g.lobes + 0.45 * bell(key, 5)),
    cut: clamp(g.cut + 0.07 * bell(key, 6), 0, 0.95),
    teeth: g.teeth * v(7, 0.1),
    bite: g.bite * v(8, 0.2),
    fold: g.fold + 0.12 * bell(key, 9),
    curl: g.curl + 0.17 * bell(key, 10) + 0.5 * age,
    ripple: g.ripple * v(11, 0.4) + 0.05 * age,
    age,
    worn: smooth(age * 0.8 + draw(key, 12) - 0.72) * draw(key, 13),
    shield: g.shield,
    parallel: g.parallel,
    thick: g.thick < 0.03 ? 0 : g.thick * v(19, 0.1),
    roll: g.roll < 0.12 ? 0 : clamp(g.roll + 0.03 * bell(key, 20), 0, 0.97),
    split: g.split < 0.12 ? 0 : clamp(g.split * v(21, 0.25) + 0.25 * age),
  }
}
/** Half width at a share `t` of the length, on side -1 or 1, per length. */
export function edge(b: Blade, t: number, side: number) {
  if (t <= 0 || t >= 1) return 0
  if (b.plate) return b.plate
  const m = b.widest
  // Two arcs that meet at the widest point; `tip` draws the upper one out.
  const low = t / m,
    high = (1 - t) / (1 - m)
  let w =
    t < m
      ? pow(1 - (1 - low) * (1 - low), 0.5 + 0.35 * (1 - b.heart))
      : pow(1 - (1 - high) * (1 - high), 0.5 * b.tip + 0.12 * b.tip * b.tip)
  // Both halves grow on their own.
  const lop = side * 0.05 * bell(b.key, 14) + 0.07 * noise(b.key, t * 3.1, side * 3.3, 0.4)
  w *= 1 + lop + b.ripple * 0.6 * noise(b.key, t * 7.3, side * 5.1, 1.4)
  if (b.lobes >= 1 && b.cut > 0.02) {
    const phase =
      t * b.lobes +
      0.14 * noise(b.key, t * b.lobes * 0.8, side * 2.7, 6.1) +
      side * 0.06 * bell(b.key, 15)
    const wave = 0.5 + 0.5 * cos(6.283185307179586 * (phase - 0.5))
    const deep = b.cut * (0.82 + 0.36 * noise(b.key, Math.floor(phase) * 1.7, side, 8.8))
    w *= 1 - deep * pow(wave, 1.6) * smooth(t * 5) * smooth((1 - t) * 5)
  }
  if (b.teeth >= 1 && b.bite > 0.001) {
    const s =
      t * b.teeth * (1 + 0.12 * noise(b.key, t * 4, side, 11.3)) + 0.3 * draw(b.key, side > 0 ? 16 : 17)
    const f = s - Math.floor(s)
    w *=
      1 - b.bite * (0.6 + 0.8 * draw(child(b.key, Math.floor(s) * 2 + (side > 0 ? 1 : 0)), 3)) * f * 1.6
  }
  // Wind tears a wide blade between its side veins.
  if (b.split > 0) {
    const s = t * 13 + 0.5 * noise(b.key, t * 5, side * 1.9, 51),
      n = Math.floor(s),
      k = child(b.key, 700 + n * 2 + (side > 0 ? 1 : 0))
    if (draw(k, 0) < b.split) w *= 1 - (0.35 + 0.6 * draw(k, 1)) * smooth(1 - Math.abs(s - n - 0.5) * 5)
  }
  if (b.worn > 0.02) {
    const hole = noise(b.key, t * 5.5, side * 4.1, 21.7)
    w *= 1 - 0.85 * smooth((hole - 0.55 + 0.7 * b.worn) * 4) * b.worn
  }
  return Math.max(0.0008, w * b.slim)
}
/** Lobes at the base reach back behind the stalk. */
export const back = (b: Blade, t: number) => -b.heart * 0.2 * exp(-t * 16)

export type Mesh = {
  positions: number[]
  normals: number[]
  indices: number[]
  part: number[]
  along?: number[]
}
/** Surface of one blade. `part` holds: kind, tone, age, share of width. */
export function lay(
  out: Mesh,
  b: Blade,
  foot: P,
  along: P,
  face: P,
  length: number,
  rows: number,
  tone: number,
  wide = 2,
) {
  const side: P = [
    along[1] * face[2] - along[2] * face[1],
    along[2] * face[0] - along[0] * face[2],
    along[0] * face[1] - along[1] * face[0],
  ]
  const first = out.positions.length / 3
  // The midrib curls: walk along it, turning a little at each row.
  let x = 0,
    y = 0,
    last = 0
  const cols = wide * 2 + 1
  const plain = b.parallel < 0.4 && !b.thick,
    start = out.indices.length,
    belly: number[] = []
  for (let r = 0; r <= rows; r++) {
    const t = r / rows
    const turn = -b.curl * t * (0.6 + 0.8 * t) + b.ripple * noise(b.key, t * 3.3, 4, 31)
    const s = (t - last) * length
    x += cos(turn) * s
    y += sin(turn) * s
    last = t
    const u: P = [0, 0, 0],
      n: P = [0, 0, 0]
    for (let k = 0; k < 3; k++) {
      u[k] = along[k] * cos(turn) + face[k] * sin(turn)
      n[k] = face[k] * cos(turn) - along[k] * sin(turn)
    }
    for (let c = -wide; c <= wide; c++) {
      const q = c / wide,
        half = c === 0 ? 0 : edge(b, Math.min(0.9995, Math.max(0.0005, t)), c < 0 ? -1 : 1) * length
      const bend = q * 3.141592653589793 * b.roll
      const lift =
        b.fold * Math.abs(q) * half * 0.8 +
        b.ripple * half * 1.4 * q * q * sin(t * 19 + 6 * draw(b.key, 18) + (c < 0 ? 2 : 0)) +
        (b.roll ? ((1 - cos(bend)) * half) / (3.141592653589793 * b.roll) : 0)
      const wide_ = b.roll ? (sin(bend) * half) / (3.141592653589793 * b.roll) : q * half
      const set = q * q * back(b, t) * length
      for (let k = 0; k < 3; k++)
        out.positions.push(
          foot[k] + along[k] * x + face[k] * y + side[k] * wide_ + n[k] * lift + u[k] * set,
        )
      const tilt = b.roll
        ? -sin(clamp(bend, -1.5, 1.5)) / cos(clamp(bend, -1.5, 1.5))
        : b.fold * 0.8 * (c < 0 ? 1 : c > 0 ? -1 : 0)
      const l = Math.sqrt(1 + tilt * tilt)
      out.normals.push(
        (n[0] + side[0] * tilt) / l,
        (n[1] + side[1] * tilt) / l,
        (n[2] + side[2] * tilt) / l,
      )
      out.part.push(1, plain ? tone : tone * veins(b, t, q), b.age, q)
      if (plain) out.along?.push(out.positions.length / 3 - 1, t)
      if (b.thick)
        belly.push(
          out.positions.length - 3,
          half * b.thick * 2 * Math.sqrt(Math.max(0, 1 - q * q)),
          n[0],
          n[1],
          n[2],
        )
    }
    if (r)
      for (let c = 0; c < cols - 1; c++) {
        const p = first + r * cols + c
        out.indices.push(p, p + 1, p - cols, p + 1, p - cols + 1, p - cols)
      }
  }
  if (b.roll) settle(out, first, start)
  if (!b.thick) return
  // Flesh: the same outline again below, bulging away from the face.
  const under = out.positions.length / 3,
    end = out.indices.length
  for (let i = 0; i < belly.length; i += 5) {
    const p = belly[i],
      m = p / 3
    for (let k = 0; k < 3; k++) {
      out.positions.push(out.positions[p + k] - belly[i + 2 + k] * belly[i + 1])
      out.normals.push(-belly[i + 2 + k])
    }
    out.part.push(out.part[m * 4], out.part[m * 4 + 1], out.part[m * 4 + 2], out.part[m * 4 + 3])
  }
  for (let i = start; i < end; i += 3)
    out.indices.push(
      out.indices[i] + under - first,
      out.indices[i + 2] + under - first,
      out.indices[i + 1] + under - first,
    )
  settle(out, under, end)
}
/** Brightness of the veins at a share of the length and of the half width. */
export function veins(b: Blade, t: number, q: number) {
  const s = q * 9 * (0.6 + 0.4 * b.slim)
  const line = b.thick ? 0 : Math.max(0, 1 - Math.abs(s - Math.floor(s) - 0.5) * 5)
  return (
    0.94 +
    0.16 * line +
    0.1 * noise(b.key, t * 9, q * 3, 41) +
    (b.thick ? 0.18 * smooth(Math.abs(q) * 6 - 5) : 0.25 * Math.max(0, 1 - Math.abs(q) * 14))
  )
}
/** Even out the normals of a new piece of surface from its triangles. What is
 * there already only says which side is out. `ring`: vertices of one closed
 * ring, whose first and last share a place. */
export function settle(out: Mesh, first: number, start: number, ring = 0) {
  const P = out.positions,
    N = out.normals
  const sum = new Float64Array(P.length - first * 3)
  for (let i = start; i < out.indices.length; i += 3) {
    const a = out.indices[i] * 3,
      b = out.indices[i + 1] * 3,
      c = out.indices[i + 2] * 3
    const ux = P[b] - P[a],
      uy = P[b + 1] - P[a + 1],
      uz = P[b + 2] - P[a + 2],
      vx = P[c] - P[a],
      vy = P[c + 1] - P[a + 1],
      vz = P[c + 2] - P[a + 2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx
    for (const v of [a, b, c]) {
      sum[v - first * 3] += x
      sum[v - first * 3 + 1] += y
      sum[v - first * 3 + 2] += z
    }
  }
  if (ring)
    for (let v = 0; v + ring * 3 <= sum.length; v += ring * 3)
      for (let k = 0; k < 3; k++)
        sum[v + k] = sum[v + (ring - 1) * 3 + k] = sum[v + k] + sum[v + (ring - 1) * 3 + k]
  for (let v = 0; v < sum.length; v += 3) {
    const w = v + first * 3
    let l = Math.sqrt(sum[v] * sum[v] + sum[v + 1] * sum[v + 1] + sum[v + 2] * sum[v + 2])
    if (l < 1e-30) continue
    if (sum[v] * N[w] + sum[v + 1] * N[w + 1] + sum[v + 2] * N[w + 2] < 0) l = -l
    N[w] = sum[v] / l
    N[w + 1] = sum[v + 1] / l
    N[w + 2] = sum[v + 2] / l
  }
}
/** Reach of a leaf whose veins spread from the stalk, at an angle from its
 * axis, per length. The body is a circle seen from the point where the stalk
 * joins: on its rim, or inside it for a shield. Lobes follow the veins. */
export function reach(b: Blade, angle: number) {
  const c = 0.5 - Math.max(b.shield, 0.2 * b.heart),
    side = sin(angle) * c
  let r = c * cos(angle) + Math.sqrt(Math.max(0.0004, 0.25 - side * side))
  const count = Math.max(1, Math.floor(b.lobes) | 1),
    half = b.shield > 0.12 ? 3.141592653589793 : 1.75 + 1.1 * b.heart
  const s = (angle / half) * 0.5 * count,
    n = Math.floor(s + 0.5),
    d = Math.abs(s - n) * 2
  const own = child(b.key, 800 + n)
  if (b.lobes >= 2 && b.cut > 0.02) {
    // Outer lobes reach less far, but further than the plain circle does.
    if (b.shield <= 0.12) r = mix3(r, 1 - 0.62 * pow(Math.abs(n / (count * 0.5)), 1.5), b.cut)
    r *=
      (1 + 0.07 * bell(own, 0)) *
      (1 - b.cut * (0.9 + 0.12 * bell(own, 1)) * pow(d, 0.75 + 0.35 * b.tip + 6 * b.split))
  }
  if (b.teeth >= 1 && b.bite > 0.001) {
    const u = Math.abs(s - n) * (b.teeth / count) * 2.2 + 0.2 * draw(own, 2)
    r *= 1 - b.bite * 1.6 * (1 - Math.abs(2 * (u - Math.floor(u)) - 1)) * smooth(d * 5)
  }
  r *=
    1 +
    0.06 * noise(b.key, cos(angle) * 1.7, sin(angle) * 1.7, 3.3) +
    b.ripple * 0.3 * noise(b.key, cos(angle) * 4, sin(angle) * 4, 5.3)
  if (b.shield <= 0.12) r *= smooth((half * (1 - 0.35 / count) + 0.12 - Math.abs(angle)) * 7)
  if (b.worn > 0.02)
    r *=
      1 -
      0.7 *
        smooth((noise(b.key, cos(angle) * 3, sin(angle) * 3, 21.7) - 0.4 + 0.5 * b.worn) * 4) *
        b.worn
  return Math.max(0.012, r)
}
const mix3 = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, t * 1.6)
/** Surface of a leaf with spreading veins, as a fan of rings. */
export function spread(
  out: Mesh,
  b: Blade,
  foot: P,
  along: P,
  face: P,
  length: number,
  rings: number,
  perVein: number,
  tone: number,
) {
  const side: P = [
    along[1] * face[2] - along[2] * face[1],
    along[2] * face[0] - along[0] * face[2],
    along[0] * face[1] - along[1] * face[0],
  ]
  const count = Math.max(1, Math.floor(b.lobes) | 1),
    round = b.shield > 0.12,
    half = round ? 3.141592653589793 : 1.87 + 1.1 * b.heart
  const n = Math.max(12, count * perVein),
    first = out.positions.length / 3,
    start = out.indices.length
  const broad = clamp(b.slim * 2, 0.2, 1.6)
  for (let i = 0; i <= n; i++) {
    const angle = ((2 * i) / n - 1) * half,
      far = reach(b, angle),
      s = (angle / (round ? half : half - 0.12)) * 0.5 * count,
      off = s - Math.floor(s + 0.5)
    for (let j = 0; j <= rings; j++) {
      const u = j / rings,
        r = far * u,
        x = r * cos(angle),
        y = r * sin(angle) * broad
      // Pleats along the veins, a bowl or a droop, and a wavy rim.
      const lift =
        -b.curl * 0.45 * r * r +
        b.fold * r * (0.5 - 2 * Math.abs(off)) * (1.4 / Math.sqrt(count)) +
        b.ripple * u * u * 0.22 * noise(b.key, x * 5, y * 5, 7.7)
      for (let k = 0; k < 3; k++)
        out.positions.push(foot[k] + (along[k] * x + side[k] * y + face[k] * lift) * length)
      out.normals.push(face[0], face[1], face[2])
      const main = Math.max(0, 1 - Math.abs(off) * u * 26),
        w = u * 7 - Math.abs(off) * 5,
        minor = Math.max(0, 1 - Math.abs(w - Math.floor(w) - 0.5) * 9) * 0.5
      out.part.push(
        1,
        tone *
          (0.94 + 0.3 * Math.max(main, minor) * smooth(u * 6) + 0.1 * noise(b.key, x * 12, y * 12, 41)),
        b.age,
        0,
      )
      if (i && j) {
        const p = first + i * (rings + 1) + j,
          q = p - rings - 1
        out.indices.push(p, q, p - 1, q, q - 1, p - 1)
      }
    }
  }
  settle(out, first, start)
}
