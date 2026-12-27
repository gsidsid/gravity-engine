import { metal } from '../../../port/metalwork'
import { X, Y, Z, add, mul, type V, type Coating } from '../../../vessel/geometry'
import type { Bench } from '../../market/craft.ts'
import { vertical, front, coordinate, shade, skin, forge, sides, tau } from '../form.ts'
import { scuff } from '../wear.ts'
import { bronze, copper, gun, hash, ink, iron, milk, oil, tin } from './hardware.ts'

/** All three fixtures take the same drain strainer and a 22 mm aerator.
 * Dimensional references are the grate face and the low side of the outlet. */
export const nozzle: V = [0, 1.122, 0.055]
export const sewer: V = [0, 0, -0.246]
export const grate: V = [0, 0.692, 0.055]
type Station = [y: number, rx: number, rz: number, power?: number]

function section(n: number, k: number, [y, x, z, p = 2]: Station): V {
  const c = Math.cos((tau * k) / n),
    s = Math.sin((tau * k) / n)
  const r = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p)
  return [x * c * r, y, 0.055 - z * s * r]
}

/** Thin double-return shell. Stations start at the underside and run
 * from the outlet over the outer lip, down the inside and into the grate.
 * Wear at the water line and work hardening follow the flared bowl. */
export function bowl(b: Bench, stock: Coating, profile: Station[], lip: number, hammered = false) {
  const { g, fine } = b
  const n = fine ? 88 : 24
  const rows = profile.map((d, i) =>
    Array.from({ length: n }, (_, k) => {
      const p = section(n, k, d)
      if (fine && hammered && i !== lip && i && i < profile.length - 1) {
        p[1] += 0.0023 * (hash(i, k) - 0.5)
        p[0] *= 1 + 0.009 * (hash(i, k, 231) - 0.5)
        p[2] += 0.0029 * (hash(i, k, 16) - 0.5)
      }
      return p
    }),
  )
  skin(
    g,
    rows,
    (i, k) => {
      const height = profile[i][0]
      const high = i === lip || i === lip + 1
      const wet = i > lip && height < 0.737
      const pale = i > lip && height < 0.793 && height > 0.772
      const fleck = hash(i, k, 593)
      return shade(
        stock,
        (high ? 1.12 : wet ? 0.82 : pale ? 0.91 : 1) * (0.954 + fleck * 0.088) -
          (fine ? 0.156 * fleck ** 12 : 0),
        wet ? 3 : 0,
      )
    },
    true,
  )
  strainer(b)
}

function strainer({ g, fine, n }: Bench) {
  const c = grate
  g.band(oil, c, -0.028, -0.0046, 0.033, 0.012, 0.001, n, vertical)
  g.turn(
    iron,
    c,
    [
      [-0.018, 0.023],
      [-0.006, 0.028],
      [-0.003, 0.036],
      [-0.001, 0.037],
      [0.0001, 0.034],
      [0, 0.025],
      [-0.003, 0.021],
      [-0.009, 0.021],
    ],
    2 * n,
    vertical,
  )
  g.band(ink, c, -0.008, -0.005, 0.022, 0, 0, n, vertical)
  // Open radial slots between the webs.
  g.band(tin, c, -0.006, -0.002, 0.008, 0, 0.0004, n, vertical)
  for (let k = 0; k < 8; k++) {
    const angle = (tau * k) / 8,
      x = Math.cos(angle),
      z = Math.sin(angle)
    g.beam(
      tin,
      add(c, [0.007 * x, -0.003, z * 0.007]),
      add(c, [0.023 * x, -0.003, z * 0.023]),
      0.0028,
      0.0038,
      fine ? 0.0005 : 0,
    )
  }
  if (fine) {
    g.band(gun, c, -0.0022, -0.0016, 0.005, 0.003, 0.0001, 16, vertical)
    for (let k = 0; k < 5; k++) {
      const a = (tau * k) / 5
      g.band(
        gun,
        add(c, [0.03 * Math.cos(a), 0, 0.03 * Math.sin(a)]),
        -0.0008,
        0.0002,
        0.001,
        0,
        0.0001,
        8,
        vertical,
      )
    }
  }
}

export function aerator({ g, n, fine }: Bench, stock = iron) {
  const c = nozzle
  g.turn(
    stock,
    c,
    [
      [0, 0.0106],
      [0, 0.0134],
      [0.0016, 0.015],
      [0.014, 0.015],
      [0.016, 0.014],
      [0.034, 0.014],
      [0.035, 0.013],
      [0.035, 0.0102],
      [0, 0.0106],
    ],
    n + 4,
    vertical,
  )
  g.band(oil, c, 0.0152, 0.0181, 0.0147, 0.0131, 0.0003, n, vertical)
  g.band(gun, c, 0.0004, 0.0037, 0.0113, 0, 0.0003, n, vertical)
  if (fine) {
    for (let j = 0; j < 24; j++) {
      const t = (tau * j) / 24
      const p = add(c, [0.01485 * Math.cos(t), 0.0028, 0.01485 * Math.sin(t)])
      g.pipe(tin, p, add(p, [0, 0.0098, 0]), 0.00037, 6)
    }
    for (let i = -4; i <= 4; i++) {
      const v = 0.0022 * i
      const d = Math.sqrt(0.0109 ** 2 - v * v)
      g.pipe(tin, add(c, [-d, 0.00045, v]), add(c, [d, 0.00045, v]), 0.00031, 5)
    }
  }
}

