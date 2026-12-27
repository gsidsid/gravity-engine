import { tile } from '../../port/kit'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Vault, type Basis, basis, down, alloy } from '../vaults/station'

/** Coordinates in the elevation's own frame. A positive return trims the
 * four corners, preserving the entire bearing rectangle when zero. */
export type Level = [
  height: number,
  left: number,
  right: number,
  back: number,
  front: number,
  cut: number,
]
// A finish set names the glazing or cladding on each of the four actual
// shell faces. A distant gallery carries the same inhabited windows and
// mechanical returns as the near model, without another coincident skin.
type Inset = readonly [front: number, right: number, back: number, left: number]
export function stack(
  b: Vault,
  f: Basis,
  levels: Level[],
  finishes: Coating[],
  insets?: readonly (Inset | null)[],
) {
  const { t, mid } = b
  const ring = ([y, l, r, a, c, k]: Level): V[] => {
    const cut = mid ? k : 0
    const corners = [
      [l, y, c],
      [r, y, c],
      [r, y, a],
      [l, y, a],
    ]
    if (!mid) return corners.map(([x, y, z]) => f.at(x, y, z))
    // At a bearing pad each cut closes to a point. The transition fan
    // below emits only the surviving triangle for a closed corner.
    if (!cut)
      return [
        f.at(l, y, c),
        f.at(r, y, c),
        f.at(r, y, c),
        f.at(r, y, a),
        f.at(r, y, a),
        f.at(l, y, a),
        f.at(l, y, a),
        f.at(l, y, c),
      ]
    return [
      f.at(l + cut, y, c),
      f.at(r - cut, y, c),
      f.at(r, y, c - cut),
      f.at(r, y, a + cut),
      f.at(r - cut, y, a),
      f.at(l + cut, y, a),
      f.at(l, y, a + cut),
      f.at(l, y, c - cut),
    ]
  }
  const cap = (q: V[], m: Coating, n: V, level: Level) => {
    if (mid && !level[5]) {
      const [y, l, r, a, c] = level
      t.face([f.at(l, y, c), f.at(r, y, c), f.at(r, y, a), f.at(l, y, a)], m, n)
    } else t.face(q, m, n)
  }
  const toward = [f.normal, f.right, f.reverse, f.opposite]
  const last = levels.length - 1
  let a = ring(levels[0])
  cap(a, b.iron, down, levels[0])
  for (let i = 1; i <= last; i++) {
    const next = levels[i],
      q = ring(next)
    const m = finishes[(i - 1) % finishes.length]
    for (let j = 0; j < q.length; j++) {
      const k = (j + 1) % q.length,
        side = Math.floor(j / (mid ? 2 : 1)),
        v = toward[side]
      const stock = mid && j % 2 === 1 ? b.p.frame : m
      const glass = (!mid || j % 2 === 0) && insets?.[i - 1]?.[side]
      if (glass) {
        b.g.sheet(glass, 0xc9d1ce, [q[j], q[k], a[k], a[j]], v)
      } else if (mid && (!levels[i - 1][5] || !next[5])) {
        // Fan two triangles at the shoulder where it meets the pad.
        if (!(j % 2) || levels[i - 1][5]) t.face([a[j], a[k], q[k]], stock, v)
        if (!(j % 2) || next[5]) t.face([q[k], q[j], a[j]], stock, v)
      } else t.face([a[j], a[k], q[k], q[j]], stock, v)
    }
    a = q
  }
  cap(a, finishes[finishes.length - 1], Y, levels[last])
}

