import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { install, bronze, zinc, milk, signs, oak, bark, seal, moss, cool } from '../commons/district'
import { type Section, type Cut, channel, joints } from './sections'

// The long streets have six double-fronted landmarks. Each room is
// measured from its own stair head, so the room moves with the fitted
// ridge and neither the entrance nor the fire path changes between LODs.
// Extents are along, then across, the ridge in metres.
type Plot = [use: keyof typeof craft, a: number, c: number, b: number, f: number, facing?: -1]
const sites: Record<number, Plot[]> = {
  // Fulmar House. A shaded walk, nurses' garden and dining terrace.
  161: [
    ['walk', -24, 13, 10.1, 19.32],
    ['garden', -20, 5, -16.9, -10.4, -1],
  ],
  162: [
    ['therapy', -11, 20, 11.3, 23.81],
    ['garden', -13, 6, -19.3, -10.5],
  ],
  163: [['table', -20.2, 12.1, 9.9, 13.1]],
  164: [['screen', -9.6, 8, 6.9, 11.4]],
  // Boatmans Exchange. The lookout has a covered sunken seat.
  171: [['lookout', -16.3, 16.7, 10, 15.5]],
  172: [
    ['garden', -8, 16.3, 7.9, 14.61],
    ['table', -11, 5, -13.2, -9.2, -1],
  ],
  173: [
    ['sails', -12, 17.1, 9.7, 16.76],
    ['sails', -8, 10, -16.6, -10, -1],
  ],
  174: [
    ['walk', -17.5, 23, 10, 15.81],
    ['table', -13, 11, -13, -9.9, -1],
  ],
  // Armature Works. One overhead travelling drum, the wire drawing
  // stages to the east, wet filters on the independently cooled wings.
  260: [
    ['drum', -26.6, 26, 10.9, 17.8],
    ['wind', -26.8, -3, -17.6, -10, -1],
    ['wind', 2, 23.4, -17.6, -10, -1],
    ['screen', -15.7, 10.5, 19.56, 24.7],
  ],
  262: [
    ['screen', -22, 12, 10, 15.65],
    ['vents', -8.5, 13.4, -13.7, -10, -1],
  ],
  263: [
    ['vents', -7.9, 14, 10.4, 15.7],
    ['vents', -14, 4.3, -13.7, -10, -1],
  ],
  264: [['wind', -9.1, 8, 9.2, 14.06]],
  // Breakwater Yards. Storage on the lee roof, the diesel generator
  // is cooled across the roof with its intakes on the opposite side.
  271: [
    ['lookout', -19, 13, 9.2, 15.5],
    ['wind', -16, 3, -17.1, -9.4, -1],
  ],
  272: [
    ['vents', -25, 7, 10.2, 16.26],
    ['drum', 10, 30, 10.1, 16.3],
    ['screen', -25, 22, -16.4, -10.5, -1],
  ],
  273: [
    ['sails', -10.1, 9.3, -13.36, -8.1, -1],
    ['table', -11, 9.5, 8.1, 11.9],
  ],
  274: [['screen', -8.4, 10.2, 7.4, 11.8]],
  // Saffron Infirmary. A pair of glazed rehabilitation promenades
  // frame the long hall. The filtering bank is a floor above the clinic.
  361: [
    ['walk', -13.6, 12, 9.1, 13.3],
    ['garden', -9.7, 5.2, -14.17, -9.2, -1],
  ],
  362: [['vents', -10.7, 10.6, 6.9, 10.6]],
  363: [
    ['therapy', -21.5, 32.2, 10.8, 16.21],
    ['walk', -36.4, 15.4, -16.31, -10.4, -1],
    ['garden', -45, -31.33, -6, 5],
  ],
  364: [['screen', -15, 9.7, 9.44, 13.95]],
  // Folio Archive. The lantern of the manuscript room and the long
  // rehearsal terrace are lit indirectly through staggered scoops.
  371: [
    ['folio', -13, 20.2, 10.2, 15.5],
    ['garden', -12, 8.9, -14.3, -10, -1],
  ],
  372: [
    ['folio', -23, -6.2, 9.6, 17.6],
    ['lookout', -4.54, 29, 9.61, 17.54],
    ['screen', 0, 19.4, -15.9, -10.5, -1],
  ],
  373: [
    ['folio', -12, 18.8, 10.3, 22.2],
    ['table', -12, 5, -16.4, -11, -1],
  ],
  374: [['vents', -10, 11, 7.7, 12]],
}

