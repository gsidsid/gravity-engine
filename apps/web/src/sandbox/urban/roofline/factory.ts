import {
  type Coating,
  type V,
  X,
  Y,
  Z,
  add,
  mul,
  along,
  tau,
  sub,
  cross,
  unit,
} from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type House, bronze, install, milk, moss, oak, seal, signs, zinc } from '../commons/district'
import { channel, section, type Section } from './sections'

const copper = metal.satin(0xa35d39)
const enamel = metal.enamel(0xc49639)
const slate = metal.carbon(0x324750)
const screen = metal.grate(0x344548)
const linen = metal.grit(0xe5d9b9)
const twine = metal.cord(0x745b46)
const damson = metal.enamel(0x573f50)
const liquid = metal.glass(0x2f5965)
const quartz = metal.glass(0x639694)

// Longitudinal rails on neoprene shoes. Their tops are 320 mm above
// finished deck. Short equipment is carried by one pair of sleepers.
function skid(s: Section, length: number, gauge: number, n = 2) {
  const { d, pad, fine } = s
  for (const k of signs) {
    const z = (k * gauge) / 2
    pad(d.iron, 0, 0.227, z, length, 0.186, 0.174)
    if (fine) pad(zinc, 0, 0.298, z, length + 0.027, 0.035, 0.261)
    for (let j = 0; j < n; j++) {
      const x = (length - 0.77) * (j / (n - 1) - 0.5)
      pad(d.concrete, x, 0.062, z, 0.659, 0.15, 0.546, fine ? 0.041 : 0)
      if (!fine) continue
      pad(seal, x, 0.139, z, 0.477, 0.047, 0.416)
      for (const side of signs) pad(zinc, x + side * 0.272, 0.142, z, 0.056, 0.043, 0.333)
    }
  }
}

// Heat reclaimed from the bakery ovens or the rotary press. Two inclined
// fin banks return to a common throat. The headers turn down through the
// deck on the short side, leaving the adjacent face clear for cleaning.
function recuperator(s: Section, bays: number) {
  const { d, mid, fine, pad, pipe, beam } = s
  const u = bays * 1.23
  const profile: [number, number][] = [
    [-1.37, 0.51],
    [-0.36, 2.18],
    [0.36, 2.18],
    [1.37, 0.51],
    [1.37, mid ? 0.31 : -0.01],
    [-1.37, mid ? 0.31 : -0.01],
  ]
  channel(s, -u, u, profile, [screen, s.cap, screen, slate, seal, slate], d.p.rib)
  if (!mid) return
  skid(s, 2 * u + 0.17, 2.09, bays)
  for (const k of signs) {
    for (let i = 0; i <= bays; i++) {
      const x = ((2 * i) / bays - 1) * u
      beam(d.p.trim, [x, 0.466, k * 1.44], [x, 2.215, k * 0.383], 0.137, 0.16)
      pad(slate, x, 0.653, k * 1.394, 0.081, 0.238, 0.426)
    }
    pad(d.p.frame, 0, 2.196, k * 0.343, 2 * u + 0.138, 0.157, 0.221)
    d.t.pipe(
      copper,
      s.point(-u - 0.12, 0.653, k * 1.493),
      s.point(u + 0.15, 0.653, k * 1.493),
      0.098,
      fine ? 12 : 6,
    )
    if (!fine) continue
    for (let i = 0; i < bays; i++) {
      const x = ((2 * (i + 0.5)) / bays - 1) * u
      for (let j = 1; j <= 9; j++) {
        const t = j / 10
        pad(s.lip, x, 0.51 + t * 1.67, k * (1.39 - t * 1.01), 2.327, 0.046, 0.081)
      }
      pad(slate, x, 0.582, k * 1.386, 0.141, 0.255, 0.361, 0.018)
    }
    pipe(
      zinc,
      [
        [u + 0.108, 0.653, k * 1.493],
        [u + 0.486, 0.653, k * 1.493],
        [u + 0.486, 0.653, k * 0.88],
        [u + 0.486, -0.02, k * 0.88],
      ],
      0.178,
      0.166,
    )
    pad(seal, u + 0.486, 0.069, k * 0.88, 0.41, 0.161, 0.414, 0.046)
  }
}

