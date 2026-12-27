import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import {
  type House,
  install,
  signs,
  bronze,
  zinc,
  oak,
  bark,
  milk,
  moss,
  seal,
  down,
} from '../commons/district'
import { section, channel, type Section, type Cut } from './sections'

// Addresses are role × 10 + wing. Each garden is set out parallel to an
// edge of its installed cabin. The 1.4m strip from the cabin is for access
// and the outer 1.2m stays open around the parapet gutter. Never populate
// the walkway from the lift door with an automatically repeated object.
type Use = 'table' | 'reading' | 'herb' | 'grow' | 'perch' | 'cloth'
type Room = [use: Use, edge: number, left: number, right: number, depth: number]
const leases: Partial<Record<number, Room[]>> = {
  // Sorrel Cooperative. Shared bakery tables, propagation beds and a reading porch.
  0: [
    ['table', 3, -7.85, 5.54, 5.32],
    ['grow', 1, -8.95, 4.9, 5.2],
    ['herb', 2, -8.97, 5.3, 2.31],
  ],
  2: [
    ['cloth', 2, -4.7, 7.85, 3.24],
    ['perch', 0, -8.91, 2.48, 1.67],
  ],
  3: [
    ['reading', 3, -8.87, 8.71, 5.29],
    ['herb', 1, -1.9, 7.17, 3.22],
  ],
  // Kiln Stair. A drying terrace above the baths and a dining room over the kitchens.
  12: [
    ['table', 0, -11.57, 2.12, 4.03],
    ['herb', 2, -5.8, 8.1, 2.21],
  ],
  13: [
    ['reading', 2, -12.08, 5.92, 4.06],
    ['perch', 0, -9.88, 2.44, 2.27],
  ],
  14: [
    ['table', 0, -9.9, 4.39, 4.07],
    ['herb', 2, -8.38, 6.6, 2.25],
  ],
  // Maidens Hall. Dormitory wash lines opposite the sunning room.
  23: [
    ['cloth', 0, -9.48, 4.9, 4.32],
    ['reading', 2, -7.51, 6.93, 5.37],
  ],
  24: [['herb', 2, -11.87, 1.4, 2.26]],
  25: [['herb', 1, -7.65, -3.89, 1.66]],
  // Needle Lane. The school dries its textiles in the breeze.
  31: [
    ['perch', 0, -9.74, 2.95, 1.64],
    ['cloth', 3, -3.9, 4.15, 2.22],
  ],
  32: [
    ['grow', 2, -4.86, 12.3, 7.12],
    ['table', 0, -13.27, 1.95, 5.37],
    ['reading', 1, -14.7, 6.93, 6.1],
  ],
  33: [
    ['cloth', 3, -9.36, 8.83, 1.68],
    ['herb', 1, -8.11, 2.81, 1.58],
  ],
  34: [
    ['reading', 3, -8.64, 2.4, 6.21],
    ['table', 2, -9.7, 4.64, 4.05],
  ],
  35: [
    ['grow', 2, -10.98, 6.92, 4.08],
    ['perch', 0, -9.52, 2.82, 1.64],
  ],
  // Fernhold. Seedling production on the warm side of the nursery.
  43: [
    ['reading', 0, -13.74, 5.8, 7.09],
    ['grow', 2, -6.8, 10.1, 6.14],
  ],
  44: [
    ['grow', 0, -11.25, 3.8, 4.04],
    ['table', 2, -12.81, 6, 6.14],
  ],
  45: [
    ['grow', 0, -15.5, 2.24, 5.34],
    ['herb', 2, -8.59, 9.81, 2.26],
    ['cloth', 3, -7.53, 6.68, 3.94],
  ],
  46: [
    ['perch', 0, -14.93, 4.77, 2.2],
    ['grow', 1, -10.56, 4.11, 5.33],
    ['table', 2, -15.2, -3.5, 3.3],
  ],
  // Weir Court. The river walk is watched from long, sheltered benches.
  54: [
    ['cloth', 3, 1.64, 8.85, 3.23],
    ['perch', 1, 2.34, 9.79, 3.24],
  ],
  55: [
    ['table', 1, -6.63, 9.98, 5.24],
    ['herb', 2, -14.45, -6.36, 3.22],
  ],
  56: [
    ['grow', 3, -6.68, 9.35, 3.25],
    ['perch', 2, -9.94, 4.47, 2.27],
  ],
  57: [
    ['reading', 2, -17.03, -1.5, 4.01],
    ['herb', 1, 1.23, 6.7, 2.22],
  ],
}
const canvas = metal.grit(0xe7c792),
  oat = metal.grit(0xd9ceae),
  blue = metal.enamel(0x456576)
