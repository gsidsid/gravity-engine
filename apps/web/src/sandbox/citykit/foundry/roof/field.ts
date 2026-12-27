// Industrial interfaces shared by the roof crews. The side plates, relief
// glands and captive heads align with the same stock fixing schedule.
import { metal, formedTube } from '../../../port/metalwork.ts'
import {
  add,
  mul,
  along,
  cross,
  sub,
  unit,
  Z,
  type V,
  type Coating,
  type Axes,
} from '../../../vessel/geometry.ts'
import { coordinate, shade, socketHead, tau, strand } from '../form.ts'
import { weep, scuff } from '../wear.ts'
import { black, front, rubber, steel, type Plant } from './stock.ts'
import { wire, darkSteel } from './hardware.ts'

export const iron = metal.satin(0x5e605f)
export const ash = metal.grit(0x77746d)
export const coal = metal.grit(0x343538)
export const pale = metal.ceramic(0xa9afac)
export const clay = metal.ceramic(0x825445)
export const ox = metal.enamel(0x803e2b)
export const emergency = metal.amber(0xa97139)
export const brass = metal.turned(0x87735a)
export const live = metal.optic(0xa3c8c2)
export const aft: Axes = [
  [0, 0, -1],
  [-1, 0, 0],
  [0, 1, 0],
]
export const facing = (s: number): Axes => [
  [s, 0, 0],
  [0, 1, 0],
  [0, 0, s],
]

// Counterbored bolt circle, phase offset referenced to the working side.
export function circle(
  p: Plant,
  c: V,
  ax: Axes,
  d: number,
  r: number,
  n: number,
  size: number,
  phase = 0,
) {
  if (!p.fine) return
  for (let j = 0; j < n; j++) {
    const a = phase + (tau * j) / n
    socketHead(p.g, coordinate(c, ax, d, r * Math.cos(a), r * Math.sin(a)), ax[0], size)
  }
}

// Compression lugs face OUT from the ends of the run. The shoulder and
// the inner rubber stop avoid faceted exposed ends on an armoured line.
export function conduit(p: Plant, path: V[], r: number, bend: number, metallic: Coating = wire) {
  const { g, fine } = p
  formedTube(g, metallic, path, r, bend, fine ? 11 : 6)
  for (const k of [0, path.length - 1]) {
    const a = path[k],
      b = path[k ? k - 1 : 1],
      ax = along(a, b)
    g.band(iron, a, -0.29 * r, 1.1 * r, r * 1.52, 0, 0.17 * r, 6, ax)
    if (!fine) continue
    g.band(steel, a, 0.81 * r, 1.47 * r, 1.37 * r, 0.92 * r, 0.09 * r, 14, ax)
    g.turn(
      rubber,
      a,
      [
        [1.33 * r, 0.95 * r],
        [1.33 * r, 1.28 * r],
        [2.72 * r, 1.091 * r],
        [2.83 * r, 0.96 * r],
      ],
      14,
      ax,
    )
    for (let j = 0; j < 3; j++)
      g.band(
        darkSteel,
        a,
        (1.61 + 0.32 * j) * r,
        (1.72 + 0.32 * j) * r,
        (1.326 - 0.039 * j) * r,
        1.03 * r,
        0.032 * r,
        12,
        ax,
      )
  }
}

// Wind a right-handed tracing coil round a cylinder. End caps disappear
// under the copper unions which are fixed to the outboard tabs.
export function trace(
  p: Plant,
  at: V,
  ax: Axes,
  d: number,
  len: number,
  r: number,
  turns: number,
  wireR: number,
  stock: Coating,
  phase = 0,
) {
  const { g, fine } = p
  const count = turns * (fine ? 36 : 12)
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const t = phase + (tau * turns * i) / count
    return coordinate(at, ax, d + (len * i) / count, r * Math.cos(t), r * Math.sin(t))
  })
  strand(g, stock, points, wireR, fine ? 9 : 5)
  for (const i of [0, count]) {
    const end = points[i]
    const normal = unit(sub(end, coordinate(at, ax, d + (i ? len : 0), 0, 0)))
    const origin = add(end, mul(normal, -wireR * 2.65))
    g.pipe(iron, origin, add(end, mul(normal, wireR * 1.736)), wireR * 1.7, fine ? 14 : 6)
    if (fine) socketHead(g, add(end, mul(normal, wireR * 1.736)), normal, wireR * 0.83, brass)
  }
}

// Slanted blades return into a black light trap. Edge wear is confined
// to the upper fold on the exposed maintenance side.
export function vent(
  p: Plant,
  c: V,
  w: number,
  h: number,
  qty: number,
  finish: Coating,
  frame: Axes = front,
) {
  const { g, fine } = p
  const x = frame[1],
    y = frame[2],
    n = frame[0],
    ax: Axes = [x, y, n]
  const at = (a: number, b: number, d: number) => coordinate(c, frame, d, a, b)
  g.box(black, c, [w, h, 0.046], 0.009, ax)
  const count = fine ? qty : Math.ceil(qty * 0.57),
    pitch = (0.796 * h) / count
  const rise = 0.566 * pitch
  const slope = unit(sub(mul(y, rise), mul(n, 0.016)))
  const slat: Axes = [x, slope, cross(x, slope)]
  const half = Math.hypot(rise, 0.016) * 0.5
  for (let j = 0; j < count; j++) {
    const v = (j - (count - 1) / 2) * pitch
    const org = at(0, v, 0.026)
    g.loft(
      j === count - 1 ? shade(finish, 0.76) : finish,
      [
        [-0.427 * w, half, 0.003, 0.001],
        [0.427 * w, half, 0.003, 0.001],
      ],
      org,
      slat,
    )
    if (fine) {
      g.box(iron, at(0, v - rise / 2, 0.034), [w * 0.83, 0.005, 0.007], 0.001, ax)
    }
  }
  if (fine) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const q = at(i * 0.462 * w, j * 0.392 * h, 0.023)
        socketHead(g, q, n, 0.007)
        if (j > 0) weep(g, q, mul(y, -h * 0.22), n, 0.013, 35 + i)
      }
    if (n === Z)
      scuff(g, at(-0.397 * w, h * 0.432, 0.023), at(-0.091 * w, h * 0.449, 0.023), Z, 0.003, 541)
  }
}