// Centrifugal separator. Air enters tangentially, fines fall back down
// the cone into a sealed rotary valve. The clean side exhausts under a
// spun rain hood. A tripod lands under the shoulder of the casting.
function cyclone(s: Section) {
  const { d, point, beam, pipe, pad, fine } = s
  const n = fine ? 20 : 9
  const center = point(-0.39, 0, 0)
  const lathe = (m: Coating, path: [number, number][]) => d.t.turn(m, center, path, n, [Y, Z, X])
  lathe(s.cap, [
    [-0.021, 0.268],
    [0.543, 0.268],
    [1.731, 0.864],
    [2.339, 0.864],
    [2.463, 0.735],
    [2.463, 0.308],
    [2.793, 0.308],
    [2.793, 0],
  ])
  lathe(copper, [
    [2.73, 0.25],
    [2.83, 0.593],
    [2.899, 0.593],
    [3.057, 0.19],
    [3.057, 0],
  ])
  for (let i = 0; i < 3; i++) {
    const angle = (i * tau) / 3
    const x = Math.cos(angle),
      z = Math.sin(angle)
    beam(d.p.rib, [-0.39 + x, 0.093, z], [-0.39 + x * 0.78, 1.834, z * 0.78], 0.153)
    pad(slate, -0.39 + x, 0.061, z, 0.385, 0.154, 0.413, fine ? 0.051 : 0)
  }
  if (!fine) {
    pad(d.p.frame, 0.792, 2.03, -0.671, 1.71, 0.402, 0.403)
    pad(d.p.rib, 1.448, 1.03, -0.671, 0.364, 2.08, 0.35)
    return
  }
  for (const h of [1.743, 2.336])
    lathe(zinc, [
      [h - 0.033, 0.849],
      [h - 0.023, 0.899],
      [h + 0.041, 0.899],
      [h + 0.065, 0.849],
    ])
  lathe(d.iron, [
    [0.057, 0.242],
    [0.093, 0.365],
    [0.305, 0.365],
    [0.409, 0.251],
  ])
  pipe(
    d.p.rib,
    [
      [-0.27, 2.014, -0.709],
      [1.448, 2.014, -0.709],
      [1.448, -0.018, -0.709],
    ],
    0.408,
    0.429,
  )
  for (const y of [0.21, 1.232]) {
    d.t.pipe(copper, point(1.448, y, -0.709), point(1.448, y + 0.098, -0.709), 0.25, 14)
    beam(slate, [1.448, y + 0.048, -0.536], [0.61 - y * 0.123, y + 0.048, 0], 0.076)
  }
  for (let j = 0; j < 4; j++) {
    const u = 0.33 + j * 0.138
    d.t.pipe(seal, point(u, 2.014, -0.709), point(u + 0.054, 2.014, -0.709), 0.217, 12)
  }
}

// A tension table in the open air. Each bolt is stretched between two
// torsion bars. Opposite corners run high and each selvage sags between
// its own eyelets. The steel, stitch and cloth share the same curves.
function loft(s: Section) {
  const { d, mid, fine, point, pad, beam } = s
  const cols = fine ? 12 : mid ? 5 : 2
  const rows = fine ? 8 : mid ? 4 : 2
  const post = (i: number, k: number) => 2.897 + k * (i % 2 ? 0.563 : -0.563)
  for (let i = 0; i <= 3; i++) {
    const x = i * 8.71 - 13.065
    if (mid) beam(zinc, [x, post(i, -1), -2.94], [x, post(i, 1), 2.94], 0.116, 0.105)
    for (const k of signs) {
      const z = k * 2.94
      const h = post(i, k)
      pad(d.p.frame, x, h * 0.5, z, 0.172, h + 0.17, 0.197, fine ? 0.027 : 0)
      if (!mid) continue
      pad(d.p.rib, x, 0.108, z, 0.528, 0.238, 0.684, fine ? 0.072 : 0)
      beam(d.accent, [x, 0.202, z - k * 0.233], [x, h * 0.36, z], 0.113)
      if (!fine) continue
      d.t.pipe(copper, point(x, h, z - k * 0.18), point(x, h, z + k * 0.165), 0.138, 12)
      d.t.pipe(seal, point(x, h, z + k * 0.159), point(x, h, z + k * 0.226), 0.078, 8)
    }
  }
  for (let i = 0; i < 3; i++) {
    const sheet = (u: number, v: number): V => {
      const k = 2 * v - 1
      const curl = 4 * u * (1 - u)
      return [
        (i + u) * 8.71 - 13.065 + (0.5 - u) * 0.079,
        (1 - u) * post(i, k) + u * post(i + 1, k) - 0.371 * curl - 0.087 * curl * (1 - k * k),
        k * (2.94 - 0.247 * curl),
      ]
    }
    // The twist changes continuously from one corner to the next.
    // Sample the tangents on the same cloth even at the hem to keep
    // the highlight smooth across the triangulation.
    const normal = (u: number, v: number): V => {
      const du = sub(sheet(u + 0.005, v), sheet(u - 0.005, v))
      const dv = sub(sheet(u, v + 0.005), sheet(u, v - 0.005))
      return unit(cross(dv, du))
    }
    const sail = i === 1 ? (s.ice ? milk : d.accent) : linen
    for (let j = 0; j < cols; j++) {
      const u = j / cols,
        v = (j + 1) / cols
      for (let l = 0; l < rows; l++) {
        const a = l / rows,
          c = (l + 1) / rows
        const patch = [sheet(u, a), sheet(v, a), sheet(v, c), sheet(u, c)]
        const vertices = patch.map((p) => point(...p))
        const normals = [normal(u, a), normal(v, a), normal(v, c), normal(u, c)]
        d.t.face(vertices, sail, Y, normals)
        if (mid)
          d.t.face(
            vertices,
            sail,
            [0, -1, 0],
            normals.map((n) => mul(n, -1)),
          )
      }
      if (fine) {
        for (const edge of [0, 1]) beam(twine, sheet(u, edge), sheet(v, edge), 0.052)
        for (const seam of [0.25, 0.75]) beam(linen, sheet(u, seam), sheet(v, seam), 0.026, 0.041)
      }
    }
  }
}

