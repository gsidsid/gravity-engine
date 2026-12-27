import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { basis, building, signs, type Vault, type Basis, black, zinc } from '../vaults/station'
import { stack, type Level } from '../plinths/frame'
import { exchange } from './exchange'
import { hoist } from './hoist'
import { casing } from './frame'
import { type V, Y } from '../../vessel/geometry'

/** A short saddle INSIDE the bottom floor of a suspended vault. The two
 * shear walls begin at local x=11.5..11.92. The 22m shaft alone cannot
 * reach them. This key is entirely above the narrow reservation. */
export function crosshead(g: Works, theme: PortTheme, lod: number) {
  const b = building(g, theme, 0, lod)
  const f = basis(b, 0)
  stack(
    b,
    f,
    [
      [0, -9.85, 9.85, -4.81, 4.81, 0.68],
      [2.36, -13.94, 13.94, -4.52, 4.52, 0.53],
      [4.24, -14.32, 14.32, -4.52, 4.52, 0.53],
    ],
    [b.p.rib, b.iron],
  )
  if (!b.mid) return
  for (const side of signs) {
    const x = side * 9.28
    f.box(b.ash, x, 1.27, 0, 3.04, 2.42, 13.31)
    for (const i of signs) {
      const z = i * 5.46
      b.t.beam(b.p.frame, [x, 0.84, z], [side * 13.41, 3.35, z], 1.49, 1.12)
      f.box(b.p.trim, x, 1.47, z, 3.24, 0.55, 2.54)
      f.box(b.warm, x, 1.45, i * 6.747, 1.58, 0.18, 0.145)
    }
  }
}

// One plate register for every segment. Landings in the middle of long
// shafts couple on a plane with the same cut on both faces at every LOD.
function section(y: number, x: number, z: number, k: number): Level {
  return [y, -x, x, -z, z, k]
}
function spine(b: Vault, f: Basis, head: boolean, foot: boolean) {
  const { p, iron, mid, style } = b
  // At a distance the two guide rails and their housing merge into the
  // main silhouette. Keep their actual bulk and leave the recessed lift
  // face visible. Repeating the head finish on every intermediate joint
  // used to break each shaft into a stack of isolated coloured spools.
  const width = mid ? 6.65 : 9.88,
    depth = mid ? 6.08 : 8.57
  const room = !head ? b.ash : style === 0 ? p.flank : style === 1 ? p.rib : b.stone
  const bottom = foot ? section(-100, 10.83, 10.76, 1.54) : section(-100, 9.31, 8.61, 1.14)
  const top = head ? section(0, 10.84, 10.79, 1.65) : section(0, 9.31, 8.61, 1.14)
  const toe = section(foot ? -52 : -84, width, depth, 1.18),
    shoulder = section(-15, width, depth, 1.18)
  const base = section(foot ? -73 : -94, foot ? 10.35 : 8.93, foot ? 9.86 : 8.22, 1.68)
  if (!mid) {
    const ring = ([y, l, r, a, c]: Level): V[] => [
      [l, y, c],
      [r, y, c],
      [r, y, a],
      [l, y, a],
    ]
    const planes = foot ? [bottom, base, toe, shoulder, top] : [bottom, toe, shoulder, top]
    const sides = [0, 1, 2, 3].map((i) => basis(b, i))
    let lo = ring(bottom)
    // Close the underside where the neighbouring LOD can have clipped corners.
    b.t.face(lo, b.iron, [0, -1, 0])
    for (let j = 1; j < planes.length; j++) {
      const hi = ring(planes[j])
      for (const side of sides) {
        const i = side.turn,
          k = (i + 1) % 4
        const plate = [hi[i], hi[k], lo[k], lo[i]]
        if (planes[j] === shoulder) {
          if (i % 2) b.g.sheet(style === 1 ? tile.rib : tile.offices, 0xd1dad5, plate, side.normal)
          else {
            // Solid side piers carry the splayed head over the lights.
            const y = 0.5 * (toe[0] + shoulder[0]),
              h = shoulder[0] - toe[0]
            for (const s of signs) {
              b.t.face(side.plate(s * (width - 1.37), y, depth, 2.74, h), p.rib, side.normal)
            }
            b.g.sheet(
              style === 2 ? tile.vent : tile.windows,
              0xd1dad5,
              side.plate(0, y, depth, 2 * width - 5.48, h),
              side.normal,
            )
          }
        } else if (head && planes[j] === top && !(i % 2)) {
          // Splayed cheeks take the upper slab in compression. The
          // trapezoidal service head is part of this face, not an overlay.
          const left = side.at(-4.38, shoulder[0], depth)
          const right = side.at(4.38, shoulder[0], depth)
          const a = side.at(-6.92, 0, top[4]),
            c = side.at(6.92, 0, top[4])
          b.t.face([hi[i], a, left, lo[i]], p.rib, side.normal)
          b.t.face([hi[k], c, right, lo[k]], p.rib, side.normal)
          b.g.sheet(tile.vent, 0x7f8988, [a, c, right, left], side.normal)
        } else
          b.t.face(
            plate,
            planes[j] === top ? room : planes[j] === toe && foot ? p.rib : b.ash,
            side.normal,
          )
      }
      lo = hi
    }
    b.t.face(lo, p.frame, Y)
    return
  }
  stack(
    b,
    f,
    [bottom, base, toe, shoulder, section(-4, head ? 10.37 : 8.99, head ? 9.93 : 8.11, 1.62), top],
    [b.ash, foot ? p.rib : b.ash, iron, room, p.frame],
  )
  for (const sign of signs) {
    const y = sign === 1 ? -3.22 : foot ? -71.95 : -96.52
    const x = sign === 1 ? (head ? 10.63 : 9.43) : foot ? 10.65 : 9.43
    const z = sign === 1 ? (head ? 10.25 : 8.5) : foot ? 10.33 : 8.5
    if (b.fine)
      stack(
        b,
        f,
        [
          section(y - 0.78, x - 0.16, z - 0.16, 1.61),
          section(y - 0.46, x, z, 1.63),
          section(y + 0.56, x, z, 1.63),
        ],
        [b.iron, sign > 0 ? p.rib : p.frame],
      )
    else
      stack(
        b,
        f,
        [section(y - 0.46, x, z, 1.63), section(y + 0.56, x, z, 1.63)],
        [sign > 0 ? p.rib : p.frame],
      )
    if (!b.fine) continue
    for (let i = 0; i < 4; i++) {
      const side = basis(b, i)
      const span = i % 2 ? z : x,
        d = i % 2 ? x : z
      for (const a of signs) {
        const q = (span - 3.91) * a
        side.box(black, q, y + 0.06, d + 0.013, 2.93, 0.68, 0.19)
        for (const j of [-1, 0, 1])
          b.t.pipe(
            zinc,
            side.at(q + 1.045 * j, y + 0.06, d + 0.07),
            side.at(q + 1.045 * j, y + 0.06, d + 0.21),
            0.172,
            6,
          )
      }
    }
  }
}

