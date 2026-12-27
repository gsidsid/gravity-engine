import type { Courses } from './cladding'
import type { Works } from '../../port/kit'
import { tile } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Y } from '../../vessel/geometry'

// Load-bearing masonry and weather returns replace the room sheet at the
// source. Every surviving window is still a real Works survey face. A blind
// pier never contains a hidden duplicate pane or glows through its seams.
const colours = {
  alpine: [
    metal.grit(0x9b9c89), metal.ceramic(0xbebcb1), metal.enamel(0x43615d), metal.grit(0x69746e),
  ],
  ice: [
    metal.ceramic(0xc5c8c5), metal.grit(0x798791), metal.satin(0x667988), metal.enamel(0x3e5763),
  ],
  badlands: [
    metal.grit(0x8b6756), metal.ceramic(0xa48c71), metal.enamel(0x70493b), metal.grit(0x65534b),
  ],
}
const shadow = metal.carbon(0x272b2b), sill = metal.satin(0x737470)
const down: V = [0, -1, 0]
type Program = 'hotel' | 'housing' | 'office' | 'flats' | 'mill' | 'court'

// A stack can supply its own measured openings and bearing floors. The
// caller uses the same schedule for the return ducts, catwalks and hoods.
// Distances are relative to the lower left corner of this run of rooms.
export type Apartments = {
  clear: [left: number, right: number][]
  seams: number[]
  riser: number
  // End returns can merge into the wall on a flush aerial drawing.
  backing?: [bottom: number, top: number]
}