// A partially wound reel. The shaft goes through both pillow blocks,
// with the handwheel on the outside of the reduction box.
function reel(s: Section, cloth: Coating) {
  const { point, fine, pad, d } = s
  const { t, p } = d
  skid(s, 4.08, 1.03)
  const at = point(0, 1.174, 0)
  const n = fine ? 22 : 9
  t.turn(
    cloth,
    at,
    [
      [-1.21, 0],
      [-1.21, 0.623],
      [-1.159, 0.681],
      [1.17, 0.681],
      [1.21, 0.635],
      [1.21, 0],
    ],
    n,
  )
  t.pipe(zinc, point(-1.949, 1.174, 0), point(1.994, 1.174, 0), 0.121, n)
  for (const k of signs) {
    const x = k * 1.647
    channel(
      s,
      x - 0.116,
      x + 0.116,
      [
        [-0.689, 0.313],
        [-0.219, 1.319],
        [0.219, 1.319],
        [0.689, 0.313],
      ],
      [p.rib, p.frame, p.rib],
      d.iron,
    )
    t.pipe(bronze, point(k * 1.205, 1.174, 0), point(k * 1.297, 1.174, 0), 0.784, n)
    if (fine) t.pipe(seal, point(x - 0.181, 1.174, 0), point(x + 0.181, 1.174, 0), 0.194, 14)
  }
  if (!fine) return
  for (let i = -3; i <= 3; i++) {
    const x = 0.321 * i
    t.turn(
      milk,
      at,
      [
        [x - 0.017, 0.678],
        [x - 0.013, 0.695],
        [x + 0.013, 0.695],
        [x + 0.017, 0.678],
      ],
      n,
    )
  }
  pad(d.accent, -1.826, 1.114, 0, 0.265, 0.646, 0.677, 0.066)
  t.turn(
    enamel,
    at,
    [
      [1.908, 0.36],
      [1.908, 0.419],
      [1.976, 0.419],
      [1.976, 0.36],
      [1.908, 0.36],
    ],
    n,
  )
  for (let i = 0; i < 3; i++) {
    const a = (tau * i) / 3
    t.pipe(
      zinc,
      point(1.943, 1.174, 0),
      point(1.943, 1.174 + 0.387 * Math.cos(a), 0.387 * Math.sin(a)),
      0.032,
      7,
    )
  }
}

