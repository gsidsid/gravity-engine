import { bankingHall } from '../../citykit/branches'
import type { BankingHouse } from '../../citykit/branches/survey'
import { cornice } from '../../citykit/merchants/cornice'
import { merchant, publicOffice } from '../../citykit/merchants/shops'
import { finishes } from '../../citykit/merchants/paint'
import type { PortTheme } from '../../berths/reserve'
import { limbs, seam, zinc, web } from '../../headhouses/section'
import type { Works } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { clients as leases } from './ledger'
import { businesses } from '../../citykit/merchants/diningLeases'
import { restaurant } from '../../citykit/merchants/diningStreet'
import { retail } from '../../citykit/merchants/trades/street'
import { ticketDesk } from '../../citykit/merchants/trades/civic'
import { residence } from '../../citykit/transfers/residential'
import { galleryFit } from '../../citykit/fitout/gallery'
import { galleryFrame } from '../../citykit/fitout/soffitGlazing.ts'
import { streetWindows } from '../../citykit/fitout/windowRooms'
import { estateSpan } from '../../citykit/fitout/windowPlan'
import { approachDining, approachStore, approachWindows } from './approach'

import { inscription } from '../../citykit/letterpress/cast'
export { inscription }

const ash = metal.grit(0x96674a),
  bronze = metal.satin(0xb38b5b),
  alloy = metal.turned(0xb6b8b2)
const linen = metal.ceramic(0xe3d5b9)
// The existing shell provides the end piers and the top cornice.
// Depth is measured out from its open lobby plane.
function drawings(g: Works, theme: PortTheme, index: number) {
  const lease = leases[index],
    p = stock[theme]
  const face = lease.size[1] - 2.85,
    u = lease.size[0] - 0.6
  const publicHall = lease.use === 1,
    works = lease.use === 3
  const cold = theme === 'ice',
    hot = theme === 'badlands'
  const trim = [p.trim, metal.enamel(0x864635), metal.enamel(0x395363), metal.enamel(0x607264)][
    index % 4
  ]
  const lining = cold ? p.shell : hot ? bronze : ash
  const lamp = metal.optic(hot ? 0xffc37e : cold ? 0xf5b372 : 0xe4dfbd)
  const glass = metal.glass(hot ? 0x212e35 : cold ? 0x43302b : 0x21373f)
  const entrance = [4.44, 6.18, 5.42, 4.07][lease.use] + (lease.plan === 'vault' ? 0.71 : 0)
  const member = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number) => {
    g.g.box(m, [x, y, face + z], [w, h, d])
  }
  const pane = (m: Coating, x: number, y: number, z: number, w: number, h: number) => {
    const l = x - 0.5 * w,
      r = x + 0.5 * w,
      b = y - 0.5 * h,
      t = y + 0.5 * h,
      f = face + z
    g.g.face(
      [
        [l, b, f],
        [l, t, f],
        [r, t, f],
        [r, b, f],
      ],
      m,
      Z,
    )
  }
  return {
    g,
    lease,
    ...p,
    trim,
    lining,
    lamp,
    glass,
    u,
    face,
    entrance,
    cold,
    hot,
    works,
    publicHall,
    member,
    pane,
  }
}
export type Drawing = ReturnType<typeof drawings>

// Same street datum at every residence level, including the skyline.
export function housing(g: Works, theme: PortTheme, index: number, detail: number) {
  residence(drawings(g, theme, index), theme, detail, index, businesses[index])
  if (detail === 1) for (const side of limbs) {
    if (!approachDining(g, theme, index, side)) approachStore(g, theme, index, side)
  } else if (detail) for (const side of limbs)
    if (!restaurant(g, theme, index, side, detail)) retail(g, theme, index, side, detail)
}

