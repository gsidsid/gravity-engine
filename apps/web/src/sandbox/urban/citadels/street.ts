import { loading, cutoff } from '../../citykit/crowns/quayside'
import { core, web } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { metal, press, milled, captive, formedTube } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import {
  type District,
  sides,
  pane,
  strip,
  code,
  intake,
  gasket,
  steel,
  amber,
  beam,
  brass,
  zinc,
  night,
} from './shop'
import { Y } from '../../vessel/geometry'

const allocation = [
  ['ticket', 'hall', 'goods', 'staff'],
  ['works', 'goods', 'works', 'staff'],
  ['staff', 'works', 'hall', 'works'],
  ['hall', 'ticket', 'staff', 'hall'],
  ['hall', 'hall', 'ticket', 'staff'],
  ['goods', 'works', 'goods', 'goods'],
] as const

// Public entrance centred on the +Z approach. A short ramp starts at
// finished grade, crosses two drains at the sill and ends on the same
// datum as the door seals. Freight never crosses the queue.
function entry(b: District, z: number) {
  const { g, t, mid, close, id, code: route, dry, cold, shell, glow, line } = b
  const h = cold ? 7.61 : id === 3 ? 11.24 : 9.38
  const w = id === 0 || id === 4 ? 31.27 : id === 1 ? 17.57 : 23.41
  const reach = dry ? 13.43 : cold ? 9.17 : 11.72
  const f = z + 3.39
  const p = id === 1 || id === 5 ? label.cargo : id === 0 ? label.transit : label.identity
  core(g, 0, z + 0.998, [
    [.013, w, 2.44, 1.61, b.dark],
    [h - 0.91, w, 2.44, 1.61, b.frame],
    [h, w - 0.76, 2.39, 1.42, shell],
  ])
  // The underside of the canopy is a folded reflector. Both bearings
  // converge on the same lintel as the optical strip.
  web(g, shell, 0, 2 * w + 4, [
    [h - 0.82, z - 0.47],
    [h + 1.66, z - 0.47],
    [h + 2.14, z + reach - 0.73],
    [h + 1.45, z + reach],
    [h + 0.59, z + reach],
  ])
  t.beam(b.dark, [-w, h + 0.55, z + reach - 0.18], [w, h + 0.55, z + reach - 0.18], 0.73, 0.72)
  t.beam(glow, [-w + 0.59, h + 0.31, z + reach + 0.191], [w - 0.59, h + 0.31, z + reach + 0.191], 0.19, 0.094)
  t.beam(line, [-8.51, 5.87, f + 0.36], [8.51, 5.87, f + 0.36], 2.14, 1.036)
  legend(t, p, [0, 5.87, f + 0.916], 7.64, 1.79, 0.92)
  code(b, route, -6.31, 5.89, f + 0.927, 1.42)
  const H = 0.209
  t.face(
    [
      [-10, H, f],
      [10, H, f],
      [10, H, z + 8.1],
      [-10, H, z + 8.1],
    ],
    metal.grit(0x625f57),
    Y,
  )
  t.face(
    [
      [-10, H, z + 8.1],
      [10, H, z + 8.1],
      [10, 0, z + 14],
      [-10, 0, z + 14],
    ],
    b.rib,
    Y,
  )
  for (const s of sides) {
    const x = s * (w - 2.86)
    t.face(
      [
        [s * 10, H, f],
        [s * 10, H, z + 8.1],
        [s * 10, 0, z + 14],
        [s * 10, 0, f],
      ],
      beam,
      [s, 0, 0],
    )
    t.beam(line, [x, 0.62, z + 4.79], [x + s * 1.34, h + 0.79, z + reach - 2.57], 1.06, 1.367)
    t.beam(steel, [x, 0.62, z + 4.79], [x - s * 3.61, h - 0.67, z + 2.24], 0.84, 0.861)
    t.box(b.dark, [x, 0.44, z + 4.83], [2.31, 0.88, 2.11])
    t.beam(steel, [x, H, z + 4.33], [x, h + 0.26, z + 4.33], 1.216, 1.123)
    pane(b, s * 1.81, H + 2.182, f + 0.123, 3.56, 4.36, tile.door)
    pane(b, s * (w * 0.5 + 0.38), h * 0.439, f + 0.12, w - 8.81, h * 0.711, tile.glazing)
    strip(b, s * 3.81, 2.449, f + 0.14, 0.181, 3.88, glow)
    g.lamp([s * 4.2, h - 0.26, z + reach - 1.91], glow[0], 4.67, -1)
    if (!mid) continue
    const count = Math.max(3, Math.round((w - 8.81) / 2.87))
    for (let j = 0; j <= count; j++) {
      const u = s * (4.71 + ((w - 8.81) * j) / count)
      t.beam(b.frame, [u, 0.29, f + 0.22], [u, h - 1.32, f + 0.22], 0.443, 0.182)
    }
    t.beam(gasket, [s * 4.29, 0.47, f + 0.35], [s * (w - 4), 0.47, f + 0.35], 0.72, 0.84)
    t.beam(b.trim, [s * 4.29, h - 0.94, f + 0.35], [s * (w - 4), h - 0.94, f + 0.35], 0.63, 0.84)
    for (const v of [z + 8.47, z + 9.11]) {
      const y = (H * (z + 14 - v)) / 5.9
      t.beam(steel, [s * 6.61, y, v], [s * 9.93, y, v], 0.046, 0.27)
    }
    if (dry) {
      for (let i = 0; i < 4; i++) {
        const u = s * (w - 1.64)
        t.beam(b.trim, [u, 3.67 + i * 0.981, z + 3.41], [u, 3.67 + i * 0.981, z + 8.43], 0.326, 0.96)
      }
    } else if (cold) {
      t.box(night, [s * 9.77, 2.66, z + 6.09], [0.13, 4.93, 5.12])
      t.beam(shell, [s * 9.77, 5.23, z + 3.4], [s * 9.77, 5.23, z + 8.73], 0.42, 0.521)
      t.beam(line, [s * 9.77, H, z + 8.5], [s * 9.77, 5.23, z + 8.5], 0.311, 0.453)
    }
    if (!close) continue
    t.box(night, [s * 1.81, H + 2.47, f + 0.156], [2.68, 0.592, 0.097], 0.037)
    legend(t, label.door, [s * 1.83, 1.9, f + 0.148], 0.99, 0.23, 0.78)
    const u = s * 4.517
    milled(t, steel, [u, H + 1.374, f + 0.431], 0.71, 1.29, 0.37, 0.106, 0.048, 3)
    t.box(gasket, [u, H + 1.498, f + 0.623], [0.537, 0.456, 0.054])
    legend(t, label.pull, [u, H + 1.068, f + 0.647], 0.56, 0.138, 0.42)
    for (const side of sides) captive(t, [u + side * 0.26, H + 0.837, f + 0.619], 0.057, false)
    t.beam(glow, [u - 0.181, H + 1.521, f + 0.661], [u + 0.181, H + 1.521, f + 0.661], 0.044, 0.058)
    for (let k = 0; k < 5; k++) {
      const a = (w - 1.31) * (k + 0.5) * 0.2 * s
      t.beam(beam, [a, h - 0.79, z + 2.99], [a, h + 0.19, z + reach - 0.49], 0.24, 0.34)
      t.beam(glow, [a, h - 0.47, z + 7.12], [a, h - 0.17, z + reach - 0.83], 0.062, 0.198)
    }
    for (const k of [-1, 0, 1]) {
      const c = s * (w + 3 + k * 0.82)
      t.pipe(beam, [c, 0, z + 3.91], [c, 1.09, z + 3.91], 0.131, 10)
      t.pipe(amber, [c, 0.873, z + 3.91], [c, 0.991, z + 3.91], 0.14, 10)
      t.pipe(zinc, [c, 1.044, z + 3.91], [c, 1.21, z + 3.91], 0.18, 10, 0.131)
    }
  }
  if (!mid) return
  press(
    t,
    steel,
    [0, H + 2.306, f],
    [
      [-0.29, 8.89, 4.58, 0.293],
      [0.59, 8.89, 4.58, 0.293],
      [0.73, 8.57, 4.46, 0.218, shell],
      [0.74, 8.02, 4.43, 0.197, gasket],
      [0.62, 7.24, 4.33, 0.179, zinc],
      [0.089, 7.24, 4.33, 0.179, gasket],
    ],
    close ? 5 : 2,
  )
  t.beam(steel, [0, H + 0.139, f + 0.151], [0, H + 4.511, f + 0.151], 0.186, 0.093)
  t.beam(glow, [-3.48, H + 4.41, f + 0.76], [3.48, H + 4.41, f + 0.76], 0.077, 0.151)
  if (close)
    for (let i = -13; i <= 13; i++) {
      const x = i * 0.349
      t.beam(b.dark, [x - 0.124, H + 0.008, z + 5.54], [x + 0.124, H + 0.008, z + 5.54], 0.031, 0.41)
      t.beam(steel, [x - 0.086, H + 0.028, z + 5.54], [x + 0.086, H + 0.028, z + 5.54], 0.017, 0.039)
    }
}

