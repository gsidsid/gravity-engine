// Alpine storm detention. A deep trash rack and cutwater sit outside
// the original circular settling bowl. Replacement coping blocks are
// numbered by their formwork and taper circumferentially to the pool.
import { add, cross, mul, sub, unit, X, Y, Z, type V } from '../../../vessel/geometry'
import { metal, formedTube } from '../../../port/metalwork'
import { type Bed, out, shade, polar, sides } from './botany.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { socketHead, tau, lateral } from '../form.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  amber,
  brass,
  dull,
  facingBack,
  gasket,
  iron,
  boltGrid,
  left,
  lip,
  pipe,
  right,
  zinc,
} from './marsh.ts'

const rim = metal.grit(0x65655c)
const stain = metal.grit(0x4b5544)
const moss = metal.grit(0x4b4c38)
const hem = metal.satin(0x435050)
const tallow = metal.turned(0x967b56)
const well = metal.carbon(0x313332)
const signal = metal.optic(0xafbc9c)

export function coping(b: Bed) {
  const { g, fine } = b,
    n = 21,
    angle = tau / n
  for (let i = 0; i < n; i++) {
    const a = angle * i + Math.PI / 2
    const radial = polar(a, 1, 0)
    const tangent = cross(Y, radial)
    const outer = 2.036 + 0.008 * Math.sin(i * 2.374)
    const inner = 1.759 + 0.012 * Math.sin(i * 7.713)
    const h = 0.613 + 0.016 * Math.sin(i * 2.493)
    const width = outer * Math.tan(0.5 * angle) * 2 - 0.013
    const taper = (outer - inner) * Math.tan(0.5 * angle)
    const mid = polar(a, (inner + outer) / 2, h)
    if (i === 0) {
      g.box(iron, mid, [0.551, 0.073, 0.343], 0.009)
      g.box(well, add(mid, [0, 0.034, 0]), [0.491, 0.043, 0.264], 0.008)
      const steps = fine ? 11 : 7
      for (let j = 0; j < steps; j++) {
        const pos = add(mid, [-0.216 + (j * 0.43) / (steps - 1), 0.065, 0])
        g.box(j === 4 ? tallow : hem, pos, [0.023, 0.039, 0.289], 0.003)
      }
      g.box(well, add(mid, [0, -0.132, 0.087]), [0.553, 0.239, 0.182], 0.011)
      for (const s of sides) {
        const p = add(mid, [s * 0.181, -0.122, 0.216])
        g.band(iron, p, -0.08, 0.031, 0.059, 0, 0.009, fine ? 17 : 7, out)
        if (fine) socketHead(g, add(p, [0, 0, 0.031]), Z, 0.031)
      }
      continue
    }
    const stock = i === 16 ? stain : shade(i % 4 ? rim : slag, 0.862 + 0.193 * Math.cos(i * 2.157))
    cast(g, stock, mid, [Y, tangent, mul(radial, -1)], width, outer - inner, h - 0.392, fine, {
      ties: i % 4 ? [2, 1] : [1, 1],
      lot: 99 + i,
      batter: [taper, taper],
    })
    if (i % 4 === 2) {
      const base = polar(a, 1.986, 0.391)
      g.box(pipe, base, [0.102, 0.42, 0.119], 0.011, [radial, tangent, Y])
      for (const t of sides) {
        const p = add(base, mul(tangent, t * 0.143))
        g.band(iron, p, -0.037, 0.087, 0.034, 0, 0.007, fine ? 13 : 6, [radial, tangent, Y])
        if (fine) socketHead(g, add(p, mul(radial, 0.087)), radial, 0.016)
      }
    }
  }
}