// A pair of 1.10 m glazed leaves. Both sit back inside the reveal, with
// one fixed transom, rubber meeting rails and separate return handles.
function pair(b: Drawing, x: number, z: number) {
  const { g, frame, glass, lining, lamp, face, member } = b
  const t = g.g
  web(g, zinc, x, 2.433, [
    [0.006, face + 0.018],
    [0.006, face + z + 0.358],
    [0.052, face + z + 0.191],
    [0.058, face + 0.018],
  ])
  member(frame, x, 1.405, z - 0.079, 2.387, 2.706, 0.221)
  for (const s of limbs) {
    const a = x + s * 0.563
    member(glass, a, 1.399, z + 0.024, 1.072, 2.529, 0.136)
    member(zinc, a, 0.185, z + 0.099, 1.101, 0.211, 0.052)
    member(lining, a, 2.611, z + 0.091, 1.084, 0.085, 0.061)
    member(seam, x + s * 0.042, 1.43, z + 0.086, 0.072, 2.33, 0.082)
    member(zinc, x + s * 1.114, 1.392, z + 0.061, 0.096, 2.632, 0.129)
    member(lining, a, 1.162, z + 0.097, 0.976, 0.077, 0.019)
    const h = x + s * 0.221
    for (const y of [0.779, 1.529])
      t.pipe(zinc, [h, y, face + z + 0.073], [h, y, face + z + 0.211], 0.026, 6)
    t.pipe(alloy, [h, 0.715, face + z + 0.211], [h, 1.594, face + z + 0.211], 0.021, 7)
  }
  member(zinc, x, 2.767, z + 0.073, 2.476, 0.169, 0.256)
  member(seam, x, 2.707, z + 0.192, 0.387, 0.083, 0.087)
  member(lamp, x, 2.71, z + 0.239, 0.132, 0.027, 0.016)
}

function portal(b: Drawing) {
  const {
    g,
    entrance: w,
    member,
    face,
    frame,
    publicHall,
    glass,
    dark,
    trim,
    lining,
    shell,
    rib,
    lease,
    hot,
    cold,
    lamp,
    works,
  } = b
  const t = g.g,
    twin = publicHall || lease.use === 2
  const z = cold ? 0.756 : hot ? 0.361 : 0.488
  // No opaque stock pane across the glazed showcases beside the door.
  const opening = twin ? 2.79 : 1.313
  member(dark, 0, 1.902, 0.113, 2 * opening, 3.77, 0.248)
  member(frame, 0, 3.26, .087, 2*w-.415, .436, .229)
  member(frame, 0, 3.017, 0.237, 2 * w - 0.23, 0.136, 0.267)
  if (twin) {
    pair(b, -1.48, z)
    pair(b, 1.48, z)
  } else pair(b, 0, z)
  for (const s of limbs) {
    const edge = s * (w - 0.359)
    const jamb = twin ? 2.79 : 1.313
    member(rib, s * jamb, 1.796, z * 0.5, 0.173, 3.564, z + 0.221)
    member(frame, s * (w - 0.344), 1.869, 0.571, 0.677, 3.736, 1.169)
    member(trim, edge, 1.864, 1.163, 0.469, 3.463, 0.223)
    member(zinc, edge, 0.243, 1.23, 0.541, 0.473, 0.274)
    member(lamp, edge, 2.318, 1.275, 0.061, 1.512, 0.06)
    member(lining, (s * (jamb + w - 0.687)) / 2, 0.278, 0.335, w - jamb - 0.786, 0.532, 0.392)
    if (cold) {
      member(shell, s * (w - 0.818), 1.699, 1.359, 0.244, 3.392, 1.427)
      member(zinc, s * (w - 0.819), 0.288, 1.472, 0.328, 0.534, 1.326)
    }
    const d = s * (w - 0.352)
    t.beam(lining, [d, 2.81, face + 0.754], [d, 3.58, face + 2.179], 0.24, 0.245)
    t.beam(frame, [d, 3.275, face + 0.918], [d, 3.526, face + 2.328], 0.18, 0.212)
  }
  // Intercom block aligned to the outside face of the right pier.
  const x = w - 0.364
  member(dark, x, 1.31, 1.333, 0.314, 0.471, 0.173)
  member(alloy, x, 1.31, 1.423, 0.281, 0.427, 0.039)
  member(glass, x, 1.382, 1.44, 0.213, 0.174, 0.031)
  member(lamp, x, 1.423, 1.458, 0.139, 0.019, 0.011)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4; j++) {
      member(
        j === 3 && i === 2 ? trim : frame,
        x + (i - 1) * 0.062,
        1.249 - j * 0.037,
        1.447,
        0.048,
        0.028,
        0.024,
      )
    }
  // Strongly raked leading edge over the entrance, letterforms held
  // clear of the weather skin by the depth of their returns.
  const span = 2 * w + 0.179
  web(g, publicHall ? trim : works ? frame : shell, 0, span, [
    [3.372, face + 0.049],
    [3.517, face + 2.324],
    [3.68, face + 2.573],
    [4.739, face + 2.424],
    [4.888, face + 1.614],
    [4.831, face + 0.051],
  ])
  member(dark, 0, 4.132, 2.426, span - 0.274, 0.968, 0.357)
  member(lining, 0, 4.644, 2.508, span - 0.153, 0.134, 0.267)
  member(lamp, 0, 3.63, 2.592, span - 0.416, 0.072, 0.128)
  inscription(g, lease.name==='Echo Bank'?'Echo':lease.name, [0, 4.127, face + 2.641], span - 1.636, 0.757, lamp, true)
  for (const s of limbs) {
    member(lamp, s * (w - 0.446), 4.122, 2.612, 0.071, 0.52, 0.041)
    member(lining, s * (w - 0.621), 4.143, 2.611, 0.061, 0.527, 0.034)
    for (let i = 0; i < (publicHall ? 6 : 3); i++) {
      const x = (s * (i + 0.5) * (w - 0.861)) / (publicHall ? 6 : 3)
      member(zinc, x, 3.449, 1.78, 0.264, 0.159, 0.294)
      member(lamp, x, 3.365, 1.78, 0.173, 0.041, 0.235)
    }
  }
}