// Both bearing plates are 7 x 8 in plan. The riser stays open between
// the legs even when the full assembly is inverted in plan for stacking.
const forks: Level[][] = [
  [
    [-60, 11, 29, -13, 13, 2.51],
    [-19, 11, 23, -12, 12, 1.22],
    [0, 13, 20, -4, 4, 0],
  ],
  [
    [-69, 12, 29, -15, 15, 2.2],
    [-38, 14, 26, -10, 10, 1.22],
    [-11, 11, 23, -10, 10, 1.22],
    [0, 13, 20, -4, 4, 0],
  ],
  [
    [-54, 11, 27, -14, 14, 3],
    [-28, 12, 27, -14, 14, 2.15],
    [-13, 12, 22, -8, 8, 1],
    [0, 13, 20, -4, 4, 0],
  ],
  [
    [-100, 13, 20, -4, 4, 0],
    [-83, 11, 25, -13, 13, 1.74],
    [-19, 11, 25, -13, 13, 1.74],
    [0, 13, 20, -4, 4, 0],
  ],
]
export function forksAt(b: Vault) {
  const { mid, fine, style, p } = b
  const levels = forks[style]
  const m = [
    [b.stone, p.rib],
    [p.frame, b.ash, p.flank],
    [b.ash, p.rib, b.stone],
    [p.rib, p.frame, b.ash],
  ][style]
  const shade = [tile.glazing, tile.windows, tile.offices, tile.transit][style]
  const occupied: Inset = [0, shade, 0, 0]
  const shoulder: Inset = [tile.armour, 0, tile.armour, 0]
  const insets =
    style === 0
      ? [occupied, shoulder]
      : style === 3
        ? [shoulder, [tile.armour, shade, tile.armour, tile.rib] as Inset, shoulder]
        : [null, occupied, shoulder]
  for (const i of [0, 2]) {
    const f = basis(b, i)
    stack(b, f, levels, m, insets)
    if (!mid) continue
    f.box(b.iron, 16.5, -2.6, 0, 9.66, 2.24, 11.87)
    f.box(p.trim, 16.5, -2.31, 0, 9.81, 0.74, 12.16)
    // Inclined yokes take the throat into the cast shoulder. Heights
    // track each programme's change of section, never an arbitrary run.
    const knee = levels[levels.length - 2]
    for (const s of [-1, 1]) {
      const top = f.at(16.5, -3.23, s * 5.33)
      const low = f.at(18.3, knee[0] + 0.11, s * (knee[4] + 0.07))
      b.t.beam(p.flank, top, low, 1.48, 2.27)
      if (!fine) continue
      f.box(b.iron, 18.3, knee[0], s * knee[4], 5.32, 2.61, 2.42, 0.25)
      f.box(b.red, 18.3, knee[0], s * (knee[4] + 1.19), 4.88, 1.072, 0.36)
      for (const x of [16.62, 19.98]) {
        b.t.pipe(
          alloy,
          f.at(x, knee[0], s * (knee[4] + 1.18)),
          f.at(x, knee[0], s * (knee[4] + 1.57)),
          0.32,
          8,
        )
      }
      b.t.beam(
        b.red,
        f.at(16.5, -3.57, s * 6.19),
        f.at(18.3, knee[0] + 0.18, s * (knee[4] + 1.03)),
        0.29,
        0.76,
      )
    }
    if (!fine) continue
    for (const side of [-1, 1]) {
      f.box(p.rib, 16.5, -6.13, side * 6.9, 10.47, 1.87, 3.72, 0.23)
      f.box(b.warm, 16.5, -6.11, side * 8.73, 7.43, 0.26, 0.31)
      for (const x of [12.7, 16.5, 20.3]) {
        b.t.beam(p.frame, f.at(x, -3.2, side * 5.13), f.at(x, -6.51, side * 7.58), 0.71, 0.55)
        b.t.beam(
          p.frame,
          f.at(x, -6.89, side * 7.76),
          f.at(16.5 + (x - 16.5) * 0.7, -13.31, side * 6.73),
          0.69,
          0.72,
        )
      }
    }
  }
}

// Socketed curtain-wall band, expressed in the 4 m floor pitch. The
// height of the finished glass is kept clear of the plate's shadow line.
export function gallery(
  b: Vault,
  f: Basis,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  id = tile.ribbon,
) {
  const { g, p, fine } = b
  const { box, at, normal, plate } = f
  box(p.frame, x, y, z + 0.27, w, h, 0.96)
  const n = Math.max(1, Math.round(w / 12))
  for (let i = 0; i < n; i++) {
    const l = x - w * 0.5 + (w * i) / n
    g.sheet(id, 0xe1e6e2, plate(l + w / (2 * n), y, z + 0.79, (w - 0.72) / n, h - 0.88), normal)
    if (fine && i) box(p.rib, l, y, z + 0.72, 0.43, h - 0.19, 0.67)
  }
  if (!fine) return
  for (const k of [-1, 1]) {
    box(k < 0 ? p.flank : p.rib, x, y + k * (h * 0.5 - 0.16), z + 0.78, w + 0.35, 0.47, 1.34)
    box(p.flank, x + k * (w * 0.5 - 0.12), y, z + 0.66, 0.41, h + 0.18, 0.83)
  }
  const a = y + h * 0.5 + 0.86
  for (let i = 0; i < n; i++) {
    const l = x - w * 0.5 + (w * i) / n
    b.t.beam(p.frame, at(l + 0.7, a, z + 0.21), at(l + 0.7, a - 0.81, z + 1.21), 0.24, 0.27)
  }
}

// Cantilevered service gallery across the external side of both
// shear walls. The nearest face is always outside the riser reservation.
export function tie(b: Vault, f: Basis, y: number, length: number, z: number, h: number) {
  const { p, mid } = b
  const outer = b.style === 3 ? (mid ? 20.61 : 23) : z + 6.1
  stack(
    b,
    f,
    [
      [y, -length, length, z, outer, 1.34],
      [y + h, -length, length, z, outer, 1.34],
    ],
    [p.frame, p.rib],
    [[mid ? 0 : tile.ribbon, tile.rib, tile.offices, tile.rib]],
  )
  if (mid) gallery(b, f, 0, y + h * 0.51, outer, 2 * length - 4.3, h - 2.03)
  if (b.style === 3 && mid) {
    f.box(p.rib, 0, y + 0.28, 21.36, 59, 0.91, 3.28)
    f.box(b.warm, 0, y - 0.13, 22.74, 32, 0.23, 0.31)
  }
}
