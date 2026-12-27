import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'

// The transfer floor is an occupied place. Banks of flats open on to
// a common walk, freight lifts stop at workshops and office towers have
// a taller sky lobby. Keep their positions independent of viewing range.
type Transfer = 'walk' | 'lobby' | 'hoist' | 'court'
const sections: Record<string, [Transfer, number]> = {
  Sluice: ['walk', 0.28],
  Registry: ['lobby', 0.64],
  'Shuttle Loom': ['hoist', 0.43],
  'Foundry Walk': ['hoist', 0.68],
  'Print Court': ['court', 0.48],
  Commons: ['walk', 0.71],
  Gantry: ['hoist', 0.32],
  Beryl: ['lobby', 0.29],
  Embassy: ['court', 0.6],
  'Nine Yards': ['walk', 0.43],
  Lagoon: ['court', 0.34],
  'Atlas Hall': ['lobby', 0.53],
  Lighterage: ['hoist', 0.55],
  Turbine: ['hoist', 0.74],
  Bastion: ['court', 0.66],
  'High Bank': ['walk', 0.58],
  'The Fold': ['court', 0.32],
  Lockside: ['hoist', 0.69],
  Lyric: ['lobby', 0.42],
  'Radio House': ['hoist', 0.4],
  Mariners: ['court', 0.41],
  Trefoil: ['lobby', 0.59],
  Cumberland: ['lobby', 0.32],
  Conservatory: ['court', 0.54],
  Telegraph: ['hoist', 0.63],
  Fairbank: ['walk', 0.51],
  Union: ['lobby', 0.67],
  'The Exchange': ['lobby', 0.49],
}
export function section(theme: PortTheme, name: string, workshop = false) {
  const [use, station] = sections[name] ?? [workshop ? 'hoist' : 'walk', 0.38]
  const p = stock[theme]
  const hot = theme === 'badlands',
    cold = theme === 'ice'
  const walk = use === 'walk',
    hoist = use === 'hoist',
    court = use === 'court'
  // Paint the slab edge behind the glass in the same livery as the
  // exposed slabs. Pale mullions make a much lighter room at altitude.
  const lintel = hoist ? p.frame : court ? p.shell : walk ? p.rib : p.dark
  const pier = walk
    ? metal.grit(cold ? 0x9aa6af : hot ? 0x977968 : 0xa6aba0)
    : court
      ? metal.ceramic(cold ? 0xbfc4c4 : hot ? 0xae8e6a : 0xd0cdbd)
      : hoist
        ? metal.satin(cold ? 0x696c72 : hot ? 0x755344 : 0x536565)
        : metal.enamel(cold ? 0x536775 : hot ? 0x554941 : 0x4b6368)
  const rail = cold
    ? metal.amber(hoist ? 0xb16030 : 0x9c6147)
    : hot
      ? metal.enamel(court ? 0xae7344 : walk ? 0x743d2d : 0x8e4d34)
      : metal.enamel(walk ? 0x4f7766 : hoist ? 0x595f59 : 0x387178)
  const frame = hoist ? 0x8a8881 : walk ? 0xd1c6ae : court ? 0x939998 : 0x7d868b
  const shadow = hot ? 0x755f58 : cold ? 0x74828c : 0x607476
  const lamp = metal.optic(cold ? 0xf4be85 : hot ? 0xf5b579 : 0xb8d3c9)
  return { p, use, walk, court, hoist, station, pier, lintel, rail, frame, shadow, lamp }
}

type Site = { g: Works; lod: number; style: ReturnType<typeof section> }
type Inset = {
  site: Site
  normal: V
  point: (x: number, y: number, depth: number) => V
  quad: (l: number, r: number, y: number, h: number, depth: number) => V[]
}