function lockers(b: Drawing, x: number) {
  const { member, frame, lamp, trim, flank, dark, rib } = b
  member(frame, x, 1.43, 0.627, 4.979, 2.802, 1.096)
  member(lamp, x, 2.734, 1.13, 4.752, 0.051, 0.23)
  for (let j = 0; j < 7; j++) {
    const a = x + (j - 3) * 0.674
    const n = j % 3 === 0 ? 2 : 3
    for (let i = 0; i < n; i++) {
      const h = 2.462 / n,
        y = 0.167 + h * (i + 0.5)
      member(j === 3 ? trim : (i + j) % 3 === 1 ? rib : flank, a, y, 1.204, 0.628, h - 0.037, 0.162)
      member(dark, a + 0.217, y + 0.057, 1.291, 0.116, 0.201, 0.049)
      member(i + j === 4 ? lamp : zinc, a + 0.214, y + 0.094, 1.325, 0.061, 0.053, 0.023)
      member(dark, a - 0.089, y + 0.312 * h, 1.286, 0.293, 0.032, 0.019)
    }
  }
}

function shutter(b: Drawing, x: number, w: number) {
  const { g, face, member, frame, rib, trim, dark, flank, lamp, glass } = b
  const width = w - 1.17
  member(dark, x, 1.842, 0.198, width, 3.673, 0.451)
  for (let j = 0; j < 13; j++) {
    const y = 0.176 + 0.252 * j
    member(j === 4 ? trim : flank, x, y, 0.483, width - 0.27, 0.223, 0.169)
    if (j === 8 || j === 9)
      for (let i = -2; i <= 2; i++) {
        member(glass, x + i * width * 0.156, y, 0.569, width * 0.129, 0.183, 0.054)
      }
  }
  member(zinc, x, 0.094, 0.552, width - 0.067, 0.186, 0.256)
  member(frame, x, 3.478, 0.512, width + 0.238, 0.429, 0.791)
  for (const side of limbs) {
    const q = x + side * width * 0.5
    member(rib, q, 1.888, 0.497, 0.351, 3.758, 0.947)
    member(seam, q, 1.672, 0.972, 0.195, 3.217, 0.123)
    member(trim, q, 0.738, 1.046, 0.354, 1.466, 0.312)
    for (let i = 0; i < 4; i++) member(frame, q, 0.276 + 0.29 * i, 1.201, 0.313, 0.129, 0.077)
    member(lamp, q, 2.928, 1.033, 0.069, 0.429, 0.148)
  }
  member(frame, x, 2.789, 0.629, 1.664, 0.441, 0.208)
  legend(g.g, label.warning, [x, 2.789, face + 0.74], 1.544, 0.37, 0.091)
}