const copper = metal.satin(0xab6242)
const atrium = metal.glass(0x366778)
const linen = metal.grit(0xcebb8c)
const fins = metal.grate(0x192e34)
const tank = metal.enamel(0x337878)
const blue = metal.satin(0x405568)

// All load-bearing channels have an underside. In the far drawing the
// same cross section may continue to a wall or pier below the eave.
function sole(s: Section, a: number, d: number) {
  const {
    pad,
    fine,
    d: { concrete, iron },
  } = s
  pad(concrete, 0, 0.077, 0, a * 2, 0.165, d * 2, fine ? 0.066 : 0)
  if (!fine) return
  for (const sign of signs) {
    pad(iron, 0, 0.126, sign * (d - 0.11), a * 2 - 0.156, 0.089, 0.162)
    pad(zinc, 0, 0.181, sign * (d - 0.132), a * 2 - 0.254, 0.024, 0.049)
  }
}

// A bent rib runs continuously from the sloping screen into the eave.
function rib(s: Section, x: number, stations: Cut[], m: Coating, t = 0.116) {
  for (let j = 1; j < stations.length; j++) {
    const [u, y] = stations[j - 1],
      [v, h] = stations[j]
    s.beam(m, [x, y, u], [x, h, v], t, t)
  }
}
function seats(s: Section, x: number, z: number, l: number, sign: number) {
  const {
    pad,
    beam,
    d: { iron, trellis },
  } = s
  const back = z + sign * 0.233
  pad(trellis, x, 0.603, z, l, 0.081, 0.523, 0.028)
  beam(
    trellis,
    [x - l * 0.49, 0.949, back + sign * 0.054],
    [x + l * 0.49, 0.949, back + sign * 0.054],
    0.242,
    0.075,
  )
  for (const k of signs) {
    const p = x + k * (l * 0.5 - 0.264)
    pad(iron, p, 0.355, z, 0.108, 0.403, 0.396, 0.036)
    beam(iron, [p, 0.496, z + sign * 0.145], [p, 1.05, back + sign * 0.11], 0.071, 0.071)
  }
}