/** A floor trap with cleanout incorporated in the waste flange. */
export function drainBase({ g, n, fine }: Bench, h: number) {
  g.turn(
    gun,
    sewer,
    [
      [0, 0],
      [0, 0.064],
      [0.009, 0.064],
      [0.012, 0.059],
      [0.012, 0.036],
      [0.022, 0.032],
      [h, 0.032],
      [h, 0],
    ],
    n,
    vertical,
  )
  g.band(oil, sewer, 0.019, 0.023, 0.033, 0.031, 0.0007, n, vertical)
  if (fine)
    for (const s of sides)
      for (const t of sides)
        g.band(iron, add(sewer, [s * 0.035, 0, t * 0.035]), 0.011, 0.018, 0.005, 0, 0.0006, 6, vertical)
}

/** Used, concave soap bar. The soap lies in the depressed tray
 * between the drip ribs and leaves dark scales along the handle. */
export function cake(b: Bench, c: V) {
  const { g, fine } = b
  const lye = metal.grit(0xae9e78)
  const cuts: [number, number, number][] = [
    [0, 0.038, 0.021],
    [0.003, 0.045, 0.025],
    [0.008, 0.046, 0.026],
    [0.017, 0.042, 0.024],
    [0.021, 0.037, 0.023],
    [0.022, 0.033, 0.018],
    [0.0202, 0.023, 0.013],
    [0.0191, 0.013, 0.007],
  ]
  const n = fine ? 42 : 16
  const rows = cuts.map(([y, x, z], i) =>
    Array.from({ length: n }, (_, k) => {
      const p = section(n, k, [y, x, z, 3.06])
      p[2] -= 0.055
      p[1] += i ? 0.002 * (hash(i, k, 3782) - 0.5) + 0.002 * Math.sin((tau * k) / n) : 0
      p[0] += i * 0.00054
      return add(c, p)
    }),
  )
  skin(g, rows, (i, k) => shade(lye, 0.921 + 0.151 * hash(k, i, 46)), true)
  g.face(rows[0], lye, mul(Y, -1))
  const cap = rows[rows.length - 1]
  for (let i = 0; i < n; i++) g.face([cap[i], cap[(i + 1) % n], add(c, [0.004, 0.019, 0])], lye, Y)
}

export function soapTray(b: Bench, c: V, m = milk) {
  const { g, fine } = b
  forge(
    g,
    m,
    c,
    vertical,
    [
      [-0.016, 0.067, 0.047],
      [-0.013, 0.071, 0.049],
      [-0.001, 0.072, 0.05],
      [0, 0.071, 0.049],
    ],
    fine ? 28 : 12,
  )
  for (const t of sides) {
    g.box(m, add(c, [t * 0.067, 0.005, 0]), [0.006, 0.012, 0.069], 0.0016)
    g.box(m, add(c, [0, 0.0045, t * 0.045]), [0.105, 0.011, 0.006], 0.0014)
  }
  for (let j = -2; j <= 2; j++)
    g.box(gun, add(c, [j * 0.022, 0.0009, 0]), [0.005, 0.003, 0.069], 0.0007)
  cake(b, add(c, [-0.004, 0.0024, -0.006]))
  if (fine) {
    scuff(g, add(c, [0.015, 0, 0.035]), add(c, [0.046, 0, 0.034]), Y, 0.0034, 79, metal.glass(0x736443))
    for (let j = 0; j < 9; j++) {
      const d = 0.0007 + 0.0014 * hash(j, 4)
      const p = add(c, [-0.055 + hash(j, 97) * 0.063, 0, 0.024 + 0.01 * hash(j, 98)])
      g.turn(
        metal.glass(0x6c6757),
        p,
        [
          [-d * 0.3, d],
          [d * 0.44, d * 0.78],
          [d * 0.58, d * 0.52],
          [d * 0.61, 0],
        ],
        8,
        vertical,
      )
    }
  }
}

/** Compact crosshead valves turn about their brass necks. */
export function valve(b: Bench, c: V, r: number, m = copper) {
  const { g, n, fine } = b
  g.turn(
    bronze,
    c,
    [
      [-r * 0.114, 0],
      [-r * 0.114, r * 0.42],
      [r * 0.28, r * 0.39],
      [r * 0.38, r * 0.24],
      [r * 0.6, r * 0.16],
      [r * 0.68, r * 0.128],
      [r * 0.68, 0],
    ],
    n,
    front,
  )
  const h = coordinate(c, front, 0.586 * r, 0, 0)
  g.band(m, h, -r * 0.078, r * 0.073, r * 0.262, 0, 0.031 * r, n, front)
  const sides = 4
  for (let k = 0; k < sides; k++) {
    const t = (k * tau) / sides + 0.49
    const d = add(mul(X, Math.cos(t)), mul(Y, Math.sin(t)))
    g.pipe(m, add(h, mul(d, 0.181 * r)), add(h, mul(d, 0.899 * r)), 0.087 * r, 8, 0.109 * r)
    g.band(m, add(h, mul(d, 0.865 * r)), -r * 0.129, r * 0.132, r * 0.145, 0, 0.044 * r, 10, front)
  }
  g.band(iron, h, 0.058 * r, 0.153 * r, 0.123 * r, 0, 0.011 * r, 6, front)
  if (fine) g.band(oil, h, 0.15 * r, 0.16 * r, 0.072 * r, 0, 0, 6, front)
  if (fine) g.band(oil, c, 0.371 * r, 0.401 * r, 0.24 * r, 0.136 * r, 0.006 * r, 16, [Z, X, Y])
}