// A tram-deck drain originally dropped here. The lower inclined comb
// catches leaf litter. Drawing the rake up the twin runners clears it
// into the hinged basket, whose exchange path is out the service side.
export function stoplock(b: Bed) {
  const { g, fine } = b,
    n = fine ? 23 : 8
  const root: V = [1.57, 0.014, -0.521]
  const at = (x: number, y: number, z: number) => add(root, [x, y, z])
  g.box(well, at(0, 0.353, -0.054), [0.814, 0.704, 1.437], 0.068)
  const guide: V = [1.569, 0.449, 0.439],
    upper: V = [1.569, 1.933, -0.393]
  const ramp = unit(sub(upper, guide)),
    rise = cross(X, ramp)
  const point = (x: number, t: number, h: number) =>
    add(add(add(guide, [x, 0, 0]), mul(ramp, t)), mul(rise, h))
  for (const s of sides) {
    const seat = at(s * 0.341, 1.204, -0.107)
    cast(g, s < 0 ? slag : basalt, seat, s < 0 ? left : right, 1.35, 1.376, 0.129, fine, {
      batter: s < 0 ? [0.303, 0.079] : [0.079, 0.303],
      ties: [2, 3],
      lot: 48 + s,
    })
    g.beam(lip, point(s * 0.343, 0, 0.009), point(s * 0.343, 1.816, 0.023), 0.117, 0.137, 0.014)
    g.beam(
      charcoal,
      point(s * 0.264, 0.021, 0.086),
      point(s * 0.261, 1.772, 0.107),
      0.062,
      0.047,
      0.009,
    )
    const anchor = point(s * 0.32, 0.456, 0.072)
    g.band(iron, anchor, -0.091, 0.102, 0.088, 0, 0.007, n, lateral)
    const ax = s === 1 ? right : left
    if (fine) {
      const a = point(s * 0.342, 1.496, 0.027)
      g.band(dull, a, -0.076, 0.087, 0.079, 0, 0.009, n, lateral)
      socketHead(g, add(a, [s * (s < 0 ? 0.076 : 0.087), 0, 0]), ax[0], 0.027)
      socketHead(g, add(anchor, [s * (s < 0 ? 0.091 : 0.102), 0, 0]), ax[0], 0.031)
    }
  }
  g.box(gasket, point(0, 1.008, -0.049), [0.646, 1.372, 0.061], 0.011, [X, ramp, rise])
  const count = fine ? 15 : 9
  for (let i = 0; i < count; i++) {
    const x = -0.23 + (i * 0.46) / (count - 1)
    g.loft(
      i % 7 === 2 ? stain : zinc,
      [
        [0.054, 0.029, 0.012, 0.003, -0.014],
        [0.532, 0.046, 0.011, 0.003],
        [1.41, 0.046, 0.012, 0.003],
        [1.689, 0.026, 0.011, 0.002, 0.006],
      ],
      point(x, 0, 0.022),
      [ramp, rise, X],
    )
    if (!fine) continue
    const rod = point(x, 0.703, 0.067)
    g.pipe(moss, rod, point(x, 0.718 + 0.102 * Math.sin(i * 2.911), 0.069), 0.004, 6)
  }
  // One cleaning bar is parked partway up, exposing the submerged end.
  const rake = point(0, 0.947, 0.101)
  g.box(iron, rake, [0.618, 0.123, 0.061], 0.009, [X, ramp, rise])
  g.box(amber, add(rake, mul(rise, 0.024)), [0.437, 0.053, 0.039], 0.006, [X, ramp, rise])
  const seat = point(0, 1.698, 0)
  g.pipe(iron, add(seat, [-0.437, 0, 0]), add(seat, [0.439, 0, 0]), 0.068, n)
  for (const s of sides) {
    const roller = add(seat, [s * 0.326, 0, 0])
    g.band(lead, roller, -0.046, 0.049, 0.126, 0.062, 0.009, n, lateral)
    const path: V[] = [
      point(0.242 * s, 0.979, 0.104),
      point(0.242 * s, 1.468, 0.126),
      point(0.242 * s, 1.785, 0.115),
      point(0.242 * s, 1.83, -0.068),
      point(0.242 * s, 1.364, -0.171),
    ]
    formedTube(g, cloth, path, 0.013, 0.087, fine ? 9 : 6)
    g.pipe(brass, point(0.242 * s, 0.994, 0.105), point(0.242 * s, 1.116, 0.11), 0.021, n)
    const crank = add(roller, [s * 0.108, 0, 0])
    g.band(lip, crank, -0.041, 0.039, 0.094, 0, 0.006, n, lateral)
    g.band(iron, crank, -0.074, 0.073, 0.071, 0, 0.006, 8, lateral)
    if (fine) socketHead(g, add(crank, [s * (s === 1 ? 0.073 : 0.074), 0, 0]), [s, 0, 0], 0.024)
  }
  // Cartridge has a true open lip and a removable perforated base.
  const basket = at(-0.012, 1.36, -0.488)
  g.box(graphite, add(basket, [0, -0.228, 0]), [0.607, 0.066, 0.583], 0.011)
  for (const s of sides) {
    g.box(lead, add(basket, [s * 0.31, 0, 0]), [0.037, 0.486, 0.634], 0.009)
    g.box(lead, add(basket, [0, 0.228, s * 0.294]), [0.66, 0.087, 0.058], 0.011)
    for (let i = -4; i <= 4; i++) {
      const p = add(basket, [i * 0.069, 0, s * 0.266])
      g.box(i === -4 ? iron : stain, p, [0.049, 0.464, 0.028], 0.004)
    }
  }
  // Dry side inspection lamp with a hinged blackout strip.
  const fixture = at(0, 1.711, -0.521)
  g.box(lip, fixture, [0.53, 0.192, 0.284], 0.019)
  g.box(gasket, add(fixture, [0, 0, -0.133]), [0.473, 0.129, 0.078], 0.009)
  g.box(signal, add(fixture, [0, 0.008, -0.166]), [0.291, 0.043, 0.023], 0.003)
  const feed: V = [0.906, 1.041, -1.569]
  formedTube(g, lead, [feed, [1.428, 1.078, -1.557], [1.62, 1.316, -1.42], fixture], 0.047, 0.151, n)
  if (!fine) return
  boltGrid(b, add(fixture, [0, 0, -0.172]), facingBack, 0.426, 0.086, 0.008)
  boltGrid(b, add(rake, mul(rise, 0.0305)), [rise, X, ramp], 0.533, 0.083, 0.011)
  const cotter = add(basket, [0, 0.315, -0.274])
  formedTube(
    g,
    pipe,
    [
      add(cotter, [-0.153, -0.104, 0]),
      add(cotter, [-0.168, 0.022, -0.045]),
      add(cotter, [0.167, 0.022, -0.045]),
      add(cotter, [0.159, -0.113, 0.008]),
    ],
    0.016,
    0.042,
    12,
  )
  for (const s of sides) {
    const p = add(basket, [s * 0.218, 0.231, -0.323])
    socketHead(g, p, facingBack[0], 0.017)
    weep(g, p, [0.004, -0.039, 0], facingBack[0], 0.019, s + 28)
  }
  weld(
    g,
    add(fixture, [-0.134, -0.078, -0.142]),
    add(fixture, [0.164, -0.078, -0.142]),
    facingBack[0],
    0.004,
  )
  scuff(g, point(-0.169, 0.967, 0.144), point(0.039, 0.961, 0.144), rise, 0.011, 25)
}
const lead = metal.satin(0x615e59)
const charcoal = metal.satin(0x303332)
const graphite = metal.carbon(0x363939)
const cloth = metal.cord(0x222525)
