import { metal } from '../../../port/metalwork'
import { Y, type Coating, type V, sub } from '../../../vessel/geometry'
import type { Drawing } from '../drawing'
import type { fabrication } from '../terraces'

export const ends = [-1, 1]
export const ferrule = metal.turned(0x9c9b8d)
export const stainless = metal.satin(0x747d7e)
export const seal = metal.elastic(0x302f2c)
export const porcelain = metal.ceramic(0xe3dac2)
export const wood = metal.grit(0x9d7751)
export const copper = metal.satin(0xa46a47)
export const earth = metal.grit(0x44372a)

// Terrace-local axes follow the site drawing, including buildings whose
// main entrance is on a side street. Everything sits above one deck datum.
export function fit(s: Drawing, f: ReturnType<typeof fabrication>, h: number) {
  const { point: P, length, width, block } = f,
    t = s.g.g
  const a = length / 2 - 0.1,
    b = width / 2 - 0.1
  const origin = P(0, 0, 0)
  const n = (x: number, y: number, z: number): V => sub(P(x, y, z), origin)
  const panel = (m: Coating, x: number, y: number, z: number, l: number, w: number) =>
    t.face(
      [
        P(x - l / 2, y, z - w / 2),
        P(x + l / 2, y, z - w / 2),
        P(x + l / 2, y, z + w / 2),
        P(x - l / 2, y, z + w / 2),
      ],
      m,
      Y,
    )
  const pipe = (
    m: Coating,
    x: number,
    y: number,
    z: number,
    bottom: number,
    top: number,
    r: number,
    tip = r,
  ) => t.pipe(m, P(x, y + bottom, z), P(x, y + top, z), r, s.near ? 12 : 6, tip)
  const edge = (m: Coating, x: number, l: number, z: number, y: number, w = 0.09) =>
    t.beam(m, P(x - l / 2, y, z), P(x + l / 2, y, z), w, w)
  // Occupied decks have a physical edge. Keep the lower face buried in
  // the waterproofing so no light leaks under the planks at grazing angles.
  const floor = (m: Coating, x: number, y: number, z: number, l: number, w: number) => {
    if (s.lod) block(m, x, (y - 0.012) / 2, z, l, y + 0.012, w)
    else panel(m, x, y, z, l, w)
  }
  const seat = (x: number, z: number, l: number, facing: number) => {
    if (!s.lod) return
    for (const i of ends) block(s.p.frame, x + l * 0.386 * i, 0.212, z, 0.111, 0.448, 0.503)
    if (!s.near) {
      block(wood, x, 0.453, z, l, 0.103, 0.57)
      return
    }
    for (let i = -2; i <= 2; i++) block(wood, x, 0.462, z + i * 0.106, l, 0.061, 0.092)
    const back = z - 0.244 * facing
    for (const i of ends) {
      const q = x + 0.386 * l * i
      t.beam(stainless, P(q, 0.302, back), P(q, 0.868, back - 0.099 * facing), 0.078, 0.043)
    }
    // Both rails follow the rake of the brackets. The face of a slat
    // touches its seat on the steel instead of hanging out in front.
    for (const y of [0.64, 0.805]) {
      const z = back + (0.051 - ((y - 0.302) * 0.099) / 0.566) * facing
      block(wood, x, y, z, l, 0.142, 0.049)
    }
  }
  return { ...f, s, t, a, b, h, P, n, panel, floor, edge, seat, pipe }
}
export type Deck = ReturnType<typeof fit>

// A through-floor passenger lift opens down the length of a gallery.
// Its folded roof projects towards the walk, leaving the landing clear
// even in a crosswind. x is the door line, looking out toward local -x.
export function vestibule(d: Deck, x: number, z: number) {
  const { s, press, block, t, P } = d
  const { p } = s
  const rear = x + 2.47
  const width = 1.413
  const cover = s.hot ? p.flank : p.shell
  const rise = s.cold ? 3.261 : 3.063
  if (d.h < rise) return
  press(
    x,
    rear,
    [
      [z - width, -0.02],
      [z - width, 2.569],
      [z - 0.961, rise - 0.09],
      [z + 0.837, rise - 0.212],
      [z + width, 2.474],
      [z + width, -0.02],
    ],
    [p.frame, cover, cover, cover, p.frame],
    p.frame,
  )
  if (!s.lod) return
  const overhang = s.cold ? 0.624 : s.hot ? 1.067 : 0.822
  // Each fold is a closed strip so the head of the opening stays
  // hollow in profile. There are no overlapping inner end caps.
  const bends = [
    [-1.545, 2.456],
    [-1.028, rise],
    [0.922, rise - 0.136],
    [1.526, 2.436],
  ]
  const q = (u: number, k: number, dy = 0) => P(u, bends[k][1] + dy, z + bends[k][0])
  const start = x - overhang,
    end = rear + 0.092,
    underside = -0.111
  for (let i = 0; i < 3; i++) {
    const j = i + 1
    t.face([q(start, i), q(end, i), q(end, j), q(start, j)], cover, Y)
    t.face(
      [q(start, i, underside), q(end, i, underside), q(end, j, underside), q(start, j, underside)],
      s.soffit,
      [0, -1, 0],
    )
    for (const u of [start, end]) {
      t.face(
        [q(u, i), q(u, j), q(u, j, underside), q(u, i, underside)],
        p.rib,
        d.n(u === start ? -1 : 1, 0, 0),
      )
    }
  }
  for (const k of [0, 3]) {
    t.face(
      [q(start, k), q(end, k), q(end, k, underside), q(start, k, underside)],
      stainless,
      d.n(0, 0, k === 0 ? -1 : 1),
    )
  }
  // Deep jambs and a running threshold frame the dark leaves.
  block(seal, x - 0.043, 1.184, z, 0.103, 2.369, 1.799)
  block(stainless, x - 0.169, 0.021, z, 0.376, 0.083, 1.941)
  block(cover, x - 0.153, 2.318, z, 0.337, 0.204, 2.207)
  block(p.light, x - 0.261, 2.208, z, 0.086, 0.032, 1.417)
  for (const side of ends) {
    const jamb = z + side * 1.097,
      leaf = z + side * 0.396
    block(cover, x - 0.141, 1.157, jamb, 0.299, 2.337, 0.558)
    block(p.glass, x - 0.097, 1.113, leaf, 0.076, 2.141, 0.771)
    if (!s.near) continue
    block(stainless, x - 0.131, 1.115, z + 0.029 * side, 0.064, 2.174, 0.047)
    block(p.flank, x - 0.134, 0.215, leaf, 0.048, 0.261, 0.754)
    block(p.rib, x - 0.249, 1.127, z + side * 0.839, 0.141, 2.217, 0.067)
    block(stainless, x + 1.107, 0.134, z + side * 1.401, 2.762, 0.27, 0.076)
    // Galvanized diagonal brackets tie the overhang into the piers.
    const foot = 0.902 * side
    const head = rise - (0.136 * (foot + 1.028)) / 1.95 - 0.069
    t.beam(
      stainless,
      P(x - 0.213, 2.234, z + foot),
      P(x - overhang + 0.131, head, z + foot),
      0.083,
      0.096,
    )
  }
  if (s.near) {
    block(seal, x - 0.302, 1.231, z + 1.061, 0.073, 0.433, 0.181)
    block(p.light, x - 0.337, 1.367, z + 1.061, 0.025, 0.04, 0.112)
    block(stainless, x - 0.349, 1.173, z + 1.061, 0.037, 0.077, 0.077)
  }
}
