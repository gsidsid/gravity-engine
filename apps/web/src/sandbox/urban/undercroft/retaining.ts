import { tile } from '../../port/kit'
import { type V, type Coating } from '../../vessel/geometry'
import { basis, signs, type Vault, type Basis, zinc, alloy, down } from '../vaults/station'
import { stack } from '../plinths/frame'
import { room, landing } from './rooms'
import { walk, braces, services } from './walk'
import { bank, projection, seat, slope } from './bank'

// Transfer shafts line up with the four primary lifts on the streets
// above. Never randomise their positions between adjoining courses.
const axes = [
  [0.48, -0.24, -0.61, 0.39],
  [-0.39, 0.55, 0.18, -0.42],
  [0.27, -0.4, -0.55, 0.21],
  [-0.53, 0.35, 0.42, -0.26],
]
const sides = [0, 1, 2, 3]

// Consecutive courses meet on the same octagonal shoulder. No facing
// sits across an opening and no exposed top intersects the deck soffit.
function wall(b: Vault) {
  const { t, p, mid } = b
  const profile: [y: number, inset: number, finish: Coating][] = mid
    ? [
        [-100, seat, b.deck],
        [-94, 11.8, b.ash],
        [-84, 29, b.iron],
        [-16, 29, b.iron],
        [-6, 16, p.rib],
        [0, seat, b.ash],
      ]
    : [
        [-100, seat, b.deck],
        [-84, 13, b.ash],
        [-16, 13, b.iron],
        [0, seat, p.frame],
      ]
  const section = (y: number, d: number): V[] => {
    const x = 168 - d,
      z = 102 - d
    return [
      [-x + 6, y, z],
      [x - 6, y, z],
      [x, y, z - 6],
      [x, y, -z + 6],
      [x - 6, y, -z],
      [-x + 6, y, -z],
      [-x, y, -z + 6],
      [-x, y, z - 6],
    ]
  }
  let prev = section(-100, seat)
  t.face(prev, b.deck, down)
  for (let i = 1; i < profile.length; i++) {
    const [y, d, m] = profile[i]
    const ring = section(y, d)
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8,
        a = ring[j],
        c = ring[k]
      const out: V = [a[2] - c[2], 0, c[0] - a[0]]
      if (!mid && i === 2 && !(j % 2)) {
        const f = basis(b, j / 2),
          z = (j % 4 ? 168 : 102) - d
        const half = (j % 4 ? 102 : 168) - d - 6
        const x = axes[b.style][j / 2] * (j % 4 ? 102 : 168)
        const id = [tile.windows, tile.glazing, tile.offices, tile.ribbon][b.style]
        for (const s of signs) {
          const end = s * half
          const width = Math.abs(end - x) - 8.61
          const centre = end - s * width * 0.5
          if (x * s > 0) {
            // Heavier return at the short end, kept solid on the
            // engineering side. No enlarged vent sheet at long range.
            t.face(f.plate(centre, -50, z, width, 68), b.style === 3 ? p.frame : b.ash, f.normal)
            continue
          }
          const transfer = [-47, -41, -54, -45][b.style] + (j === 2 || j === 4 ? 6 : -6)
          const low = transfer - 7.7,
            high = transfer + 7.7
          b.g.sheet(id, 0xc5c8cb, f.plate(centre, (high - 16) * 0.5, z, width, -16 - high), f.normal)
          t.face(
            f.plate(centre, transfer, z, width, high - low),
            b.style === 3 ? b.red : p.frame,
            f.normal,
          )
          if (b.style === 3)
            t.face(f.plate(centre, (low - 84) * 0.5, z, width, low + 84), b.iron, f.normal)
          else
            b.g.sheet(
              tile.offices,
              0xc5c8cb,
              f.plate(centre, (low - 84) * 0.5, z, width, low + 84),
              f.normal,
            )
        }
        t.face(f.plate(x, -50, z, 17.22, 68), b.stone, f.normal)
      } else {
        // The sky-facing edge of a tier picks up daylight. The opposite
        // edge returns into the neighbouring overhang and stays dark.
        const base = mid ? [0.49, 1.08, 0.67, 0.41, 0.53] : [0.43, 0.69, 0.42]
        const top = mid ? [1.08, 0.58, 0.48, 0.53, 0.71] : [0.91, 0.52, 0.67]
        slope(b, [prev[j], prev[k], c, a], out, j % 2 ? p.frame : m, base[i - 1], top[i - 1])
      }
    }
    prev = ring
  }
}