// The whole run changes depth at a bearing floor. The lintel returns to a
// ceiling, the floor to a ramped outer beam. Splitting the pane on both
// sides keeps the glass out of the opening, even seen obliquely.
export function windows(
  f: Inset,
  id: number,
  a: number,
  b: number,
  sill: number,
  head: number,
  depth: number,
  count: number,
  facing: boolean,
  hall: boolean,
  service: boolean,
) {
  const {
    site: { g, lod, style },
    normal,
    point,
    quad,
  } = f
  const { p, hoist, walk, court, frame, shadow, rail, lintel, lamp, pier } = style
  const span = b - a,
    pitch = (head - sill) / count
  const glass = (y: number, top: number, hue: number) =>
    g.sheet(id, hue, quad(a, b, y, top, depth), normal)
  const large = hall && span > 22
  const flank = Math.abs(normal[0]) > 0.99
  if (
    count < (large ? 5 : service ? 14 : flank ? 21 : normal[2] < 0 ? 18 : 13) ||
    span < (service ? 4.5 : 9.8)
  ) {
    glass(sill, head, service ? shadow : frame)
    return
  }
  const stages = count >= 57 ? 3 : count >= 32 ? 2 : 1
  const rows = (large && count < 8) || service ? 1 : court && count >= 14 ? 3 : 2
  const ev = facing ? style.station : 1 - style.station
  const upper = Math.min(3.06, span * 0.136, service ? 1.26 : court ? 3.05 : walk ? 2.1 : 2.67)
  const back = depth + upper
  const down: V = [0, -1, 0]
  let bottom = sill
  for (let j = 0; j < stages; j++) {
    const floor = Math.min(
      count - rows - 1,
      Math.max(1, Math.round(((j + ev) * count) / stages - rows * 0.5)),
    )
    const y = sill + floor * pitch,
      roof = y + pitch * rows
    const landing = !service && (hall || (!hoist && !flank))
    const apron = y + Math.min(0.83, (roof - y) * 0.21)
    const ceiling = roof - Math.min(1.06, (roof - y) * 0.18)
    const shift = upper
    glass(bottom, y, j === 0 ? frame : shadow)
    bottom = roof
    if (!lod) {
      // The same succession of lit rooms is maintained on the far mesh.
      if (landing) g.sheet(tile.ribbon, shadow, quad(a, b, y, roof, depth), normal)
      else g.g.face(quad(a, b, y, roof, depth), p.frame, normal)
      continue
    }
    const t = g.g
    const l = a + shift,
      r = b - shift
    const front = Math.max(0.092, depth * 0.257)
    const strip = (L: number, R: number, low: number, high: number, d: number, m: typeof rail) =>
      t.face(quad(L, R, low, high, d), m, normal)
    const across = (
      L: number,
      R: number,
      level: number,
      d: number,
      A: number,
      B: number,
      top: number,
      z: number,
      m: typeof rail,
      up: boolean,
    ) =>
      t.face(
        [point(L, level, d), point(R, level, d), point(B, top, z), point(A, top, z)],
        m,
        up ? Y : down,
      )
    const side: V = [normal[2], 0, -normal[0]]
    const other: V = [-normal[2], 0, normal[0]]
    // Miter the cheeks inward by at least their depth. Otherwise two
    // sunken runs can enter each other at the corner of a straight wing.
    for (const [x, d, n] of [
      [a, l, side],
      [b, r, other],
    ] as const) {
      t.face(
        [point(x, y, depth), point(x, roof, depth), point(d, ceiling, back), point(d, apron, back)],
        p.frame,
        n,
      )
    }
    if (landing) g.sheet(tile.ribbon, shadow, quad(l, r, apron, ceiling, back), normal)
    else g.sheet(tile.vent, 0x918578, quad(l, r, apron, ceiling, back), normal)
    const reach = front + depth * 0.092
    const u = a + 0.107,
      v = b - 0.122
    const foot = y + 0.12,
      cap = roof - 0.14
    across(a, b, y, depth, u, v, foot, reach, p.dark, false)
    strip(u, v, foot, apron, reach, lintel)
    across(u, v, apron, reach, l, r, apron, back, p.rib, true)
    across(u, v, ceiling, front, l, r, ceiling, back, p.dark, false)
    strip(u, v, ceiling, cap, front, walk ? rail : pier)
    across(u, v, cap, front, a, b, roof, depth, p.flank, true)
    for (const [x, d, w, n] of [
      [a, l, u, other],
      [b, r, v, side],
    ] as const) {
      // The cover changes plane at the nose. Each side of the fold
      // needs its own normal, including the deep return to the jamb.
      const heel = point(x, y, depth), toe = point(w, apron, reach)
      const neck = point(x, roof, depth), nose = point(w, ceiling, front)
      t.face([heel, point(w, foot, reach), toe], p.frame, n)
      t.face([heel, toe, point(d, apron, back)], p.frame, n)
      t.face([neck, point(w, cap, front), nose], p.frame, n)
      t.face([neck, nose, point(d, ceiling, back)], p.frame, n)
    }
    if (walk || (court && landing)) {
      const y1 = Math.min(apron + 1.04, ceiling - 0.44)
      const z = reach + 0.082
      strip(u, v, apron, y1, z, court ? p.glass : p.frame)
      strip(u, v, y1, y1 + 0.142, z, rail)
      across(u, v, y1 + 0.142, z, u, v, y1 + 0.142, z + 0.174, p.rib, true)
    }
    if (landing && span > 13.21) {
      const x = facing ? l + (r - l) * 0.131 : r - (r - l) * 0.486
      const z = depth + 0.177
      t.beam(
        lamp,
        point(x, ceiling - 0.041, z),
        point(x + (r - l) * 0.348, ceiling - 0.041, z),
        0.15,
        0.19,
      )
    }
  }
  glass(bottom, head, service || !walk ? shadow : frame)
}

