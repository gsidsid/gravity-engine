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
}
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
  }
}
/** Half width at a share `t` of the length, on side -1 or 1, per length. */
export function edge(b: Blade, t: number, side: number) {
  if (t <= 0 || t >= 1) return 0
  const m = b.widest
  // Two arcs that meet at the widest point; `tip` draws the upper one out.
  const low = t / m,
    high = (1 - t) / (1 - m)
  let w = t < m ? pow(1 - (1 - low) * (1 - low), 0.5 + 0.35 * (1 - b.heart)) : pow(1 - (1 - high) * (1 - high), 0.5 * b.tip + 0.12 * b.tip * b.tip)
  // Both halves grow on their own.
  const lop = side * 0.05 * bell(b.key, 14) + 0.07 * noise(b.key, t * 3.1, side * 3.3, 0.4)
  w *= 1 + lop + b.ripple * 0.6 * noise(b.key, t * 7.3, side * 5.1, 1.4)
  if (b.lobes >= 1 && b.cut > 0.02) {
    const phase = t * b.lobes + 0.14 * noise(b.key, t * b.lobes * 0.8, side * 2.7, 6.1) + side * 0.06 * bell(b.key, 15)
    const wave = 0.5 + 0.5 * cos(6.283185307179586 * (phase - 0.5))
    const deep = b.cut * (0.82 + 0.36 * noise(b.key, Math.floor(phase) * 1.7, side, 8.8))
    w *= 1 - deep * pow(wave, 1.6) * smooth(t * 5) * smooth((1 - t) * 5)
  }
  if (b.teeth >= 1 && b.bite > 0.001) {
    const s = t * b.teeth * (1 + 0.12 * noise(b.key, t * 4, side, 11.3)) + 0.3 * draw(b.key, side > 0 ? 16 : 17)
    const f = s - Math.floor(s)
    w *= 1 - b.bite * (0.6 + 0.8 * draw(child(b.key, Math.floor(s) * 2 + (side > 0 ? 1 : 0)), 3)) * f * 1.6
  }
  if (b.worn > 0.02) {
    const hole = noise(b.key, t * 5.5, side * 4.1, 21.7)
    w *= 1 - 0.85 * smooth((hole - 0.55 + 0.7 * b.worn) * 4) * b.worn
  }
  return Math.max(0.0008, w * b.slim)
}
/** Lobes at the base reach back behind the stalk. */
export const back = (b: Blade, t: number) => -b.heart * 0.2 * exp(-t * 16)

export type Mesh = { positions: number[]; normals: number[]; indices: number[]; part: number[]; along?: number[] }
/** Surface of one blade. `part` holds: kind, tone, age, share of width. */
export function lay(out: Mesh, b: Blade, foot: P, along: P, face: P, length: number, rows: number, tone: number, wide = 2) {
  const side: P = [along[1] * face[2] - along[2] * face[1], along[2] * face[0] - along[0] * face[2], along[0] * face[1] - along[1] * face[0]]
  const first = out.positions.length / 3
  // The midrib curls: walk along it, turning a little at each row.
  let x = 0,
    y = 0,
    last = 0
  const cols = wide * 2 + 1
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
      const lift = b.fold * Math.abs(q) * half * 0.8 + b.ripple * half * 1.4 * q * q * sin(t * 19 + 6 * draw(b.key, 18) + (c < 0 ? 2 : 0))
      const set = q * q * back(b, t) * length
      for (let k = 0; k < 3; k++)
        out.positions.push(foot[k] + along[k] * x + face[k] * y + side[k] * q * half + n[k] * lift + u[k] * set)
      const tilt = b.fold * 0.8 * (c < 0 ? 1 : c > 0 ? -1 : 0)
      const l = Math.sqrt(1 + tilt * tilt)
      out.normals.push((n[0] + side[0] * tilt) / l, (n[1] + side[1] * tilt) / l, (n[2] + side[2] * tilt) / l)
      out.part.push(1, tone, b.age, q)
      out.along?.push(out.positions.length / 3 - 1, t)
    }
    if (r)
      for (let c = 0; c < cols - 1; c++) {
        const p = first + r * cols + c
        out.indices.push(p, p + 1, p - cols, p + 1, p - cols + 1, p - cols)
      }
  }
}