const herb = metal.grit(0x6d8144),
  stone = metal.grit(0x9d8767),
  cedar = metal.grit(0x9b724a)
const cloth = [oat, blue, milk, metal.grit(0xa74935), metal.grit(0x396763)]
const c = [1, 0, -1, 0],
  sn = [0, 1, 0, -1]
const level = 0.126

// Between neighbourhood and rooftop range the narrow planks resolve
// into one folded face. Retain the profile and its end supports. A room
// with only an exposed seat is visible from the open side and above.
function fold(s: Section, l: number, r: number, stations: Cut[], finishes: Coating[]) {
  for (let i = 1; i < stations.length; i++) {
    const [z, y] = stations[i - 1],
      [a, b] = stations[i]
    s.d.t.face(
      [s.point(l, y, z), s.point(r, y, z), s.point(r, b, a), s.point(l, b, a)],
      finishes[(i - 1) % finishes.length],
      [0, a - z, y - b],
    )
  }
}

function skyline(s: Section, a: number, b: number, use: Use) {
  const { d, h, ice, point } = s
  if (use === 'perch' || use === 'herb' || (use === 'cloth' && !ice)) return
  const u = a - 0.29,
    v = b - 0.207
  const x = use === 'cloth' ? 2.48 : Math.min(h - 0.165, 3.17)
  if (use === 'table' && !ice) {
    // Opposing pins and a shallow central saddle.
    for (const k of signs) {
      const p = point(u * k, x, v * k),
        q = point(u * k, x - 0.865, -v * k)
      const r = point(0, x - 0.835, 0)
      d.t.face([p, q, r], canvas, Y)
      d.t.face([q, point(-u * k, x, -v * k), r], oat, Y)
      d.t.face([p, q, point(u * k, 0, -v * k), point(u * k, 0, v * k)], d.iron, [k, 0, 0])
    }
    return
  }
  const cover = use === 'reading' ? d.trellis : ice ? milk : d.dry ? canvas : herb
  const y = x - 0.623
  const ridge: Cut[] = [
    [-v, 0],
    [-v, y],
    [-0.32 * v, x],
    [v, y],
    [v, 0],
  ]
  fold(s, -u, u, ridge, [s.glass, cover, use === 'grow' ? s.glass : cover, d.iron])
  for (const k of signs)
    d.t.face(
      ridge.map(([z, y]) => point(u * k, y, z)),
      d.iron,
      [k, 0, 0],
    )
}

// Raised, drained cedar planks. A single plane in the atlas, a folded
// shadow channel and illuminated threshold near a pedestrian.
function deck(s: Section, a: number, b: number) {
  const { d, point, mid, pad, fine, ice } = s
  const floor = ice ? d.concrete : d.dry ? stone : cedar
  if (!fine) {
    d.t.face(
      [point(-a, level, b), point(a, level, b), point(a, level, -b), point(-a, level, -b)],
      floor,
      Y,
    )
    if (mid)
      for (const k of signs)
        d.t.face(
          [point(-a, 0, b * k), point(a, 0, b * k), point(a, level, b * k), point(-a, level, b * k)],
          d.iron,
          [0, 0, k],
        )
    return
  }
  channel(
    s,
    -a,
    a,
    [
      [-b, -0.02],
      [-b, 0.063],
      [0.068 - b, level],
      [b - 0.064, level],
      [b, 0.008],
      [b, -0.02],
    ],
    [seal, zinc, floor, d.iron, seal],
    d.iron,
  )
  if (!fine) return
  for (const sign of signs) {
    pad(zinc, sign * (a - 0.184), level, 0.0, 0.048, 0.016, 2 * b - 0.154)
    pad(d.signal, sign * (a - 0.652), 0.044, 0.007 - b, 0.707, 0.027, 0.022)
  }
}

