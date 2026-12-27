import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type V, Y } from '../../vessel/geometry'
import { type Vault, type Basis, basis, signs, alloy, zinc } from '../vaults/station'
import { gallery, stack, tie } from './frame'

// Protected access to freight shafts. The cheek walls carry a massive
// plate over the throat. Lexan wind screens are upstream of the control
// room. Door drives sit in their own pockets behind the armour.
function portal(b: Vault, f: Basis) {
  const { p, t, g, fine } = b,
    { at, box } = f
  for (const s of signs) {
    const x = s * 6.87
    box(b.iron, x, -86, 15.55, 13.7, 27.74, 1.64)
    g.sheet(tile.shutter, 0xc6cbc8, f.plate(x, -86, 16.41, 12.9, 26.84), f.normal)
    box(p.trim, s * 13.52, -85.76, 16.14, 1.57, 28.4, 3.19)
    if (!fine) continue
    box(alloy, x, -74.72, 16.84, 12.71, 3.38, 1.08, 0.27)
    for (const y of [-79, -86, -93]) {
      box(p.frame, x, y, 16.61, 13.5, 0.94, 0.84, 0.14)
      for (const j of signs)
        t.pipe(zinc, at(x + j * 4.46, y, 16.83), at(x + j * 4.46, y, 17.23), 0.29, 8)
    }
    t.beam(b.ash, at(x + s * 5.66, -78.76, 16.86), at(x - s * 5.66, -92.96, 16.86), 0.94, 0.86, 0.095)
    box(b.red, x, -97.43, 16.75, 13.34, 3.29, 1.14, 0.29)
    box(p.trim, x, -97.28, 17.34, 9.41, 0.36, 0.19)
    legend(t, label.warning, at(x, -74.83, 17.41), 9.73, 2.44, 0.33, f.right, Y)
    for (const y of [-94.45, -83.7, -77.37]) {
      box(b.iron, s * 13.54, y, 17.81, 1.68, 3.9, 1.05, 0.16)
      box(b.warm, s * 13.54, y, 18.34, 0.81, 3.41, 0.21)
    }
    for (const z of [17.13, 21]) {
      box(b.iron, s * 11.69, -97.47, z, 1.28, 5, 1.72, 0.18)
      box(p.trim, s * 11.69, -96.14, z, 1.43, 1.23, 1.87, 0.08)
    }
  }
  box(p.frame, 0, -70.67, 17.28, 37.7, 4.32, 7.67)
  box(b.deck, 0, -99.78, 18.39, 32, 0.44, 8.78)
  box(b.warm, 0, -72.8, 19.44, 23, 0.41, 0.56)
  if (!fine) return
  box(b.iron, 0, -70.69, 21.12, 14.26, 3.68, 0.84, 0.21)
  legend(t, label.cargo, at(0, -70.68, 21.58), 13, 3.25, 0.73, f.right, Y)
  for (const s of signs) {
    const r: V = at(s * 16.27, -59.08, 19.65)
    t.pipe(p.rib, r, at(s * 16.27, -70.13, 19.65), 1.29, 13)
    t.pipe(b.red, at(s * 16.27, -66.8, 19.65), at(s * 16.27, -65.2, 19.65), 1.54, 12)
  }
}

export function gate(b: Vault) {
  const { p, mid, fine, t } = b
  const w = mid ? 23 : 31,
    z = mid ? 15 : 23
  stack(
    b,
    basis(b, 0),
    [
      [-100, -w, w, -z, z, 2.83],
      [-72, -w, w, -z, z, 2.83],
      [-53, -25, 25, -15, 15, 2.13],
      [-45, -21, 21, -14, 14, 1.42],
    ],
    [b.ash, b.iron, b.stone],
    mid
      ? undefined
      : [
          [tile.shutter, tile.rib, tile.shutter, tile.rib],
          [tile.armour, 0, tile.armour, 0],
        ],
  )
  if (!mid) return
  for (const i of [0, 2]) {
    const f = basis(b, i)
    stack(
      b,
      f,
      [
        [-100, 14, 31, -23, 23, 3.61],
        [-82, 14, 31, -22, 22, 3.61],
        [-48, 17, 26, -14, 14, 2.49],
      ],
      [b.stone, b.ash, p.rib],
    )
    portal(b, f)
    tie(b, f, -40, 24.77, 11.32, 9.32)
    f.box(p.frame, 0, -59.41, 16.26, 36.58, 9.67, 8.18)
    gallery(b, f, 0, -59, 20.35, 31.53, 7.41, tile.glazing)
    if (!fine) continue
    for (const s of signs) {
      const x = s * 21.17
      t.beam(p.frame, f.at(x, -80, 22.08), f.at(x, -50.41, 14.58), 1.45, 3.47, 0.23)
      t.beam(p.trim, f.at(x, -80, 22.65), f.at(x, -51.11, 15.37), 0.4, 1.63)
      f.box(p.frame, x, -91, 22.08, 4.7, 17.5, 1.48)
      f.box(b.cool, x, -88, 22.83, 1.14, 9.66, 0.28)
      f.box(b.red, x, -38, 18.44, 3.02, 9.41, 1.24)
    }
    const side = basis(b, i + 1)
    gallery(b, side, 0, -40, 27, 19.36, 11.61, tile.vent)
    for (let j = 0; j < 7; j++) side.box(b.iron, 0, -44.67 + j * 1.51, 28.28, 18.7, 0.32, 1.17)
    for (const z of [-8, 8]) {
      t.beam(b.ash, side.at(z, -83, 30.28), side.at(z, -50, 25.82), 1.16, 1.13)
      t.pipe(alloy, side.at(z, -51.61, 26.92), side.at(z, -25, 26.21), 0.47, 9)
    }
  }
}
