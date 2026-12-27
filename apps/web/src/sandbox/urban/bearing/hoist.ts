import { tile } from '../../port/kit'
import { formedTube } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { type Vault, type Basis, signs, alloy, bronze, zinc, black, cable } from '../vaults/station'
import { stack } from '../plinths/frame'
import { casing } from './frame'

// Counterweight rails sit in split caissons outside the enclosed lobby.
// The rigid back of each casting meets the full height of the spine.
function guides(b: Vault, f: Basis, head: boolean, foot: boolean) {
  const { style, ice, dry, p, t, fine } = b
  const { at, box } = f
  const bottom = foot ? -67 : -92
  const rail = style === 1 ? 3.59 : 2.43
  for (const s of signs) {
    const left = s > 0 ? rail + 0.4 : -6.11,
      right = s > 0 ? 6.11 : -rail - 0.4
    const wide = ice ? 10.41 : dry ? 10.23 : 9.92
    const u = s > 0 ? left + 0.21 : left + 0.32,
      v = s > 0 ? right - 0.32 : right - 0.21
    stack(
      fine ? b : { ...b, mid: false },
      f,
      [
        [bottom, left - 0.09, right + 0.09, 4.14, 10.47, 0.269],
        [foot ? -51 : -73, left, right, 4.14, wide, 0.29],
        [style === 0 ? -36 : -25, u, v, 4.14, ice ? 9.98 : 8.32, 0.325],
        [-12, left, right, 4.14, 9.88, 0.279],
        [-4.21, left, right, 4.14, 10.41, 0.273],
      ],
      [b.ash, style === 1 ? p.flank : p.rib, b.stone, head ? p.frame : p.rib],
    )
    const x = s * rail
    box(p.frame, x, (bottom - 8) * 0.5, 7.262, 0.76, -8 - bottom, 1.93)
    box(alloy, x, (bottom - 9) * 0.5, 8.24, 0.284, -9 - bottom, 0.312)
    // Side ladder and access races run behind the car.
    if (fine) {
      const a = x - s * 0.68
      t.pipe(black, at(a, bottom, 7.38), at(a, -9.11, 7.38), 0.168, 9)
      t.pipe(zinc, at(a + s * 0.28, bottom, 7.46), at(a + s * 0.28, -9.38, 7.46), 0.077, 7)
      for (let y = bottom + 8.61; y < -12; y += 6.91) {
        box(p.frame, x, y, 7.19, 1.87, 0.393, 1.57)
        box(alloy, a, y, 7.64, 0.418, 0.602, 0.361)
      }
      // Shaft traction guides are mechanically captured at the head.
      const q = (left + right) * 0.5
      box(p.frame, q, -9.34, 9.903, right - left - 0.27, 4.21, 1.09, 0.1)
      box(p.trim, q, -9.34, 10.439, right - left - 0.56, 2.142, 0.29)
      for (const h of [-10.85, -7.89]) {
        t.pipe(zinc, at(q, h, 10.39), at(q, h, 10.65), 0.211, 7)
      }
    }
  }
  box(p.frame, 0, -10.99, 7.44, rail * 2 + 1.67, 2.62, 2.611)
  box(p.trim, 0, -10.81, 8.78, rail * 2 + 0.47, 0.823, 0.43)
  box(b.warm, 0, -11.42, 8.753, rail * 2 - 0.82, 0.192, 0.153)
  if (!fine) return
  for (const side of signs) {
    const x = side * (rail - 1.53)
    const bracket = foot ? -59.61 : -86
    // A pair of taut haul cables between actual drums and brake blocks.
    for (const d of [-0.201, 0.201])
      t.pipe(cable, at(x + d, bracket, 7.331), at(x + d, -10.99, 7.331), 0.075, 7)
    box(p.frame, x, bracket, 7.28, 1.311, 2.61, 2.42)
    box(p.trim, x, bracket + 0.63, 8.497, 0.91, 0.681, 0.18)
  }
}