// Fire stair in the bevel of a tower. The sloped landing walls tie the
// two outer skins together. Intermittent platforms look out across the
// street rather than reading as an uninterrupted vertical strip.
export function staircase(f: Inset, w: number, left: number, right: number, y: number, roof: number) {
  const {
    point,
    normal,
    site: { g, lod, style },
  } = f
  const { p, pier, rail, shadow, hoist, lamp, walk } = style
  const h = roof - y
  const reverse = normal[0] * normal[2] < 0
  const a = reverse ? 0.114 : 0.289,
    b = reverse ? 0.711 : 0.886
  const at = (s: number, level: number, d = 0) =>
    point(s * w + ((left + s * (right - left - w)) * (level - y)) / h, level, d)
  const face = (l: number, r: number, lo: number, hi: number, d = 0) => [
    at(l, hi, d),
    at(r, hi, d),
    at(r, lo, d),
    at(l, lo, d),
  ]
  const t = g.g
  t.face(face(0, a, y, roof), reverse ? rail : pier, normal)
  t.face(face(b, 1, y, roof), reverse ? pier : rail, normal)
  if (!lod) {
    g.sheet(tile.ribbon, shadow, face(a, b, y, roof), normal)
    return
  }
  const d = Math.min(w * 0.161, 1.583),
    apron = Math.min(h * 0.152, 4.25),
    crest = Math.min(h * 0.112, 3.89)
  const lo = y + apron,
    high = roof - crest
  const lower = lo - 0.487,
    upper = high + 0.553
  t.face(face(a, b, y, lower), p.frame, normal)
  t.face(face(a, b, upper, roof), rail, normal)
  const opening = face(a, b, lower, upper),
    glass = face(a + 0.047, b - 0.053, lo, high, d)
  const out: V[] = [[0, -1, 0], [-normal[2], 0, normal[0]], Y, [normal[2], 0, -normal[0]]]
  const colours = [p.dark, p.frame, p.flank, pier]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.face([opening[i], glass[i], glass[j], opening[j]], colours[i], out[i])
  }
  g.sheet(tile.ribbon, shadow, glass, normal)
  const floors = Math.max(1, Math.round((high - lo) / 3.3))
  const groups = Math.min(5, Math.max(2, Math.ceil(floors / (walk ? 4 : 6))))
  for (let i = 1; i < groups; i++) {
    const level = lo + (Math.round((floors * i) / groups) * (high - lo)) / floors
    const l = a + 0.007,
      r = b - 0.005
    const h = hoist ? 0.538 : 0.362
    const edge = d * 0.069
    t.face(face(l, r, level - h, level + h, edge), hoist ? rail : p.frame, normal)
    for (const s of [-1, 1]) {
      const top = level + s * h
      t.face(
        [at(l, top, edge), at(r, top, edge), at(b - 0.047, top, d), at(a + 0.043, top, d)],
        s === 1 ? p.rib : p.dark,
        [0, s, 0],
      )
    }
    if (i === 1 || i === groups - 1) {
      const start = reverse ? a + 0.086 : a + 0.314
      // Return the raised lens to the landing fascia on all four sides.
      const rim = (z: number) => face(start, start + 0.216, level - 0.106, level + 0.055, z)
      const seat = rim(edge), lens = rim(edge - 0.019)
      t.face(lens, lamp, normal)
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4
        t.face([seat[k], seat[j], lens[j], lens[k]], p.frame, out[(k + 2) % 4])
      }
    }
  }
}
