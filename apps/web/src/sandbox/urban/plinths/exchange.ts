import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type V, Y } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Vault, type Basis, signs, basis, alloy, bronze } from '../vaults/station'
import { gallery, stack, tie } from './frame'

// Three insulated phases. The collector bus is socketed into the
// cast switch room and the lower feed vanishes behind a service door.
function breaker(b: Vault, f: Basis, x: number) {
  const { t, fine, p } = b,
    { at, box } = f
  box(p.frame, x, -63.5, 17.48, 7.22, 7.57, 6.4)
  box(b.red, x, -79.99, 18.17, 6.88, 4.76, 7.83)
  box(alloy, x, -71.57, 18.79, 1.88, 14.6, 1.86)
  if (!fine) return
  box(b.iron, x, -62.44, 20.71, 5.12, 3.24, 0.64, 0.14)
  box(b.warm, x, -62.02, 21.04, 4.29, 0.37, 0.17)
  legend(t, label.isolation, at(x, -63.14, 21.057), 4.71, 1.14, 0.29, f.right, Y)
  for (const s of signs) {
    const path: V[] = [
      at(x + 1.81 * s, -64.46, 20.38),
      at(x + 1.81 * s, -64.46, 21.99),
      at(x + 1.81 * s, -79.63, 21.99),
      at(x + 1.81 * s, -79.63, 20.88),
    ]
    formedTube(t, bronze, path, 0.31, 0.73, 8)
  }
  for (let k = 0; k < 6; k++) {
    const y = -68.14 - k * 1.64
    t.pipe(b.p.rib, at(x, y, 18.79), at(x, y - 0.46, 18.79), 1.79, 10, 1.86)
    t.pipe(p.dark, at(x, y - 0.47, 18.79), at(x, y - 0.83, 18.79), 1.39, 9)
  }
  box(p.frame, x, -79.67, 21.96, 3.49, 1.74, 1.33, 0.18)
  box(b.cool, x, -79.86, 22.65, 1.96, 0.21, 0.17)
}

// Deep fault vault with a wide grounded bench on both faces. Raised
// inspection spaces serve the busbars clear of the vehicle gate.
export function exchange(b: Vault) {
  const { p, mid, fine, t } = b
  stack(
    b,
    basis(b, 0),
    [
      [-100, -31, 31, -23, 23, 3.71],
      [-89, -31, 31, -21, 21, 3.71],
      [-81, -24, 24, -16, 16, 2.1],
      [-46, -21, 21, -16, 16, 1.7],
    ],
    [b.ash, b.stone, b.iron, p.rib],
    mid ? undefined : [null, null, [tile.rib, tile.offices, tile.rib, tile.offices]],
  )
  if (!mid) return
  for (const i of [0, 2]) {
    const f = basis(b, i)
    for (const x of [-9.22, 0, 9.22]) breaker(b, f, x)
    f.box(p.frame, 0, -57.18, 16.61, 32, 7.1, 6.72)
    gallery(b, f, 0, -57.2, 19.97, 29.24, 5.91, tile.vent)
    f.box(b.iron, 0, -93.32, 21.37, 15.8, 8.48, 2.65)
    b.g.sheet(tile.service, 0xd8d9d5, f.plate(0, -93.4, 22.73, 14.54, 7.82), f.normal)
    f.box(b.warm, 0, -89.39, 22.71, 12.43, 0.35, 0.46)
    const side = basis(b, i + 1)
    gallery(b, side, 0, -32.76, 25.43, 15.78, 6.89, tile.windows)
    if (!fine) continue
    for (const x of [-14.34, 14.34]) {
      f.box(b.ash, x, -68.76, 18.74, 2.42, 22.43, 5.9, 0.21)
      f.box(p.trim, x, -66, 21.69, 1.34, 9.57, 0.37)
      t.beam(b.iron, f.at(x, -82, 15), f.at(x, -71.41, 21.72), 1.72, 1.83)
    }
    for (const s of signs) {
      const x = s * 17.97
      t.pipe(alloy, f.at(x, -86.13, 18.1), f.at(x, -50.1, 18.1), 1.01, 12)
      for (const y of [-82, -71, -60, -50]) {
        f.box(p.frame, x, y, 16.79, 3.48, 0.98, 4.52)
        t.pipe(b.red, f.at(x, y - 0.31, 18.1), f.at(x, y + 0.32, 18.1), 1.51, 10)
      }
      t.beam(b.ash, f.at(x, -57.18, 18.16), f.at(x, -24, 8.71), 1.23, 1.38)
      f.box(p.frame, x, -26.15, 10.18, 3.44, 27.48, 2.76, 0.24)
      f.box(b.warm, x, -26.23, 11.62, 0.44, 22.74, 0.22)
    }
    for (let j = 0; j < 7; j++) {
      const y = -41.83 + 3.76 * j
      if (y < -36.1 || y > -28.1) {
        const course = y < -38 ? 26 : 26 - ((38 + y) * 3) / 27
        side.box(p.frame, 0, y, course, 17.9, 0.69, 2.67)
        side.box(p.trim, 0, y, course + 1.33, 15.8, 0.28, 0.21)
      }
    }
  }
}