function carriage(b: Vault, f: Basis, y: number) {
  const { style, t, g, p, fine } = b
  const { at, box, plate, normal } = f
  const cargo = style === 1
  const r = cargo ? 3.82 : 2.64
  const h = cargo ? 6.63 : 4.63
  const trim = cargo ? b.red : b.blue
  casing(
    b,
    f,
    7.11,
    [
      [y - h - 1, -r + 0.52, r - 0.52, 9.42, 0.353],
      [y - h + 0.71, -r, r, 10.36, 0.42],
      [y + h - 0.11, -r, r, 10.36, 0.42],
      [y + h + 1, -r + 0.58, r - 0.58, 9.33, 0.363],
    ],
    [p.frame, cargo ? p.rib : p.flank, trim],
  )
  const d = r * 2 - 1.16
  const outside = r - (fine ? 0.42 : 0),
    edge = outside - d * 0.5
  for (const s of signs)
    t.face(plate(s * (outside - edge * 0.5), y + 0.3, 10.36, edge, h * 2 - 0.82), p.frame, normal)
  t.face(plate(0, y - h + 1.075, 10.36, d, 0.73), p.frame, normal)
  t.face(plate(0, y + h - 0.775, 10.36, d, 1.33), p.frame, normal)
  g.sheet(cargo ? tile.shutter : tile.glazing, 0xdad9d0, plate(0, y, 10.36, d, h * 2 - 2.88), normal)
  box(trim, 0, y - h + 1.43, 10.36, 2 * r - 0.19, 0.747, 0.64)
  box(cargo ? b.warm : b.cool, 0, y - h + 1.43, 10.685, r * 1.5, 0.211, 0.085)
  box(p.frame, 0, y + h - 0.87, 10.34, 2 * r - 0.62, 1.67, 0.669)
  if (!fine) return
  legend(
    t,
    cargo ? label.cargo : label.lift,
    at(0, y + h - 0.89, 10.692),
    d - 0.22,
    (d - 0.22) * 0.25,
    0.42,
    f.right,
  )
  for (const s of signs) {
    box(p.frame, s * (r - 0.429), y, 10.344, 0.312, 2 * h - 2.71, 0.622, 0.041)
    for (const a of signs) {
      const h1 = y + a * (h - 1.283)
      const x = s * (r - 0.17)
      box(black, x, h1, 8.43, 0.63, 1.813, 1.71, 0.063)
      t.pipe(zinc, at(x - 0.213, h1, 8.567), at(x + 0.213, h1, 8.567), 0.497, 10)
      box(trim, x, h1, 9.367, 0.611, 0.834, 0.386, 0.05)
      t.pipe(alloy, at(x, h1, 9.47), at(x, h1, 9.717), 0.163, 8)
    }
  }
  if (!cargo) {
    box(p.frame, 0, y, 10.47, d, 0.446, 0.358, 0.037)
    for (const x of [-0.61, 0.61]) box(alloy, x, y, 10.442, 0.081, 2 * h - 2.87, 0.182)
  } else {
    for (let i = 0; i < 7; i++) box(p.frame, 0, y + (i - 3) * 1.271, 10.457, d, 0.143, 0.246)
    for (const x of [-2.91, 2.91]) box(b.warm, x, y + 0.11, 10.51, 0.131, 7.33, 0.205)
  }
}

function pipes(b: Vault, f: Basis, bottom: number, y: number) {
  const { ice, dry, p, g, t, fine } = b
  const { at, box } = f
  // On the ice face, steam lines travel inside an insulated cover. The
  // warm climates leave the elbows and breakaway collars exposed.
  const low = bottom + 3.16
  box(p.frame, 0, low, 7.47, 5.93, 2.48, 3.09)
  for (const s of signs) {
    const x = 1.11 * s
    if (ice) box(p.rib, x, (low - 10) * 0.5, 8.228, 2.01, -10 - low, 2.243, fine ? 0.164 : 0)
    else t.pipe(dry ? bronze : alloy, at(x, low, 8.126), at(x, -10.63, 8.126), 0.819, fine ? 14 : 6)
    if (!fine) continue
    for (let h = low + 5.49; h < -13; h += 8.317) {
      if (Math.abs(h - y) < 6.78) continue
      box(p.frame, x, h, 7.83, 2.146, 0.781, 3.276)
      box(p.trim, x, h, 9.471, 1.911, 0.37, 0.127)
    }
    const q = x * 1.75
    formedTube(
      t,
      zinc,
      [at(q, y + 3.72, 8.23), at(q, y + 3.72, 9.993), at(q, y + 8.55, 9.993), at(q, y + 8.55, 7.11)],
      0.173,
      0.44,
      9,
    )
    t.pipe(black, at(q, y + 6.321, 9.993), at(q, y + 6.781, 9.993), 0.297, 10)
  }
  casing(
    b,
    f,
    7.395,
    [
      [y - 4.865, -2.49, 2.49, 10.053, 0.215],
      [y - 3.17, -2.66, 2.66, 10.225, 0.265],
      [y + 4.19, -2.66, 2.66, 10.225, 0.265],
      [y + 4.865, -2.49, 2.49, 10.053, 0.215],
    ],
    [p.flank, p.frame, p.rib],
  )
  g.sheet(tile.equipment, 0xe9e3d8, f.plate(0, y + 0.51, 10.225, fine ? 4.79 : 5.32, 7.36), f.normal)
  box(p.frame, 0, y - 3.786, 10.27, 4.93, 1.27, 0.391)
  if (fine) legend(t, label.pressure, at(0, y - 3.77, 10.483), 4.22, 1.055, 0.39, f.right)
  box(b.warm, 0, y + 4.223, 10.34, 3.81, 0.21, 0.396)
  if (!fine) return
  for (const a of signs) {
    const u = 2.318 * a
    box(p.trim, u, y + 0.01, 10.29, 0.219, 8.953, 0.55, 0.065)
    for (const h of [-4.15, -2.78, 1.44, 4.05])
      t.pipe(alloy, at(u, y + h, 10.47), at(u, y + h, 10.649), 0.085, 6)
  }
}

export function hoist(b: Vault, f: Basis, head: boolean, foot: boolean) {
  guides(b, f, head, foot)
  const near = f.turn === 1
  const y = near ? (head ? -24.25 : -31.77) : foot ? (head ? -28.56 : -39.37) : -58.63
  if (b.style === 2) pipes(b, f, foot ? -58 : -88, y)
  else carriage(b, f, y)
}