// A load-bearing trestle with the two seat brackets carried on the
// cross rail. Timber slats keep a small drying gap beneath the seat.
function refectory(s: Section, x: number, z: number, w: number) {
  const { d, pad, beam, fine } = s
  const face = d.ice ? d.p.rib : oak
  if (!fine) {
    // The end trestles carry a shared bench and table. Keep the centre open.
    for (const k of signs) {
      const u = x + k * (w * 0.5 - 0.438)
      d.t.face(
        [
          s.point(u, 0.494, z - 0.941),
          s.point(u, 0.494, z + 0.941),
          s.point(u, 0.108, z + 0.399),
          s.point(u, 0.108, z - 0.399),
        ],
        d.iron,
        [k, 0, 0],
      )
      d.t.face(
        [
          s.point(u, 0.837, z - 0.247),
          s.point(u, 0.837, z + 0.247),
          s.point(u, 0.449, z + 0.238),
          s.point(u, 0.449, z - 0.238),
        ],
        d.iron,
        [k, 0, 0],
      )
      const v = z + 0.858 * k
      fold(
        s,
        x - w * 0.47,
        x + w * 0.47,
        [
          [v - 0.23, 0.486],
          [v - 0.23, 0.586],
          [v + 0.23, 0.586],
        ],
        [bark, face],
      )
    }
    fold(
      s,
      x - w * 0.5,
      x + w * 0.5,
      [
        [z - 0.46, 0.796],
        [z - 0.46, 0.928],
        [z + 0.46, 0.928],
        [z + 0.46, 0.796],
      ],
      [bark, face],
    )
    return
  }
  for (const k of signs) {
    const u = x + k * (w * 0.5 - 0.469)
    pad(d.iron, u, 0.485, z, 0.157, 0.735, 0.457)
    pad(zinc, u, 0.442, z, 0.156, 0.115, 2.041)
    if (fine)
      for (const side of signs) {
        beam(d.iron, [u, 0.169, z], [u, 0.445, z + side * 0.925], 0.067, 0.096)
        pad(seal, u, 0.158, z + side * 0.119, 0.258, 0.109, 0.281)
      }
    const seat = z + 0.865 * k
    pad(face, x, 0.536, seat, w - 0.228, 0.104, 0.413)
    if (fine) pad(bark, x, 0.549, seat + 0.239 * k, w - 0.248, 0.094, 0.085)
  }
  pad(face, x, 0.883, z, w, 0.102, 0.939, fine ? 0.021 : 0)
  if (fine) {
    pad(d.iron, x, 0.79, z, w - 0.168, 0.154, 0.368)
    pad(zinc, x - 0.15, 0.94, z, 0.51, 0.027, 0.256, 0.006)
    for (const dir of signs)
      d.t.pipe(
        dir > 0 ? milk : blue,
        s.point(x - 0.184 + 0.122 * dir, 0.942, z),
        s.point(x - 0.184 + 0.122 * dir, 1.104, z),
        0.063,
        8,
        0.076,
      )
  }
}