// Recessed beds and broad ribs across a pedestrian loggia. On the ice
// plain the windward side is a closed wall of low-emissivity glass.
function canopy(s: Section, a: number, d: number, use: 'lookout' | 'walk' | 'therapy') {
  const {
    mid,
    fine,
    pad,
    beam,
    d: { iron, accent, trellis },
    h,
    ice,
    dry,
  } = s
  const station = use === 'lookout',
    closed = ice || use === 'therapy'
  const y = Math.min(3.65, h - 0.115),
    front = d - 0.32,
    back = 0.27 - d
  const pitch = station ? 6.15 : closed ? 8.22 : 5.9
  const n = Math.max(2, Math.round((2 * a - 0.62) / pitch)),
    len = (2 * a - 0.62) / n
  const ribs: Cut[] = station
    ? [
        [back, 0.107],
        [back + 0.25, y - 0.73],
        [0.39 * d, y],
        [front, y - 0.1],
      ]
    : closed
      ? [
          [back + 0.14, 0.09],
          [back, y - 0.916],
          [-0.46 * d, y - 0.17],
          [0.13 * d, y],
          [front - 0.24, y - 0.35],
          [front, y - 1],
          [front, 0.095],
        ]
      : [
          [back + 0.18, 0.09],
          [back, y - 1.025],
          [back + 0.26, y - 0.54],
          [front, y],
        ]
  const stop = closed && !station ? ribs.length - 1 : ribs.length
  const panel = ribs.slice(1, stop)
  if (!mid) {
    channel(
      s,
      -a + 0.23,
      a - 0.23,
      [[ribs[0][0], 0], ...panel, [front, closed ? 0 : y - 0.28]],
      [iron, station ? milk : atrium, closed ? s.glass : linen, s.cap, atrium, iron],
      blue,
    )
    return
  }
  sole(s, a, d)
  // Split at the frames. The open walk has one deliberate light well
  // before the far end, with an edge beam across the entire opening.
  for (let i = 0; i < n; i++) {
    const x = 0.31 - a + i * len,
      right = x + len
    if (!closed && !station && n >= 5 && i === n - 2) continue
    for (let j = 1; j < stop - 1; j++) {
      const [b, l] = ribs[j],
        [f, v] = ribs[j + 1]
      const m = station
        ? j === 1
          ? blue
          : accent
        : closed
          ? j === 2
            ? s.glass
            : atrium
          : dry
            ? linen
            : s.cap
      channel(
        s,
        x + 0.024,
        right - 0.024,
        [
          [b, l - 0.096],
          [b, l],
          [f, v],
          [f, v - 0.096],
        ],
        [iron, m, iron, iron],
        iron,
      )
      if (!fine || j !== 1) continue
      const spacing = closed ? 1.494 : 0.582
      const count = Math.max(2, Math.round(len / spacing))
      for (let p = 1; p < count; p++) {
        const u = x + (p * len) / count
        beam(trellis, [u, l + 0.012, b], [u, v + 0.012, f], 0.051, 0.047)
      }
    }
    if (!fine) continue
    const u = (x + right) * 0.5
    if (station || closed) seats(s, u, back + 0.84, Math.min(len - 1.27, 3.1), -1)
    if (!station) {
      const z = front - 0.855
      pad(iron, u, 0.433, z, len * 0.67, 0.59, 0.76, 0.086)
      pad(s.ice ? atrium : moss, u, 0.786, z, len * 0.65, 0.143, 0.691, 0.056)
    }
    const z = ribs[1][0] + 0.39
    pad(iron, u, ribs[1][1] - 0.181, z, len * 0.74, 0.133, 0.174)
    pad(s.d.signal, u, ribs[1][1] - 0.254, z, len * 0.53, 0.041, 0.103)
  }
  for (let i = 0; i <= n; i++) {
    const x = 0.31 - a + i * len
    rib(s, x, ribs, station ? iron : trellis, station ? 0.191 : 0.141)
    if (!closed || station)
      beam(iron, [x, y - 0.67, back + 0.16], [x, y - 0.44, back + 0.97], 0.119, 0.086)
    if (!fine) continue
    for (const z of closed && !station ? [ribs[0][0], front] : [ribs[0][0]]) {
      pad(iron, x, 0.274, z, 0.394, 0.254, 0.396, 0.064)
      pad(zinc, x, 0.405, z, 0.275, 0.036, 0.285, 0.011)
    }
  }
  const skirt = closed && !station ? [1, stop - 1] : [1]
  for (const j of skirt) {
    const [z, h] = ribs[j]
    // Glazing is set back from both copper laps, leaving a reveal.
    if (closed) {
      const dz = j === 1 ? 0.083 : -0.083
      pad(ice ? s.glass : atrium, 0, (h + 0.09) * 0.5, z + dz, 2 * a - 0.65, h - 0.11, 0.066)
    }
    pad(iron, 0, h - 0.06, z, 2 * a - 0.4, 0.145, 0.191)
  }
  if (!closed || station) {
    pad(iron, 0, panel.at(-1)![1] - 0.05, front, 2 * a - 0.433, 0.183, 0.194)
    if (fine) pad(bronze, 0, panel.at(-1)![1] - 0.089, front + 0.097, 2 * a - 0.402, 0.088, 0.033)
  }
}