// A low maintenance trough. Return lines run under the service lip,
// underneath the racks and back into two distinct drains. Nursery
// benches use the same stainless pan as the photochemical wash line.
function pans(s: Section, bays: number, green: boolean) {
  const { d, mid, fine, pad, beam, pipe, point } = s
  const u = 1.719 * bays
  if (mid) skid(s, 2 * u, 1.52, bays + 1)
  pad(d.p.frame, 0, mid ? 0.501 : 0.331, 0, 2 * u, mid ? 0.383 : 0.673, 2.268, fine ? 0.057 : 0)
  if (!mid) return
  const splash = green ? moss : liquid
  for (const k of signs) {
    pad(zinc, 0, 0.806, k * 1.093, 2 * u, 0.393, 0.101)
    pad(s.lip, 0, 1.008, k * 1.093, 2 * u + 0.043, 0.051, 0.171)
    if (fine) {
      for (let i = 1; i < bays; i++)
        pad(d.iron, -u + i * 3.438, 0.62, k * 1.165, 0.087, 0.184, 0.224, 0.016)
      pipe(
        green ? bronze : slate,
        [
          [-u + 0.22, -0.015, k * 1.215],
          [-u + 0.22, 0.62, k * 1.215],
          [u - 0.22, 0.62, k * 1.215],
          [u - 0.22, -0.015, k * 1.215],
        ],
        0.127,
        0.173,
      )
    }
  }
  for (let i = 0; i <= bays; i++) pad(d.iron, -u + (2 * u * i) / bays, 0.807, 0, 0.119, 0.37, 2.197)
  for (let i = 0; i < bays; i++) {
    const x = 3.438 * (i + 0.5) - u
    pad(green && i === 1 ? oak : splash, x, 0.734, 0, 3.341, 0.154, 2.122)
    if (green) {
      // Cold frames pivot along the uphill rail. Two lights have been
      // propped open above the germination beds.
      const rear = 1.692,
        front = i === 1 || i === 3 ? 1.467 : 1.061
      for (const k of signs) {
        const u = x + 1.655 * k
        beam(d.p.rib, [u, 0.953, -1.091], [u, rear, -1.091], 0.092)
        beam(d.p.rib, [u, rear, -1.091], [u, front, 1.091], 0.077)
        if (front > 1.2) beam(zinc, [u, front, 1.091], [u, 0.985, 0.668], 0.045)
      }
      const pane = (u: number, v: number) => [
        point(x + u, rear, -1.091),
        point(x + u, front, 1.091),
        point(x + v, front, 1.091),
        point(x + v, rear, -1.091),
      ]
      d.t.face(pane(-1.655, 1.655), s.ice ? s.glass : quartz, Y)
      for (const k of signs) pad(s.lip, x, k > 0 ? front : rear, k * 1.091, 3.375, 0.081, 0.107)
      if (!fine) continue
      beam(zinc, [x, rear, -1.091], [x, front, 1.091], 0.057)
      for (const k of signs) pad(d.p.rib, x + k * 0.938, rear, -1.128, 0.286, 0.136, 0.154, 0.024)
      for (let j = -2; j <= 2; j++) pad(moss, x + j * 0.598, 0.858, 0.124, 0.464, 0.129, 1.689)
    } else {
      for (const k of signs) {
        const u = x + k * 1.109
        d.t.pipe(zinc, point(u, 1.19, -1.189), point(u, 1.19, 1.189), 0.077, 8)
        d.t.pipe(
          i % 2 ? damson : s.lip,
          point(u, 1.19, -0.958),
          point(u, 1.19, 0.958),
          0.305,
          fine ? 16 : 8,
        )
        for (const side of signs)
          pad(d.p.rib, u, 1.105, side * 1.103, 0.336, 0.363, 0.154, fine ? 0.045 : 0)
      }
      if (fine) {
        pad(linen, x, 1.496, -0.08, 2.244, 0.017, 1.42)
        for (const k of signs) pad(copper, x + 1.109 * k, 0.654, 1.18, 0.161, 0.192, 0.193, 0.02)
      }
    }
  }
}

// Polished two-axis mirror. A receiver mast in the workshop yard looks
// down the optical bench. The newspaper roof uses the same slew bearing
// but lifts a parabolic aerial and triangulated feed instead of a flat.
function instrument(s: Section, aerial: boolean) {
  const { point, pad, fine, d } = s
  const { t, p } = d
  const n = fine ? 24 : 10
  const r = aerial ? 1.614 : 1.187
  const center = point(0, r + 0.844, 0)
  // The dish tilts up and towards the eave. The pitch bearing remains
  // transverse and horizontal, touching both cheek plates.
  const frame = along(center, add(center, [0, 0.636, 0.772]))
  const axis = frame[0]
  t.turn(
    d.p.frame,
    point(0, 0, 0),
    [
      [-0.018, 0.924],
      [0.18, 0.924],
      [0.305, 0.664],
      [0.429, 0.611],
      [0.482, 0.891],
      [0.582, 0.891],
      [0.582, 0],
    ],
    n,
    [Y, Z, X],
  )
  pad(p.rib, 0, 0.686, 0, 2 * r + 0.592, 0.226, 0.484, fine ? 0.053 : 0)
  for (const k of signs) {
    const x = k * (r + 0.184)
    const y = r + 0.844
    s.beam(slate, [x, 0.664, 0], [x, y, 0], 0.197, 0.319)
    s.beam(p.rib, [x * 0.694, 0.717, 0], [x, 1.347, 0], 0.13)
    t.pipe(zinc, point(x + k * 0.133, y, 0), point(x - k * 0.267, y, 0), 0.177, n)
    if (fine) t.pipe(copper, point(x + k * 0.13, y, 0), point(x + k * 0.178, y, 0), 0.096, 12)
  }
  if (!aerial) {
    t.turn(
      milk,
      center,
      [
        [-0.31, 0],
        [-0.31, r * 0.77],
        [-0.17, r],
        [0.046, r],
        [0.046, r - 0.108],
        [-0.025, r - 0.149],
      ],
      n,
      frame,
    )
    t.turn(
      liquid,
      center,
      [
        [-0.025, r - 0.149],
        [-0.025, 0],
      ],
      n,
      frame,
    )
    if (fine) {
      t.turn(
        bronze,
        center,
        [
          [-0.028, r - 0.164],
          [0.005, r - 0.167],
          [0.005, r - 0.218],
          [-0.028, r - 0.222],
        ],
        n,
        frame,
      )
      t.turn(
        zinc,
        center,
        [
          [-0.029, 0.478],
          [-0.019, 0.469],
          [-0.019, 0.442],
          [-0.029, 0.435],
        ],
        n,
        frame,
      )
    }
    return
  }
  // Rim, back and dish surface share the same parabola. Slender
  // struts converge on the focus rather than a floating sensor cap.
  const count = fine ? 7 : 3
  const curve = (u: number) => 0.489 * (u * u - 1)
  const path: [number, number][] = []
  for (let i = 0; i <= count; i++) path.push([curve(i / count), (r * i) / count])
  t.turn(
    slate,
    center,
    path.map(([x, a]): [number, number] => [x - 0.094, a]),
    n,
    frame,
  )
  t.turn(
    zinc,
    center,
    [
      [-0.094, r],
      [0.032, r],
      [0.032, r - 0.041],
      [0, r - 0.041],
    ],
    n,
    frame,
  )
  t.turn(screen, center, path.reverse(), n, frame)
  const focus = add(center, mul(axis, 0.841))
  for (let i = 0; i < 3; i++) {
    const angle = (i * tau) / 3
    const offset = add(mul(frame[1], r * Math.cos(angle)), mul(frame[2], r * Math.sin(angle)))
    t.pipe(p.rib, add(center, offset), focus, 0.028, 6)
  }
  t.pipe(copper, add(focus, mul(axis, -0.131)), add(focus, mul(axis, 0.174)), 0.162, n)
}