// A relief on ceramic panels behind the street glass. Each ridge is
// built up by one thickness of enamel, leaving shadows in low sunlight.
function gallery(b: Drawing, side: number, a: number, end: number) {
  const { member, lining, face, g, frame, lease, rib, shell, trim, lamp, cold, hot, works } = b
  const w = end - a,
    x = ((a + end) * side) / 2
  const fins = lease.line === 'iron' || lease.line === 'portico'
  const pitch = w / Math.max(2, Math.round(w / (works ? 4.129 : 3.258)))
  member(frame, x, 0.364, 0.421, w, 0.709, 0.937)
  member(rib, x, 0.659, 0.585, w - 0.048, 0.236, 1.106)
  member(lining, x, 4.114, 0.556, w, 0.431, 1.193)
  member(trim, x, 4.244, 1.149, w - 0.087, 0.104, 0.107)
  member(frame, x, 4.693, 0.261, w - 0.056, 0.791, 0.583)
  const n = Math.round(w / pitch)
  for (let i = 0; i <= n; i++) {
    const q = side * (a + pitch * i)
    member(frame, q, 2.597, 0.298, 0.158, 4.212, 0.533)
    if (fins || i % 3 === 0) {
      const d = hot ? 1.057 : cold ? 0.632 : 0.833
      member(i % 2 ? rib : shell, q, 2.594, d, 0.342, 4.982, d * 1.69)
      member(trim, q, 2.54, 1.847 * d, 0.148, 4.384, 0.12)
      member(frame, q, 0.38, 1.799 * d, 0.387, 0.723, 0.245)
      if (hot) {
        g.g.beam(zinc, [q, 3.41, face + 1.582], [q, 4.731, face + 2.071], 0.166, 0.17)
      }
    }
    if (i === n) break
    const centre = q + side * pitch * 0.5
    member(i % 3 === 1 ? lamp : rib, centre, 3.782, 0.35, pitch - 0.192, 0.066, 0.334)
    if (works) {
      // The intake and return louvres sit above the occupied display.
      // The exhibit itself has a shielded head channel at this position.
      if (i !== Math.floor(n / 2) || pitch < 2.995 || w < 5.9) {
        member(frame, centre, 3.249, 0.381, pitch - 0.227, 0.111, 0.402)
        member(rib, centre, 3.487, 0.453, pitch - 0.231, 0.134, 0.531)
      }
    } else if (cold || i % 4 === 1) {
      member(lining, centre, 1.611, 0.244, pitch - 0.14, 0.106, 0.133)
      member(zinc, centre, 2.164, 0.261, 0.074, 2.914, 0.144)
    }
  }
  galleryFit(b, side, a, w, n, !b.works, inscription)
  if (hot || lease.line === 'terrace') {
    web(g, hot ? frame : lining, x, w - 0.074, [
      [4.52, face + 0.429],
      [4.346, face + 2.214],
      [4.513, face + 2.265],
      [4.812, face + 0.472],
    ])
    member(trim, x, 4.466, 2.228, w - 0.159, 0.163, 0.123)
  }
}

function shopSpan(b: Drawing, index: number) {
  const start = b.entrance + 0.272,
    end = b.u - 3.035
  const width = Math.min(
    (end - start) * 0.521,
    b.works ? 13.972 : b.publicHall ? 12.231 : 9.716 + (index % 3),
  )
  return { start, end, width }
}