function garden(s: Section, a: number, d: number) {
  const {
    pad,
    mid,
    fine,
    ice,
    dry,
    d: { shadow },
  } = s
  const y = ice ? 1.46 : 0.91
  if (!mid) {
    channel(
      s,
      -a + 0.106,
      a - 0.106,
      [
        [-d, 0],
        [-d + 0.27, y],
        [0.31 * d, y],
        [d * 0.54, 0],
      ],
      [shadow, ice ? atrium : dry ? linen : moss, shadow],
      shadow,
    )
    return
  }
  sole(s, a, d)
  // Bedding rows flank the access strip. Low cloches protect seedlings
  // in an exposed climate. The low side of the opening carries the drain.
  const along = Math.max(2, Math.ceil(a / 4.85)),
    step = (a * 2 - 0.7) / along
  const across = Math.max(1, Math.floor((2 * d - 1.15) / 2.6))
  for (let j = 0; j < across; j++) {
    const z = 0.99 - d + (j * (2 * d - 1.03)) / across
    for (let i = 0; i < along; i++) {
      const x = -a + 0.35 + (i + 0.5) * step,
        w = step - 0.36
      pad(s.d.clay, x, 0.422, z, w, 0.556, 1.31, 0.071)
      pad(s.d.iron, x, 0.703, z, w + 0.048, 0.139, 1.34, 0.034)
      pad(ice ? s.glass : moss, x, 0.831, z, w - 0.17, 0.165, 1.155, 0.038)
      if (ice || dry) {
        const curve: Cut[] = [
          [z - 0.63, 0.795],
          [z - 0.529, 1.252],
          [z - 0.208, 1.47],
          [z + 0.276, 1.468],
          [z + 0.608, 1.217],
          [z + 0.643, 0.787],
        ]
        channel(
          s,
          x - w / 2,
          x + w / 2,
          curve,
          [atrium, atrium, dry ? linen : s.glass, atrium, atrium, s.d.iron],
          s.glass,
        )
        if (fine) joints(x - w / 2, x + w / 2, 1.64, (q) => rib(s, q, curve, zinc, 0.05))
      } else if (fine) {
        const count = Math.floor(w / 0.688)
        for (let k = 0; k < count; k++) {
          const u = x + w * ((k + 0.5) / count - 0.5)
          const l = 0.152 + 0.141 * Math.sin((k + i) * 2.115)
          pad(
            k % 3 ? moss : tank,
            u,
            0.947 + l * 0.5,
            z + 0.1 * Math.sin(k * 1.333),
            0.69,
            0.226 + l,
            0.922,
            0.081,
          )
        }
      }
      if (fine) {
        pad(bronze, x, 0.436, z + 0.698, w - 0.066, 0.083, 0.094)
        if (j === 0 && i % 2 === 0) seats(s, x, d - 0.724, Math.min(w - 0.44, 2.63), 1)
      }
    }
  }
}

function table(s: Section, a: number, d: number) {
  if (!s.mid) return
  sole(s, a, d)
  const n = Math.floor(a / 2.44)
  for (let j = 0; j < n; j++) {
    const x = a * ((2 * j + 1) / n - 1)
    s.pad(oak, x, 0.947, 0, 2.82, 0.128, 1.069, 0.047)
    for (const k of signs) {
      s.pad(s.d.iron, x + k * 0.917, 0.534, 0, 0.127, 0.758, 0.805)
      if (s.fine) seats(s, x, k * 0.972, 2.364, k)
      else s.pad(bark, x, 0.564, k * 0.98, 2.464, 0.144, 0.498)
    }
  }
}