// Double curved membrane. The four pins sit at alternating elevations.
// Bound hems dip between the pins. The high valley of the ice roof closes
// in glass instead, with a short insulated windscreen on the exposed side.
function supper(s: Section, a: number, b: number) {
  const { d, point, h, fine, pad, beam, ice } = s
  const width = a - 0.406,
    depth = b - 0.292
  const high = Math.min(3.551, h - 0.17),
    cloth = d.dry ? canvas : oat
  if (ice) {
    channel(
      s,
      -width,
      width,
      [
        [-depth, 2.44],
        [-depth, 2.6],
        [-depth * 0.16, high],
        [depth, 2.859],
        [depth, 2.441],
      ],
      [d.p.rib, d.p.shell, s.glass, d.p.rib, d.p.frame],
      d.p.flank,
    )
    pad(s.glass, 0, 1.298, depth - 0.087, 2 * width - 0.05, 2.436, 0.091)
  } else {
    const m = fine ? 12 : 4,
      n = fine ? 6 : 2
    const skin = (i: number, j: number): V => {
      const x = (2 * i) / m - 1,
        z = (2 * j) / n - 1
      const q = 1 - x * x,
        p = 1 - z * z
      return point(
        x * (width - 0.45 * p),
        high - 0.449 + 0.449 * x * z - 0.272 * q - 0.157 * p,
        z * (depth - 0.327 * q),
      )
    }
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++) {
        const p = skin(i, j),
          q = skin(i + 1, j),
          r = skin(i + 1, j + 1),
          v = skin(i, j + 1)
        const mtl = fine && j === 0 ? d.accent : cloth
        d.t.face([p, q, r], mtl, Y)
        d.t.face([p, r, v], mtl, Y)
        const hem = ([x, y, z]: V): V => [x, y - 0.032, z]
        d.t.face([hem(p), hem(q), hem(r)], cloth, down)
        d.t.face([hem(p), hem(r), hem(v)], cloth, down)
        if (fine && (i === 0 || i === m - 1)) {
          const a = i ? q : p,
            b = i ? r : v
          d.t.face([a, b, hem(b), hem(a)], d.iron, [i ? 1 : -1, 0, 0])
        }
      }
    if (fine)
      for (const k of [0, n])
        for (let i = 0; i < m; i++) {
          d.t.beam(d.iron, skin(i, k), skin(i + 1, k), 0.052, 0.053)
        }
  }
  for (const i of signs)
    for (const j of signs) {
      const x = i * width,
        z = j * depth
      const y = ice ? 2.538 : high - 0.449 + 0.449 * i * j
      beam(d.iron, [x - i * 0.142, 0.092, z], [x, y + 0.044, z], 0.133, 0.136)
      if (fine) {
        pad(d.trellis, x, y, z, 0.241, 0.169, 0.243)
        pad(zinc, x - i * 0.139, 0.259, z, 0.269, 0.313, 0.268, 0.032)
        pad(d.signal, x, y - 0.092, z, 0.156, 0.06, 0.168)
      }
    }
  const n = Math.max(1, Math.floor((a * 2 - 1.3) / 3.71)),
    pitch = (2 * a - 1.38) / n
  for (let i = 0; i < n; i++)
    refectory(s, pitch * (i + 0.5 - n * 0.5), -0.071, Math.min(3.357, pitch - 0.56))
}

// The long public seat faces the inside of the roof. A divided reading
// bench carries the timber backrest and a brass rail against the weather.
function bench(s: Section, x: number, z: number, w: number) {
  const { d, fine, pad, beam } = s
  const seat = d.ice ? milk : oak
  const n = fine ? 4 : 1
  for (let j = 0; j < n; j++)
    pad(seat, x, 0.559, z + ((j + 0.5) / n - 0.5) * 0.653, w, 0.117, 0.642 / n - 0.006)
  for (const k of signs) {
    const q = x + k * (w * 0.5 - 0.398)
    pad(d.iron, q, 0.321, z, 0.201, 0.414, 0.571)
    beam(bronze, [q, 0.444, z + 0.201], [q, 1.214, z + 0.49], 0.095, 0.08)
    if (fine) {
      pad(d.iron, q, 0.674, z - 0.138, 0.091, 0.426, 0.115)
      pad(seat, q, 0.855, z + 0.127, 0.132, 0.083, 0.66, 0.016)
    }
  }
  pad(seat, x, 0.984, z + 0.344, w - 0.088, 0.172, 0.107)
  pad(fine ? bark : seat, x, 1.163, z + 0.411, w - 0.08, 0.145, 0.088)
}