// A long-baseline collimator. The framed test blank and the lens barrel
// ride on one optical bed. Slots in the baffles all share the sight line.
function optics(s: Section) {
  const { d, pad, point, fine } = s
  const { t, p } = d
  const n = fine ? 20 : 9
  const axis = point(0, 1.698, 0)
  if (!s.mid) {
    pad(p.frame, 0, 0.287, 0, 14.91, 0.593, 1.492)
    for (const x of [-5.091, 6.364]) pad(p.rib, x, 0.989, 0, 0.994, 0.918, 0.827)
    t.turn(
      p.rib,
      axis,
      [
        [-7.15, 0],
        [-7.15, 0.546],
        [-2.79, 0.546],
        [-2.79, 0],
      ],
      6,
    )
    t.turn(
      milk,
      axis,
      [
        [6.031, 0],
        [6.031, 1.151],
        [6.652, 1.151],
        [6.652, 0],
      ],
      7,
    )
    return
  }
  skid(s, 14.91, 1.44, 4)
  for (const k of signs) pad(zinc, 0, 0.419, k * 0.722, 14.738, 0.23, 0.093)
  for (const x of [-6.391, -4.238, 0.492, 4.723, 6.364]) {
    const end = x > 6
    pad(d.p.frame, x, 0.559, 0, end ? 0.954 : 0.531, 0.232, 1.826)
    channel(
      s,
      x - 0.191,
      x + 0.191,
      [
        [-0.794, 0.625],
        [-0.304, 1.242],
        [0.304, 1.242],
        [0.794, 0.625],
      ],
      [p.rib, d.accent, p.rib],
      d.p.frame,
    )
    if (end) {
      t.turn(
        milk,
        axis,
        [
          [6.031, 0.953],
          [6.031, 1.151],
          [6.524, 1.151],
          [6.751, 0.647],
          [6.751, 0],
        ],
        n,
      )
      t.turn(
        liquid,
        axis,
        [
          [6.084, 0],
          [6.084, 0.915],
          [6.026, 0.969],
        ],
        n,
      )
    } else {
      t.turn(
        x > 0 ? slate : s.lip,
        axis,
        [
          [x - 0.165, 0.516],
          [x - 0.165, 0.753],
          [x + 0.165, 0.753],
          [x + 0.165, 0.516],
          [x - 0.165, 0.516],
        ],
        n,
      )
    }
    if (!fine) continue
    for (const k of signs) {
      pad(seal, x, 0.633, k * 0.848, 0.234, 0.131, 0.174)
      t.pipe(zinc, point(x, 0.56, 0.878 * k), point(x, 0.56, 1.034 * k), 0.097, 9)
    }
  }
  t.turn(
    d.p.rib,
    axis,
    [
      [-7.283, 0],
      [-7.283, 0.254],
      [-6.932, 0.533],
      [-3.265, 0.533],
      [-3.168, 0.731],
      [-2.73, 0.731],
      [-2.73, 0.669],
      [-3.113, 0.633],
    ],
    n,
  )
  t.turn(
    quartz,
    axis,
    [
      [-3.113, 0.633],
      [-3.072, 0.395],
      [-3.067, 0],
    ],
    n,
  )
  if (!fine) return
  for (const u of [-5.814, -5.273, -4.98, -3.458])
    t.turn(
      bronze,
      axis,
      [
        [u, 0.53],
        [u + 0.02, 0.556],
        [u + 0.121, 0.556],
        [u + 0.137, 0.53],
      ],
      n,
    )
  s.pipe(
    seal,
    [
      [-5.596, 1.534, 0.427],
      [-5.596, 1.534, 1.216],
      [-5.596, 0.281, 1.216],
      [-6.825, 0.281, 1.216],
      [-6.825, -0.029, 1.216],
    ],
    0.094,
    0.116,
  )
}

