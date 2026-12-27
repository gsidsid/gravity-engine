import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { formedTube } from '../../port/metalwork'
import { type Vault, type Basis, signs, black, alloy, bronze, zinc } from '../vaults/station'
import { stack } from '../plinths/frame'
import { casing, louvre } from './frame'

// A service walk is set into the actual sill, not painted along the wall.
// The blue edge lights on the transfer side face down through the grating.
function balcony(b: Vault, f: Basis, x: number, y: number, w: number) {
  const { p, t, g } = b
  const { at, box } = f
  box(p.frame, x, y - 0.29, 9.49, w, 0.62, 2.34, 0.092)
  box(b.ash, x, y - 0.04, 9.72, w - 0.14, 0.21, 1.76)
  box(black, x, y - 0.27, 10.664, w - 0.84, 0.29, 0.165)
  box(b.style === 1 ? b.warm : b.cool, x, y - 0.27, 10.75, w - 0.96, 0.099, 0.052)
  const n = Math.ceil(w / 2.53)
  for (let j = 0; j <= n; j++) {
    const a = x + (w - 0.27) * (j / n - 0.5)
    box(alloy, a, y + 0.53, 10.57, 0.115, 1.29, 0.112)
    if (j % 2 === 0) {
      t.beam(p.rib, at(a, y - 0.32, 10.34), at(a, y - 1.63, 7.82), 0.266, 0.241)
      box(p.trim, a, y - 0.37, 10.55, 0.38, 0.546, 0.274)
    }
  }
  const edge = w * 0.5 - 0.09
  t.pipe(alloy, at(x - edge, y + 1.128, 10.57), at(x + edge, y + 1.128, 10.57), 0.074, 7)
  box(p.frame, x, y + 0.52, 10.59, w - 0.18, 0.113, 0.088)
  for (const s of signs) {
    const a = x + s * (w * 0.5 - 0.138)
    box(p.rib, a, y + 1.128, 9.54, 0.134, 0.119, 2.188)
    box(p.frame, a, y + 0.52, 9.54, 0.115, 0.119, 2.177)
  }
  // Louvered locked maintenance exit behind the rail.
  const door = x - w * 0.24
  box(black, door, y + 1.51, 9.08, 1.79, 3.09, 0.54)
  g.sheet(tile.door, 0xeee4d2, f.plate(door, y + 1.492, 9.365, 1.601, 2.83), f.normal)
  box(p.rib, door, y + 3.039, 9.21, 2.11, 0.21, 0.86, 0.045)
  box(b.warm, door, y + 2.921, 9.48, 1.47, 0.061, 0.142)
}

