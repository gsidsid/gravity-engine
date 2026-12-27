import { tile } from '../../port/kit'
import { type V, Z, X, Y } from '../../vessel/geometry'
import { label } from '../../port/legends'
import { plate as placard } from '../valley/rigging'
import { formedTube, metal } from '../../port/metalwork'
import { both, ribbon, type Site } from '../valley/frame'

const ceramic = metal.enamel(0xc9c1a6)
const oxide = metal.enamel(0xab5331)
const graphite = metal.elastic(0x212528)

// The district heat return runs from a pair of sockets in the facade.
// Both couplers and their stanchions sit on the straight pipe, clear of
// its swept elbows. An insulated supply sits above it in snow country.
export function manifold(b: Site, l: number, r: number, y: number, z: number) {
  const { t, p, fine, ice } = b
  const strip = ice ? ceramic : b.dry ? oxide : p.trim
  const d = z + 1.58
  const path = (h: number, q: number): V[] => [
    [l, h, z - 0.29],
    [l, h, q],
    [r, h, q],
    [r, h, z - 0.29],
  ]
  const pipe = ice ? 0.413 : 0.35
  if (fine) {
    formedTube(t, strip, path(y, d), pipe, 0.84, 12)
    formedTube(t, b.rail, path(y + 0.648, d - 0.07), 0.154, 0.69, 8)
  } else {
    // Duct and end blocks share exactly the centreline of the fine model.
    t.beam(strip, [l, y, d], [r, y, d], pipe * 1.83, pipe * 1.82)
    for (const x of [l, r]) t.box(p.frame, [x, y, z + 0.78], [1.33, 1.39, 2.61])
  }
  if (fine)
    for (const x of [l, r]) {
      t.pipe(p.frame, [x, y, z - 0.19], [x, y, z + 0.43], 0.722, 11)
      t.pipe(b.zinc, [x, y, z + 0.35], [x, y, z + 0.56], 0.607, 12)
      t.pipe(p.rib, [x, y + 0.648, z - 0.21], [x, y + 0.648, z + 0.41], 0.298, 10)
    }
  const n = Math.max(1, Math.round((r - l) / 11.8))
  for (let k = 0; k <= n; k++) {
    const x = l + 1.42 + ((r - l - 2.84) * k) / n
    t.box(p.frame, [x, y - 0.393, z + 0.804], [0.43, 0.289, 2.34])
    if (fine) {
      t.beam(b.zinc, [x, y - 0.86, z - 0.04], [x, y - 0.439, z + 1.48], 0.235, 0.17)
      t.pipe(p.rib, [x - 0.13, y, d], [x + 0.13, y, d], pipe + 0.056, 10)
      t.pipe(b.rail, [x - 0.081, y, d], [x + 0.081, y, d], pipe + 0.071, 10)
      t.box(b.zinc, [x, y + 0.543, z + 0.66], [0.26, 0.15, 1.83])
    }
    if (!k || k === n) {
      t.box(graphite, [x, y - 0.086, d + 0.456], [0.97, 0.61, 0.48])
      t.box(b.signal, [x, y - 0.19, d + 0.698], [0.71, 0.087, 0.042])
      if (fine) placard(b, label.return, [x, y + 0.007, d + 0.701], 0.79, 0.172, 0.16)
    }
  }
}

// Closed-loop process chiller. The supply enters through an insulated
// duct. Exposed delivery and return taps face the street for maintenance.
// The collector lies behind the guard sill and is reached from the side.
export function chiller(b: Site, x: number, z: number) {
  const { p, t, fine, ice, dry } = b
  const drum = ice ? ceramic : dry ? oxide : b.zinc
  t.loft(
    b.retaining,
    [
      [0, 6.37, 2.59, 0.61],
      [0.48, 6.23, 2.52, 0.53],
      [0.73, 6.04, 2.33, 0.48],
    ],
    [x, 0, z + 1.84],
    [Y, X, Z],
  )
  t.loft(
    p.frame,
    [
      [-0.54, 5.62, 1.87, 0.58],
      [1.98, 5.48, 1.74, 0.42],
      [2.48, 4.91, 1.51, 0.34],
    ],
    [x, 2.46, z],
    [Z, X, Y],
  )
  ribbon(b, tile.vent, [x - 4.58, 1.64, z + 2.48], [x + 0.71, 1.64, z + 2.48], 2.25, 0.42)
  t.box(graphite, [x + 2.56, 2.64, z + 2.59], [3.16, 1.11, 0.6])
  placard(b, label.regulator, [x + 2.56, 2.64, z + 2.904], 2.97, 0.84, 0.46)
  t.box(b.lamp, [x + 2.57, 1.94, z + 2.54], [2.29, 0.108, 0.39])
  t.box(p.trim, [x, 1, z + 3.68], [11.04, 0.54, 0.48], fine ? 0.088 : 0)
  for (const s of both) {
    const q = x + s * 3.38
    t.box(p.frame, [q, 1.04, z + 3.23], [0.81, 1.28, 1.71], fine ? 0.103 : 0)
    // Pairs of elbow towers merge into the two-stage compressor.
    if (fine) {
      formedTube(
        t,
        drum,
        [
          [q, 3.96, z + 1.13],
          [q, 6.97, z + 1.13],
          [q, 6.97, z - 0.96],
        ],
        0.468,
        0.86,
        12,
      )
      t.pipe(p.rib, [q, 3.67, z + 1.13], [q, 4.94, z + 1.13], 0.762, 13)
      t.pipe(p.trim, [q, 4.76, z + 1.13], [q, 5.08, z + 1.13], 0.808, 13)
      t.pipe(graphite, [q, 5.16, z + 1.13], [q, 5.33, z + 1.13], 0.545, 13)
      t.pipe(b.rail, [q, 1.23, z + 2.22], [q, 1.23, z + 3.59], 0.531, 12)
      t.pipe(p.dark, [q, 1.23, z + 3.46], [q, 1.23, z + 3.94], 0.384, 12)
      t.pipe(b.zinc, [q, 1.23, z + 3.85], [q, 1.23, z + 4.07], 0.426, 12)
      t.pipe(graphite, [q, 1.23, z + 4.003], [q, 1.23, z + 4.092], 0.237, 10)
      t.box(b.lamp, [q, 1.54, z + 4.06], [0.29, 0.073, 0.069])
    } else {
      t.box(drum, [q, 5.15, z + 0.96], [1.24, 3.64, 1.32])
      t.box(p.rib, [q, 6.66, z + 0.41], [1.36, 1.03, 2.2])
    }
  }
  if (!fine) return
  const shield = dry ? 3.38 : ice ? 2.13 : 2.83
  t.beam(p.trim, [x - 5.37, 4.51, z + 1.15], [x + 5.37, 4.51, z + 1.15], 0.29, shield, 0.076)
  for (const k of [-4.93, -2.46, 0.81, 4.77]) {
    t.beam(p.rib, [x + k, 3.63, z + 0.31], [x + k, 4.47, z + 1.65], 0.184, 0.26)
    t.box(b.zinc, [x + k, 2.76, z + 2.43], [0.16, 2.34, 0.65])
  }
}