function spine(b: Vault, f: Basis, x: number, u: number, r: number) {
  const { p, style, fine } = b
  const back = r - 31.62
  // Continuous shaft and independent shoulders, pitched into the lower
  // city above and below. The load line stays fixed even where two uses
  // meet, so a break in the windows never looks like a gap in the pier.
  stack(
    fine ? b : { ...b, mid: false },
    f,
    [
      [-100, x - u, x + u, back, r - seat, 2.11],
      [-81, x - u * 0.92, x + u * 0.92, back, r - 7.48, 1.54],
      [-21, x - u * 0.92, x + u * 0.92, back, r - 7.48, 1.54],
      [0, x - u, x + u, back, r - seat, 2.11],
    ],
    [b.ash, p.frame, b.stone],
  )
  const edge = style === 2 ? b.blue : style === 3 ? p.trim : p.rib
  for (const s of signs) {
    const q = x + s * (u * 0.92 - 2.09)
    f.box(edge, q, -51, r - 7.01, 2.43, 62.47, 2.78)
    if (!fine) continue
    f.box(p.frame, q, -51, r - 5.674, 0.663, 60.08, 0.753)
    for (const y of [-78.41, -61.7, -29.12, -23.51]) {
      f.box(p.flank, q, y, r - 5.92, 2.684, 0.809, 1.36)
      for (const a of signs)
        b.t.pipe(zinc, f.at(q + 0.951 * a, y, r - 5.61), f.at(q + 0.951 * a, y, r - 4.99), 0.19, 7)
    }
  }
}

type Band = [
  primary: number,
  lower: number,
  upperSill: number,
  upperLintel: number,
  lowerSill: number,
  lowerLintel: number,
  cut: number,
  shift: number,
]
const family: Band[][] = [
  [
    [0, 1, -38, -19, -76, -54, 0.94, 0.23],
    [1, 0, -32, -21, -74, -48, 0.71, 0.04],
  ],
  [
    [1, 3, -34, -18, -81, -53, 0.66, 0.07],
    [2, 1, -43, -19, -78, -61, 0.91, 0.27],
  ],
  [
    [2, 1, -48, -16, -80, -63, 0.89, 0.36],
    [0, 2, -35, -22, -79, -48, 0.68, 0.02],
  ],
  [
    [3, 4, -35, -20, -81, -51, 0.81, 0.09],
    [4, 3, -40, -24, -74, -58, 0.61, 0.24],
  ],
]