// Service lifts stop on the side opposite the transfer bridge. Each
// landing has a flared observation car, a light under its projecting
// weather hood and a maintenance sill held on two inclined brackets.
function dispatcher(b: Vault, f: Basis, x: number, y: number, outer: boolean) {
  const { p, t, fine } = b
  const { at, box } = f
  const z = outer ? 25 : 14.77
  const half = outer ? 4.69 : 5.91
  const h = outer ? 6.96 : 4.95
  const r = z + (outer ? 4.29 : 3.98)
  const trim = b.dry ? b.red : b.ice ? b.ash : b.blue
  const open = outer ? tile.windows : tile.ribbon
  stack(
    fine ? b : { ...b, mid: false },
    f,
    [
      [y - h - 1.56, x - half + 0.91, x + half - 0.91, z - 1.36, r - 1.82, 0.77],
      [y - h, x - half, x + half, z - 1.36, r, 1.43],
      [y + h, x - half, x + half, z - 1.36, r, 1.43],
      [y + h + 1.36, x - half + 0.33, x + half - 0.33, z - 1.36, r - 1.11, 0.86],
    ],
    [p.frame, p.flank, trim],
    [null, [open, tile.vent, 0, tile.vent]],
  )
  box(p.rib, x, y + h + 0.17, r - 0.39, 2 * half - 0.62, 1.37, 2.62)
  box(outer ? b.cool : b.warm, x, y + h - 0.31, r + 0.96, half * 1.43, 0.267, 0.27)
  if (!fine) return
  box(p.frame, x, y - h + 0.06, r - 0.26, 2 * half + 0.16, 0.78, 1.96, 0.17)
  box(trim, x, y - h - 0.28, r + 0.71, 2 * half - 0.97, 0.33, 0.35)
  const step = (h * 2) / (outer ? 4 : 3)
  for (let i = 1; i < (outer ? 4 : 3); i++)
    box(p.frame, x, y - h + i * step, r + 0.056, 2 * half - 2.65, 0.267, 0.43)
  for (const s of signs) {
    const q = x + s * (half - 1.45)
    box(p.frame, q, y, r - 0.04, 0.63, h * 2 + 0.15, 0.78, 0.09)
    box(alloy, q, y, r + 0.31, 0.15, h * 1.82, 0.31)
    box(b.iron, q, y + h - 0.14, r - 0.24, 0.94, 0.87, 2.84)
    t.beam(p.rib, at(q, y - h - 0.17, r - 0.14), at(q, y - h - 3.13, z - 0.41), 0.94, 0.84, 0.12)
    t.beam(trim, at(q, y - h - 0.37, r + 0.3), at(q, y - h - 3.52, z), 0.21, 0.29)
    for (const j of signs)
      t.pipe(alloy, at(q, y + j * h, r + 0.27), at(q, y + j * h, r + 0.81), 0.162, 7)
  }
}