// A bank of rooms. The lower transfer concourse overhangs the stone
// shoe. Its deep returns hide the open cable tray from the streets.
function wing(b: Vault, f: Basis, x: number, low: number, w: number, n: number, main: boolean) {
  const { p, g, t, fine, style } = b
  const { at, box, plate, normal } = f
  const a = x - w * 0.5,
    c = x + w * 0.5,
    high = low + 4.44 * n
  const color = style === 0 ? b.stone : style === 1 ? p.flank : b.ash
  const band = style === 0 ? b.blue : style === 1 ? b.red : p.rib
  const surface = style === 2 && !main ? tile.vent : style === 1 ? tile.transit : tile.ribbon
  const z = main ? 8.83 : 8.58
  casing(
    b,
    f,
    4.69,
    [
      [low - 4.57, a + 1.34, c - 1.11, 6.87, 0.55],
      [low - 0.46, a, c, z, 0.853],
      [high, a, c, z, 0.853],
      [high + 1.21, a + 0.29, c - 0.58, z - 0.91, 0.76],
    ],
    [band, color, p.frame],
  )
  const field = w - 2.18
  const jamb = fine ? 1.09 - 0.853 : 1.09
  for (const s of signs) {
    t.face(
      plate(x + s * (field + jamb) * 0.5, (low + high - 0.46) * 0.5, z, jamb, high - low + 0.46),
      color,
      normal,
    )
  }
  for (let i = 0; i < n; i++) {
    const y = low + 4.44 * (i + 0.5)
    const vent = style === 2 && i % 3 === 2
    const skin = vent ? tile.vent : surface
    const sill = i === 0 ? low - 0.46 : y - 2.815
    t.face(plate(x, (sill + y - 1.625) * 0.5, z, field, y - 1.625 - sill), p.frame, normal)
    g.sheet(skin, 0xe1e2da, plate(x, y, z, field, 3.25), normal)
    if (i === n - 1) t.face(plate(x, high - 0.2975, z, field, 0.595), p.frame, normal)
    if (fine || i === n - 1 || !(i % 2))
      box(i === n - 1 ? band : p.rib, x, y + 1.917, z + 0.27, field + 0.71, 0.51, 1.12)
    if (!fine) continue
    // Sill, drip rail, lipped vertical glazing stops and a light within
    // the overhang. The inside faces of the jambs stay visibly shaded.
    box(black, x, y - 1.66, z + 0.199, field + 0.2, 0.101, 0.456)
    box(alloy, x, y - 1.768, z + 0.264, field + 0.39, 0.118, 0.658)
    box(p.frame, x, y + 1.677, z + 0.752, field + 0.39, 0.185, 0.179)
    if (vent || skin === tile.vent) {
      for (let k = 0; k < 5; k++) box(alloy, x, y - 1.29 + k * 0.638, z + 0.151, field, 0.165, 0.384)
    } else {
      for (let k = 1; k < 4; k++) {
        const u = x + field * (k / 4 - 0.5)
        box(p.frame, u, y, z + 0.138, 0.113, 3.38, 0.347)
        box(p.rib, u, y, z + 0.318, 0.069, 3.19, 0.077)
      }
      if (i % 3 === 0) box(b.cool, x + 0.27, y + 1.632, z + 0.61, field * 0.58, 0.067, 0.134)
    }
  }
  for (const s of signs) {
    const q = x + s * (w * 0.5 - 0.928)
    box(color, q, (low + high) * 0.5, z - 0.126, 0.637, high - low + 1.13, 1.27)
    if (!fine) continue
    box(p.frame, q + s * 0.093, (low + high) * 0.5, z + 0.471, 0.372, high - low + 0.16, 0.284)
    for (let j = 0; j < n; j++) box(alloy, q, low + 4.44 * j + 0.37, z + 0.419, 0.69, 0.217, 0.491)
  }
  const sign = main
    ? style === 0
      ? label.lift
      : style === 1
        ? label.cargo
        : label.regulator
    : label.pressure
  const span = main ? 5.7 : 4.15
  const y = low - 1.57
  box(black, x, y, z - 0.31, span + 0.32, span * 0.25 + 0.33, 1.31)
  if (!fine) return
  legend(t, sign, at(x, y, z + 0.374), span, span * 0.25, 0.36, f.right)
  if (main) balcony(b, f, x, low, w - 1.95)
  for (const s of signs) {
    const u = x + s * (w * 0.5 - 1.391)
    t.beam(p.frame, at(u, low + 0.08, z + 0.22), at(u * 0.88, low - 4.42, 5.96), 0.714, 0.58)
    box(p.frame, u, low - 0.23, z + 0.126, 0.719, 0.583, 0.49)
    for (const k of [-1, 1])
      t.pipe(
        zinc,
        at(u + k * 0.169, low - 0.23, z + 0.23),
        at(u + k * 0.169, low - 0.23, z + 0.461),
        0.092,
        6,
      )
  }
}

