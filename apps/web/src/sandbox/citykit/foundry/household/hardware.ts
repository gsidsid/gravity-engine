import { metal } from '../../../port/metalwork'
import {
  X,
  Y,
  Z,
  add,
  cross,
  dot,
  mul,
  sub,
  unit,
  along,
  type Coating,
  type V,
  type Axes,
} from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { alphabet, letters } from '../../market/signs.ts'
import { coordinate, shade, skin, socketHead, tau, front, sides } from '../form.ts'

export const hide = metal.cord(0x544737)
export const oil = metal.elastic(0x1d1d1b)
export const ink = metal.carbon(0x313230)
export const gun = metal.satin(0x555550)
export const tin = metal.satin(0x7f8179)
export const bone = metal.enamel(0xc6beaa)
export const rust = metal.grit(0x77482e)
export const copper = metal.satin(0x925d3c)
export const bronze = metal.turned(0x95754c)
export const iron = metal.turned(0x696e6b)
export const oxide = metal.enamel(0x893724)
export const amber = metal.amber(0xb07839)
export const clay = metal.grit(0x8d7e66)
export const milk = metal.ceramic(0xbcb7a6)

export function hash(u: number, v: number, seed = 19) {
  let a = (Math.imul(u, 0x92466875) ^ Math.imul(v, 0x7ce87ab5) ^ Math.imul(seed, 0x7a1864a1)) >>> 0
  a = Math.imul(a ^ (a >>> 17), 0x69b5df97)
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296
}

export function screw({ g, fine }: Bench, p: V, n: V, r = 0.006, m = tin) {
  if (fine) socketHead(g, p, n, r, m)
  else g.pipe(m, add(p, mul(n, -0.16 * r)), add(p, mul(n, 0.6 * r)), r, 6)
}

/** Pressed enamel label with a contact lip. Overall depth ends 3 mm
 * forward of the mounting face. Keep the caps on the plate itself. */
export function legend(b: Bench, title: string, [x, y, z]: V, h: number, m = ink, text = bone) {
  const { g, fine } = b
  const w = (title.length * 0.89 + 1.55) * h
  g.box(m, [x, y, z + 0.0013], [w, h * 1.42, 0.0034], 0.0006)
  if (fine) {
    letters(b, title, [x, y, z + 0.00346], h, text)
    for (const side of sides)
      g.pipe(
        tin,
        [x + side * (w / 2 - h * 0.312), y, z + 0.0027],
        [x + side * (w / 2 - h * 0.312), y, z + 0.0037],
        h * 0.105,
        8,
      )
  } else g.box(text, [x, y, z + 0.0031], [w * 0.62, h * 0.105, 0.0006])
}

/** A hose with one continuous helical rib. Construct longitudinal
 * stations in arc length. Adjacent sections share each convolution. */
export function conduit(b: Bench, path: V[], r: number, pitch: number, m = oil) {
  const { g, fine } = b
  const run = path.map((p, i) => (i ? Math.hypot(...sub(p, path[i - 1])) : 0))
  const length = run.reduce((a, c) => a + c, 0)
  const n = fine ? 12 : 7
  const count = fine ? Math.ceil(length / pitch) * 4 : path.length - 1
  let side = along(path[0], path[1])[1],
    i = 1,
    base = 0
  const sample = (u: number) => {
    while (i < path.length - 1 && base + run[i] < u) {
      base += run[i]
      i++
    }
    return add(path[i - 1], mul(sub(path[i], path[i - 1]), (u - base) / run[i]))
  }
  const line = Array.from({ length: count + 1 }, (_, j) =>
    fine ? sample((j * length) / count) : path[j],
  )
  const grooves = (j: number, k: number) => Math.cos(tau * (j / 4 - k / n))
  const rows = line.map((p, j) => {
    const t = unit(sub(line[Math.min(j + 1, count)], line[Math.max(0, j - 1)]))
    side = unit(sub(side, mul(t, dot(t, side))))
    const frame: Axes = [t, side, cross(t, side)]
    return Array.from({ length: n }, (_, k) => {
      const d = r * (fine ? 1 + 0.085 * grooves(j, k) : 1)
      return coordinate(p, frame, 0, d * Math.cos((k * tau) / n), d * Math.sin((k * tau) / n))
    })
  })
  skin(g, rows, fine ? (j, k) => shade(m, 0.88 + 0.22 * grooves(j, k)) : m, true)
}

/** Nickel compression union. The first and last ferrules bite into
 * the outer skin of the tube. The spanner flats and rubber ring differ. */