// Open funnels catch diffuse light and direct it down to the book stacks.
// The trapezoid section has a continuous glazed return, cut into complete
// units so the warm interior slots sit below the same inclined reflector.
function folio(s: Section, a: number, d: number) {
  const {
    mid,
    fine,
    pad,
    h,
    d: { iron },
  } = s
  const n = Math.max(2, Math.round((2 * a) / 8.64)),
    step = (2 * a - 0.44) / n
  const run = mid ? n : Math.min(n, 3),
    pitch = (2 * a - 0.44) / run
  const high = h - 0.19
  for (let j = 0; j < run; j++) {
    const x = -a + 0.22 + (j + 0.5) * pitch,
      k = pitch / 2 - 0.181
    const p: Cut[] = [
      [0.184 - d, mid ? 0.273 : 0],
      [0.3 - d, 1.035],
      [d * 0.4, high],
      [d - 0.28, high - 0.132],
      [d - 0.32, mid ? 0.27 : 0],
    ]
    channel(
      s,
      x - k,
      x + k,
      p,
      [iron, s.dry ? milk : s.ice ? atrium : s.d.clay, copper, s.glass, iron],
      s.d.shadow,
      true,
    )
    if (!mid) continue
    pad(iron, x, 0.145, 0, k * 2 - 0.282, 0.323, d * 2 - 0.723)
    pad(bronze, x, high - 0.121, d - 0.253, k * 2 + 0.188, 0.181, 0.214)
    for (const u of signs) {
      const t = x + u * (k - 0.074)
      rib(s, t, p, iron, 0.146)
      if (!fine) continue
      pad(zinc, t, 1.29, d - 0.242, 0.074, 1.974, 0.152)
    }
    if (!fine) continue
    pad(iron, x, 0.64, d - 0.159, k * 1.9, 0.058, 0.254)
    pad(s.d.signal, x, 0.534, d - 0.172, step * 0.63, 0.104, 0.089)
    joints(x - k + 0.451, x + k - 0.451, 1.831, (t) => {
      s.beam(bronze, [t, 0.344, d - 0.275], [t, high - 0.109, d - 0.259], 0.059, 0.059)
      s.beam(s.lip, [t, 1.052, 0.303 - d], [t, high + 0.013, d * 0.4], 0.082, 0.059)
    })
  }
}

function sails(s: Section, a: number, d: number) {
  const {
    mid,
    fine,
    pad,
    beam,
    point,
    d: { t, iron },
    h,
  } = s
  const height = Math.min(h - 0.167, 3.59),
    n = Math.max(2, Math.ceil((a * 2 - 0.94) / 7.66)),
    pitch = (a * 2 - 0.94) / n
  if (mid) sole(s, a, d)
  const edge = (i: number, sign: number) => height - ((i % 2) * 2 - 1 === sign ? 0.812 : 0)
  const end = d - 0.46
  for (let j = 0; j <= n; j++) {
    const x = 0.47 - a + j * pitch
    if (mid)
      for (const k of signs) {
        const z = k * end,
          y = edge(j, k)
        beam(iron, [x, 0.1, z], [x, y + 0.062, z], 0.146, 0.143)
        if (fine) {
          pad(bronze, x, 0.344, z, 0.301, 0.42, 0.307, 0.042)
          t.pipe(zinc, point(x, y - 0.143, z), point(x, y + 0.079, z), 0.113, 10)
        }
      }
    else {
      // The distant sail keeps its bearing posts even when we drop the
      // seating. Two faces per corner preserve the view below the cloth.
      for (const k of signs) {
        const z=k*end, y=edge(j,k), a=.087
        t.face([point(x-a,0,z),point(x+a,0,z),point(x+a,y,z),point(x-a,y,z)],iron,[0,0,k])
        t.face([point(x,0,z-a),point(x,0,z+a),point(x,y,z+a),point(x,y,z-a)],iron,[x<0?-1:1,0,0])
      }
    }
    if (j === n) continue
    const patch = (u: number, v: number): V => {
      const z = (v * 2 - 1) * (end - 0.094 * 4 * u * (1 - u))
      const a = (1 - v) * edge(j, -1) + v * edge(j, 1),
        b = (1 - v) * edge(j + 1, -1) + v * edge(j + 1, 1)
      return [x + u * pitch, (1 - u) * a + u * b - 0.52 * 4 * u * (1 - u), z]
    }
    const rows = fine ? 6 : mid ? 2 : 1,
      cols = fine ? 8 : mid ? 4 : 2
    for (let u = 0; u < cols; u++) {
      const l = u / cols,
        r = (u + 1) / cols
      for (let v = 0; v < rows; v++) {
        const c = v / rows,
          b = (v + 1) / rows
        const face = [patch(l, c), patch(r, c), patch(r, b), patch(l, b)].map((p) => point(...p))
        t.face(face, j % 3 === 1 ? s.d.accent : s.ice ? milk : linen, Y)
        if (mid) t.face(face, blue, [0, -1, 0])
      }
      if (fine) for (const v of [0, 1]) beam(zinc, patch(l, v), patch(r, v), 0.04, 0.048)
    }
    if (fine) {
      for (const k of signs) {
        const z = k * (end - 0.59)
        seats(s, x + 0.5 * pitch, z, 3.29, k)
      }
    }
  }
}