function library(s: Section, a: number, b: number, covered: boolean) {
  const { d, point, fine, ice, pad, beam, h } = s
  const z = b - 0.947
  if (!fine) {
    const x = a - 0.476
    // An end view of the folded seat preserves the timber edge and
    // kneewall. Reading desks consolidate into a continuous counter.
    fold(
      s,
      -x,
      x,
      [
        [z - 0.327, 0.111],
        [z - 0.327, 0.578],
        [z + 0.215, 0.578],
        [z + 0.416, 1.223],
        [z + 0.534, 1.223],
        [z + 0.322, 0.103],
      ],
      [d.p.frame, oak, bark, oak, d.iron],
    )
    if (covered) {
      fold(
        s,
        -x + 0.519,
        x - 0.519,
        [
          [z - 1.301, 0.857],
          [z - 1.301, 1.03],
          [z - 0.803, 0.925],
          [z - 0.803, 0.843],
        ],
        [d.p.frame, oak, d.iron],
      )
      const depth = b - 0.32
      const hi = Math.min(h - 0.193, 3.158)
      channel(
        s,
        -x,
        x,
        [
          [-depth, hi - 0.169],
          [-depth, hi],
          [depth, 2.728],
          [depth, 2.536],
        ],
        [d.iron, ice ? s.glass : d.trellis, d.p.rib, d.iron],
        d.p.frame,
      )
      for (let k = -1; k <= 1; k++) {
        const u = k * (x - 0.258)
        beam(d.iron, [u, 0.089, depth - 0.083], [u, 2.696, depth - 0.083], 0.191, 0.133)
        d.t.face(
          [
            point(u, 1.874, depth - 0.082),
            point(u, 2.667, depth - 0.082),
            point(u, hi - 0.138, -depth),
          ],
          d.iron,
          [k || 1, 0, 0],
        )
        d.t.face(
          [
            point(u, 0.1, z - 1.17),
            point(u, 0.108, z - 0.95),
            point(u, 0.925, z - 0.854),
            point(u, 0.925, z - 1.206),
          ],
          d.iron,
          [k || 1, 0, 0],
        )
      }
    }
    return
  }
  const n = Math.max(1, Math.floor((2 * a - 0.94) / 3.769)),
    pitch = (2 * a - 0.94) / n
  for (let i = 0; i < n; i++) {
    const x = (0.5 + i - 0.5 * n) * pitch
    bench(s, x, z, pitch - 0.771)
    if (!covered) continue
    // A sloping folio stand, its pedestal and protected strip light.
    const v = z - 1.051
    pad(d.iron, x, 0.513, v, 0.172, 0.795, 0.297)
    channel(
      s,
      x - 0.593,
      x + 0.593,
      [
        [v - 0.285, 0.958],
        [v - 0.285, 1.021],
        [v + 0.254, 0.926],
        [v + 0.254, 0.853],
      ],
      [bronze, d.p.frame, oak, d.iron],
      d.iron,
    )
    if (fine) {
      pad(d.signal, x, 1.021, v - 0.274, 0.927, 0.033, 0.04)
      const u = x + (i % 2 ? -0.293 : 0.133)
      d.t.face(
        [
          point(u - 0.193, 1.006, v - 0.158),
          point(u + 0.193, 1.006, v - 0.158),
          point(u + 0.193, 0.953, v + 0.143),
          point(u - 0.193, 0.953, v + 0.143),
        ],
        milk,
        Y,
      )
    }
  }
  if (!covered) return
  const depth = b - 0.298,
    w = a - 0.372,
    hi = Math.min(3.158, h - 0.193)
  const top = (q: number) => hi - q * (hi - 2.728) + 0.08 * Math.sin(q * Math.PI)
  // A cantilevered row of timber blades shades the western edge of
  // the study hall. Meltwater flows back to the line of column heads.
  const count = Math.ceil((depth * 2) / 0.45)
  for (let i = 0; i < count; i++) {
    const t0 = (i + 0.109) / count,
      t1 = (i + 0.891) / count
    const m = ice ? s.glass : i % 3 === 0 ? cedar : d.trellis
    channel(
      s,
      -w,
      w,
      [
        [depth * (t0 * 2 - 1), top(t0) - 0.13],
        [depth * (t0 * 2 - 1), top(t0)],
        [depth * (t1 * 2 - 1), top(t1)],
        [depth * (t1 * 2 - 1), top(t1) - 0.13],
      ],
      [d.p.frame, m, bronze, d.p.rib],
      d.p.frame,
    )
  }
  for (let i = 0; i <= n; i++) {
    const u = (i - 0.5 * n) * pitch
    const base = b - 0.391
    pad(d.iron, u, 1.345, base, 0.16, 2.584, 0.17)
    beam(zinc, [u, 1.916, base], [u, top(0.6) - 0.097, 0.2 * depth], 0.097, 0.127)
    beam(d.iron, [u, hi - 0.142, -depth], [u, top(1) - 0.135, depth], 0.178, 0.142)
    if (fine) {
      pad(d.trellis, u, 1.243, base - 0.094, 0.201, 2.261, 0.152)
      pad(d.signal, u, hi - 0.245, -depth + 0.719, 0.101, 0.052, 0.911)
    }
  }
  if (ice) pad(s.glass, 0, 1.287, b - 0.349, 2 * w, 2.452, 0.132)
}

