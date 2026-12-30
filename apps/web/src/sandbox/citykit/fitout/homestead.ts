import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, type V, type Coating } from '../../vessel/geometry'
import type { PortTheme } from '../../berths/reserve'
import { insulatedEnd, soffit, sunnyEnd } from './balcony'

// A lease carries the same finishes at the far roof, the street and the
// door. White is the plaster or faced concrete, dark the protected plinth,
// and accent the rain screen, rather than the paint of a corporate mast.
function batch(plaster: number, base: number, screen: Coating, roof: number,
  masonry: number, reveal: number, flash: number, infill: number) {
  return {
    white: metal.grit(plaster), dark: metal.grit(base), accent: screen,
    roof: metal.satin(roof), field: metal.grit(masonry), return: metal.grit(reveal),
    zinc: metal.satin(flash), fill: metal.grit(infill),
  }
}
const ranges = {
  alpine: [
    batch(0xc1b399, 0x51463c, metal.grit(0x83563c), 0x647171, 0xa88870, 0x654f41, 0x727f7e, 0x98694a),
    batch(0xb7b5a6, 0x454944, metal.grit(0x77604f), 0x566666, 0x97816b, 0x625a4f, 0x829193, 0x88684c),
    batch(0xc9bca5, 0x474744, metal.grit(0x9b6344), 0x586366, 0xab9279, 0x594535, 0x75837f, 0x805739),
  ],
  badlands: [
    batch(0xc79f78, 0x694536, metal.grit(0x9a5039), 0x765344, 0xb67754, 0x724430, 0x8a6e52, 0xb56642),
    batch(0xd0b591, 0x5c4138, metal.grit(0xb0805d), 0x60554e, 0xbf8b62, 0x704d3e, 0xa38768, 0x984a34),
    batch(0xb99375, 0x553932, metal.grit(0x934436), 0x684639, 0xae7155, 0x613f33, 0x93755c, 0xc07b56),
  ],
  ice: [
    batch(0xa4acaa, 0x3d4a50, metal.enamel(0x426064), 0x697983, 0x78868b, 0x44515a, 0x909a9d, 0x8a5e46),
    batch(0xb2b5af, 0x434647, metal.enamel(0x944f37), 0x5d666e, 0x858c90, 0x545558, 0x818d93, 0x715546),
    batch(0xb8b7a6, 0x374751, metal.enamel(0x556d7b), 0x52646e, 0x838c89, 0x475562, 0x879095, 0x875c41),
  ],
}

// The second contract uses materials supplied together in each climate.
// Cladding, cap and returns stay matched from the ridge to the entry.
const second = {
  alpine: [
    batch(0xd0c3a3, 0x53443d, metal.grit(0x465e57), 0x465658, 0xb79a7c, 0x6d5646, 0x7b9087, 0x886543),
    batch(0xaba595, 0x383d40, metal.grit(0x604437), 0x4c5c61, 0x89705a, 0x494d48, 0x83928f, 0x6c4e3b),
    batch(0xb5b6aa, 0x35413d, metal.grit(0x677a64), 0x5b6860, 0x647063, 0x38433d, 0x8c9c8e, 0x96724e),
  ],
  badlands: [
    batch(0xd3c7aa, 0x50463e, metal.grit(0x486863), 0x485451, 0xb49472, 0x705444, 0x8d8371, 0x7f563d),
    batch(0xb5835e, 0x473b35, metal.grit(0x655950), 0x605449, 0x93543e, 0x5d3c32, 0x95735b, 0xb78555),
    batch(0xd1bd98, 0x5a4943, metal.grit(0x98794d), 0x716248, 0x958470, 0x63493c, 0x9b8264, 0x885840),
  ],
  ice: [
    batch(0xc2c4be, 0x374147, metal.enamel(0x806332), 0x586369, 0x948e7f, 0x4a5355, 0x8a918e, 0x966346),
    batch(0x9d9fa4, 0x343844, metal.enamel(0x31495c), 0x3f505c, 0x626977, 0x424755, 0x818c98, 0x885749),
    batch(0xc4b9a7, 0x483f3b, metal.enamel(0x525b52), 0x505652, 0x977966, 0x574a42, 0x8f928b, 0x745140),
  ],
}
export const dwelling = (theme: PortTheme, family: number, k: number, alternate = false) =>
  alternate ? second[theme][(k + family) % 3] : ranges[theme][(k + family * 2) % 3]
