import { Z, add, along, sub, mul, type V, type Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { front, shade, sides, skin, strand, tau, vertical } from '../form.ts'
import { gun, hash, hide, ink, iron, screw, tin } from '../household/hardware.ts'
import { chalk, type Bench } from './trim.ts'

export const basket: V = [1.28, 1.116, 0.711]
export const linen = metal.cord(0x928b7f)
export const canvas = metal.cord(0x50493e)
export const rag = metal.cord(0x5c6869)

/** Two folded jaws and a real torsion coil trapped between them. */
export function peg(b: Bench, p: V, m: Coating, flip = 1) {
  const { g, n, fine } = b
  const c = add(p, [0, 0.011, 0])
  for (const s of sides) {
    const sign = s * flip
    g.loft(
      m,
      [
        [-0.039, 0.009, 0.004, 0.001, 0, -0.009 * sign],
        [-0.022, 0.011, 0.006, 0.001, 0, -0.008 * sign],
        [0.002, 0.011, 0.006, 0.001, 0, -0.013 * sign],
        [0.054, 0.009, 0.005, 0.001, 0, -0.024 * sign],
      ],
      c,
      vertical,
    )
  }
  g.band(ink, c, -0.012, 0.012, 0.014, 0.008, 0.002, n)
  if (fine) {
    const rib = Array.from({ length: 48 }, (_, i): V =>
      add(c, [
        -0.011 + i * 0.000468,
        0.014 * Math.sin((i * tau) / 12),
        0.014 * Math.cos((i * tau) / 12),
      ]),
    )
    strand(g, iron, rib, 0.0015, 5)
  }
}

/** Field towels hang over the actual catenary. Follow the clipped rail
 * along X. The front and back falls are separate surfaces joined over
 * a round hem. Bunching, pull lines and fading depend on the pin gauge. */
export function towel(
  b: Bench,
  line: (u: number) => V,
  start: number,
  end: number,
  h: number,
  stock: Coating,
  seed: number,
) {
  const { g, fine } = b,
    n = fine ? 46 : 18,
    l = fine ? 34 : 12
  const top = (u: number) => line(start + (end - start) * u)
  const offset = (i: number, s: number): [number, number] => {
    if (i >= 0) return [i / l, 0.019 * s]
    const angle = ((i + 6) * Math.PI) / 12
    return [(-0.019 * Math.cos(angle)) / h, 0.019 * s * Math.sin(angle)]
  }
  const point = (u: number, j: number, s: number): V => {
    const [v, z] = offset(j, s)
    const f = Math.max(0, v)
    const y = -h * v * (s < 0 && j >= 0 ? 0.79 : 1)
    const gust = 0.061 * Math.sin(4 * u + seed) * f * f
    const wave =
      0.018 * Math.sin(25 * u + 4 * f + seed) +
      0.019 * Math.cos(14 * u + f * 2) +
      0.008 * Math.sin(53 * u - 4 * f)
    const sag = 0.027 * Math.sin(u * Math.PI) * Math.sin(f * 1.79)
    return add(top(u), [
      (0.025 * Math.sin(f * 3.2 + seed) + 0.044 * (u - 0.5)) * f,
      y - sag,
      z + gust + wave * f,
    ])
  }
  for (const s of sides) {
    const field = Array.from({ length: l + 7 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => point(j / n, i - 6, s)),
    )
    skin(
      g,
      field,
      (i, j) => {
        const border = i > l + 4 || j < 2 || j > n - 2
        const band = seed % 3 === 0 && i > l + 1 && i < l + 4
        const wear = 0.83 + 0.166 * hash(i, j, seed) + 0.062 * Math.sin(j * 1.32)
        return shade(band ? rag : stock, wear * (border ? 0.71 : 1))
      },
      false,
      s > 0,
    )
    for (const i of [0, n])
      strand(
        g,
        shade(stock, 0.64),
        field.map((r) => r[i]),
        0.003,
        fine ? 7 : 5,
      )
    strand(g, shade(stock, 0.6), field[field.length - 1], 0.005, 6)
    if (fine && s > 0)
      for (let j = 0; j < n; j += 2) {
        const p = point(j / n, l - 2, s),
          q = point((j + 1) / n, l - 2, s)
        g.pipe(shade(stock, 1.247), p, q, 0.0014, 5)
      }
  }
  for (const u of [0.047, 0.94]) peg(b, add(top(u), [0, 0.014, 0]), seed % 2 ? chalk : hide)
}

/** Full sheave with a separate track and two tapered cheek plates. */
export function pulley(b: Bench, p: V, r: number) {
  const { g, n } = b
  g.band(ink, p, -0.25 * r, 0.26 * r, r, 0, 0.06 * r, n + 4, front)
  for (const s of sides)
    g.band(
      iron,
      p,
      (0.262 * s - 0.073) * r,
      (0.262 * s + 0.073) * r,
      1.07 * r,
      0.51 * r,
      0.025 * r,
      n + 4,
      front,
    )
  g.band(gun, p, -0.49 * r, 0.42 * r, 0.447 * r, 0, 0.042 * r, n, front)
  screw(b, add(p, [0, 0, 0.42 * r]), Z, 0.246 * r)
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5
    g.band(
      tin,
      add(p, [r * 0.72 * Math.sin(a), r * 0.72 * Math.cos(a), 0.32 * r]),
      -0.043 * r,
      0.051 * r,
      0.081 * r,
      0,
      0.009 * r,
      6,
      front,
    )
  }
}

export function stay(b: Bench, a: V, z: V, r: number) {
  const { g, n } = b
  const frame = along(a, z)
  g.pipe(metal.cord(0x373430), a, z, r, n)
  for (const u of [0.046, 0.913]) {
    const p = add(a, mul(sub(z, a), u))
    g.band(gun, p, -r * 4.2, r * 4.2, r * 1.67, r * 0.91, r * 0.22, n, frame)
    for (const s of sides)
      g.band(
        iron,
        p,
        r * (s * 3.3 - 0.41),
        r * (s * 3.3 + 0.41),
        r * 1.82,
        r * 1.48,
        r * 0.12,
        n,
        frame,
      )
  }
}

export function tray(b: Bench, deck: Coating, stand: Coating) {
  const { g, tube } = b
  const p = basket
  g.box(deck, add(p, [0, -0.034, 0]), [0.603, 0.068, 0.473], 0.008)
  g.box(stand, add(p, [0, -0.067, 0.236]), [0.541, 0.041, 0.021], 0.003)
  for (const s of sides) {
    const x = p[0] + s * 0.229
    g.beam(stand, [x, 0.531, 0.818], [x, 1.071, 0.531], 0.063, 0.059, 0.005)
    g.box(ink, [x, 1.02, 0.857], [0.071, 0.103, 0.175], 0.009)
    screw(b, [x, 1.023, 0.9445], Z, 0.011)
  }
  tube(
    gun,
    [
      [0.997, 1.087, 0.523],
      [0.997, 1.193, 0.484],
      [1.561, 1.193, 0.484],
      [1.561, 1.083, 0.526],
    ],
    0.013,
    0.037,
  )
}