// Pressure test jig over Propulsion. The nose has a swept set of vanes
// recessed behind the lip. Slotted ceramic skirts break the hot section
// away from its casing. Each mounting foot lands on a cross member.
function turbine(s: Section) {
  const { d, fine, mid, point, pad, beam } = s
  const { t, p } = d
  const n = fine ? 24 : mid ? 12 : 7
  const axis = point(0, 1.978, 0)
  const turn = (m: Coating, profile: [number, number][]) => t.turn(m, axis, profile, n)
  if (!mid) {
    turn(slate, [
      [-5.474, 0],
      [-5.474, 1.51],
      [-2.06, 1.51],
      [2.53, 0.846],
      [5.027, 1.319],
      [5.027, 0],
    ])
    pad(p.rib, 0, 0.537, 0, 8.412, 1.094, 1.862)
    return
  }
  skid(s, 11.7, 3.168, 4)
  for (const x of [-3.64, -0.63, 3.64]) {
    pad(p.rib, x, 0.397, 0, 0.615, 0.183, 3.917)
    const radius = x < -2 ? 1.385 : x > 2 ? 0.993 : 1.132
    for (const k of signs) {
      const from: V = [x, 0.458, 1.726 * k]
      const to: V = [x, 1.319, k * radius * 0.731]
      beam(enamel, from, to, 0.294, 0.349)
      beam(slate, [x, 0.476, 0.477 * k], to, 0.154)
      if (fine) pad(p.frame, x, 0.511, k * 1.593, 0.501, 0.146, 0.493, 0.035)
    }
  }
  turn(s.cap, [
    [-5.37, 1.557],
    [-5.196, 1.578],
    [-3.66, 1.556],
    [-2.292, 1.352],
    [-1.744, 1.126],
  ])
  turn(zinc, [
    [-5.388, 1.308],
    [-5.515, 1.363],
    [-5.543, 1.44],
    [-5.481, 1.524],
    [-5.37, 1.557],
  ])
  turn(seal, [
    [-4.563, 0],
    [-4.563, 1.284],
    [-5.388, 1.308],
  ])
  turn(d.p.frame, [
    [-1.744, 1.126],
    [-0.731, 1.126],
    [1.108, 1.044],
    [1.554, 0.848],
    [2.592, 0.819],
  ])
  turn(copper, [
    [2.592, 0.819],
    [3.151, 0.867],
    [4.675, 1.323],
    [5.127, 1.351],
    [5.127, 1.281],
    [4.675, 1.24],
    [3.151, 0.687],
    [2.916, 0],
  ])
  turn(zinc, [
    [-5.451, 0],
    [-5.322, 0.119],
    [-4.891, 0.351],
    [-4.532, 0.411],
  ])
  if (!fine) return
  for (let i = 0; i < 19; i++) {
    const phase = (i * tau) / 19
    const blade = (r: number, twist: number, x: number) =>
      point(x, 1.978 + r * Math.cos(phase + twist), r * Math.sin(phase + twist))
    const row = [
      blade(0.329, 0, -4.91),
      blade(1.29, 0.302, -5.121),
      blade(1.285, 0.549, -4.725),
      blade(0.323, 0.253, -4.681),
    ]
    t.face(row, p.rib, [-1, 0, 0])
  }
  for (const [u, r] of [
    [-3.09, 1.493],
    [-1.44, 1.149],
    [-0.149, 1.129],
    [1.16, 1.043],
    [2.611, 0.858],
  ]) {
    turn(bronze, [
      [u, r - 0.084],
      [u + 0.04, r + 0.039],
      [u + 0.176, r + 0.039],
      [u + 0.191, r - 0.074],
    ])
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    const radial = (x: number, r: number): V => [x, 1.978 + r * Math.sin(a), r * Math.cos(a)]
    beam(milk, radial(3.136, 0.883), radial(4.912, 1.396), 0.131, 0.163)
    beam(slate, radial(-1.263, 1.131), radial(-0.162, 1.099), 0.066, 0.087)
  }
  for (const k of signs) {
    s.pipe(
      k > 0 ? copper : zinc,
      [
        [-2.082, 2.126, k * 1.077],
        [-2.082, 2.126, k * 2.266],
        [-2.082, 0.535, k * 2.266],
        [4.798, 0.535, k * 2.266],
        [4.798, -0.041, k * 2.266],
      ],
      0.151,
      0.243,
    )
    for (const x of [-0.63, 3.64]) {
      pad(d.p.rib, x, 0.473, k * 2.052, 0.177, 0.135, 0.647)
      pad(seal, x, 0.543, k * 2.255, 0.135, 0.213, 0.212, 0.028)
    }
  }
}