// A complete quarter-turn elevation for the distant profile. Keep the
// ledges and lit transfer floor even before the close prototype is ready.
function distant(b: Vault, f: Basis, foot: boolean) {
  const { g, p, style } = b
  const at = f.turn === 0 ? 0 : 1
  const high = style === 0 ? -20 - at * 8 : style === 1 ? -24 + at * 6 : -17 - at * 4
  const low = foot ? -49 : high - (style === 0 ? 27 : style === 1 ? 15 : 22)
  const x = (style === 0 ? -1.22 : style === 1 ? 1.52 : 0.51) * (at ? -1 : 1)
  const w = style === 0 ? 7.67 : style === 1 ? 6.69 : 7.28
  casing(
    b,
    f,
    4.11,
    [
      [low - 5, x - w + 1.2, x + w - 1.2, 7.43, 0.41],
      [low, x - w, x + w, 10.15, 0.68],
      [high, x - w, x + w, 10.15, 0.68],
    ],
    [p.frame, style === 2 ? b.ash : b.stone],
  )
  g.sheet(
    style === 2 ? tile.vent : style === 1 ? tile.glazing : tile.windows,
    0xd1d9d2,
    f.plate(x, (low + high + 0.29) * 0.5, 10.15, w * 2, high - low - 0.29),
    f.normal,
  )
  b.t.face(f.plate(x, low + 0.145, 10.15, w * 2, 0.29), style === 1 ? b.warm : b.cool, f.normal)
}

// Past the range of the overhead rooms, a 20m pier is only a few
// pixels wide. Omit the windows rather than stretching them over 1km.
export function horizonBearing(g: Works, theme: PortTheme) {
  const b = building(g, theme, 0, 0)
  stack(
    b,
    basis(b, 0),
    [
      section(-100, 10.83, 10.76, 0),
      section(-75, 9.64, 9.24, 0),
      section(-65, 9.88, 8.57, 0),
      section(-9, 9.88, 8.57, 0),
      section(0, 10.84, 10.79, 0),
    ],
    [b.ash, b.p.rib, b.iron, b.p.flank],
  )
}

/** One normalised 100m draw of the lift. 0 is a short single span,
 * 1 the upper winch, 2 a through run and 3 the rock socket. Only the
 * upper run and the foot carry end hardware. */
export function occupiedBearing(g: Works, theme: PortTheme, style: number, lod: number, piece = 0) {
  const b = building(g, theme, style, lod)
  const head = piece < 2,
    foot = piece === 0 || piece === 3
  spine(b, basis(b, 0), head, foot)
  for (const i of [0, 2]) {
    const f = basis(b, i)
    if (!lod) {
      distant(b, f, foot)
      continue
    }
    exchange(b, f, head, foot)
    hoist(b, basis(b, i + 1), head, foot)
  }
}
