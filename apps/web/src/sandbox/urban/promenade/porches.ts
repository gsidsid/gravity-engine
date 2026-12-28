import type { PortTheme } from '../../berths/reserve'
import { drawCityPlacement } from '../../citykit'
import type { Works } from '../../port/kit'
import { formedTube, metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import { address, type Capital, type Ward } from '../chart'
import { inscription } from '../estates/front'
import { clients, estateIndex, firstAddition } from '../estates/ledger'
import type { Piece } from '../fittings'
import { bankReturn } from './access'
import { across, way } from '../pavement/surface'
import { stock, sweep } from '../terminal/profiles'

type Use = 'archive' | 'refill' | 'shelter' | 'aid'
type Part = [id: string, x: number, z: number]
type Porch = {
  use: Use
  sign: string
  width: number
  depth: number
  height: number
  parts: Part[]
}

// All fixtures are floor-mounted, normal to +Z. The covered reel side, the
// medical cabinet pull zone and the wheelchair transfer space are part of
// the site. Allow a further metre at the open edge before the through walk.
function drawings(theme: PortTheme): Porch[] {
  const ice = theme === 'ice'
  return [
    {
      use: 'archive',
      sign: 'ARCHIVE',
      width: 7.84,
      depth: 2.56,
      height: 3.6,
      parts: [
        ['kiosk-archive-reader', -1.29, -0.053],
        ['kiosk-ledger-return', 1.279, -0.09],
      ],
    },
    {
      use: 'refill',
      sign: 'REFILL',
      width: 6.72,
      depth: 3.02,
      height: 3.98,
      parts: [['kiosk-dew-still', -1.128, -0.065]],
    },
    {
      use: 'shelter',
      sign: ice ? 'WARM ROOM' : 'RAIN STOP',
      width: 8.52,
      depth: 2.56,
      height: 3.72,
      parts: [
        ['street-furniture-concourse-bench', -1.428, -0.205],
        [ice ? 'street-furniture-boot-scraper' : 'street-furniture-umbrella-dryer', 1.973, -0.038],
      ],
    },
    {
      use: 'aid',
      sign: 'FIRST AID',
      width: 7.08,
      depth: 3.12,
      height: 4.54,
      parts: [
        ['kiosk-district-line', -1.22, 0.095],
        ['street-furniture-medical-beacon', 1.196, -0.047],
      ],
    },
  ]
}

const hands = [-1, 1]
const brass = metal.turned(0xb49366)
const timber = metal.grit(0x986947)
const iron = metal.carbon(0x28353b)
const nickel = metal.satin(0x8b9696)
const seal = metal.elastic(0x1c252b)
const milk = metal.optic(0xffe4b9)

// A bent or cambered folded plate. The two edge returns and the soffit
// carry their own finishes. X runs along the eaves, not across the roof.
function awning(
  g: Works,
  crown: Coating,
  edge: Coating,
  underside: Coating,
  thickness: number,
  ribs: [z: number, y: number, left: number, right: number][],
) {
  sweep(
    g,
    ribs.map(([z, y, a, b]) => [
      [a, y, z],
      [b, y, z],
      [b, y + thickness, z],
      [a, y + thickness, z],
    ]),
    [underside, edge, crown, edge],
    edge,
  )
}

function draw(g: Works, theme: PortTheme, porch: Porch, level: number) {
  const { use, sign, width, depth, parts } = porch
  const p = stock[theme],
    t = g.g
  const fine = level === 2
  const snow = theme === 'ice'
  const u = width * 0.5,
    v = depth * 0.5
  const aid = use === 'aid',
    read = use === 'archive',
    taps = use === 'refill'
  const ink = aid ? metal.optic(0x8ffbc3) : taps ? metal.optic(0x91e9ed) : milk
  const enamel = aid
    ? metal.enamel(0x176555)
    : taps
      ? metal.enamel(0x38616f)
      : read
        ? metal.enamel(0x883f32)
        : p.trim
  const box = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, b = 0) =>
    t.box(m, [x, y, z], [w, h, d], fine ? b : 0)
  const back = 0.2 - v,
    post = u - 0.52
  const head = aid ? 3.37 : taps ? 3.33 : read ? 2.78 : 2.48
  const side = fine ? 11 : 6
  // Set the uprights behind the inspection strip and carry the raked
  // outriggers back to a bolted, drained shoe on the curb.
  for (const s of hands) {
    const x = s * post
    const height = head + (taps ? 0.361 : !read && !aid ? 0.155 : 0.021)
    box(p.frame, x, height * 0.5, back, 0.177, height, 0.194, 0.024)
    t.beam(p.frame, [x, head - 0.059, back], [x, head - 0.059, v - 0.174], 0.143, 0.154)
    if (level) {
      box(nickel, x, 0.132, back, 0.296, 0.264, 0.287, 0.027)
      t.beam(enamel, [x, head - 0.783, back + 0.016], [x, head - 0.076, 0.324], 0.097, 0.103)
      box(p.dark, x, head - 0.178, v - 0.362, 0.161, 0.079, 0.282)
      if (fine) {
        box(iron, x, 0.026, back, 0.456, 0.052, 0.336, 0.019)
        for (const hand of hands)
          t.pipe(brass, [x + hand * 0.185, 0.037, back], [x + hand * 0.185, 0.076, back], 0.027, 6)
        box(brass, x, head - 0.751, back, 0.216, 0.087, 0.216, 0.015)
      }
    }
  }
  // The roof plans follow their weather duties. A narrow raised brow keeps
  // the archive screens shaded. The trough over the seats drains backwards.
  if (read) {
    awning(g, timber, enamel, p.frame, 0.163, [
      [-1.239, head, -3.78, 3.78],
      [0.477, head, -3.838, 3.838],
      [1.041, head + 0.358, -3.51, 3.51],
    ])
    box(p.glass, 0, 1.281, back, 2 * post - 0.156, 2.32, 0.058)
    if (level) {
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.884
        box(timber, x, 1.374, back - 0.049, 0.069, 2.745, 0.103, 0.009)
        t.beam(brass, [x, head + 0.108, 0.391], [x, head + 0.513, 1.033], 0.048, 0.061)
      }
      box(timber, 0, 0.241, back, 2 * post, 0.469, 0.131, 0.047)
    }
  } else if (aid) {
    // Keep a clear view through to the intercom. A tall beacon stays
    // visible over stopped traffic from both sides of the boulevard.
    awning(g, p.shell, enamel, p.rib, 0.153, [
      [-1.511, head, -3.504, 3.509],
      [0.99, head, -3.473, 3.454],
      [1.314, head + 0.137, -3.092, 3.114],
    ])
    const x = post
    box(enamel, x, 2.253, -0.512, 0.323, 4.506, 1.778, 0.077)
    for (const s of hands) {
      const a = x + s * 0.166
      box(ink, a, 3.985, -0.531, 0.029, 0.765, 0.217)
      for (const k of hands) box(ink, a, 3.985, -0.531 + k * 0.245, 0.029, 0.217, 0.269)
      if (level) box(nickel, x + s * 0.174, 2.109, -0.361, 0.037, 0.203, 1.332, 0.019)
    }
    if (level) {
      box(iron, x, 1.146, 0.382, 0.291, 1.294, 0.056, 0.023)
      for (let i = 0; i < 4; i++) box(p.shell, x, 0.738 + i * 0.18, 0.415, 0.147, 0.058, 0.021)
      box(ink, x, 1.663, 0.416, 0.119, 0.122, 0.023, 0.011)
    }
  } else if (taps) {
    // The chilled water plant runs against the kerb. A lower shelf is
    // clear of the filling basin for setting down a bottle or a pack.
    awning(g, p.shell, enamel, p.flank, 0.161, [
      [-1.446, head + 0.406, -3.02, 3.01],
      [-0.66, head, -3.306, 3.302],
      [1.278, head, -3.071, 3.071],
    ])
    box(enamel, 1.303, 0.467, -0.194, 1.478, 0.904, 0.763, 0.056)
    box(nickel, 1.303, 0.928, -0.194, 1.669, 0.09, 0.857, 0.038)
    for (const x of [0.664, 1.932]) box(p.dark, x, 0.014, -0.194, 0.18, 0.028, 0.77)
    if (level) {
      const x = -1.554
      // Exact filter-feed socket on the back of the dew still.
      formedTube(
        t,
        nickel,
        [
          [x, 0.552, -0.597],
          [x, 0.552, -1.05],
          [x, 0.007, -1.05],
        ],
        0.042,
        0.141,
        side,
      )
      box(iron, 1.303, 0.452, 0.191, 1.329, 0.693, 0.046, 0.019)
      for (let i = 0; i < (fine ? 9 : 3); i++)
        box(p.flank, 1.302, 0.251 + i * (fine ? 0.051 : 0.194), 0.224, 1.076, 0.026, 0.049)
      box(ink, 1.304, 0.855, 0.194, 1.197, 0.026, 0.026)
      if (fine) {
        for (const z of [-0.718, -0.961])
          t.pipe(brass, [x, 0.552, z - 0.028], [x, 0.552, z + 0.028], 0.058, 12)
        for (let i = 0; i < 7; i++)
          box(seal, 1.624, 0.977, -0.442 + 0.086 * i, 0.622, 0.017, 0.033, 0.006)
      }
    }
  } else {
    awning(g, snow ? p.shell : p.trim, p.dark, timber, 0.137, [
      [-1.23, head + 0.196, -4.146, 4.112],
      [-0.682, head, -4.204, 4.201],
      [0.45, head, -4.209, 4.132],
      [1.041, head + (snow ? 0.653 : 0.372), -3.834, 3.836],
    ])
    box(p.glass, -0.55, 1.235, back, 2 * post - 1.09, 2.17, 0.081, 0.021)
    if (level) {
      const x = post - 0.33
      // Gutter and downpipe discharge to the drain beside the drying rack.
      formedTube(
        t,
        p.frame,
        [
          [x, 0.032, -0.782],
          [x, 2.317, -0.782],
          [x, 2.52, -0.625],
        ],
        0.058,
        0.068,
        side,
      )
      box(nickel, x, 0.162, -0.782, 0.207, 0.324, 0.222, 0.029)
      for (const y of [0.268, 1.21, 2.267])
        box(timber, 0, y, back + 0.05, 2 * post - 0.143, 0.076, 0.074)
      for (const a of [-2.244, 0.349, 2.819]) box(p.frame, a, 1.256, back - 0.058, 0.083, 2.512, 0.061)
      if (fine)
        for (let j = 0; j < 7; j++)
          box(snow ? brass : timber, 2.933 + j * 0.111, 1.199, back, 0.046, 2.368, 0.089, 0.009)
    }
  }
  // Recessed optics feed the same street illumination pass as traffic masts.
  // Keep the working surfaces and the shaded archive screens out of glare.
  const lightY = head - 0.098
  box(iron, 0, lightY + 0.044, v - 0.303, 2 * post - 0.071, 0.143, 0.201, 0.023)
  for (const hand of hands) {
    const x = hand * (post - 0.21) * 0.508
    box(milk, x, lightY - 0.037, v - 0.303, 1.41, 0.028, 0.112)
  }
  const signY = head + 0.279
  const signX = read ? -1.13 : aid ? -0.787 : taps ? 0.712 : 1.047
  const signW = sign.length * 0.31 + 0.47
  const z = v - 0.128
  // Clamp each carrier to the actual height of its weather lip. The
  // winter shelter has a deep snow return above the sign, the refill
  // trough has a low horizontal eave below it.
  const lip = head + (read ? .438 : taps ? .079 : aid ? .213 : snow ? .72 : .44)
  const rim = read ? 1.041 : taps ? 1.278 : aid ? 1.314 : 1.041
  for (const s of hands) {
    const x = signX + s*(signW*.5-.23)
    const height = Math.abs(lip-signY)
    box(nickel,x,lip,(z+rim)*.5-.059,.084,.087,z-rim+.074,.009)
    box(iron,x,(lip+signY)*.5,z-.086,.063,height+.067,.079,.008)
    if (fine) {
      box(brass,x,lip,rim-.025,.122,.097,.084,.007)
      for (const side of hands) {
        const u = x+.044*side
        t.pipe(iron,[u,lip,rim+.003],[u,lip,rim+.024],.009,6)
      }
    }
  }
  // Archive letters sit in a narrow folded channel. Utility cabinets
  // get a spigot and drip lip. The aid marker has a projecting blade
  // perpendicular to the door, readable from along the pavement.
  box(enamel, signX, signY, z, signW, read ? .407 : .476, .187, taps ? .027 : .008)
  box(iron, signX, signY, z+.082, signW-.148, .357, .076, .006)
  inscription(g, sign, [signX, signY, z+.126], signW-.282, .296, ink, fine, true, 0, theme)
  if (read) {
    for (const s of hands) {
      box(nickel,signX,signY+.211*s,z+.037,signW+.026,.031,.166,.005)
      if (level) box(brass,signX+s*(signW*.5-.039),signY,z+.1,.055,.389,.036,.003)
    }
  } else if (aid) {
    const x = signX+signW*.5+.011
    box(enamel,x,signY,z-.095,.133,.469,.366,.008)
    if (level) for (const s of hands) {
      const a = x+s*.068
      box(ink,a,signY,z-.095,.014,.264,.086)
      for (const hand of hands)
        box(ink,a,signY,z-.095+hand*.087,.014,.086,.088)
    }
  } else if (taps) {
    box(nickel,signX,signY-.215,z+.093,signW-.036,.027,.066,.004)
    if (level) for (const s of hands) {
      const x = signX+s*(signW*.5-.018)
      t.pipe(brass,[x,signY-.194,z],[x,signY+.204,z],.058,side)
      if (fine) for (const hand of hands)
        t.pipe(iron,[x,signY+hand*.134-.014,z],[x,signY+hand*.134+.014,z],.063,14)
    }
  } else {
    box(nickel,signX,signY+.213,z+.019,signW+.065,.029,.211,.005)
    if (level) for (const s of hands) {
      const x = signX+s*(signW*.5-.041)
      box(seal,x,signY,z+.092,.052,.312,.021)
      if (fine) for (let i=0;i<6;i++)
        box(nickel,x,signY-.119+i*.047,z+.105,.048,.014,.017)
    }
  }
  if (fine) for (const s of hands) {
    const x = signX+s*(signW*.5-.23)
    for (const hand of hands) {
      const y = signY+hand*(read ? .191 : .199)
      t.pipe(brass,[x,y,z+.081],[x,y,z+.119],.014,9)
      t.pipe(seal,[x,y,z+.117],[x,y,z+.121],.006,6)
    }
  }
  if (!level) {
    for (const [id, x, z] of parts) {
      const bench = id.includes('bench')
      const tall = id.includes('district-line') || id.includes('medical') || id.includes('dew')
      const w = bench ? 2.09 : id.includes('district') ? 1.31 : id.includes('dew') ? 1.44 : 0.87
      const h = bench ? 0.829 : tall ? 2.384 : read ? 1.877 : 1.107
      box(iron, x, h * 0.5, z, w, h, bench ? 0.641 : 0.654)
      box(bench ? timber : ink, x, h * 0.755, z + 0.323, w * 0.788, bench ? 0.102 : 0.143, 0.046)
    }
    return
  }
  for (const [id, x, z] of parts) drawCityPlacement(g, { id, at: [x, 0, z], yaw: 0 }, theme, fine)
}