// Lofting stocks. A line of bent frames flares towards the shoulder of
// a shallow hull. Only a keel timber and the two chines run end to end.
function stocks(s: Section) {
  const { d, beam, pad, fine } = s
  const ends = [-7.081, 7.081]
  pad(slate, 0, 0.201, 0, 14.994, 0.427, 0.414)
  const rib = (x: number, k: number): V[] => {
    const shoulder = 1.276 - 0.0081 * (x + 1) ** 2
    return [
      [x, 0.377, 0],
      [x, 0.807, k * 0.597 * shoulder],
      [x, 1.912, k * shoulder],
      [x, 2.517, k * shoulder],
    ]
  }
  for (const k of signs) {
    let prev: V[] | undefined
    const count = 8
    for (let i = 0; i <= count; i++) {
      const x = ends[0] + (i * (ends[1] - ends[0])) / count
      const points = rib(x, k)
      for (let j = 0; j < 3; j++) beam(d.p.rib, points[j], points[j + 1], 0.122, 0.178)
      if (prev) {
        beam(enamel, prev[3], points[3], 0.174, 0.128)
        if (fine) beam(oak, prev[1], points[1], 0.105)
      }
      if (i % 2 === 0) {
        const z = 1.276 * k
        pad(d.p.frame, x, 0.118, z, 0.755, 0.261, 0.441, fine ? 0.056 : 0)
        beam(slate, [x, 0.235, z], points[2], 0.137)
      }
      prev = points
    }
  }
}

// Rootstock propagates fruit under two membrane tunnels. The crown is
// a cylindrical section and the long edges terminate in separate gutters.
// A low, grated service walk protects the distribution main.
function cloches(s: Section) {
  const { d, mid, fine, pad, point, beam } = s
  const u = 6.487
  const n = fine ? 12 : mid ? 6 : 3
  for (const k of signs) {
    const z = k * 1.773
    pad(slate, 0, 0.177, z, 2 * u + 0.071, 0.383, 2.423, fine ? 0.054 : 0)
    const ribs = (x: number, j: number): V => {
      const angle = (Math.PI * j) / n
      return [x, 0.342 + Math.sin(angle) * 1.591, z + Math.cos(angle) * 1.167]
    }
    const normal = (v: V) => unit([0, (v[1] - 0.342) / 1.591 ** 2, (v[2] - z) / 1.167 ** 2])
    for (let i = 0; i < n; i++) {
      const a = ribs(-u, i),
        c = ribs(-u, i + 1)
      d.t.face(
        [point(...a), point(...c), point(...ribs(u, i + 1)), point(...ribs(u, i))],
        s.dry && k < 0 ? linen : s.glass,
        [0, a[1] + c[1] - 0.684, a[2] + c[2] - 2 * z],
        [normal(a), normal(c), normal(c), normal(a)],
      )
      if (!mid) continue
      const count = fine ? 6 : 2
      for (let j = 0; j <= count; j++) {
        const x = u * ((2 * j) / count - 1)
        beam(s.lip, ribs(x, i), ribs(x, i + 1), 0.092, 0.107)
      }
    }
    for (const side of signs) {
      const face = Array.from({ length: n + 1 }, (_, i) => point(...ribs(side * u, i)))
      d.t.face(face, s.ice ? d.p.shell : quartz, [side, 0, 0])
      if (!mid) continue
      pad(d.iron, 0, 0.431, z + 1.173 * side, 2 * u + 0.054, 0.212, 0.129)
      if (!fine) continue
      for (const v of [-0.56, 0.56]) pad(d.p.frame, side * u, 0.987, z + v, 0.141, 1.291, 0.099)
      pad(seal, side * (u + 0.062), 0.921, z, 0.134, 1.093, 0.909, 0.039)
      for (let j = 0; j < 5; j++)
        pad(s.lip, side * (u + 0.145), 0.572 + j * 0.178, z, 0.152, 0.065, 0.866)
    }
  }
  if (!fine) return
  s.pipe(
    bronze,
    [
      [-6.23, -0.037, 0],
      [-6.23, 0.102, 0],
      [6.23, 0.102, 0],
      [6.23, -0.037, 0],
    ],
    0.108,
    0.082,
  )
  for (const x of [-5.126, -2.566, 0, 2.566, 5.126]) {
    d.t.pipe(zinc, point(x, 0.102, -0.716), point(x, 0.102, 0.716), 0.032, 7)
    d.t.pipe(seal, point(x - 0.079, 0.102, 0), point(x + 0.079, 0.102, 0), 0.073, 12)
  }
  for (const k of signs) pad(d.iron, 0, 0.182, k * 0.529, 12.855, 0.097, 0.119)
  for (let j = -2; j <= 2; j++) pad(screen, j * 2.573, 0.244, 0, 2.562, 0.049, 1.097)
}