const foliage = [moss, herb, metal.grit(0x8fa154)]
function planter(s: Section, x: number, z: number, w: number, b: number) {
  const { d, pad, mid, fine, point, ice } = s
  // Cold-frame panels drain away from the access edge. On warmer roofs
  // the cap is open and each trough has two shallow rows of edible greens.
  const a = x - w * 0.5,
    c = x + w * 0.5
  channel(
    s,
    a,
    c,
    [
      [z - b + 0.074, 0.102],
      [z - b, 0.62],
      [z + b, 0.62],
      [z + b - 0.074, 0.102],
    ],
    [d.p.rib, seal, d.concrete, d.iron],
    d.concrete,
  )
  if (ice) {
    channel(
      s,
      a + 0.036,
      c - 0.036,
      [
        [z - b + 0.034, 0.58],
        [z - b + 0.034, 0.854],
        [z, 0.985],
        [z + b - 0.034, 0.741],
        [z + b - 0.034, 0.58],
      ],
      [zinc, s.glass, s.glass, d.p.rib, d.iron],
      d.p.frame,
    )
    if (fine)
      for (const k of signs)
        s.beam(d.trellis, [x, 0.98, z], [x, k < 0 ? 0.854 : 0.741, z + k * (b - 0.034)], 0.066, 0.057)
    return
  }
  if (!mid) return
  for (const k of signs)
    pad(d.dry ? bronze : oak, x, 0.641, z + k * (b - 0.078), w + 0.031, 0.132, 0.137)
  const n = Math.max(2, Math.floor(w / 0.727))
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * w + a
    const spread = Math.min(b * 0.751, 0.356)
    const y = 0.961 + 0.128 * Math.sin(x + i * 2.671)
    const leaf = (j: number, h: number): V =>
      point(u + Math.cos(j) * spread * h, 0.601 + (y - 0.612) * h, z + Math.sin(j) * spread * h)
    const m = fine ? 7 : 4
    for (let j = 0; j < m; j++) {
      const phase = (2 * Math.PI) / m
      const q = j * phase + u
      d.t.face([leaf(q, 0.017), leaf(q, 0.912), leaf(q + phase, 1.012)], foliage[(i + j) % 3], Y)
    }
  }
}