export function union(b: Bench, p: V, n: V, r: number, m = iron) {
  const { g, fine } = b
  const ax = along(p, add(p, n))
  if (!fine) {
    g.band(m, p, -1.26 * r, 1.26 * r, 1.36 * r, 0.88 * r, 0, 8, ax)
    return
  }
  g.turn(
    m,
    p,
    [
      [-1.51 * r, 0.93 * r],
      [-1.51 * r, 1.08 * r],
      [-1.38 * r, 1.24 * r],
      [-0.61 * r, 1.24 * r],
      [-0.52 * r, 1.06 * r],
      [0.86 * r, 1.06 * r],
      [0.95 * r, 1.15 * r],
      [1.39 * r, 1.15 * r],
      [1.53 * r, 1.08 * r],
      [1.53 * r, 0.93 * r],
    ],
    18,
    ax,
  )
  g.turn(
    tin,
    p,
    [
      [-0.51 * r, 0.99 * r],
      [-0.51 * r, 1.27 * r],
      [-0.39 * r, 1.47 * r],
      [0.46 * r, 1.47 * r],
      [0.586 * r, 1.29 * r],
      [0.586 * r, 0.99 * r],
    ],
    6,
    ax,
    0,
    tau,
    true,
  )
  g.band(oil, p, 0.57 * r, 0.92 * r, 1.12 * r, 1.02 * r, 0.018 * r, 16, ax)
}

/** Enclosed dial. The scale, needle and painted maximum are separate
 * surfaces. Substrate starts at z. Terminal scale is clockwise. */
export function gauge(b: Bench, c: V, r: number, needle: number, light = true) {
  const { g, fine } = b,
    n = fine ? 40 : 12
  const scale = light ? bone : ink
  const face = light ? ink : bone
  const point = (k: number, l: number, z: number) =>
    coordinate(c, front, r * z, r * l * Math.sin(k), r * l * Math.cos(k))
  g.band(gun, c, -r * 0.06, r * 0.315, r, 0, r * 0.05, n, front)
  g.band(scale, c, r * 0.268, r * 0.367, 0.91 * r, 0, 0.007 * r, n, front)
  g.turn(
    iron,
    c,
    [
      [0.276 * r, 0.993 * r],
      [0.38 * r, r],
      [0.463 * r, 0.941 * r],
      [0.487 * r, 0.88 * r],
      [0.452 * r, 0.841 * r],
      [0.312 * r, 0.841 * r],
    ],
    n,
    front,
  )
  const divisions = fine ? 32 : 8
  for (let j = 0; j <= divisions; j++) {
    const a = (j / divisions) * 4.72 - 2.36
    const major = !fine || !(j % 4)
    g.beam(
      j > divisions * 0.82 ? oxide : face,
      point(a, major ? 0.571 : 0.661, 0.367),
      point(a, 0.764, 0.367),
      r * 0.015,
      r * (major ? 0.052 : 0.021),
    )
  }
  g.beam(oxide, point(needle, -0.19, 0.42), point(needle, 0.641, 0.42), r * 0.043, r * 0.076, 0.005 * r)
  g.band(tin, c, 0.356 * r, 0.445 * r, r * 0.12, 0, 0.015 * r, 10, front)
  if (fine) {
    g.band(ink, c, 0.439 * r, 0.454 * r, r * 0.058, 0, 0.002 * r, 10, front)
    const p = add(c, add(mul(Z, 0.374 * r), mul(Y, -0.358 * r)))
    letters(b, 'BAR', p, r * 0.194, face)
    for (const s of sides)
      g.pipe(
        iron,
        add(p, mul(X, s * 0.523 * r)),
        add(add(p, mul(X, s * 0.523 * r)), mul(Z, -0.014 * r)),
        r * 0.038,
        10,
      )
  }
}

/** Stencil on an arbitrary service plane. Keep a short return so the
 * face lands on the substrate even on shallow cover bevels. */
export function stencil(b: Bench, title: string, c: V, frame: Axes, cap: number, m: Coating = bone) {
  if (!b.fine) return
  const { g } = b,
    s = cap / 8
  for (let i = 0; i < title.length; i++) {
    if (title[i] === ' ') continue
    const x = (i - title.length / 2 + 0.5) * 7.1
    for (const { rim, start, end } of alphabet[title[i]]) {
      const face = rim.map(([u, v]) => coordinate(c, frame, 0.00049, (x + u) * s, v * s))
      g.face(face, m, frame[0])
      for (let j = 0; j < 4; j++) {
        if ((j === 3 && !start) || (j === 1 && !end)) continue
        const p = face[j],
          q = face[(j + 1) % 4],
          d = mul(frame[0], -0.00065)
        g.face([p, q, add(q, d), add(p, d)], m, cross(sub(q, p), frame[0]))
      }
    }
  }
}