export type Finish = ReturnType<typeof dwelling>
const revealShadow = metal.carbon(0x343331)
const down: V = [0, -1, 0]

type Cut = { left: number; right: number; principal: boolean }

// Two domestic rooms per cottage or atrium wing, a common stair riser
// between pairs of flats on a terrace. A return on a different elevation
// has smaller private openings. Leave the masonry behind a stair intact.
function windows(family: number, k: number, hand: number, length: number,
  front: boolean, side: boolean, dry: boolean, ice: boolean) {
  const cuts: Cut[] = []
  const range = (lo: number, hi: number, rooms: number, sense: number) => {
    const run = hi - lo
    const divided = front && rooms === 2
    const ratio = front ? ice ? .565 : dry ? .602 : .673 : ice ? .392 : dry ? .379 : .464
    for (let i = 0; i < rooms; i++) {
      const principal = i % 2 === 0
      const x = divided ? run * (i ? .795 : .317) : (i + .5) * run / rooms
      const width = divided ? run * ratio * (i ? .386 : .614) :
        Math.min(5.184, (run / rooms) * ratio * (principal ? 1.069 : .931))
      const t = sense > 0 ? lo + x : hi - x
      cuts.push({ left: t - width * .5, right: t + width * .5, principal })
    }
  }
  if (family === 2 && !front && !side) {
    // Rear panels run right to left. The exposed lift occupies 6.116 m.
    const shaft = length * .5 - (k === 1 ? -8.731 : 8.731)
    for (const [a, b] of [[0, shaft - 3.083], [shaft + 3.083, length]])
      if (b - a > 4.3) range(a, b, Math.max(1, Math.round((b - a) / 7.6)), hand)
  } else if (family === 2 && front) {
    range(hand > 0 ? 0 : 3.36, length - (hand > 0 ? 3.36 : 0), length > 36 ? 5 : 4, hand)
  } else {
    const n = front ? 2 : Math.max(2, Math.round(length / 7.86))
    range(0, length, n, (side && k === 1 ? -1 : 1) * hand)
  }
  return cuts.sort((a, b) => a.left - b.left)
}

// Work directly in the signed rectangular wall. The jambs, cills and
// glazing partition it once, with no continuous glass behind a solid wall.
// Keep the secondary runs inexpensive by sharing their vertical returns.
export function homeWalls(g: Works, theme: PortTheme, family: number, k: number, hand: number, alternate = false) {
  const skin = dwelling(theme, family, k, alternate), view: Works = Object.create(g)
  const dry = theme === 'badlands', ice = theme === 'ice'
  view.sheet = (id, tint, p, n, row) => {
    if (row !== undefined || id !== tile.windows) return g.sheet(id, tint, p, n, row)
    const [l, r, , b] = p, length = Math.hypot(r[0] - l[0], r[2] - l[2])
    const side = Math.abs(n[0]) > .5, front = n[2] > .5, h = l[1] - b[1]
    const run: V = [(r[0] - l[0]) / length, 0, (r[2] - l[2]) / length]
    const back: V = [-run[0], 0, -run[2]]
    const point = (x: number, y: number, d = 0): V =>
      [b[0] + x * run[0] - n[0] * d, b[1] + y, b[2] + x * run[2] - n[2] * d]
    const face = (a: number, c: number, low: number, high: number, d = 0) =>
      [point(a, high, d), point(c, high, d), point(c, low, d), point(a, low, d)]
    const wall = (a: number, c: number, low: number, high: number, m: Coating) =>
      g.g.face(face(a, c, low, high), m, n)
    const rooms = windows(family, k, hand, length, front, side, dry, ice)
    const field = front && hand > 0 ? skin.white : skin.field
    const floors = Math.max(1, Math.round(h / 3.94))
    const pitch = h / floors
    let start = 0
    for (const [i, room] of rooms.entries()) {
      const {left: a, right: c, principal} = room
      const d = (dry ? .687 : ice ? .391 : .442) + (principal ? .074 : 0)
      wall(start, a, 0, h, i && principal ? skin.accent : field)
      const count = front ? floors : 1
      // Each pier is a single full-height return. A landing or spandrel
      // seats between the jambs without requiring another pair of edges.
      for (const u of [a,c]) g.g.face(
        [point(u,0), point(u,h), point(u,h,d), point(u,0,d)], skin.return, u === a ? run : back)
      let prev = 0
      for (let j = 0; j < count; j++) {
        // The first two drawings start at the window cill. Arcade
        // terraces and the back of each house start at finished floor.
        const landing = family === 0 || family === 2 && !j ||
          family === 1 && j > 0 && (j % 2 === 0) === (hand === (k === 0 ? -1 : 1))
        const walk = principal && front && landing
        const low = front ? j * pitch + (walk ? family === 2 ? .113 : .132 :
          family === 2 ? .884 : .416) : side ? .402 : .944
        const high = front ? Math.min((j + 1) * pitch - .318,
          low + (walk ? 2.437 : ice ? 1.913 : 2.127)) : h - .541
        const rim = face(a, c, low, high)
        const pane = face(a, c, low, high, d)
        wall(a, c, prev, low, j && principal ? skin.field : field)
        g.g.face([rim[0], rim[1], pane[1], pane[0]], revealShadow, down)
        g.g.face([rim[2], rim[3], pane[3], pane[2]], skin.zinc, Y)
        g.sheet(id, tint, pane, n)
        prev = high
      }
      wall(a, c, prev, h, field)
      start = c
    }
    wall(start, length, 0, h, field)
  }
  return view
}