function frontage(b: District, x: number, z: number, w: number, job: (typeof allocation)[number][number]) {
  const { mid, close, t, plinth: p } = b
  const u = w * 0.5
  const s = x > 0 ? 1 : -1
  const trade = job === 'goods' || job === 'works'
  const tall = p * 0.55
  const face = z + 3.61
  // Loaders are under a deep anti-blast brow. Public halls get a pair
  // of clerestories. Service yards receive air through deep louvres.
  if (job === 'works') {
    intake(b, x, p * 0.38, z, w - 4.64, p * 0.47, 1)
    t.beam(b.line, [x - u, tall + 2.1, z - 0.31], [x + u, tall + 2.1, z - 0.31], 2.39, 6.68)
  } else {
    const frame = trade ? b.trim : b.frame
    const top = trade ? tall : 8.41
    const width = trade ? Math.min(29.78, w - 7.21) : w - 6.11
    pane(b, x, (top + 0.41) / 2, z + 0.067, width, top - 0.31, trade ? tile.hangar : tile.transit)
    for (const k of sides)
      t.beam(
        frame,
        [x + k * (width * 0.5 + 0.68), .021, z + 1.35],
        [x + k * (width * 0.5 + 0.68), top + 1.62, z + 1.35],
        3.09,
        1.16,
      )
    t.beam(frame, [x - u, top + 1.07, z + 1.69], [x + u, top + 1.07, z + 1.69], 2.137, 3.84)
    strip(b, x, top + 0.381, face + 0.067, width - 0.71, 0.29, b.light)
    if (!trade) pane(b, x, p * 0.685, z + 0.069, w - 4.66, Math.min(p * 0.291, p - 15.9), tile.ribbon)
    if (mid) {
      const id = job === 'goods' ? label.warning : job === 'hall' ? label.transit : label.baggage
      legend(t, id, [x, top + 1.306, face + 0.044], 4.68, 1.106, 0.79)
      if (job === 'staff') pane(b, x, 1.97, z + 0.179, 3.82, 3.88, tile.door)
      for (const k of sides) {
        const u = x + k * (width * 0.5 + 0.68)
        strip(b, u, 2.33, z + 2.947, 0.29, 3.99, b.glow)
        if (!close) continue
        legend(t, label.interlock, [u, 1.74, z + 2.958], 0.899, 0.223, 0.451)
        const a = u + k * 0.796
        formedTube(
          t,
          brass,
          [
            [a, 0.57, z + 0.72],
            [a, 0.57, z + 3.18],
            [a, top - 0.71, z + 3.18],
            [a, top - 0.71, z + 0.72],
          ],
          0.113,
          0.39,
          8,
        )
      }
    }
  }
  if (!mid) return
  if (job === 'goods' && (b.id === 0 || b.id === 5)) loading(b, x, z, tall)
  if (job === 'works' && b.id === 2 && b.dry) cutoff(b, x, z)
  const n = Math.ceil(w / 8.51)
  for (let j = 1; j < n; j++) {
    const u = x - w * 0.5 + (w * j) / n
    t.beam(b.frame, [u, trade ? tall + 3.44 : 9.91, z + 0.29], [u, p - 2.11, z + 0.29], 0.94, 0.42)
  }
  if (close) {
    if (job === 'works') t.beam(steel, [x - u, 0.391, z + 0.331], [x + u, 0.391, z + 0.331], 0.719, 0.79)
    const q = x + s * (u - 1)
    pane(b, q, 2.08, z + 0.134, 1.81, 2.219, tile.service)
  }
}

