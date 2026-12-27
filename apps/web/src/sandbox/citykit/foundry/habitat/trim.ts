import { Z, add, mul, type V, type Axes, type Coating } from '../../../vessel/geometry'
import { metal, milled } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { front, shade, sides } from '../form.ts'
import { hash, oil, screw, tin } from '../household/hardware.ts'
import { scuff, weep } from '../wear.ts'

export type { Bench }
export const rear: V = [0, 0, -1]
export const down: V = [0, -1, 0]
export const pine = metal.grit(0x745239)
export const spruce = metal.enamel(0x314340)
export const shale = metal.grit(0x545451)
export const ash = metal.cord(0x787066)
export const ironstone = metal.grit(0x704f39)
export const chalk = metal.grit(0xb1ac9c)
export const zinc = metal.satin(0x757773)
export const blue = metal.enamel(0x2d4551)
export const wick = metal.optic(0xe2a265)
export const pilot = metal.optic(0x8fbab3)
export const paper = metal.grit(0xb7ae98)

/** Sheet with radiused corners. Place the datum on the back face. */
export function flap({ g, fine }: Bench, m: Coating, p: V, w: number, h: number, d: number, r: number) {
  if (fine) milled(g, m, add(p, [0, 0, d * 0.5]), w, h, d, r, Math.min(0.22 * d, 0.32 * r), 4)
  else
    g.loft(
      m,
      [
        [0, 0.5 * w, 0.5 * h, r],
        [d, 0.5 * w, 0.5 * h, r],
      ],
      p,
      front,
    )
}

/** From the rear material face to the front of the returned flange.
 * Offsets allow an asymmetric service chase behind a square landing. */
export function block(
  { g }: Bench,
  m: Coating,
  x: number,
  y: number,
  z: number,
  f: number,
  w: number,
  h: number,
  r: number,
  k = 0.005,
) {
  const a = w * 0.5,
    b = h * 0.5
  const t = Math.min(k, (f - z) * 0.37, r * 0.54)
  g.loft(
    m,
    [
      [z, a - t, b - t, r - t],
      [z + t, a, b, r],
      [f - t, a, b, r],
      [f, a - t, b - t, r - t],
    ],
    [x, y, 0],
    front,
  )
}

/** A folded perimeter return. All profiles run around an open hole.
 * Sections give signed depth, half extents and clipping length. */
export type Fold = [z: number, a: number, b: number, cut: number, m?: Coating]
export function flange({ g }: Bench, at: V, stock: Coating, cuts: Fold[], frame: Axes = front) {
  const ring = ([z, a, b, r]: Fold) =>
    [
      [a, b - r],
      [a - r, b],
      [-a + r, b],
      [-a, b - r],
      [-a, -b + r],
      [-a + r, -b],
      [a - r, -b],
      [a, -b + r],
    ].map(([x, y]) => add(add(add(at, mul(frame[0], z)), mul(frame[1], x)), mul(frame[2], y)))
  const rows = cuts.map(ring)
  for (let i = 1; i < rows.length; i++) {
    const from = rows[i - 1],
      to = rows[i]
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      const x = from[j],
        y = from[k],
        z = to[j]
      const u = [y[0] - x[0], y[1] - x[1], y[2] - x[2]]
      const v = [z[0] - x[0], z[1] - x[1], z[2] - x[2]]
      g.face([x, y, to[k], z], cuts[i][4] ?? stock, [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ])
    }
  }
}

/** Handled edge with erratic plating loss and wet oxide below the keeper. */
export function rub(b: Bench, p: V, d: number, seed: number, width = 0.006) {
  if (!b.fine) return
  scuff(b.g, add(p, [-d / 2, 0, 0]), add(p, [d / 2, 0.002, 0]), Z, width, seed, tin)
  if (seed % 2)
    weep(b.g, add(p, [0.22 * d, 0, 0]), [0.001, -Math.min(0.49 * d, 0.117), 0], Z, width * 2.5, seed)
}

/** A curling carbon receipt in a spring clip. The ink belongs to the
 * substrate stock so the curved sheet has no floating type or coplanar film. */
export function ticket(b: Bench, p: V, w: number, h: number, seed: number) {
  const { g, fine } = b
  const n = fine ? 23 : 4,
    rows = fine ? 39 : 7
  const q = (i: number, j: number): V => {
    const u = i / n - 0.5,
      v = j / rows
    return add(p, [
      (u + 0.075 * v - 0.042 * v * v) * w,
      -v * h + (j === rows ? (h < 0.037 ? (0.5 * h) / rows : 0.005) * (hash(i, 9, seed) - 0.5) : 0),
      0.001 + h * (0.033 * v + 0.086 * v * v * v + 0.015 * Math.sin(6 * v + u) * v - 0.056 * u * v),
    ])
  }
  for (let j = 0; j < rows; j++) {
    const light = 0.93 + 0.05 * hash(j, 1, seed)
    const stop = Math.floor((0.6 + 0.38 * hash(j, 4, seed)) * n)
    for (let i = 0; i < n; i++) {
      const line =
        fine && j > 2 && j < rows - 3 && j % 3 === 0 && i > 1 && i < stop && hash(j, i, seed) > 0.16
      const m = shade(paper, line ? 0.32 + 0.39 * hash(i, j, seed) : light)
      g.face([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], m, Z)
    }
  }
  const a = w * 0.26
  g.box(oil, add(p, [0, 0.006, 0.002]), [a * 2.22, 0.021, 0.006], 0.0012)
  g.box(zinc, add(p, [0, -0.001, 0.006]), [a * 2, 0.019, 0.006], 0.001)
  for (const s of sides) screw(b, add(p, [s * 0.72 * a, 0.003, 0.009]), Z, 0.0032)
}

/** An aged vertical laminate with repairs concentrated along cut edges. */
export function timber(
  b: Bench,
  p: V,
  width: number,
  height: number,
  depth: number,
  seed: number,
  m = pine,
) {
  const { g, fine } = b
  const tint = shade(m, 0.91 + 0.17 * hash(seed, 43))
  g.box(tint, add(p, [0, 0, -depth * 0.5]), [width, height, depth], Math.min(width * 0.033, 0.004))
  if (!fine) return
  for (let j = 0; j < Math.min(21, Math.ceil(width / 0.009)); j++) {
    const x = (hash(j, 12, seed) - 0.5) * width * 0.84
    const y = (hash(j, 14, seed) - 0.5) * height * 0.64
    const d = (0.028 + 0.22 * hash(j, 19, seed)) * height
    scuff(
      g,
      add(p, [x, y - d * 0.5, 0]),
      add(p, [x + 0.001, y + d * 0.5, 0]),
      Z,
      0.0012 + 0.003 * hash(j, 18, seed),
      j + seed,
      shade(tint, 0.52 + 0.81 * hash(j, 2, seed)),
    )
  }
}
