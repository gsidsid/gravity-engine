import type { PortTheme } from '../../berths/reserve'
import { limbs, seam, zinc, web } from '../../headhouses/section'
import type { Works } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import { clients as leases } from './ledger'
import additions from './commissions.json' with { type: 'json' }
import { showcase, trade } from './tenants/windows'
import { residence } from '../../citykit/transfers/residential'
import { galleryFit } from '../../citykit/fitout/gallery'

// Sign painter's centre lines in eighths of the cap height. Mitre each
// corner across both edges of the stroke. The same tracing can be cut
// from raised metal or screen printed directly on the fascia.
const capitals: Record<string, number[][]> = {
  A: [
    [0, 0, 0, 6, 2, 8, 4, 8, 6, 6, 6, 0],
    [0.5, 3, 5.5, 3],
  ],
  B: [[0.5, 4, 4.5, 4, 6, 5.5, 6, 6.5, 4.5, 8, 0, 8, 0, 0, 4.5, 0, 6, 1.5, 6, 2.5, 5, 3.5]],
  C: [[6, 6, 4, 8, 2, 8, 0, 6, 0, 2, 2, 0, 4, 0, 6, 2]],
  D: [[0, 0, 0, 8, 4, 8, 6, 6, 6, 2, 4, 0, 0, 0]],
  E: [
    [6, 8, 0, 8, 0, 0, 6, 0],
    [0.5, 4, 5, 4],
  ],
  F: [
    [0, 0, 0, 8, 6, 8],
    [0.5, 4, 5, 4],
  ],
  G: [[6, 6, 4, 8, 2, 8, 0, 6, 0, 2, 2, 0, 5, 0, 6, 1, 6, 4, 3, 4]],
  H: [
    [0, 0, 0, 8],
    [6, 0, 6, 8],
    [0.5, 4, 5.5, 4],
  ],
  I: [[0, 0, 0, 8]],
  J: [[0, 2, 2, 0, 4, 0, 6, 2, 6, 8]],
  K: [
    [0, 0, 0, 8],
    [6, 8, 2, 4, 6, 0],
    [0.5, 4, 1.292, 4],
  ],
  L: [[0, 8, 0, 0, 6, 0]],
  M: [[0, 0, 0, 8, 3, 3, 6, 8, 6, 0]],
  N: [[0, 0, 0, 8, 6, 0, 6, 8]],
  O: [[0, 2, 0, 6, 2, 8, 4, 8, 6, 6, 6, 2, 4, 0, 2, 0, 0, 2]],
  P: [[0, 0, 0, 8, 4.5, 8, 6, 6.5, 6, 5, 4.5, 3.5, 0.5, 3.5]],
  R: [
    [0, 0, 0, 8, 4.5, 8, 6, 6.5, 6, 5, 4.5, 3.5, 0.5, 3.5],
    [3.395, 2.64, 6, 0],
  ],
  S: [[6, 7, 5, 8, 1.5, 8, 0, 6.5, 0, 5.5, 1.5, 4, 4.5, 4, 6, 2.5, 6, 1.5, 4.5, 0, 1, 0, 0, 1]],
  T: [
    [0, 8, 6, 8],
    [3, 7.5, 3, 0],
  ],
  U: [[0, 8, 0, 2, 2, 0, 4, 0, 6, 2, 6, 8]],
  V: [[0, 8, 0, 6, 3, 0, 6, 6, 6, 8]],
  W: [[0, 8, 0, 0, 3, 4, 6, 0, 6, 8]],
  X: [
    [0, 8, 6, 0],
    [0, 0, 2.4, 3.2],
    [3.6, 4.8, 6, 8],
  ],
  Y: [
    [0, 8, 3, 4, 6, 8],
    [3, 3.16, 3, 0],
  ],
  Z: [[0, 8, 6, 8, 0, 0, 6, 0]],
}
// Wider street lettering has its own cut ends. Simply broadening the
// ordinary strokes would double the ink where a bar meets an upright.
const heavy: Record<string, number[][]> = {
  ...capitals,
  A: [capitals.A[0], [0.69, 3, 5.31, 3]],
  B: [[0.69, 4, 4.5, 4, 6, 5.5, 6, 6.5, 4.5, 8, 0, 8, 0, 0, 4.5, 0, 6, 1.5, 6, 2.5, 5.33, 3.17]],
  E: [capitals.E[0], [0.69, 4, 5, 4]],
  F: [capitals.F[0], [0.69, 4, 5, 4]],
  H: [capitals.H[0], capitals.H[1], [0.69, 4, 5.31, 4]],
  K: [capitals.K[0], capitals.K[1], [0.69, 4, 1.024, 4]],
  P: [[0, 0, 0, 8, 4.5, 8, 6, 6.5, 6, 5, 4.5, 3.5, 0.69, 3.5]],
  R: [
    [0, 0, 0, 8, 4.5, 8, 6, 6.5, 6, 5, 4.5, 3.5, 0.69, 3.5],
    [3.743, 2.312, 6, 0],
  ],
  T: [capitals.T[0], [3, 7.31, 3, 0]],
  X: [capitals.X[0], [0, 0, 2.32, 3.07], [3.68, 4.93, 6, 8]],
  Y: [capitals.Y[0], [3, 2.834, 3, 0]],
}
export function inscription(
  g: Works,
  words: string,
  centre: V,
  width: number,
  height: number,
  ink: Coating,
  raised = false,
  bold = false,
  // Additional face projection for the long reading distances of approach
  // signs. The zinc returns still terminate on the same mounting plane.
  projection = 0,
) {
  const t = g.g,
    [x, y, z] = centre
  const letters = [...words.toUpperCase()]
  const script = bold ? heavy : capitals
  const stroke = bold ? 1.38 : 1
  const advance = (c: string) => (c === ' ' ? 5 : c === 'I' ? 3 : 9)
  const span = letters.reduce((w, c) => w + advance(c), -3)
  const size = Math.min(height / 10, width / (span + 2))
  let cursor = x - (size * span) / 2
  for (const ch of letters) {
    for (const path of script[ch] ?? []) {
      const end = path.length - 2
      const closed = path[0] === path[end] && path[1] === path[end + 1]
      const normal = (i: number) => {
        const dx = path[i + 2] - path[i],
          dy = path[i + 3] - path[i + 1],
          r = Math.hypot(dx, dy)
        return [-dy / r, dx / r]
      }
      const joint = (i: number, s: number): V => {
        const [a, b] = normal(i > 0 ? i - 2 : closed ? end - 2 : 0)
        const [c, d] = normal(i < end ? i : closed ? 0 : end - 2)
        const w = (0.5 * s * stroke) / Math.max(0.216, 1 + a * c + b * d)
        return [cursor + size * (path[i] + w * (a + c)), y + size * (path[i + 1] - 4 + w * (b + d)), z + (raised ? projection : 0)]
      }
      const back = (p: V): V => [p[0], p[1], z - 0.041]
      for (let i = 0; i < end; i += 2) {
        const a = joint(i, 1),
          b = joint(i + 2, 1),
          c = joint(i + 2, -1),
          d = joint(i, -1)
        t.face([a, b, c, d], ink, Z)
        if (!raised) continue
        const edge = (a: V, b: V) =>
          t.face([a, back(a), back(b), b], zinc, [a[1] - b[1], b[0] - a[0], 0])
        edge(a, b)
        edge(c, d)
        if (!closed && i === 0) edge(d, a)
        if (!closed && i + 2 === end) edge(b, c)
      }
    }
    cursor += size * advance(ch)
  }
}