// Balconies sit on the original load-bearing floor. An open terminal
// next to the stair gets a privacy return. The other end discharges at
// the shear wall. No elements extend into the entrance court.
const shadow = metal.carbon(0x2d302f)
const warm = metal.grit(0x604336)
type Terrace = {
  g: Works
  ice: boolean
  dry: boolean
  detail: boolean
  variant: number
  alternate: boolean
}
export function gallery(p: Terrace, family: number, x: number, sign: number,
  width: number, b: number, edge: number, seat: number, ceiling: number, j: number) {
  const {g, ice, dry, detail, variant} = p, t = g.g
  const m = dwelling(ice ? 'ice' : dry ? 'badlands' : 'alpine', family, variant, p.alternate)
  const l = -width * .5 + .128, r = width * .5 - .128
  const at = (u: number, y: number, z: number): V => [x + u * sign, y + seat, z]
  const box = (mat: Coating, u: number, y: number, z: number, w: number, h: number, d: number) =>
    t.box(mat, at(u, y, z), [w, h, d])
  const terrace = family === 2, narrow = family === 1 || width < 8
  const cover = edge - b
  const top = ceiling - seat
  const wave = (variant + j + Number(sign < 0) + Number(p.alternate)) % 3
  const shield = terrace ? 3.71 : narrow ? 1.06 : wave === 1 ? 2.019 : 1.527
  const height = ice ? .946 : dry ? .881 : .723
  const parapet = ice ? m.field : dry ? (wave === 2 ? m.white : m.accent) : m.dark
  if (!detail) {
    // Seat the parapet on the inner face of the privacy post.
    box(parapet, .033, height * .5 - .037, edge - .106, r - l - .066, height + .108, .157)
    const H = ice ? top + .026 : dry ? Math.min(2.176, top - .201) : 1.472
    box(ice ? m.accent : m.fill, l + .038, H / 2 - .022, b + cover * .49,
      ice ? .329 : dry ? .214 : .157, H + .068, cover + .077)
    if (ice) {
      // A solid storage closet closes the windward end, and a narrow
      // insulated capping covers the upper piping.
      box(m.accent, l + shield * .5, top * .5, edge - .211, shield, top + .056, .364)
    } else if (dry || !narrow) {
      box(dry ? m.field : m.fill, l + shield * .5, .855, edge - .042, shield, 1.763, .147)
    }
    if (narrow) box(m.field, r, .438, b + cover * .497, .152, .974, cover + .043)
    if (terrace) {
      const wall = (wave === 0 ? -.169 : .164) * width
      box(m.white, wall, .873, b + cover * .492, .216, 1.829, cover + .066)
      box(m.field, wall + 1.325, .566, edge - .172, 2.71, 1.174, .272)
    }
    return
  }

  // The top cap sits on short load-bearing stanchions at each module.
  // Carry it up to the wall on the unprotected end of a smaller terrace.
  box(m.zinc, 0, 1.092, edge - .081, r - l + .124, .092, .139)
  const bays = Math.ceil((r - l) / (terrace ? 3.007 : 2.624))
  for (let i = 0; i <= bays; i++) {
    const a = l + (r - l) * i / bays
    box(m.roof, a, .541, edge - .078, .079, 1.173, .103)
  }
  if (!ice) box(m.zinc, 0, .897, edge - .089, r - l + .068, .061, .085)
  if (terrace || narrow) {
    if (terrace) box(m.field, r, .438, b + cover * .497, .152, .974, cover + .043)
    box(m.zinc, r, 1.079, b + cover * .499, .098, .083, cover - .097)
    box(m.roof, r, .656, b + .079, .071, .883, .091)
  }
  if (!terrace) box(shadow, 0, -.157, edge + .067, width - .182, .094, .189)
  if (!terrace) box(m.zinc, 0, -.097, edge + .145, width - .258, .049, .078)

  // Vary the occupied ends by landing and hand. The leases of the
  // stair and terrace, rail datum and the entire lower storey stay fixed.
  const use = (3 * variant + Number(p.alternate) * 2 + 2 * family + (sign < 0 ? 2 : 0) + (family === 1 ? Math.ceil(j / 2) : j)) % 5
  const porch = { m, t, at, box, family, l, r, b, edge, shield, top, use, narrow }
  soffit(porch)
  if (ice) {
    insulatedEnd(porch)
    box(m.roof, 0, top - .147, edge - .228, r - l + .183, .321, .379)
    if (narrow) {
      // The end above the landing is supported between the side rail
      // and the horizontal stop, leaving the main window in the clear.
      box(m.roof, r - .017, top * .5, edge - .154, .136, top - .042, .162)
      box(m.roof, 0, top - .168, b + cover * .493, r - l + .076, .141, cover + .166)
    }
    if (terrace) {
      box(m.zinc, 0, top - .052, edge - 1.843, r - l + .273, .175, 3.719)
      for (let i = 0; i < bays; i += 2) {
        const a = r - (r - l) * i / bays
        box(m.roof, a, top * .5, edge - .1685, .209, top - .062, .191)
      }
    }
    box(m.zinc, 0, top - .287, edge - .038, r - l + .144, .073, .087)
    // Fluted fascia, with a narrow darker skirt below the drip edge.
    box(m.accent, 0, .192, edge - .027, r - l - .117, .232, .045)
    box(shadow, 0, .783, edge - .035, r - l - .084, .045, .064)
    return
  }
  if (dry) {
    sunnyEnd(porch, true)
    box(m.zinc, l + shield * .5, 1.751, edge - .111, shield + .086, .071, .319)
    if (!narrow) box(m.field, l + .032, 2.174, b + cover * .502, .278, .112, cover + .116)
    return
  }

  // Three lapped larch planks form a weatherboard between the steel
  // shoes. A double return at the end protects the exposed end grain.
  for (let i = 0; i < 3; i++) {
    const dz = i === 0 ? .016 : i === 1 ? .028 : .012
    box(i === wave ? m.fill : m.accent, 0, .141 + .214 * i, edge - dz, r - l - .124, .203, .061)
  }
  if (!narrow) {
    const end = l + shield * .5
    box(m.zinc, end, 1.741, edge - .026, shield + .107, .069, .198)
    for (let i = 0; i < 4; i++) {
      const xx = l + shield * (.127 + .248 * i)
      box(i === wave ? warm : m.accent, xx, 1.237, edge + .035, shield * .232, .983, .059)
    }
  }
  sunnyEnd(porch, false)
}

// Close the gap around an exposed sheet with a folded return to the wall
// of the stair, service chase or shop. The original optical face is retained.
export function foldedFrame(g: Works, wall: Coating, x: number, y: number,
  z: number, w: number, h: number, behind: number) {
  const side = z > behind ? 1 : -1
  const a = x - w * .5, b = x + w * .5
  const low = y - h * .5, high = y + h * .5
  const cut = behind - side * .011
  for (const hand of [-1, 1]) {
    const u = hand < 0 ? a : b
    const v = hand < 0 ? low : high
    g.g.face([[u,low,cut],[u,high,cut],[u,high,z],[u,low,z]], wall, [hand,0,0])
    g.g.face([[a,v,cut],[b,v,cut],[b,v,z],[a,v,z]], wall, [0,hand,0])
  }
}