// The bindery and mill share identical indexing racks. On the high
// terrace the open bays keep paper stock dry under a lapped cowl.
function dryRack(s: Section, bays: number) {
  const { d, point, pad, fine } = s
  const u = 1.36 * bays
  const z = 0.837
  channel(
    s,
    -u - 0.136,
    u + 0.136,
    [
      [-1.164, 1.906],
      [-1.087, 2.104],
      [-0.728, 2.218],
      [0.812, 2.317],
      [1.175, 2.245],
      [1.175, 2.064],
    ],
    [d.p.rib, slate, s.cap, d.p.trim, d.iron, slate],
    s.lip,
  )
  for (let i = 0; i <= bays; i++) {
    if (!s.mid && i !== 0 && i !== bays) continue
    const x = i * 2.72 - u
    for (const k of signs) {
      pad(d.p.frame, x, 1.049, k * z, 0.151, 2.117, 0.164)
      if (!fine) continue
      pad(slate, x, 0.096, k * z, 0.412, 0.209, 0.399, 0.038)
      s.beam(bronze, [x, 1.961, k * (z - 0.424)], [x, 1.452, k * z], 0.057)
    }
    pad(d.p.rib, x, 1.964, 0, 0.184, 0.14, 1.914)
    if (!s.mid || i === 0) continue
    const p = x - 1.36
    d.t.pipe(zinc, point(p - 1.34, 1.819, 0.481), point(p + 1.34, 1.819, 0.481), 0.094, 8)
    const low = i === 1 ? 1.034 : i === bays ? 0.708 : 0.398
    const stock = d.role === 2 ? (i === 1 ? quartz : liquid) : i === 2 ? damson : linen
    channel(
      s,
      p - 1.014,
      p + 1.014,
      [
        [0.359, low],
        [0.368, 1.828],
        [0.441, 1.925],
        [0.526, 1.925],
        [0.594, 1.822],
        [0.621, low + 0.177],
      ],
      [stock, stock, s.lip, stock, stock, seal],
      stock,
    )
    if (!fine) continue
    for (const k of signs) {
      const edge = p + k * 1.128
      d.t.pipe(copper, point(edge - 0.035, 1.819, 0.481), point(edge + 0.035, 1.819, 0.481), 0.157, 12)
      pad(d.iron, p + k * 1.286, 1.847, 0.481, 0.133, 0.26, 0.294)
      pad(s.lip, p + k * 0.942, low + 0.335, 0.613, 0.048, 0.271, 0.039)
    }
  }
}

// Coordinates are measured from the installed roof cabin, not from
// the parcel. The +X lift door opens towards +Z. Keep that route and
// the folded parapet free. Small roofs retain only the original use.
export function factory(b: House, w: number, r: number) {
  const s = section(b, w, r)
  const at = (x: number, z: number, build: (s: Section) => void, across = false) =>
    install(b.d, x, z, across ? 0 : 1, across ? -1 : 0, () => build(s))
  switch (b.d.role) {
    case 0: // Flour Steps
      if (b.index === 0) at(3, -9.23, (s) => recuperator(s, 4))
      if (b.index === 3 && s.mid) at(-10.27, 0.9, cyclone)
      if (b.index === 5 && s.mid) at(-18, 3, (s) => pans(s, 1, true))
      break
    case 1: // Reef and Tack
      if (b.index === 5) {
        at(-3, 12.74, loft)
        if (s.mid) at(0, -11.9, (s) => pans(s, 3, false))
      }
      if (b.index === 6 && s.mid) at(-21, 5.5, (s) => reel(s, damson), true)
      break
    case 2: // Prism Yard
      if (b.index === 2 && s.mid) at(-1.3, 7.72, (s) => instrument(s, false))
      if (b.index === 3) {
        at(25, 0, optics, true)
        if (s.mid) at(-25, 3.5, (s) => dryRack(s, 3), true)
      }
      if (b.index === 4 && s.mid) at(-14.14, 1.5, (s) => pans(s, 1, false), true)
      break
    case 3: // Keelwrights
      if (b.index === 2 && s.mid) at(10.5, -9.9, stocks)
      if (b.index === 3 && s.mid)
        for (const side of signs) at(side * 2.567, -10.9, (s) => reel(s, side > 0 ? twine : copper))
      if (b.index === 6) at(-1, 9.4, turbine)
      break
    case 4: // Rootstock
      if (b.index === 4 && s.mid) at(-3, -7.8, (s) => pans(s, 2, true))
      if (b.index === 5 && s.mid) at(-5, -12, (s) => pans(s, 5, true))
      if (b.index === 6) at(-9, -9.03, cloches)
      break
    case 5: // Proof House
      if (b.index === 3 && s.mid) at(-12.38, 1.5, (s) => reel(s, linen), true)
      if (b.index === 4) {
        at(-2, 11.3, (s) => dryRack(s, 6))
        if (s.mid) at(23, -6.5, cyclone)
      }
      if (b.index === 5 && s.mid) at(4, -10.07, (s) => instrument(s, true))
      if (b.index === 7 && s.mid) at(-20.96, 0.4, (s) => recuperator(s, 3), true)
      break
  }
}