const ash = metal.grit(0x96674a),
  bronze = metal.satin(0xb38b5b),
  alloy = metal.turned(0xb6b8b2)
const fern = metal.grit(0x446756),
  leaf = metal.grit(0x8d995e),
  brick = metal.grit(0xaf5941)
const linen = metal.ceramic(0xe3d5b9)
const businesses = [
  ['PARCELS', 'BAKERY'],
  ['GROCER', 'PARCELS'],
  ['FLORA', 'TEA'],
  ['PARCELS', 'STUDIO'],
  ['POST', 'DINER'],
  ['CAFE', 'PARCELS'],
  ['PANTRY', 'FLORA'],
  ['FERRY', 'POST'],
  ['GARDENS', 'TEA'],
  ['TICKETS', 'STAGE'],
  ['BOOKS', 'STUDIO'],
  ['FLOWERS', 'MARKET'],
  ['TICKETS', 'GUIDES'],
  ['STUDIO', 'AUDIO'],
  ['TRAVEL', 'BISTRO'],
  ['FLORA', 'PRINT'],
  ['BANK', 'CAFE'],
  ['GARDENS', 'ORBIT'],
  ['POST', 'PRINT'],
  ['BANK', 'BAKERY'],
  ['CREDIT', 'TRAVEL'],
  ['STUDIO', 'BANK'],
  ['INK', 'BOOKS'],
  ['TRADING', 'PRESS'],
  ['FORGE', 'TOOLS'],
  ['YARD', 'STORES'],
  ['PLANT', 'ISOLATION'],
  ['DEPOT', 'PARCELS'],
  ['REPAIR', 'PARTS'],
  ['HANGAR', 'TICKETS'],
  ...additions.map((entry) => entry.front),
]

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
  member(glass, 0, 1.902, 0.113, 2 * w - 0.313, 3.77, 0.248)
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
  inscription(g, lease.name, [0, 4.127, face + 2.641], span - 1.636, 0.757, lamp, true)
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