function shop(b: Drawing, side: number, index: number, branch?: BankingHouse) {
  const { g, frame, member, trim, glass, lining, rib, hot, cold, shell, lamp, works, face, lease } = b
  const { start, end, width: w } = shopSpan(b, index)
  const x = (start + w / 2) * side
  const word = businesses[index][side === lease.direction ? 0 : 1]
  const service = works && side === lease.direction
  if(branch&&side===(branch===35?1:-1)){
    bankingHall(g,cold?'ice':hot?'badlands':'alpine',branch,2)
    gallery(b,side,start+w+.166,end)
    return
  }
  if (!service) {
    const theme = cold ? 'ice' : hot ? 'badlands' : 'alpine'
    if (restaurant(g,theme,index,side,2)) return
    if (retail(g,theme,index,side,2)) {
      gallery(b,side,start+w+.166,end)
      return
    }
  }
  member(frame, x, 2.438, 0.107, w, 4.862, 0.286)
  member(glass, x, 1.883, 0.348, w - 0.328, 3.721, 0.263)
  for (const s of limbs) {
    const q = x + s * (w / 2 - 0.354)
    member(rib, q, 1.937, 0.504, 0.42, 3.823, 1.063)
    member(trim, q, 1.93, 1.036, 0.216, 3.663, 0.168)
    member(zinc, q, 0.216, 0.851, 0.584, 0.414, 0.77)
    if (!service) {
      member(lining, x + s * (w / 2 - 0.933), 1.946, 0.569, 0.094, 3.546, 0.367)
      member(lamp, x + s * (w / 2 - 0.93), 2.43, 0.761, 0.042, 1.591, 0.041)
    }
  }
  if (service) shutter(b, x, w - 0.721)
  else if (/^(POST|WINTER POST|OUTPOST)$/.test(word)) lockers(b, x)
  else ticketDesk(b, x, true)

  const edge = hot ? 2.465 : cold ? 1.585 : 1.992
  const maker = merchant(cold ? 'ice' : hot ? 'badlands' : 'alpine', word)
  const civic = publicOffice(word)
  const muted = index % 3 === 0 && !works
  const canopy = muted ? shell : works ? frame : trim
  web(g, canopy, x, w - 0.05, [
    [3.514, face + 0.049],
    [3.432, face + edge - 0.22],
    [3.619, face + edge],
    [4.482, face + edge - 0.173],
    [4.741, face + 0.266],
    [4.604, face + 0.048],
  ])
  member(civic ? muted ? lining : frame : finishes(maker).wall, x, 4.037, edge - 0.114, w - 0.34, 0.861, 0.351)
  member(lining, x, 3.59, edge - 0.041, w - 0.077, 0.131, 0.281)
  member(lamp, x, 3.478, edge - 0.351, w - 0.856, 0.137, 0.203)
  if (civic)
    inscription(g, word, [x, 4.029, face + edge + 0.086], w - 2.239, 0.569, muted ? linen : lamp, true)
  else cornice(g,maker,[x,4.029,face+edge+.0615],w,side,service,2)
  for (const s of limbs) {
    const q = x + s * (w / 2 - 0.664)
    member(muted ? frame : rib, q, 4.063, edge + 0.058, 0.322, 0.328, 0.084)
    member(lamp, q, 4.059, edge + 0.098, 0.153, 0.16, 0.052)
    if (cold) {
      member(shell, q, 1.836, 1.207, 0.207, 3.471, 0.723)
      member(lining, q, 1.882, 1.554, 0.111, 3.204, 0.14)
    } else {
      g.g.beam(frame, [q, 2.819, face + 0.861], [q, 3.498, face + edge - 0.347], 0.119, 0.132)
    }
  }
  if (hot) {
    for (let i = 0; i < 4; i++) {
      member(
        i % 2 ? lining : trim,
        x,
        4.476 + 0.065 * i,
        edge - 0.246 - 0.374 * i,
        w - 0.479,
        0.132,
        0.188,
      )
    }
  }
  gallery(b, side, start + w + 0.166, end)
}

// Replacement for the +Z face only. End piers, top, rear and side walls
// remain part of the main building at every distance.
export function frontage(g: Works, theme: PortTheme, index: number, branch?: BankingHouse) {
  const b = drawings(g, theme, index)
  streetWindows(b,index,b.lease.size[0]<36,branch)
  portal(b)
  for (const s of limbs) shop(b, s, index, branch)
}