// Cooling banks. The north header slopes to a drain at the manifold.
// The open back faces away from the ward. The stack is deliberately
// shorter than the stair head so the flight survey remains conservative.
function screen(s: Section, a: number, d: number) {
  const {
    mid,
    fine,
    pad,
    d: { iron, concrete, accent },
    pipe,
  } = s
  const y = Math.min(s.h - 0.142, 3.29)
  const z = Math.min(1.61, d - 0.26)
  const edge: Cut[] = [
    [-z, 0],
    [-z, y * 0.839],
    [-z * 0.58, y],
    [z * 0.76, y],
    [z, y - 0.38],
    [z * 0.589, 0.268],
    [z * 0.38, 0],
  ]
  if (!mid) {
    channel(s, 0.217 - a, a - 0.217, edge, [concrete, accent, iron, accent, blue, iron], iron)
    return
  }
  const count = Math.max(2, Math.floor((2 * a - 0.64) / 5.17)),
    step = (2 * a - 0.64) / count
  for (let i = 0; i < count; i++) {
    const left = 0.343 - a + i * step,
      right = left + step - 0.082
    const x = (left + right) * 0.5
    channel(s, left, right, edge, [iron, accent, fins, s.lip, fins, iron], concrete)
    for (const u of [left + 0.132, right - 0.132]) {
      rib(s, u, edge.slice(1, -1), s.lip, 0.134)
      if (fine) pad(seal, u, 0.146, z * 0.69, 0.461, 0.284, z * 0.41, 0.079)
    }
    if (!fine) continue
    const from = edge[4],
      to = edge[5]
    for (let j = 1; j <= 8; j++) {
      const f = j / 9
      const p = (1 - f) * from[0] + f * to[0]
      pad(s.lip, x, (1 - f) * from[1] + f * to[1], p + 0.041, step - 0.374, 0.051, 0.114)
    }
    for (let j = 0; j < 3; j++)
      pad(zinc, x + (j - 1) * step * 0.231, y - 0.06, 0.094, 0.069, 0.169, z * 1.28)
    pad(iron, x - 0.83, y * 0.82, -z, 1.462, 0.423, 0.132, 0.036)
    pad(i === 0 ? cool : bronze, x - 0.94, y * 0.82, -z - 0.072, 0.716, 0.055, 0.036)
  }
  if (fine && d > 2) {
    const end = a - 0.46
    pipe(
      copper,
      [
        [-end, 0.038, z + 0.32],
        [-end, 1.13, z + 0.32],
        [end, 0.51, z + 0.32],
        [end, 0.032, z + 0.32],
      ],
      0.226,
      0.196,
    )
    for (const k of signs) pad(iron, k * end, 0.068, z + 0.32, 0.426, 0.183, 0.442, 0.049)
  }
}