// Rectangular courses only, top pair first. e is the local run direction,
// even where a mirrored elevation was drafted from right to left.
export function bays(g: Works, theme: PortTheme, level: number, style: number, kind: Program,
  id: number, tint: number, p: V[], toward: V, facade?: Courses, flatsPlan?: Apartments) {
  const [l, r, , foot] = p
  const span = Math.hypot(r[0] - l[0], r[2] - l[2])
  const h = l[1] - foot[1]
  if (!flatsPlan && (span < 6.44 || h < 6.13)) {
    g.sheet(id, tint, p, toward)
    return
  }
  const e: V = [(r[0] - l[0]) / span, 0, (r[2] - l[2]) / span]
  const back: V = [-e[0], 0, -e[2]]
  const length = Math.hypot(toward[0], toward[2])
  const n: V = [toward[0] / length, 0, toward[2] / length]
  const at = (x: number, y: number, depth = 0): V =>
    [l[0] + x * e[0] - depth * n[0], foot[1] + y, l[2] + x * e[2] - depth * n[2]]
  const face = (a: number, c: number, y: number, top: number, depth = 0) =>
    [at(a, top, depth), at(c, top, depth), at(c, y, depth), at(a, y, depth)]
  const t = g.g, palette = colours[theme], cold = theme === 'ice', dry = theme === 'badlands'
  const flats = kind === 'flats', works = kind === 'mill', court = kind === 'court'
  const home = flats || kind === 'housing' || kind === 'hotel'
  const phase = (style * 3 + (n[0] ? 2 : n[2] < 0 ? 1 : 0)) % 4
  const fascia = facade ? (works ? facade.rock : facade.cheek) : palette[(phase + 1) % 4]
  const body = facade ? (works ? facade.cheek : court ? facade.chalk : facade.rock)
    : home ? palette[phase] : palette[(phase + 3) % 4]
  // Stacked apartments have short window runs separated by insulated
  // chases. Leave a much wider fire wall between industrial clerestories.
  const bay = kind === 'hotel' ? 10.7 : home ? (cold ? 14.8 : dry ? 17.3 : 12.51)
    : works ? 21.43 : court ? 17.68 : 24.39
  const count = flatsPlan?.clear.length ?? Math.max(1, Math.min(level ? 5 : 3, Math.round(span / bay)))
  const width = span / count
  const ratio = flats ? (cold ? .414 : dry ? .437 : .481)
    : works ? (cold ? .376 : dry ? .351 : .429)
    : court ? (cold ? .539 : dry ? .566 : .609)
    : home ? (cold ? 0.514 : dry ? 0.548 : 0.594) : (cold ? 0.684 : dry ? 0.702 : 0.766)
  const pier = width * (1 - ratio)
  const depth = level ? Math.min(cold ? 0.497 : dry ? 0.668 : 0.334, pier * 0.387) : 0
  const solid = (a: number, c: number, y: number, top: number, m: Coating) =>
    t.face(face(a, c, y, top), m, n)
  // Maintain a common floor pitch on both sides of each service course.
  // An open transfer or an existing gallery above or below is independent.
  const floors = Math.max(1, Math.round(h / (works ? 3.3 : id === tile.offices ? 3.5 : 3.6)))
  const pitch = h / floors
  const runs = flatsPlan ? flatsPlan.seams.length + 1 :
    Math.min(level ? 4 : 2, Math.max(1, Math.round(floors / (flats ? 5 : home ? 8 : 11))))
  // The first and last return are on their own supports. Do not lay a
  // second upward face on a host deck or a second soffit under its cap.
  // Project the same cut through every tier. At distance draw the
  // exposed steel return as part of its pier instead of a second mesh.
  const fold = flatsPlan && facade ? Math.min(facade.arris, .124) : 0
  const margin = level ? 0 : fold
  const lip = flatsPlan ? Math.min(.524, h * .047) + margin :
    level ? (flats ? Math.min(.524, h * .047) : Math.min(.236, h * .021)) : 0
  let bottom = lip
  if (lip) {
    solid(0, span, flatsPlan?.backing?.[0] ?? 0, lip, fascia)
    solid(0, span, h - lip, flatsPlan?.backing?.[1] ?? h, body)
  }
  for (let k = 0; k < runs; k++) {
    const seam = flatsPlan?.seams[k] ?? Math.round((k + 1) * floors / runs) * pitch
    const hi = k === runs - 1 ? h - lip : seam - (home ? 0.79 : 0.43) - margin
    const plate = k !== runs - 1 ? seam + (home ? 1.275 : 0.711) + margin : h
    const variant = kind === 'hotel' ? 0 : (phase + k) % 3
    const offset = pier * (variant === 0 ? 0.5 : variant === 1 ? 0.368 : 0.632)
    if (k !== runs - 1) {
      solid(0, span, hi, plate, k % 2 ? fascia : body)
      if (!flatsPlan && level && span > 12) {
        const d = dry ? 0.299 : cold ? 0.089 : 0.156
        t.beam(sill, at(0.103, hi + 0.116, -d * 0.42), at(span - 0.103, hi + 0.116, -d * 0.42), 0.164, d)
      }
    }
    let left = 0
    for (let j = 0; j < count; j++) {
      // The chase is shared between two homes. Keep the vertical hot
      // line in the same place through all occupied floors and at range.
      const group = facade && count > 1 ? facade.pair * (j % 2 ? -1 : 1) : 0
      const jamb = facade ? pier * (.5 + group) : offset
      const a = flatsPlan ? flatsPlan.clear[j][0] + margin : j * width + jamb
      const c = flatsPlan ? flatsPlan.clear[j][1] - margin : a + width - pier
      const m = flatsPlan ? (j === flatsPlan.riser ? fascia : body)
        : facade ? (j > 0 && group > 0 ? fascia : body)
        : (cold && j === 1) || (dry && j % 3 === 2) ? fascia : body
      solid(left, a, bottom, hi, m)
      if (!flatsPlan && level && j > 0 && a - left > 2.13 && hi - bottom > 12.7 && j === (phase % (count - 1)) + 1) {
        const x = (left + a) / 2, w = Math.min((a - left) * 0.71, 4.619)
        const z = cold ? 0.136 : dry ? 0.241 : 0.172
        const y = hi - 2.567
        // Insulated return duct / filter access / gutter chase. A metal
        // landing, painted separately, protects the leading edge.
        t.box(shadow, at(x, y, -0.42 * z), [Math.abs(w * e[0]) + Math.abs(z * n[0]), 2.86,
          Math.abs(w * e[2]) + Math.abs(z * n[2])])
        const grille = face(x - w * 0.431, x + w * 0.431, y - 1.01, y + 1.01, -z)
        // Fold the four edges just through the cassette face at 0.92 z.
        const seat = face(x - w * 0.431, x + w * 0.431, y - 1.01, y + 1.01, -0.91 * z)
        const out = [Y, e, down, back]
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          t.face([grille[i], grille[j], seat[j], seat[i]], i === 0 ? sill : shadow, out[i])
        }
        g.sheet(cold ? tile.equipment : dry ? tile.vent : tile.rib,
          cold ? 0x758186 : dry ? 0x927866 : 0x777e75, grille, n)
        if (level === 2) t.beam(sill, at(x - w * 0.504, y + 1.373, -z * 0.97),
          at(x + w * 0.504, y + 1.373, -z * 0.97), 0.12, z * 1.13)
      }
      if (facade && (level === 2 || (level && (flatsPlan || works || hi - bottom < 28)))) {
        // A folded weather edge over the final straight seal. The bevel
        // is entirely inside the existing wall opening, including the sill.
        const lip = fold || Math.min(facade.arris, depth * .43, (c - a) * .061, (hi - bottom) * .073)
        const rim = face(a, c, bottom, hi)
        const section = (z: number) => face(a + lip, c - lip, bottom + lip, hi - lip, z)
        const neck = section(lip), pane = section(depth)
        const hint = [down, back, Y, e]
        for (let i = 0; i < 4; i++) {
          const r = (i + 1) % 4
          t.face([rim[i], rim[r], neck[r], neck[i]], i === 2 ? sill : fascia, hint[i])
          t.face([neck[i], neck[r], pane[r], pane[i]], i === 2 ? sill : shadow, hint[i])
        }
        g.sheet(id, tint, pane, n)
        left = c
        continue
      }
      if (level) {
        for (const x of [a, c]) t.face(
          [at(x, bottom), at(x, hi), at(x, hi, depth), at(x, bottom, depth)], x === a ? shadow : fascia, x === a ? e : back)
        for (const y of [bottom, hi]) t.face(
          [at(a, y), at(c, y), at(c, y, depth), at(a, y, depth)], y === bottom ? sill : shadow, y === bottom ? Y : down)
      }
      g.sheet(id, tint, face(a, c, bottom, hi, depth), n)
      left = c
    }
    solid(left, span, bottom, hi, flatsPlan?.riser === count ? fascia : body)
    bottom = plate
  }
}

// Scope sheet replacement to one occupied room course only. Registration,
// projection and all mesh writes remain on the caller's original Works.
export function occupied(g: Works, theme: PortTheme, level: number, style: number, kind: Program, facade?: Courses): Works {
  const view: Works = Object.create(g)
  view.sheet = (id, tint, p, n, row) => {
    if (row === undefined && (id === tile.glazing || id === tile.offices || id === tile.windows ||
        (kind === 'mill' && id === tile.ribbon))) {
      bays(g, theme, level, style, id === tile.windows && kind === 'office' ? 'housing' : kind, id, tint, p, n, facade)
    } else g.sheet(id, tint, p, n, row)
  }
  return view
}