// Keep the same tenants, doors and equipment on the street approach.
// Each cornice has an underside and a pair of returns at the same depth
// as its detailed counterpart, even when viewed down the pavement.
export function shopfront(g: Works, theme: PortTheme, index: number, branch?: BankingHouse) {
  const b = drawings(g, theme, index)
  const {
    pane,
    face,
    frame,
    trim,
    lining,
    rib,
    glass,
    dark,
    lease,
    lamp,
    shell,
    hot,
    cold,
    works,
    publicHall,
  } = b
  const t = g.g,
    entry = b.entrance
  const { start, end, width } = shopSpan(b, index)
  const cowl = (x: number, w: number, lower: number, y: number, depth: number, stock: Coating) => {
    const l = x - w / 2,
      r = x + w / 2,
      z = face + depth
    t.face(
      [
        [l, lower, face],
        [l, lower, z],
        [r, lower, z],
        [r, lower, face],
      ],
      dark,
      [0, -1, 0],
    )
    t.face(
      [
        [l, y, face],
        [l, y, z],
        [r, y, z],
        [r, y, face],
      ],
      rib,
      [0, 1, 0],
    )
    for (const s of limbs) {
      const u = x + (s * w) / 2
      t.face(
        [
          [u, lower, face],
          [u, lower, z],
          [u, y, z],
          [u, y, face],
        ],
        stock,
        [s, 0, 0],
      )
    }
    pane(stock, x, (lower + y) / 2, depth, w, y - lower)
    pane(lamp, x, lower + 0.073, depth + 0.022, w - 0.37, 0.084)
  }
  approachWindows(b,index,branch)
  pane(dark, 0, 1.867, 0.117, (publicHall||lease.use===2)?5.62:2.71, 3.717)
  pane(frame, 0, 3.27, .136, 2*entry-.415, .637)
  cowl(0, 2 * entry + 0.179, 3.524, 4.763, 2.588, dark)
  inscription(g, lease.name==='Echo Bank'?'Echo':lease.name, [0, 4.127, face + 2.641], 2 * entry - 1.45, 0.757, lamp, false, true)
  const twin = publicHall || lease.use === 2
  for (const x of twin ? [-1.48, 1.48] : [0]) {
    pane(rib, x, 1.375, 0.231, 2.557, 2.728)
    pane(cold ? metal.enamel(0x43302b) : metal.enamel(0x21373f), x, 1.463, 0.27, 2.353, 2.399)
    pane(zinc, x, 1.331, 0.293, 0.118, 2.561)
    pane(lamp, x, 2.573, 0.318, 2.188, 0.064)
  }
  for (const s of limbs) {
    const pier = s * (entry - 0.321)
    b.member(publicHall ? trim : rib, pier, 1.801, 0.584, 0.638, 3.602, 1.29)
    pane(lamp, pier, 2.194, 1.258, 0.107, 1.683)
    const x = (start + width / 2) * s
    const word = businesses[index][s === lease.direction ? 0 : 1]
    const service = works && s === lease.direction
    if(branch&&s===(branch===35?1:-1)){
      bankingHall(g,theme,branch,1)
      const far=start+width+.166,span=end-far
      galleryFrame(b,s,far,span,estateSpan(index).bays)
      continue
    }
    if (!service && approachDining(g,theme,index,s)) continue
    const far = start + width + .166, span = end - far
    const bays = estateSpan(index).bays
    galleryFrame(b, s, far, span, bays)
    if (!service && approachStore(g,theme,index,s)) continue
    const depth = hot ? 2.465 : cold ? 1.585 : 1.992
    const m = index % 3 === 0 && !works ? shell : works ? frame : trim
    const maker = merchant(theme, word)
    const civic = publicOffice(word)
    cowl(x,width-.054,3.45,4.461,depth+.036,m)
    pane(civic ? index%3===0&&!works ? lining : frame : finishes(maker).wall,
      x,4.031,depth+.059,width-.363,.817)
    if (civic) inscription(g,word,[x,4.029,face+depth+.086],width-2.239,.569,lamp,false,true)
    else cornice(g,maker,[x,4.029,face+depth+.059],width,s,service,0)
    pane(service ? rib : glass, x, 1.804, 0.22, width - 0.26, 3.594)
    if (service) {
      for (const y of [.647,1.487,2.327]) pane(frame,x,y,.325,width-.591,.14)
    } else if (/^(POST|WINTER POST|OUTPOST)$/.test(word)) lockers(b, x)
    else ticketDesk(b, x, false)
  }
}