// Narrow shop fittings are set to the same sill height as the neighbours.
// Each is backed by a full sheet at the lobby plane.
function counter(b: Drawing, x: number, word: string) {
  const { member, glass, frame, trim, lining, lamp, rib, lease } = b
  const books = [
    'BOOKS',
    'INK',
    'PRINT',
    'STUDIO',
    'PARTS',
    'TOOLS',
    'GUIDES',
    'AUDIO',
    'PRESS',
    'STORES',
    'ARCHIVE',
    'OWLET',
    'STUDY',
    'MAPS',
    'LAW',
    'FILES',
  ]
  const food = [
    'TEA',
    'CAFE',
    'BISTRO',
    'DINER',
    'BAKERY',
    'MARKET',
    'PANTRY',
    'GROCER',
    'SIDECAR',
    'HEARTH',
    'BAKE',
    'TERRACE',
    'LOAF',
    'MALT',
    'ROOT',
    'MALLOW',
    'CORNER',
    'BLUE OAK',
  ]
  const tickets = ['TRAVEL', 'FERRY', 'TICKETS', 'STAGE', 'ORBIT']
  member(lining, x, 0.514, 0.73, 5.135, 1.013, 1.163)
  member(frame, x, 0.126, 0.923, 5.184, 0.241, 0.87)
  member(rib, x, 1.037, 0.829, 5.298, 0.143, 1.342)
  member(trim, x, 0.859, 1.314, 5.099, 0.154, 0.069)
  const owner = trade(word)
  if (owner) showcase(b, x, 4.643, owner, true)
  else if (food.includes(word)) {
    // Coffee grinder with a hopper, espresso brewer and serving hatch.
    member(frame, x - 1.44, 1.431, 0.888, 1.242, 0.692, 0.772)
    member(zinc, x - 1.452, 1.701, 1.162, 1.307, 0.195, 0.461)
    member(seam, x - 1.422, 1.39, 1.267, 1.061, 0.351, 0.074)
    for (const s of limbs) {
      member(alloy, x - 1.442 + s * 0.263, 1.517, 1.341, 0.194, 0.195, 0.173)
      member(linen, x - 1.442 + s * 0.263, 1.232, 1.346, 0.164, 0.192, 0.167)
    }
    member(trim, x - 0.492, 1.369, 0.846, 0.385, 0.546, 0.498)
    member(glass, x - 0.489, 1.786, 0.829, 0.356, 0.379, 0.426)
    member(zinc, x - 0.481, 1.981, 0.839, 0.423, 0.054, 0.468)
    member(frame, x + 1.171, 1.513, 0.476, 2.026, 0.856, 0.32)
    for (let i = 0; i < 3; i++) {
      const y = 1.137 + 0.253 * i
      member(zinc, x + 1.172, y, 0.907, 2.067, 0.054, 0.892)
      for (let j = 0; j < 5; j++) {
        member(
          i === 1 ? brick : i === 2 ? bronze : linen,
          x + 0.392 + j * 0.394,
          y + 0.102,
          0.97,
          0.312,
          0.158,
          0.478,
        )
      }
    }
    for (const s of limbs) member(alloy, x + 1.177 + s * 0.947, 1.537, 1.274, 0.063, 0.861, 0.078)
    member(lamp, x + 1.172, 1.939, 0.868, 2.129, 0.074, 0.972)
    for (let i = -1; i <= 1; i++) {
      member(frame, x + i * 1.378, 2.806, 0.398, 1.239, 0.809, 0.473)
      for (let j = 0; j < 4; j++) {
        member(
          j === 0 ? lamp : zinc,
          x + i * 1.378 - 0.189,
          3.052 - j * 0.164,
          0.643,
          0.622 - j * 0.046,
          0.041,
          0.026,
        )
        member(linen, x + i * 1.378 + 0.403, 3.052 - j * 0.164, 0.644, 0.168, 0.051, 0.028)
      }
    }
  } else if (books.includes(word)) {
    // Painted shelving under individual task lights. The exposed spines
    // change thickness, hue and height through each display.
    const paper = [linen, trim, brick, alloy, lining, frame]
    member(frame, x, 2.113, 0.316, 4.628, 2.287, 0.317)
    for (let i = 0; i < 3; i++) {
      const y = 1.132 + 0.614 * i
      member(ash, x, y, 0.563, 4.663, 0.129, 0.657)
      for (let j = 0; j < 13; j++) {
        const h = 0.245 + ((j * 3 + i * 5) % 7) * 0.041
        const w = 0.294 - ((j * 5 + i) % 6) * 0.019
        member(
          paper[(i * 5 + j * 7 + lease.use) % 6],
          x - 2.076 + j * 0.346,
          y + 0.061 + h * 0.5,
          0.602,
          w,
          h,
          0.357,
        )
      }
    }
    member(lamp, x, 3.036, 0.496, 4.661, 0.086, 0.437)
  } else {
    const office = tickets.includes(word)
    member(frame, x, 1.991, 0.41, office ? 2.446 : 3.686, 1.849, 0.385)
    for (const s of limbs) {
      // A pair of tellers, each with a fixed screen above the pass slot.
      const q = x + s * (office ? 0.581 : 0.903)
      member(glass, q, 2.128, 0.613, office ? 1.048 : 1.631, 1.394, 0.127)
      member(zinc, q, 1.269, 0.831, 0.726, 0.128, 0.548)
      member(seam, q, 1.228, 1.092, 0.56, 0.064, 0.101)
      member(lining, q, 1.522, 0.826, 0.521, 0.391, 0.392)
      member(glass, q, 1.574, 1.044, 0.426, 0.206, 0.109)
      member(lamp, q, 1.607, 1.103, 0.254, 0.028, 0.017)
      for (let i = 0; i < 4; i++) {
        member(
          office ? bronze : alloy,
          q + s * 0.171,
          2.19 + i * 0.119,
          0.684,
          0.447 - i * 0.062,
          0.021,
          0.018,
        )
      }
    }
    for (const s of limbs) {
      member(trim, x + s * 2.104, 1.91, 0.628, 0.234, 1.795, 0.483)
      member(lamp, x + s * 2.103, 2.131, 0.874, 0.065, 1.06, 0.053)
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

function flowers(b: Drawing, x: number, w: number) {
  const { member, g, face, frame, trim, lining, hot } = b
  const t = g.g
  member(lining, x, 0.352, 0.839, w, 0.696, 1.235)
  member(frame, x, 0.71, 0.844, w + 0.074, 0.094, 1.323)
  member(trim, x, 0.157, 1.422, w + 0.027, 0.175, 0.176)
  for (let i = 0; i < 9; i++) {
    const a = x + ((i - 4) * w) / 9.3
    const floor = 0.718,
      h = (i % 4) * 0.124 + (hot ? 0.633 : 0.956)
    const z = face + 0.982 - 0.128 * (i % 3)
    t.pipe(ash, [a, floor, z], [a, floor + h, z], 0.038, 5, 0.016)
    for (let j = 0; j < 8; j++) {
      const r = i * 1.74 + j * 2.377
      const dx = 0.433 * Math.sin(r),
        dz = 0.359 * Math.cos(r)
      const y = floor + h * (0.215 + j * 0.103)
      const root: V = [a, y, z],
        tip: V = [a + dx, y + 0.235 + 0.24 * Math.cos(r), z + dz]
      const edge = (s: number): V => [
        a + 0.563 * dx + s * dz * 0.39,
        y + 0.205,
        z + 0.563 * dz - s * dx * 0.43,
      ]
      t.face([root, tip, edge(-1)], j % 4 === 2 ? leaf : fern, [0, 1, 0])
      t.face([root, tip, edge(1)], j % 5 === 2 ? fern : leaf, [0, 1, 0])
    }
    if (i % 3 !== 1) member(i % 2 ? brick : linen, a, floor + h, z - face, 0.187, 0.162, 0.166)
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
function relief(b: Drawing, x: number, w: number, index: number) {
  const { g, face, member, frame, trim, lining, rib, hot, cold, lamp } = b
  member(frame, x, 2.021, 0.477, w, 2.685, 0.481)
  member(
    cold ? metal.enamel(0x416578) : hot ? metal.enamel(0xad5f45) : metal.enamel(0x7d9e97),
    x,
    2.038,
    0.718,
    w - 0.271,
    2.418,
    0.029,
  )
  const point = (u: number, y: number, d: number): V => [x + u * (w - 0.337), y, face + d]
  const p = ((index % 5) - 2) * 0.093
  const disk: V[] = []
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9
    disk.push([x + p * w + 0.482 * Math.cos(a), 2.535 + 0.482 * Math.sin(a), face + 0.753])
  }
  const inlay = (poly: V[], m: Coating) => {
    g.g.face(poly, m, Z)
    const seat = ([u, v]: V): V => [u, v, face + 0.713]
    const cx = poly.reduce((n, p) => n + p[0], 0) / poly.length
    const cy = poly.reduce((n, p) => n + p[1], 0) / poly.length
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length]
      g.g.face([a, b, seat(b), seat(a)], m, [a[0] + b[0] - 2 * cx, a[1] + b[1] - 2 * cy, 0])
    }
  }
  inlay(disk, hot ? linen : lamp)
  const mountain = (m: Coating, u: number, v: number, h: number, z: number) => {
    const y = 1.077 + (z - 0.77) * 0.421
    const a = point(u, y, z),
      q = point(v, h, z),
      c = point(Math.min(0.5, v + 0.217), y, z)
    inlay([a, q, c], m)
    g.g.face([q, point(v + 0.027, y, z + 0.012), c], lining, Z)
  }
  mountain(rib, -0.482, -0.216, 2.643, 0.774)
  mountain(trim, -0.301, 0.029, 2.003 + 0.134 * (index % 4), 0.8)
  mountain(frame, -0.054, 0.212, 1.963, 0.823)
  mountain(cold ? rib : trim, 0.202, 0.343, 1.694, 0.847)
  for (let j = 0; j < 3; j++)
    member(j === 2 ? lining : frame, x, 1.061 - 0.071 * j, 0.795, w - 0.344, 0.049, 0.174)
  for (const s of limbs) {
    member(zinc, x + s * (w * 0.5 - 0.104), 2.032, 0.698, 0.119, 2.538, 0.279)
    member(lining, x, 2.026 + s * 1.265, 0.684, w - 0.03, 0.097, 0.238)
  }
}

function gallery(b: Drawing, side: number, a: number, end: number, index: number, word: string) {
  const { member, glass, lining, face, g, frame, lease, rib, shell, trim, lamp, cold, hot, works } = b
  const w = end - a,
    x = ((a + end) * side) / 2
  const green = lease.line === 'greenhouse'
  const fins = lease.line === 'iron' || lease.line === 'portico'
  const pitch = w / Math.max(2, Math.round(w / (works ? 4.129 : 3.258)))
  member(frame, x, 0.364, 0.421, w, 0.709, 0.937)
  member(rib, x, 0.659, 0.585, w - 0.048, 0.236, 1.106)
  member(glass, x, 2.488, 0.102, w - 0.029, 3.701, 0.233)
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
  galleryFit(b, side, a, w, n, true, inscription)
  if (!works) {
    // Fit one landscape into a full bay, never across a glazing bar.
    const m = Math.floor((n - 1) / 2)
    const center = side * (a + (m + 0.5) * pitch)
    const owner = trade(word)
    if (owner && pitch > 2.337) showcase(b, center, pitch - 0.506, owner, false)
    else if (green) flowers(b, center, pitch - 0.48)
    else relief(b, center, pitch - 0.492, index)
  }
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

function shop(b: Drawing, side: number, index: number) {
  const { g, frame, member, trim, glass, lining, rib, hot, cold, shell, lamp, works, face, lease } = b
  const { start, end, width: w } = shopSpan(b, index)
  const x = (start + w / 2) * side
  const word = businesses[index][side === lease.direction ? 0 : 1]
  const service = works && side === lease.direction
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
  else if (/^(PARCELS|POST|WINTER POST|OUTPOST|BAGGAGE)$/.test(word)) lockers(b, x)
  else if (/^(FLOWERS|GARDENS|FLORA|VINE|CEDAR|CLOVER|SPROUT|FIG AND FIR|BLOOM)$/.test(word))
    flowers(b, x, 5.237)
  else counter(b, x, word)

  const edge = hot ? 2.465 : cold ? 1.585 : 1.992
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
  member(muted ? lining : frame, x, 4.037, edge - 0.114, w - 0.34, 0.861, 0.351)
  member(lining, x, 3.59, edge - 0.041, w - 0.077, 0.131, 0.281)
  member(lamp, x, 3.478, edge - 0.351, w - 0.856, 0.137, 0.203)
  inscription(g, word, [x, 4.029, face + edge + 0.086], w - 2.239, 0.569, muted ? linen : lamp, true)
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
  gallery(b, side, start + w + 0.166, end, index + (side < 0 ? 3 : 0), word)
}

// Replacement for the +Z face only. End piers, top, rear and side walls
// remain part of the main building at every distance.
export function frontage(g: Works, theme: PortTheme, index: number) {
  const b = drawings(g, theme, index)
  b.pane(b.dark, 0, 3, 0, 2 * b.u, 6)
  portal(b)
  for (const s of limbs) shop(b, s, index)
}

// Retain the actual shop cuts and the house name in the street-level
// drawing while the close display and its legible prices stream in.
// Each cornice has an underside and a pair of returns at the same depth
// as its detailed counterpart, even when viewed down the pavement.
export function shopfront(g: Works, theme: PortTheme, index: number) {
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
  pane(frame, 0, 3, 0, 2 * b.u, 6)
  pane(glass, 0, 1.867, 0.117, 2 * entry - 0.226, 3.717)
  cowl(0, 2 * entry + 0.179, 3.524, 4.763, 2.588, dark)
  inscription(g, lease.name, [0, 4.127, face + 2.641], 2 * entry - 1.45, 0.757, lamp, false, true)
  const twin = publicHall || lease.use === 2
  for (const x of twin ? [-1.48, 1.48] : [0]) {
    pane(rib, x, 1.375, 0.231, 2.557, 2.728)
    pane(cold ? metal.glass(0x745745) : metal.glass(0x3d6065), x, 1.463, 0.27, 2.353, 2.399)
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
    const depth = hot ? 2.465 : cold ? 1.585 : 1.992
    const m = index % 3 === 0 && !works ? shell : works ? frame : trim
    cowl(x, width - 0.054, 3.45, 4.461, depth + 0.036, m)
    pane(index % 3 === 0 && !works ? lining : frame, x, 4.031, depth + 0.059, width - 0.363, 0.817)
    // A single cut metal initial and paired price rails read in the
    // oblique view without the stroke budget of two more full signs.
    inscription(g, word[0], [x, 4.03, face + depth + 0.103], 0.842, 0.659, lamp, false, true)
    for (const k of limbs)
      pane(lining, x + k * width * 0.253, 4.04, depth + 0.099, width * 0.257, 0.096)
    pane(service ? rib : glass, x, 1.804, 0.22, width - 0.26, 3.594)
    const shelf = Math.min(5.233, width - 0.634)
    if (service) {
      for (const y of [0.647, 1.487, 2.327]) pane(frame, x, y, 0.325, width - 0.591, 0.14)
    } else {
      b.member(lining, x, 0.544, 0.751, shelf, 1.081, 1.119)
      pane(trim, x, 0.879, 1.339, shelf - 0.106, 0.157)
      pane(rib, x, 1.909, 0.383, shelf - 0.585, 1.046)
      pane(dark, x, 1.933, 0.439, shelf - 0.789, 0.794)
      pane(lamp, x, 2.849, 0.457, shelf - 0.266, 0.084)
      for (const k of limbs)
        pane(k === 1 ? m : lining, x + k * shelf * 0.173, 1.698, 0.61, 0.706, 0.537)
    }
    const far = start + width + 0.166
    const span = end - far
    const center = s * (far + span / 2)
    pane(glass, center, 2.384, 0.162, span, 3.901)
    pane(rib, center, 0.445, 0.674, span, 0.865)
    pane(lining, center, 4.142, 0.646, span, 0.446)
    const bays = Math.max(2, works ? Math.round(span / 4.129) : Math.min(6, Math.round(span / 4.081)))
    for (let i = 0; i <= bays; i++)
      pane(i % 2 ? frame : rib, s * (far + (span * i) / bays), 2.395, 0.728, 0.248, 3.469)
    if (works) galleryFit(b, s, far, span, bays, false, inscription)
  }
}
