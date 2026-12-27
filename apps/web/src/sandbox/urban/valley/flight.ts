import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { X, Y, Z } from '../../vessel/geometry'
import { hall, battered, ribbon, both, type Site } from './frame'
import { crane, lock, lettering, riser, stage } from './rigging'
import { intake } from './inlets'

// Cold store. An inverted catenary rises to the two condenser banks.
// The thinner high-pressure bank is shut in behind a solid blast wall.
// Control rooms cascade down to a sheltered intake between them.
export function cold(b: Site) {
  const { p, t, fine, mid } = b
  const top = hall(
    b,
    [p.shell, p.frame, p.rib],
    [
      [-78, 0, 68, -21, 5],
      [-64, 0, 72, -38, 16],
      [-27, 0, 41, -49, 16],
      [11, 0, 34, -47, 16],
      [37, 0, 50, -42, 16],
      [59, 0, 88, -31, 16],
      [78, 0, 80, -16, 4],
    ],
    true,
    3.62,
  )
  battered(
    b,
    [b.retaining, p.flank],
    [
      [0, -74, -28, -6, 49],
      [21, -70, -31, 2, 42],
      [52, -66, -40, 5, 29],
    ],
  )
  battered(
    b,
    [p.frame, b.brick, p.rib],
    [
      [0, 35, 75, -3, 47],
      [34, 38, 72, 1, 41],
      [57, 45, 68, 3, 37],
      [72, 53, 65, 5, 27],
    ],
  )
  hall(
    b,
    [b.zinc, p.glass],
    [
      [-33, 0, 24, 12, 34],
      [19, 0, 24, 8, 34],
      [42, 0, 15, 5, 26],
    ],
  )
  if (!mid) return
  for (let i = 1; i < top.length - 1; i++) {
    const [x, , h, a, c] = top[i]
    t.beam(b.zinc, [x, h - 0.53, a + 1.8], [x, h - 0.53, c + 0.13], h === 88 ? 1.01 : 1.37, 1.67)
    if (fine && x > -55 && x < 54) {
      t.box(p.rib, [x, (h + 21) * 0.5, c], [1.04, h - 22, 2.78], 0.19)
      t.box(b.signal, [x, h - 3, c + 1.4], [0.43, 2.14, 0.24])
    }
  }
  for (const x of [-19, -6, 7, 20]) {
    const h = x > 11 ? 32 : 30
    riser(b, x, 16, 25.17, h, 1.23, 6.37)
  }
  ribbon(b, tile.offices, [-29, 13, 34], [19, 13, 34], 5.47, 1.49)
  intake(b, -56.5, 56.6, 16, 13, 7.6)
  intake(b, 56, 74, 16, 10.5, 7.1)
  lock(b, 3, 34, 19, 8.56, 5.83)
  if (!fine) return
  lettering(b, 'NORTHERN AIR', -6, 21, 34, 38, 4.17)
  stage(b, -27, 18, 12.48, 34)
  for (const sign of both) {
    const x = sign < 0 ? -52 : 55
    for (let i = -2; i <= 2; i++) {
      const l = x + i * 5.21
      const a = sign < 0 ? 44 : 45,
        z = sign < 0 ? 31 : 38.7
      const h = sign < 0 ? 48 : 51
      t.beam(p.frame, [l, 12, a], [l, h, z], 3.47, 2.94, 0.24)
      for (let k = 1; k < 9; k++) {
        const r = k / 10
        t.box(
          k === 7 ? b.lamp : b.zinc,
          [l, 12 + r * (h - 12), a + r * (z - a) + 1.37],
          [2.72, 0.65, 1.59],
          0.13,
        )
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -24 + i * 10
    t.pipe(p.dark, [x, 19.33, 33.7], [x, 19.33, 42.13], 0.36, 10)
    t.pipe(p.trim, [x, 19.33, 41], [x, 19.33, 42.55], 0.47, 10)
    t.beam(b.rail, [x, 19.33, 42.12], [x, 23, 33], 0.138, 0.138)
  }
}

// Final assembly. A real undercroft joins the two slipways. The shared
// heavy lift travels in front of the roof while the testing bridge is
// set well back. Both side galleries are outside the lift envelope.
export function flight(b: Site) {
  const { p, t, mid, fine } = b
  const face = mid ? 67 : 75
  hall(
    b,
    [b.zinc, b.retaining, p.trim],
    [
      [-128, 0, 24, -31, 33],
      [-97, 0, 58, -69, face],
      [-66, 0, 69, -69, face],
    ],
    false,
    4.51,
  )
  hall(
    b,
    [p.rib, b.brick, p.frame],
    [
      [58, 0, 63, -75, 68],
      [102, 0, 43, -75, 68],
      [128, 0, 18, -18, 31],
    ],
    false,
    3.57,
  )
  const arch = hall(
    b,
    [p.shell, p.frame, p.trim],
    [
      [-109, 43, 52, -41, 8],
      [-74, 50, 76, -64, 29],
      [-33, 65, 92, -67, 42],
      [19, 63, 84, -67, 42],
      [65, 48, 61, -62, 29],
      [109, 30, 39, -36, 5],
    ],
    true,
    3.13,
  )
  hall(
    b,
    [p.frame, p.flank],
    [
      [-69, 29, 41, -59, -45],
      [64, 29, 41, -59, -45],
    ],
  )
  if (!mid) return
  crane(b, -78, 69, 45, 57, 9, 9, 17)
  ribbon(b, tile.offices, [-64, 31, -45], [57, 31, -45], 8, 1.8)
  ribbon(b, tile.ribbon, [-118, 14, 43.97], [-100, 14, 63.71], 6, 0.95)
  ribbon(b, tile.windows, [60, 21, 68], [101, 21, 68], 8.17, 1.42)
  // A test control room over the tow bay with raked blast shields.
  battered(
    b,
    [p.frame, p.rib, p.frame],
    [
      [21, -94, -69, 61, 67.5],
      [28, -98, -68, 61, 73.2],
      [37, -98, -68, 61, 73.2],
      [39, -95, -70, 61, 75],
    ],
  )
  ribbon(b, tile.offices, [-97, 29, 73.2], [-69, 29, 73.2], 6.4, 1.3)
  intake(b, -81.5, 42, 67, 23, 8.5)
  lock(b, -81, 67, 17.43, 14, 3.61)
  lock(b, 82, 68, 17, 13, 4.23)
  for (let i = 1; i < arch.length - 1; i++) {
    const [x, y, h, a, c] = arch[i]
    if (i % 2 === 0 || fine) t.beam(b.zinc, [x, y + 0.13, a + 2.3], [x, y + 0.13, c - 0.45], 1.51, 1.2)
    if (fine && i > 1) {
      const [u, k, , q, w] = arch[i - 1]
      t.beam(b.zinc, [x, y + 0.34, c - 0.58], [u, k + 0.34, w - 0.58], 1.49, 2.51)
      t.beam(b.lamp, [x, y - 0.29, c + 0.44], [u, k - 0.29, w + 0.44], 0.49, 0.72)
      t.beam(p.frame, [x, y + 0.03, a + 7], [u, k + 0.03, q + 7], 1.7, 1.91)
      t.beam(p.rib, [x, h - 0.32, a + 1.67], [x, h - 0.32, c - 1.28], 0.61, 1.14)
    }
  }
  if (!fine) return
  lettering(b, 'ORBITAL', -6, 72, 42, 43, 8.45)
  stage(b, -64, 57, 30, -45)
  stage(b, 60, 101, 20, 68)
  for (const s of both) {
    const x = s < 0 ? -66 : 58
    for (const z of [-44, -24, -4, 16, 36, 56]) {
      const a = x - s * 2.72
      t.loft(
        p.frame,
        [
          [0, 3.27, 3.8, 0.48],
          [13, 2.13, 2.7, 0.55],
          [42, 1.83, 2.48, 0.43],
        ],
        [a, 0, z],
        [Y, X, Z],
      )
      t.box(p.trim, [a, 2.13, z], [7.27, 3.81, 7.78], 0.37)
      // Rear trestles meet the underside. Two outboard trestles stand
      // past the roof and instead take the forward crane runway.
      if (z < 30) {
        t.beam(b.zinc, [a, 33, z], [a - s * 6.81, 60, z], 1.92, 1.11, 0.23)
        t.beam(p.frame, [a, 40, z], [x + s * 1.46, 40, z], 2.15, 2.4, 0.24)
      } else {
        t.beam(b.zinc, [a, 33, z], [a - s * 4.45, 44.7, z], 1.92, 1.11, 0.23)
        t.box(p.frame, [a, 43.53, z], [11.26, 3.31, 4.22], 0.38)
        if (z === 36) t.box(b.zinc, [a - s * 4.45, 44.47, 46], [1.81, 1.98, 23], 0.23)
      }
      t.box(b.lamp, [a - s * 2.14, 8.3, z], [0.57, 5.1, 0.71])
      t.box(p.dark, [a, 5.31, z + 3], [2.84, 1.38, 1.34])
      legend(t, label.isolation, [a, 5.31, z + 3.7], 2.54, 0.63, 0.57)
    }
    // Rail bearers are cross-tied to the side gallery at regular
    // intervals. No transverse structure intrudes on the central aisle.
    for (const z of [-63, -36, -9, 18, 45]) t.box(b.retaining, [x - s * 14, 0.15, z], [30, 0.3, 2.67])
    for (let i = 0; i < 3; i++) {
      const a = x - s * (12 + 7.2 * i)
      t.box(p.frame, [a, 0.27, -5], [2.04, 0.54, 128], 0.14)
      t.box(b.rail, [a, 0.57, -5], [0.61, 0.17, 127.84])
      for (const z of [-59, -41, -23, -5, 13, 31, 49]) t.box(p.trim, [a, 0.36, z], [2.83, 0.34, 1.16])
    }
  }
}
