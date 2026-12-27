import { metal } from '../../../port/metalwork'
import { add, mul, X, Y, Z, pi, tau, type V, type Coating, type Axes } from '../../../vessel/geometry'
import { type Site, up, ash, pitch, pewter, sides } from './commons.ts'
import { brass, tint, label } from './fabric.ts'

export const zero: V = [0, 0, 0]
export const pitchAngle = 0.39
export const firstRib = pi - 5.5 * pitchAngle,
  lastRib = pi + 5.5 * pitchAngle
export const iron = metal.satin(0x484e50)
export const vellum = metal.grit(0xcac3b3)
export const clay = metal.ceramic(0x985333)
export const blue = metal.enamel(0x33454a)
export const gild = metal.turned(0xb78948)
export function ray(a: number, r: number, y: number): V {
  return [r * Math.sin(a), y, r * Math.cos(a)]
}

// Every wall fixture uses coordinates as seen from inside the room. Positive
// u travels to the visitor's right, positive radius goes into the masonry.
export function bay(a: number) {
  const right: V = [-Math.cos(a), 0, Math.sin(a)],
    into = ray(a, 1, 0),
    out = mul(into, -1)
  const axes: Axes = [right, Y, out]
  const p = (u: number, y: number, r: number): V => add(ray(a, r, y), mul(right, u))
  return { right, into, out, axes, p, a }
}
export type Bay = ReturnType<typeof bay>

// A rolled, hollow section. The bore is a real wall, even on the underside
// of a cornice or luminaire. The ends are capped by Shell.turn.
export function shell(
  { g }: Site,
  stock: Coating,
  inner: number,
  outer: number,
  base: number,
  top: number,
  n: number,
  a: number,
  b: number,
  bevel = 0,
) {
  const sections: [number, number][] = [[base, inner]]
  if (bevel)
    sections.push(
      [base, outer - bevel],
      [base + bevel, outer],
      [top - bevel, outer],
      [top, outer - bevel],
    )
  else sections.push([base, outer], [top, outer])
  sections.push([top, inner])
  g.turn(stock, zero, sections, n, up, a, b)
  for (let j = 0; j < n; j++) {
    const u = a + (j * (b - a)) / n,
      v = a + ((j + 1) * (b - a)) / n
    const normal = ray((u + v) * 0.5, -1, 0)
    g.face(
      [ray(u, inner, base), ray(v, inner, base), ray(v, inner, top), ray(u, inner, top)],
      stock,
      normal,
    )
  }
}

// Radial stone courses have a six-millimetre return into the grout bed.
// Only the central cap is hidden inside the clock plinth.
function courses(s: Site) {
  const { g, m, slab, ice, dry } = s
  const bands = [0.424, 1.254, 1.984, 2.74, 3.415, 4.061, 4.68, 5.046]
  for (let k = 1; k < bands.length; k++) {
    const count = 12 + 6 * k
    for (let j = 0; j < count; j++) {
      const a = (tau * (j + k * 0.5)) / count,
        b = a + tau / count
      const tile = k === 7 ? m.tread : k === 5 ? ash : ice ? pewter : dry ? vellum : slab
      const stock = tint(tile, 4 * Math.sin((j + 23) * k * 81.53) + 5 * Math.cos(j * 2.5 + k))
      const edge = tint(stock, -17)
      // The inner reveal includes the sagitta of the adjacent course.
      const p = (t: number, h: number) => [
        ray(a + t, bands[k - 1] + t * 3.09, h),
        ray(b - t, bands[k - 1] + t * 3.09, h),
        ray(b - t, bands[k] - t * 2.04, h),
        ray((a + b) * 0.5, bands[k] - t * 2.04, h),
        ray(a + t, bands[k] - t * 2.04, h),
      ]
      const top = p(0.0036, 0.029),
        foot = p(0.0012, 0.021)
      // Split at the crown, preserving an unbroken, flush upper surface.
      g.face(top, stock, Y)
      for (let i = 0; i < 5; i++)
        g.face([foot[i], foot[(i + 1) % 5], top[(i + 1) % 5], top[i]], edge, Y)
    }
  }
}

function verge(s: Site) {
  const { g, m, fine } = s
  const n = fine ? 72 : 24
  g.band(pitch, zero, 0.019, 0.031, 4.701, 4.664, 0, n, up)
  // Marks alternate between a full-degree comb at the entrance and wider
  // quarter divisions underneath the stacks.
  for (let j = -12; j <= 12; j++) {
    const a = (j * pi) / 48,
      length = j % 4 === 0 ? 0.288 : 0.116
    if (!fine && j % 4 !== 0) continue
    g.beam(
      j % 4 === 0 ? gild : pewter,
      ray(a, 4.727, 0.028),
      ray(a, 4.727 + length, 0.028),
      0.009,
      j % 4 === 0 ? 0.043 : 0.015,
    )
    if (fine) {
      for (const d of sides)
        g.beam(ash, ray(a + d * 0.018, 4.739, 0.027), ray(a + d * 0.018, 4.793, 0.027), 0.008, 0.011)
    }
  }
  for (const t of sides) {
    const a = t * 0.357
    g.beam(m.trim, ray(a, 1.848, 0.026), ray(a, 4.488, 0.026), 0.009, 0.056)
    if (fine)
      for (let k = 0; k < 13; k++) {
        const r = 1.897 + k * 0.207
        g.beam(m.glow, ray(a, r, 0.029), ray(a, r + 0.091, 0.029), 0.009, 0.022)
      }
  }
  if (fine) label(s, 'AIR', [0, 0.029, 3.725], 0.211, vellum, X, mul(Z, -1), 0.002)
}

export function deck(s: Site) {
  const { g, slab, fine, m } = s
  const n = fine ? 96 : 48
  g.turn(
    fine ? pitch : slab,
    zero,
    [
      [0, 0],
      [0, 5.18],
      [0.007, 5.18],
      [0.023, 5.075],
      [0.023, 0],
    ],
    n,
    up,
  )
  if (fine) courses(s)
  else {
    g.band(m.tread, zero, 0.018, 0.029, 5.041, 4.637, 0, n, up)
    g.band(ash, zero, 0.019, 0.028, 4.071, 3.439, 0, n, up)
  }
  g.band(brass, zero, 0.018, 0.032, 1.289, 1.237, 0, n, up)
  g.band(iron, zero, 0.021, 0.0325, 1.172, 1.09, 0, n, up)
  if (fine) {
    for (let j = 0; j < 72; j++) {
      const a = (tau * j) / 72
      g.beam(
        j % 6 ? pewter : gild,
        ray(a, 1.102, 0.031),
        ray(a, 1.161, 0.031),
        0.007,
        j % 6 ? 0.013 : 0.036,
      )
    }
  }
  verge(s)
}