// On a service face the longer bay runs low, on a public face it
// projects above the street. The two occupied banks trade width and
// projection across the void, leaving the masonry visible between them.
function frontage(b: Vault, f: Basis, second: boolean, approach: boolean) {
  const { style, fine, t, p } = b
  const flank = !!(f.turn % 2)
  const half = flank ? 102 : 168,
    r = flank ? 168 : 102
  const x = axes[style][f.turn] * half
  const u = Math.min(half * 0.125, [10.2, 14.7, 19, 22][style])
  const sign = x > 0 ? -1 : 1
  const alternate = second !== (f.turn === 1 || f.turn === 2)
  const [upper, lower, walkY, hi, sill, lowTop, cut, shift] = family[style][+alternate]
  const gap = half - 36.2 + Math.abs(x) - u
  const at = (distance: number) => x + sign * (distance + u)
  const range = (from: number, to: number): [number, number] =>
    sign > 0 ? [at(from), at(to)] : [at(to), at(from)]
  const upperZ = r - (alternate ? 12.21 : 9.05)
  const lowerZ = r - (alternate ? 5.41 : 14.31)
  const back = r - 31.26
  const stop = gap * cut
  const point = at(stop - 7.95)
  const [start, end] = range(-u - 5.46, stop - 0.92)
  // The exchanger takes its length from the inhabited wing. Keep the
  // transfer stair beside the shaft and the corner corbel entirely free.
  const limit = Math.min(gap - 6.9, stop + (gap - stop) * 0.44)
  bank(b, f, r, range(1.48, limit), sign > 0, approach)
  if (approach) {
    projection(b, f, [x - u * 0.92, x + u * 0.92], -100, 0, r - 7.48, back, -2)
    projection(b, f, range(-1.95, stop), walkY, hi, upperZ, back, upper)
    projection(b, f, range(shift * gap, gap), sill, lowTop, lowerZ, back, lower)
    projection(b, f, [start, end], walkY - 1.82, walkY, r - 1.42, upperZ, -1)
    const free = half - 36.2 - Math.abs(x) - u
    if (free > 27)
      projection(
        b,
        f,
        range(-2 * u - free, -2 * u + 1.43),
        -65,
        alternate ? -30 : -42,
        r - 13.73,
        back,
        style === 3 ? 4 : 2,
      )
    return
  }
  spine(b, f, x, u, r)
  room(b, f, ...range(-1.95, stop), walkY, hi, back, upperZ, upper)
  room(b, f, ...range(shift * gap, gap), sill, lowTop, back, lowerZ, lower)

  // A through walk with two doors, one into the lift and the other in
  // the gallery. The old circulation data lies on the deck 32m above.
  walk(b, f, start, end, walkY, r - 1.42, r - upperZ + 0.71, upper)
  landing(b, f, x, walkY, r - 7.34, upper)
  landing(b, f, point, walkY, upperZ, upper)
  braces(b, f, start, end, walkY, r - 1.41, back)

  // An offset operations room occupies the free end. Very short flanks
  // leave this open so that the upper room's side wall remains visible.
  const small = half - 36.2 - Math.abs(x) - u
  if (small > 27) {
    const l = Math.min(at(-2 * u - small), at(-2 * u + 1.43)),
      q = Math.max(at(-2 * u - small), at(-2 * u + 1.43))
    room(b, f, l, q, -65, alternate ? -30 : -42, back, r - 13.73, style === 3 ? 4 : 2)
    if (fine) services(b, f, l + 0.71, q - 0.71, -73.93, r - 25.83)
  }
  const [a, c] = range(0, Math.max(0, shift * gap - 2.72))
  if (c - a > 20) services(b, f, a, c, sill + 8.12, r - 25.66)
  if (!fine) return
  // One heavy bracket, placed beside the chamber instead of crossing
  // the window bank. Keep the light in the lee of the folded lintel.
  const support = at(stop + (gap - stop) * 0.51)
  if (gap - stop > 13) {
    t.beam(
      p.rib,
      f.at(support, lowTop - 0.51, lowerZ - 2.71),
      f.at(support, -12.68, r - 24.53),
      2.41,
      3.27,
    )
    t.beam(
      alloy,
      f.at(support, lowTop + 0.77, lowerZ - 1.12),
      f.at(support, -12.54, r - 22.52),
      0.41,
      0.62,
    )
  }
  if (style === 3) {
    const [l, q] = range(5.62, stop - 2.83)
    services(b, f, l, q, hi + 4.62, r - 23.67)
  }
}

// The clipped corners form heavy inclined load heads. A return carried
// on the adjacent elevation makes these read diagonally from a street.
function hinge(b: Vault, f: Basis) {
  const tall = f.turn % 2 === 1
  const x = (tall ? 102 : 168) - 25
  const r = tall ? 168 : 102
  stack(
    b.fine ? b : { ...b, mid: false },
    f,
    [
      [-97, x - 11, x + 9, r - 41, r - 8.23, 3],
      [-72, x - 12.2, x + 6.71, r - 39, r - 16.32, 3.23],
      [-33, x - 8.43, x + 4.92, r - 40, r - 11.56, 2.62],
      [-8, x - 11.2, x + 8.4, r - 41, r - 4.73, 3.65],
    ],
    [b.ash, b.p.frame, b.stone],
  )
  if (!b.fine) return
  for (const y of [-66, -43]) {
    f.box(b.p.frame, x - 2, y, r - 14, 13.77, 2.61, 9.22)
    f.box(b.cool, x - 2, y, r - 9.31, 9.81, 0.24, 0.24)
  }
}

export function retaining(b: Vault, second: boolean, approach = false) {
  wall(b)
  if (!b.mid) return
  for (const i of sides) {
    const face = basis(b, i)
    if (!approach) hinge(b, face)
    frontage(b, face, second, approach)
  }
}