export function street(b: District) {
  const { g, u, v, t, plinth: p, id, line, shell, frame, mid } = b
  const z = v - 14
  const cut = Math.min(v * 0.18, 23.8)
  core(g, 0, -5, [
    [0, u, v - 9, cut, b.dark],
    [2.79, u, v - 9, cut, b.rib],
    [4.31, u - 0.71, v - 9, cut, steel],
    [p - 5.63, u - 0.71, v - 9, cut, b.rib],
    [p - 3.19, u, v - 8.62, cut, line],
    [p - 1.47, u, v - 8.62, cut, frame],
    [p, u - 1.11, v - 9.19, cut, steel],
  ])
  entry(b, z)
  for (const s of sides) {
    const end = u - cut - 3
    const w = (end - 37) / 2
    for (let i = 0; i < 2; i++)
      frontage(b, s * (37 + (i + 0.5) * w), z, w - 3.6, allocation[id][2 * i + (s > 0 ? 1 : 0)])
    const l = 2 * (v - 10 - cut)
    const segments = Math.ceil(l / 65)
    for (let j = 0; j < segments; j++) {
      const a = -5 - l * 0.5 + ((j + 0.5) * l) / segments
      pane(
        b,
        s * (u - 0.647),
        p * 0.516,
        a,
        l / segments - 4.31,
        p * 0.419,
        j % 2 ? tile.vent : tile.ribbon,
        s,
        true,
      )
      if (!mid) continue
      const count = Math.floor(l / segments / 6)
      for (let i = 1; i < count; i++) {
        const q = a + ((i / count - 0.5) * l) / segments
        t.beam(frame, [s * (u - 0.559), 4.29, q], [s * (u - 0.559), p - 5.09, q], 0.58, 1.04)
      }
    }
    t.beam(shell, [s * (u - 6.11), p - 1.42, -v + 4 + cut], [s * (u - 6.11), p - 1.42, z - cut], 2.731, 8.71)
    const a = s * (u - cut) * 0.5
    pane(b, a, p * 0.489, -v + 3.937, u - cut - 8.49, p * 0.412, s > 0 ? tile.vent : tile.offices, -1)
  }
}