// A ridge house with its service path on the shaded side. Arid roofs
// replace the windward glazing with ceramic fins. The alpine allotment
// opens up into a vine pergola. Frost roofs retain the insulated gables.
function allotment(s: Section, a: number, b: number, house: boolean) {
  const { d, pad, beam, ice, dry, fine, h, point, glass } = s
  const u = a - 0.318,
    z = b - 0.208
  const n = Math.max(1, Math.ceil((2 * u) / 4.06))
  const span = (2 * u) / n
  const height = Math.min(h - 0.153, 3.223)
  if (!house) {
    if (!fine) {
      channel(
        s,
        -u,
        u,
        [
          [0.069 - z, 0.086],
          [-z, 0.613],
          [z, 0.613],
          [z - 0.069, 0.086],
        ],
        [d.concrete, ice ? glass : herb, d.p.frame, d.iron],
        d.p.rib,
      )
      return
    }
    for (let j = 0; j < n; j++)
      planter(s, -u + span * (j + 0.5), 0, span - 0.268, Math.min(0.584, z - 0.093))
    return
  }
  const crest = -z * 0.238
  const eave = height - 0.689
  const face = dry ? d.clay : d.trellis
  if (ice || !fine) {
    const skin: Cut[] = [
      [-z, 0.094],
      [-z, eave],
      [crest, height],
      [z, eave - 0.23],
      [z, 0.094],
    ]
    channel(s, -u, u, skin, [glass, ice ? milk : face, dry ? canvas : glass, glass, d.iron], d.p.rib)
    if (!fine) {
      pad(d.p.frame, 0, height, crest, 2 * u + 0.19, 0.122, 0.257)
      for (let i = 0; i <= n; i++) {
        const x = (i - n * 0.5) * span
        beam(d.trellis, [x, height, crest], [x, eave - 0.23, z], 0.122, 0.135)
      }
      return
    }
    const x = -u + span * 0.5
    pad(d.p.frame, x, 1.252, -z, 1.786, 2.332, 0.183)
    d.g.sheet(
      tile.door,
      0xbfc4bf,
      [
        point(x + 0.761, 2.242, -z - 0.104),
        point(x - 0.761, 2.242, -z - 0.104),
        point(x - 0.761, 0.157, -z - 0.104),
        point(x + 0.761, 0.157, -z - 0.104),
      ],
      [0, 0, -1],
    )
    pad(d.signal, x, 2.342, -z - 0.104, 0.775, 0.051, 0.047)
  } else {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * span - u
      const v = Math.min(0.76, z * 0.415)
      planter(s, x, z - v - 0.172, span - 0.209, v)
      if (z > 2.24) planter(s, x, v + 0.229 - z, span - 0.539, v)
    }
    // Fastened shade strips over the plants. The ridge and both sides
    // remain vented. A separate central strip collects rain for irrigation.
    const slats = fine ? Math.ceil((2 * z) / 0.501) : 3
    for (let i = 0; i < slats; i++) {
      const p = (i + 0.5) / slats
      const side = p < 0.5 ? -1 : 1
      const q = Math.abs(p - 0.5) * 2
      const v = crest + q * (side * z - crest),
        y = height - q * (height - eave + (side > 0 ? 0.23 : 0))
      const w = ((dry ? 0.874 : 0.517) * z * 2) / slats
      pad(dry ? (i % 3 ? oat : canvas) : i % 2 ? d.trellis : herb, 0, y + 0.025, v, 2 * u, 0.135, w)
    }
  }
  pad(d.p.frame, 0, height, crest, 2 * u + 0.19, 0.122, 0.257)
  for (let i = 0; i <= n; i++) {
    const x = (i - n * 0.5) * span
    for (const k of signs) {
      const h = eave - (k > 0 ? 0.23 : 0)
      pad(face, x, h * 0.5 + 0.044, k * z, 0.138, h - 0.03, 0.137)
      beam(d.trellis, [x, h, k * z], [x, height, crest], 0.124, 0.172)
      if (!fine) continue
      pad(zinc, x, 0.229, k * z, 0.199, 0.242, 0.24, 0.019)
      beam(d.iron, [x, h - 0.61, k * z], [x, h + 0.134, k * (z - 0.565)], 0.067, 0.089)
    }
  }
  if (fine)
    for (const k of signs) {
      pad(zinc, 0, eave - (k > 0 ? 0.23 : 0), k * z, 2 * u + 0.16, 0.134, 0.143)
      pad(d.p.frame, 0, eave - 0.283, k * z, 2 * u - 0.054, 0.11, 0.143)
      pad(d.signal, 0, eave - 0.34, k * z - 0.011, 2 * u - 0.2, 0.037, 0.108)
    }
}