// Mid-span only. The riser is open from crown to invert. A pair of
// offset inhabited bridges alternates cleanly with its neighbour when
// rotated through half a turn. The service decks have no street doors.
export function relay(b: Vault) {
  const { mid, fine, p, t } = b
  for (const i of [0, 2]) {
    const f = basis(b, i),
      side = basis(b, i + 1)
    const y = i ? -41 : -74
    tie(b, f, y, 31, 10.67, 14)
    if (!mid) continue
    gallery(b, side, 0, -50, 25, 18.73, 7.37, tile.offices)
    dispatcher(b, side, 0, i ? -66.81 : -34.27, true)
    dispatcher(b, f, 17.7, i ? -63.44 : -37.53, false)
    for (const s of signs) {
      const x = s * 17.7
      f.box(b.ash, x, -50, 13.55, 8.92, 45.37, 2.76)
      f.box(p.trim, x, -50, 14.95, 2.1, 40.21, 0.41)
      f.box(p.frame, x, y + 7, 16.38, 5.32, 17.12, 6.71)
    }
    for (const x of [-17.7, 17.7]) {
      for (const a of [-82, -17]) {
        f.box(p.flank, x, a, 12.52, 10.34, 3.11, 4.07)
        f.box(p.trim, x, a, 14.35, 9.47, 1.06, 1.49)
      }
    }
    if (!fine) continue
    const bridge = y - 0.71
    // The transfer bed at the other landing braces the service cage
    // on both sides of the copper feeds, just inside the bridge ends.
    for (const s of signs) {
      const h = i ? -34.22 : -66.49
      const q = s * 9.19
      t.beam(p.rib, side.at(q, h + 11.45, 24.28), side.at(q, h, 28.83), 1.18, 1.43)
      t.beam(p.rib, side.at(q, h - 11.45, 24.28), side.at(q, h, 28.83), 1.18, 1.43)
      side.box(b.blue, q, h, 28.27, 2.42, 3.48, 2.62, 0.13)
      side.box(b.cool, q, h, 29.57, 1.41, 1.26, 0.24)
      side.box(p.frame, q * 0.51, h, 26.44, 9.68, 1.51, 3.36)
      for (const k of [-1, 1]) side.box(alloy, q * 0.51, h + k * 0.41, 28.099, 9.11, 0.21, 0.29)
    }
    const sideY = i ? -66.81 : -34.27
    for (const s of signs) {
      side.box(p.rib, s * 6.38, sideY, 26.5, 2.19, 1.29, 3.16)
      side.box(p.trim, s * 6.38, sideY, 28.03, 1.86, 0.58, 0.52)
    }
    f.box(p.frame, 0, bridge, 19.63, 57.83, 1.56, 4.36, 0.22)
    f.box(p.rib, 0, bridge - 0.46, 20.15, 50.41, 0.93, 4.24, 0.19)
    for (const o of [-1, 1]) {
      t.beam(p.frame, f.at(o * 17.7, y - 6.81, 13.1), f.at(o * 27.55, y + 0.4, 19.41), 1.93, 1.44, 0.24)
      const wall = o * 27.7
      f.box(p.frame, wall, y + 7.17, 21.4, 2.19, 13.91, 1.67, 0.13)
      f.box(b.cool, wall, y + 7.17, 22.14, 0.57, 11.67, 0.51)
    }
    for (const l of [-6.36, 6.36]) {
      const feed = (x: number, h: number) => side.at(x, h, 26.54)
      formedTube(
        t,
        alloy,
        [side.at(l, -78, 23.44), feed(l, -78), feed(l, -55.43), side.at(l, -55.43, 23.58)],
        0.55,
        0.97,
        10,
      )
      formedTube(
        t,
        bronze,
        [side.at(l, -44.7, 23.44), feed(l, -44.7), feed(l, -23.61), side.at(l, -23.61, 23.58)],
        0.61,
        1.32,
        10,
      )
    }
    for (const s of signs) {
      const x = s * 17.7
      for (const j of [-1, 1]) {
        const xi = x + j * 3.08
        t.pipe(alloy, f.at(xi, -73, 14.92), f.at(xi, -27, 14.92), 0.47, 9)
        for (const h of [-71, -61, -53, -44, -35, -29])
          t.pipe(b.red, f.at(xi, h - 0.34, 14.92), f.at(xi, h + 0.34, 14.92), 0.81, 9)
      }
      if (i !== 0) continue
      f.box(p.frame, x, -96.94, 0, 10.36, 1.79, 11.78)
      f.box(p.trim, x, -97.03, 0, 10.49, 0.61, 11.93)
      for (const z of [-7.16, 7.16]) {
        t.beam(b.ash, f.at(x, -88, z), f.at(x, -95.74, z * 0.57), 2.72, 1.56)
        t.beam(b.iron, f.at(x, -88, z), f.at(x, -92, z * 0.72), 3.11, 1.81)
      }
    }
    for (const y of [-78, -61, -34, -24]) {
      side.box(p.rib, 0, y, 25, 19, 0.84, 3.27)
      side.box(b.cool, 0, y - 0.12, 26.68, 17, 0.26, 0.37)
    }
  }
}