function footing(b: Vault, f: Basis) {
  const { t, p, fine } = b
  // The bedrock survey extends below the lowest point of the whole
  // block. No door, stair or unique "ground line" can be assumed here.
  // The knees disappear progressively into an uneven street or cliff.
  for (const side of signs) {
    const x = side * 6.45
    stack(
      fine ? b : { ...b, mid: false },
      f,
      [
        [-96, x - 2.98, x + 2.98, 6.39, 10.81, 0.49],
        [-64, x - 2.84, x + 2.84, 6.39, 10.63, 0.47],
        [-47.5, x - 2.23, x + 2.23, 4.22, 10.61, 0.59],
        [-42, x - 1.48, x + 1.48, 4.22, 7.45, 0.55],
      ],
      [b.deck, b.stone, p.rib],
    )
    f.box(p.frame, x, -53.64, 10.48, 1.558, 13.65, 0.472)
    f.box(p.trim, x, -48.99, 10.67, 1.142, 2.19, 0.239)
    if (!fine) continue
    for (const y of [-59.62, -53.15, -49.23]) {
      f.box(p.frame, x, y, 10.567, 2.14, 0.433, 0.421)
      for (const a of signs)
        t.pipe(zinc, f.at(x + a * 0.83, y, 10.73), f.at(x + a * 0.83, y, 10.904), 0.14, 7)
    }
  }
  if (!fine) return
  for (const s of signs) {
    const x = 2.53 * s
    formedTube(
      t,
      bronze,
      [f.at(x, -66, 8.22), f.at(x, -66, 10.31), f.at(x, -46.63, 10.31), f.at(x, -46.63, 5.19)],
      0.192,
      0.493,
      9,
    )
    for (const y of [-61.23, -54.82, -48.37]) {
      f.box(p.frame, x, y, 9.25, 0.98, 0.474, 2.611)
      t.pipe(alloy, f.at(x, y - 0.344, 10.31), f.at(x, y + 0.344, 10.31), 0.287, 9)
    }
  }
}

export function exchange(b: Vault, f: Basis, head: boolean, foot: boolean) {
  const { style, p } = b
  const aft = f.turn === 2
  // Even on level terrain 37m of the pier is buried. Keep the transfer
  // decks up in the visible part of a single short draw.
  const short = head && foot
  // The main exchange and the return side provide staggered routes.
  // Lower rooms occupy the free span between the lift and its buttresses.
  if (style === 0) {
    wing(
      b,
      f,
      aft ? 1.32 : -0.84,
      aft ? -32 : short ? -33.56 : -38,
      aft ? 12.16 : 14.81,
      aft ? 3 : short ? 4 : 5,
      true,
    )
    if (!foot) wing(b, f, aft ? -1.79 : 1.61, aft ? -76 : -71, 11.85, aft ? 6 : 4, false)
  } else if (style === 1) {
    wing(
      b,
      f,
      aft ? -1.882 : 1.29,
      aft ? -31 : short ? -33.42 : -41,
      aft ? 9.13 : 11.34,
      aft || short ? 3 : 4,
      true,
    )
    if (!foot) wing(b, f, aft ? 1.51 : -0.41, aft ? -65 : -77, 13.2, aft ? 3 : 2, false)
  } else {
    wing(
      b,
      f,
      aft ? -0.44 : 0.35,
      aft ? (short ? -34.56 : -39) : -34,
      13.49,
      aft && !short ? 4 : 3,
      true,
    )
    if (!foot) wing(b, f, aft ? 0.71 : -0.49, aft ? -76 : -74, 13.63, 5, false)
  }
  if (foot) footing(b, f)
  else {
    const y = style === 1 ? (aft ? -44 : -59) : -46.21
    louvre(b, f, 0, y, 7.331, 10.37, 1.83, 1.56, tile.vent)
  }
  if (!head) return
  const x = b.dry ? 3.46 : b.ice ? 2.91 : 4.12
  for (const s of signs) {
    b.t.beam(b.ash, f.at(x * s, -14.24, 5.66), f.at(s * 6.99, -3.04, 9.01), 1.73, 1.89)
    f.box(p.frame, s * 6.91, -4.41, 9.27, 2.83, 1.61, 2.69)
    f.box(b.warm, s * 6.91, -4.39, 10.613, 1.72, 0.264, 0.241)
  }
}