// The laundry poles and their clotheslines share a real catenary with the
// hanging sheets. Keep a sheltered drying cupboard instead on the ice.
function laundry(s: Section, a: number, b: number) {
  const { d, fine, pad, beam, point } = s
  const n = Math.max(1, Math.round((2 * a) / 4.461))
  const gap = (2 * (a - 0.398)) / n
  if (d.ice) {
    const z = b - 0.378
    channel(
      s,
      0.304 - a,
      a - 0.304,
      [
        [0.173 - b, 0.1],
        [0.173 - b, 2.134],
        [z, 2.53],
        [z + 0.152, 2.276],
        [z + 0.152, 0.1],
      ],
      [s.glass, milk, d.p.rib, d.p.frame, d.iron],
      d.iron,
    )
    if (fine)
      for (let i = 0; i <= n; i++) pad(zinc, (i - n * 0.5) * gap, 1.176, 0.149 - b, 0.117, 2.112, 0.129)
    if (fine) pad(d.signal, 0, 1.983, 0.144 - b, a * 1.65, 0.094, 0.052)
    return
  }
  const z = b - 0.515
  const h = 2.246
  for (let i = 0; i <= n; i++) {
    const u = gap * (i - 0.5 * n)
    pad(cedar, u, 1.172, z, 0.164, 2.174, 0.146)
    if (fine) pad(d.p.frame, u, h, z - 0.252, 0.279, 0.117, 0.883)
    if (fine) pad(seal, u, 0.238, z, 0.271, 0.284, 0.279, 0.023)
  }
  // The top seam runs along the front wire. The free hem bows out under
  // wind; two shallow folds run from the clips down to the bottom.
  for (let i = 0; i < n; i++) {
    const start = gap * (i - n * 0.5)
    const count = fine ? 8 : 1
    const station = (q: number): V => {
      const u = Math.floor(q * count) / count,
        v = u + 1 / count
      const sag = (u: number) => 0.492 * u * (1 - u)
      return [start + gap * q, h - sag(u) - (sag(v) - sag(u)) * (q - u) * count, z - (fine ? 0.578 : 0)]
    }
    const panels = fine && i % 2 ? 3 : 2
    for (let k = 0; k < count; k++)
      beam(seal, station(k / count), station((k + 1) / count), 0.027, 0.028)
    for (let j = 0; j < panels; j++) {
      const color = cloth[(i * 3 + j + s.b.index) % cloth.length]
      const verts = fine ? 8 : 1
      const at = (k: number, f: number): V => {
        const p = (j + 0.098 + (0.805 * k) / verts) / panels
        const [x, y, v] = station(p)
        return point(
          x + 0.097 * f,
          y - f * (1.233 + 0.24 * ((i + j) % 3)),
          v + f * (0.146 + 0.106 * Math.sin((k / verts) * 4 * Math.PI + 0.21 * i)),
        )
      }
      for (let k = 0; k < verts; k++) {
        const nw = at(k, 0),
          ne = at(k + 1, 0),
          se = at(k + 1, 1),
          sw = at(k, 1)
        for (const z of signs) {
          d.t.face([nw, ne, sw], color, [0, 0, z])
          d.t.face([ne, se, sw], color, [0, 0, z])
        }
      }
      if (fine)
        for (const k of [0, verts]) {
          const q = at(k, 0)
          d.t.box(zinc, q, [0.066, 0.135, 0.081], 0.012)
        }
    }
  }
}

const draw = {
  table: supper,
  reading: (s: Section, a: number, b: number) => library(s, a, b, true),
  perch: (s: Section, a: number, b: number) => library(s, a, b, false),
  grow: (s: Section, a: number, b: number) => allotment(s, a, b, true),
  herb: (s: Section, a: number, b: number) => allotment(s, a, b, false),
  cloth: laundry,
}

export function domestic(b: House, w: number, r: number) {
  const rooms = leases[b.d.role * 10 + b.index]
  if (!rooms) return
  const s = section(b, w, r)
  for (const [use, k, left, right, depth] of rooms) {
    const a = (right - left) * 0.5,
      u = (left + right) * 0.5,
      h = depth * 0.5
    const z = (k % 2 ? w : r) + 1.4 + h
    install(b.d, c[k] * u + sn[k] * z, c[k] * z - sn[k] * u, c[k], sn[k], () => {
      if (!s.mid) return skyline(s, a, h, use)
      deck(s, a, h)
      draw[use](s, a, h)
    })
  }
}