export function porches(theme: PortTheme, entries: Map<string, Piece>) {
  const rooms = new Map<Use, Piece>()
  for (const site of drawings(theme)) {
    const { use, parts, width, depth, height } = site
    const stock = parts.map(([id]) => id)
    if (!stock.every((id) => entries.has(id))) continue
    const id = 'porch ' + use
    const [key, x, z] = parts[use === 'shelter' ? 1 : 0]
    const piece: Piece = {
      id,
      stock,
      width,
      depth,
      height,
      clear: [0.38, 0.154, 1.026, 0.46],
      floor: true,
      radius: 207,
      inspect: true,
      visitor: use === 'aid' ? undefined : [x, z + entries.get(key)!.depth * 0.5 + 0.792],
      far: (g) => draw(g, theme, site, 0),
      build: (g, close) => draw(g, theme, site, close ? 2 : 1),
    }
    entries.set(id, piece)
    rooms.set(use, piece)
  }
  return rooms
}

type Mount = (p: Piece, x: number, z: number, turn: number) => boolean
// Fit whole programmes alongside actual entrances. A loading door or a
// reserve for a viaduct footing can invalidate one of the bays. Leave it
// empty rather than transplant a water dispenser to an arbitrary corner.
export function neighbors(
  w: Ward,
  c: Capital,
  theme: PortTheme,
  rooms: Map<Use, Piece>,
  street: number,
  cross: number,
  ground: Mount,
) {
  const [, , u, v, , , , , first, count, use, packed] = w
  if (!rooms.size || use < 4 || use > 6) return
  const seed = Math.floor(packed / 4)
  const chosen = new Set<Use>()
  const limit = use === 6 || packed & 2 || u > 185 ? 2 : 1
  const weather = theme === 'badlands' ? 'refill' : 'shelter'
  function place(choice: Use, turn: number, face: number, edge: number, at: number) {
    const room = rooms.get(choice)
    if (!room || chosen.has(choice)) return false
    const along = turn % 2 === 0
    const side = turn < 2 ? -1 : 1
    const high = along ? street : cross
    if (Math.abs(side * face - edge - high) > 0.18) return false
    const wide = room.width * 0.5 + room.clear[0]
    const gate = along ? 12.59 : 9.23,
      reach = along ? u - 27 : v - 10
    if (Math.abs(at) - wide < gate || Math.abs(at) + wide > reach) return false
    const low = (along ? way : across) + 0.155
    const spare = high - 1.83 - low - room.depth - room.clear[1] - room.clear[2]
    if (spare < 0) return false
    const out = side * (low + room.clear[1] + room.depth * 0.5 + Math.min(0.34, spare * 0.42))
    if (!ground(room, along ? at : out, along ? out : at, (turn + 2) % 4)) return false
    chosen.add(choice)
    return true
  }
  // Give the public lobby and the housing courts priority over storefronts.
  // The back of a terrace never gets a second street entrance.
  for (let pass = 0; pass < 2; pass++)
    for (let j = 0; j < count; j++) {
      const index = (seed + j) % count
      const [x, z, a, b, h, family, , turn] = address(c, first + index)
      const bank = family === 67
      if (bank !== (pass === 0)) continue
      const court = family >= 82 && family < 90
      const concourse = family >= 68 && family < 76
      const estate =
        (family >= 16 && family < 46) || family >= firstAddition
          ? clients[estateIndex(family)]
          : undefined
      if (!bank && !concourse && !court && (!estate || h > 128 || estate.use === 3)) continue
      const along = turn % 2 === 0
      const face = along ? z : x,
        centre = along ? x : z
      if (a < 13.5) continue
      // HIGH BANK and RIVER WALK sit on the perpendicular returns.
      // Aim the amenity at the pier separating the two actual uses.
      if (bank) {
        const handed = turn === 0 || turn === 3 ? 1 : -1
        const s = centre * handed > 0 ? -1 : 1
        const t = (turn + s + 4) % 4
        const at = face + (turn < 2 ? 1 : -1) * bankReturn(s, b)
        if (place(s > 0 || theme === 'badlands' ? 'archive' : 'shelter', t, centre, a, at)) {
          if (chosen.size === limit) return
          continue
        }
      }
      const hand = (seed + index) & 1 ? 1 : -1
      // Put emergency call facilities alongside a public assembly or
      // transit entry, never by default on every residential street.
      let choice: Use = weather
      if (bank) choice = turn < 2 ? 'archive' : 'aid'
      else if (concourse) choice = family === 71 ? 'refill' : 'aid'
      else if (estate?.use === 1) choice = 'aid'
      else if (court && (seed + index) % 4 === 0) choice = 'archive'
      else if (use === 5 && (seed + index) % 3 === 0) choice = 'refill'
      const room = rooms.get(choice)
      if (!room || chosen.has(choice)) continue
      const wide = room.width * 0.5 + room.clear[0]
      // A bank's first retail opening sits just beyond the paired lobby.
      const offset = bank
        ? theme === 'ice'
          ? 16.92
          : 18.71
        : concourse
          ? 18.14
          : Math.min(a - wide - 0.38, 12.45)
      if (offset - wide < 3.86) continue
      for (const dir of hands) {
        if (!place(choice, turn, face, b, centre + hand * dir * offset)) continue
        if (chosen.size === limit) return
        break
      }
    }
}