// Four arching casings feeding a common horizontal plenum. The weather
// louvres at the apex are built across the throat, below the lip.
function vents(s: Section, a: number, d: number) {
  const {
    mid,
    fine,
    d: { iron },
    pad,
    h,
  } = s
  const n = Math.max(2, Math.round((2 * a - 0.5) / 5.98))
  const pitch = (2 * a - 0.5) / n,
    y = Math.min(h - 0.143, 3.406),
    v = d - 0.23
  const arch: Cut[] = [
    [-v, 0.297],
    [-v + 0.233, y * 0.688],
    [-0.47 * v, y - 0.086],
    [v * 0.476, y - 0.086],
    [v - 0.123, y * 0.59],
    [v, 0.297],
  ]
  if (!mid) {
    for (let i = 0; i < n; i++)
      channel(
        s,
        0.37 - a + i * pitch,
        0.13 - a + (i + 1) * pitch,
        [[-v, 0], ...arch.slice(1, 5), [v, 0]],
        [iron, s.cap, fins, s.cap, iron],
        s.d.shadow,
      )
    return
  }
  pad(s.d.concrete, 0, 0.161, 0, 2 * a - 0.31, 0.336, 2 * d - 0.39, 0.123)
  for (let i = 0; i < n; i++) {
    const x = 0.25 - a + (i + 0.5) * pitch,
      u = pitch * 0.5 - 0.214
    channel(s, x - u, x + u, arch, [iron, s.cap, fins, s.cap, iron, iron], blue)
    for (const k of signs) rib(s, x + k * (u - 0.133), arch, tank, 0.158)
    if (!fine) continue
    for (const k of signs) {
      pad(iron, x, y - 0.056, k * 0.482 * v, 2 * u + 0.058, 0.161, 0.173)
      pad(zinc, x, y + 0.033, k * 0.482 * v, 2 * u + 0.095, 0.036, 0.202)
    }
    joints(x - u + 0.33, x + u - 0.33, 0.32, (q) => pad(s.lip, q, y - 0.065, 0, 0.083, 0.118, 0.94 * v))
    pad(iron, x, 0.624, v - 0.033, 2 * u * 0.78, 0.422, 0.083)
    for (const k of signs) {
      pad(bronze, x + k * 0.689 * u, 0.639, v + 0.019, 0.066, 0.249, 0.052)
    }
  }
}

function wind(s: Section, a: number, d: number) {
  const {
    d: { t, iron },
    point,
    mid,
    fine,
    pad,
  } = s
  const radius = Math.min(0.997, d - 0.23),
    y = 0.344 + radius
  if (!mid) {
    channel(
      s,
      -a * 0.93,
      a * 0.93,
      [
        [-radius, 0],
        [-radius, y],
        [0, y + radius],
        [radius, y],
        [radius, 0],
      ],
      [iron, bronze, copper, iron],
      iron,
    )
    return
  }
  const count = Math.max(1, Math.floor((a * 2 - 0.36) / 4.487))
  const pitch = (a * 2 - 0.36) / count
  const n = fine ? 20 : 9
  pad(iron, 0, 0.158, 0, 2 * a - 0.182, 0.338, 2 * radius + 0.15, 0.082)
  for (let i = 0; i < count; i++) {
    const x = -a + 0.18 + (i + 0.5) * pitch,
      z = 0
    const core = point(x, y, z)
    t.turn(
      i % 3 === 0 ? zinc : copper,
      core,
      [
        [-1.317, 0],
        [-1.317, 0.841 * radius],
        [1.317, 0.841 * radius],
        [1.317, 0],
      ],
      n,
    )
    for (const k of signs) {
      const u = x + k * 1.696
      channel(
        s,
        u - 0.11,
        u + 0.11,
        [
          [-radius * 0.86, 0.301],
          [-0.216, y + 0.17],
          [0.216, y + 0.17],
          [radius * 0.86, 0.301],
        ],
        [blue, iron, blue],
        iron,
      )
      const l = k * 1.35
      t.turn(
        iron,
        core,
        [
          [l - 0.059, 0],
          [l - 0.059, radius - 0.021],
          [l + 0.059, radius - 0.021],
          [l + 0.059, 0],
        ],
        n,
      )
      if (fine) {
        t.pipe(bronze, point(u - 0.17, y, 0), point(u + 0.17, y, 0), 0.214, n)
        for (const z of signs) pad(zinc, u, 0.399, z * (radius * 0.78), 0.313, 0.141, 0.177)
      }
    }
    t.pipe(steel, point(x - 1.911, y, z), point(x + 1.911, y, z), 0.104, n)
    if (!fine) continue
    for (const u of [-1.24, -0.42, 0.42, 1.24])
      t.turn(
        bronze,
        core,
        [
          [u - 0.048, radius * 0.829],
          [u - 0.04, radius * 0.872],
          [u + 0.04, radius * 0.872],
          [u + 0.048, radius * 0.829],
        ],
        n,
      )
  }
}

