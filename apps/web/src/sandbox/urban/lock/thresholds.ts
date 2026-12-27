import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { letters } from '../../frontage/sign'
import { type V } from '../../vessel/geometry'
import { type Bank, steel, edge, black, iron, warm, sides } from './survey'

export function caption(b: Bank, u: number, y: number, z: number, row: number, size: number) {
  const p = (x: number, h: number) => b.at(u + size * x, y + size * h, z)
  b.site.g.sheet(
    tile.workshop,
    0xffffff,
    [p(-0.5, 0.117), p(0.5, 0.117), p(0.5, -0.117), p(-0.5, -0.117)],
    b.forward,
    row,
  )
}

// A cut in the airlock casing. Each folded return keeps its four reveals
// through the sill. The closing leaves sit well behind the exterior lens.
export function airlock(b: Bank, x: number, h: number, v: number, code: string) {
  const { g, skin, lamp, edge: trim, theme } = b.site
  const ring = (r: number, t: number, z: number): V[] =>
    [
      [-r, 0],
      [-r, t - 0.48],
      [-r + 0.48, t],
      [r - 0.48, t],
      [r, t - 0.48],
      [r, 0],
    ].map(([a, c]) => b.at(x + a, h + c, v + z))
  let prev = ring(2.61, 4.27, -1.54)
  const out = [b.n(-1, 0, 0), b.n(-1, 1, 0), b.n(0, 1, 0), b.n(1, 1, 0), b.n(1, 0, 0)]
  for (const [r, t, z, m, side] of [
    [2.61, 4.27, 1.29, iron, 1],
    [2.3, 3.96, 1.61, skin, 0],
    [2.18, 3.84, 1.61, trim, 0],
    [2.07, 3.73, 1.47, black, 0],
    [2.07, 3.73, 0.42, steel, -1],
  ] as const) {
    const next = ring(r, t, z)
    for (let i = 0; i < 5; i++)
      g.g.face(
        [prev[i], prev[i + 1], next[i + 1], next[i]],
        m,
        side === 0 ? b.forward : side === 1 ? out[i] : [-out[i][0], -out[i][1], -out[i][2]],
      )
    prev = next
  }
  g.g.face(prev, black, b.forward)
  for (const s of sides) {
    const a = x + s * 1.017
    b.panel(tile.door, a - 0.938, a + 0.938, h + 0.035, h + 3.28, v + 0.47)
    b.stripe(metal.glass(), a - 0.73, a + 0.73, h + 1.63, h + 2.26, v + 0.498)
    b.beam(lamp, [x + s * 2.232, h + 0.67, v + 1.63], [x + s * 2.232, h + 2.63, v + 1.63], 0.079, 0.067)
    b.beam(iron, [x + 2.49 * s, h + 2.913, v + 1.04], [x + 2.49 * s, h + 4.39, v + 2.187], 0.167, 0.227)
  }
  b.beam(
    theme === 'ice' ? trim : iron,
    [x - 2.91, h + 4.46, v + 1.43],
    [x + 2.91, h + 4.46, v + 1.43],
    0.53,
    2.21,
    0.094,
  )
  b.beam(lamp, [x - 1.78, h + 4.183, v + 2.005], [x + 1.78, h + 4.183, v + 2.005], 0.091, 0.109)
  b.beam(iron, [x + 2.29, h + 1.36, v + 1.71], [x + 2.58, h + 1.36, v + 1.71], 0.43, 0.278, 0.057)
  b.stripe(lamp, x + 2.331, x + 2.52, h + 1.35, h + 1.49, v + 1.857)
  letters(g, code, b.at(x, h + 4.46, v + 2.578), b.right, [0, -1, 0], 0.388, 0xfff1c6, true)
}

// Standard 20-foot pallet, locked down in the same four castings at
// receiving, handover and quayside. The rib depth belongs to the stock.
export function freight(b: Bank, u: number, h: number, v: number) {
  const { detail, edge: trim, skin, livery } = b.site
  const l = u - 3.035,
    r = u + 3.035
  if (!detail) {
    b.beam(iron, [l, h + 0.216, v], [r, h + 0.216, v], 0.432, 2.466)
    b.beam(livery, [l, h + 1.581, v], [r, h + 1.581, v], 2.3, 2.39)
    b.panel(tile.container, l + 0.16, r - 0.16, h + 0.51, h + 2.63, v + 1.224)
    return
  }
  for (const s of sides) {
    const x = u + 2.951 * s
    b.beam(black, [x, h + 0.35, v - 1.212], [x, h + 0.35, v + 1.24], 0.23, 0.23)
    b.beam(edge, [x, h + 0.19, v + 1.2], [x, h + 2.72, v + 1.2], 0.154, 0.15)
    b.beam(steel, [x, h + 2.711, v - 1.198], [x, h + 2.711, v + 1.247], 0.106, 0.236)
    b.stripe(warm, x - 0.065, x + 0.065, h + 0.31, h + 0.45, v + 1.29)
  }
  for (const y of [0.54, 2.626]) b.beam(trim, [l, h + y, v + 1.234], [r, h + y, v + 1.234], 0.131, 0.121)
  for (let j = 0; j < 7; j++) {
    const x = l + 0.45 + j * 0.86
    b.beam(steel, [x, h + 0.57, v + 1.221], [x, h + 2.59, v + 1.221], 0.043, 0.089)
  }
  b.beam(skin, [u + 1.76, h + 1.886, v + 1.28], [u + 2.539, h + 1.886, v + 1.28], 0.447, 0.109)
  letters(b.site.g, 'C2', b.at(u + 2.14, h + 1.886, v + 1.35), b.right, [0, -1, 0], 0.29, 0x2f3a38)
}