const steel = metal.turned(0x6d8586)
// A side-travelling tackle with diagonal ties, an asymmetrical power
// cabinet and a reeved pair of lines running down to a lifting shoe.
function drum(s: Section, a: number, d: number) {
  const {
    mid,
    fine,
    d: { iron, t },
    pad,
    beam,
    point,
  } = s
  const height = Math.min(s.h - 0.22, 3.38),
    z = d - 0.46,
    x = a - 0.42,
    trolley = x * 0.214
  if (!mid) {
    channel(
      s,
      -x,
      x,
      [
        [-z, height - 0.62],
        [-z, height],
        [z, height],
        [z, height - 0.62],
      ],
      [iron, copper, iron, blue],
      blue,
    )
    for (const u of [-x, x])
      channel(
        s,
        u - 0.112,
        u + 0.112,
        [
          [-z, 0],
          [-z * 0.8, height - 0.59],
          [z * 0.8, height - 0.59],
          [z, 0],
        ],
        [iron, bronze, iron],
        iron,
      )
    return
  }
  const runs = Math.max(2, Math.round((2 * x) / 14))
  for (let i = 0; i <= runs; i++) {
    const u = x * ((2 * i) / runs - 1)
    for (const k of signs) {
      const v = k * z
      pad(iron, u, 0.161, v, 0.717, 0.348, 0.758, 0.092)
      beam(blue, [u, 0.214, v], [u, height - 0.417, v * 0.81], 0.211, 0.223)
      beam(copper, [u, height * 0.588, v * 0.914], [u, height - 0.528, v * 0.563], 0.14, 0.123)
      if (fine) for (const sign of signs) pad(zinc, u + sign * 0.275, 0.339, v, 0.058, 0.105, 0.28)
    }
    pad(iron, u, height - 0.572, 0, 0.309, 0.198, z * 1.799)
  }
  for (const k of signs) {
    const v = k * 0.79 * z
    pad(copper, 0, height - 0.074, v, 2 * x + 0.38, 0.247, 0.279)
    pad(iron, 0, height - 0.431, v, 2 * x + 0.41, 0.136, 0.158)
    if (!fine) continue
    const m = Math.ceil((2 * x) / 0.987)
    for (let j = 0; j < m; j++) {
      const u = x * ((2 * j) / m - 1),
        p = height - 0.404,
        q = height - 0.179
      beam(bronze, [u, j % 2 ? p : q, v], [u + (2 * x) / m, j % 2 ? q : p, v], 0.087)
    }
  }
  pad(iron, trolley, height - 0.546, 0, 2.183, 0.264, 1.586 * z)
  pad(s.d.accent, trolley, height - 0.798, 0, 1.394, 0.271, 1.123, 0.061)
  pad(tank, -x + 0.989, 0.922, z - 0.881, 1.244, 1.857, 1.278, 0.169)
  if (fine) {
    pad(iron, -x + 0.989, 1.482, z - 0.212, 0.966, 0.421, 0.104)
    pad(cool, -x + 0.979, 1.533, z - 0.151, 0.578, 0.066, 0.033)
    for (const k of signs)
      t.pipe(
        steel,
        point(trolley + k * 0.467, 0.673, 0),
        point(trolley + k * 0.467, height - 0.891, 0),
        0.032,
        8,
      )
    pad(copper, trolley, 0.605, 0, 1.321, 0.234, 0.527, 0.079)
    pad(iron, trolley, 0.447, 0, 0.527, 0.17, 0.426)
  }
}

const craft = {
  screen,
  vents,
  drum,
  wind,
  folio,
  garden,
  table,
  sails,
  lookout: (s: Section, a: number, d: number) => canopy(s, a, d, 'lookout'),
  walk: (s: Section, a: number, d: number) => canopy(s, a, d, 'walk'),
  therapy: (s: Section, a: number, d: number) => canopy(s, a, d, 'therapy'),
}

export function grand(s: Section) {
  const b = s.b
  const plots = sites[b.d.edition * 100 + b.d.role * 10 + b.index]
  if (!plots) return
  for (const [name, a, c, l, r, k = 1] of plots) {
    install(s.d, (a + c) * 0.5, (l + r) * 0.5, k, 0, () => craft[name](s, (c - a) * 0.5, (r - l) * 0.5))
  }
}
