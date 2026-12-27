import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { label, legend } from '../port/legends'
import { captive, formedTube, metal, milled, press, type Lip } from '../port/metalwork'
import { X, Y, Z, type Coating, type V } from '../vessel/geometry'
import { outlines } from '../frontage/sign'
import { inscription } from './estates/front'
import { stock } from './terminal/profiles'

// The two spill sources are at [±.56, 9.6, 0] in street coordinates.
// Work in the sign painter's plane, front +Z, then face both carriageways.
export const marqueeLights = [0x6bf8ea, 0x66aaff, 0xff9e3e, 0xff5e99] as const
const bronze = metal.turned(0xb78853),
  zinc = metal.satin(0x9a9e98),
  alloy = metal.turned(0xbec4bf),
  graphite = metal.carbon(0x272d32),
  rubber = metal.elastic(0x181a20),
  white = metal.optic(0xffefd7),
  jade = metal.optic(0x88fedd)
const sides = [-1, 1]
type Point = [x: number, y: number]
type Drawing = {
  w: Works
  t: Works['g']
  p: (typeof stock)[PortTheme]
  theme: PortTheme
  id: number
  ink: Coating
  fine: boolean
}

// Datum is the contact face of the smoked lens. The bent return of each
// letter seats against it. A narrow shadow gap separates it from the gasket.
const lens = 0.304
const typeZ = lens + 0.036
function lettering(
  b: Drawing,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  paint: Coating,
  rake = 0,
) {
  const { t } = b
  const first = t.pos.length
  inscription(b.w, text, [x, y, b.fine ? typeZ : lens + 0.014], width, height, paint, b.fine)
  if (rake) {
    for (let i = first; i < t.pos.length; i += 3) {
      t.pos[i] += rake * (t.pos[i + 1] - y)
      // Transform die-cut edges by the inverse transpose of the shear.
      const nx = t.norm[i],
        ny = t.norm[i + 1] - rake * nx,
        nz = t.norm[i + 2]
      const k = 1 / Math.hypot(nx, ny, nz)
      t.norm[i] = nx * k
      t.norm[i + 1] = ny * k
      t.norm[i + 2] = nz * k
    }
  }
}

// Build the complete double-sided case in one draw. Both faces return
// behind the projecting weather lip, with bronze or satin retaining beads.
function cabinet(
  b: Drawing,
  y: number,
  w: number,
  h: number,
  r: number,
  shell: Coating,
  edge: Coating,
  glass: Coating,
) {
  const front: Lip[] = [
    [0.188, w, h, r, shell],
    [0.301, w - 0.025, h - 0.025, r - 0.012, shell],
    [0.362, w - 0.081, h - 0.081, r - 0.04, edge],
    [0.362, w - 0.17, h - 0.17, r - 0.085, shell],
    [lens, w - 0.204, h - 0.204, r - 0.102, rubber],
  ]
  if (b.fine)
    front.splice(
      4,
      0,
      [0.355, w - 0.178, h - 0.178, r - 0.089, edge],
      [0.322, w - 0.182, h - 0.182, r - 0.091, graphite],
      [0.319, w - 0.196, h - 0.196, r - 0.098, rubber],
    )
  const back = front.map(([z, a, c, d], i): Lip => [-z, a, c, d, front[i + 1]?.[4] ?? glass])
  const profile = back.reverse().concat(front)
  // A cap uses its last row's finish in press(). Roll the door seal onto
  // the glass rather than coating the whole faceted surround in glass.
  profile.push([lens, w - 0.216, h - 0.216, r - 0.108, glass])
  profile.unshift([-lens, w - 0.216, h - 0.216, r - 0.108, glass])
  press(b.t, glass, [0, y, 0], profile, b.fine ? 6 : 1, true)
}

function facePair(b: Drawing, draw: () => void) {
  draw()
  const start = b.t.pos.length
  draw()
  for (const q of [b.t.pos, b.t.norm])
    for (let i = start; i < q.length; i += 3) {
      q[i] *= -1
      q[i + 2] *= -1
    }
}

// Tangent-continuous centre lines for bent neon. At close range the sweep
// has a round front and a flat base bonded to the glazing. Distant graphics
// use the same inked area and joints without the return on each tube.
function neon(b: Drawing, m: Coating, width: number, path: Point[], curved = true) {
  const points: Point[] = []
  const closed = path[0][0] === path[path.length - 1][0] && path[0][1] === path[path.length - 1][1]
  const n = curved ? (b.fine ? 5 : 2) : 1
  for (let i = 1; i < path.length; i++) {
    const c = path[i - 1],
      d = path[i]
    const a = path[i - 2] ?? path[closed ? path.length - 2 : 0]
    const e = path[i + 1] ?? path[closed ? 1 : path.length - 1]
    const span = Math.hypot(c[0] - d[0], c[1] - d[1])
    const leading = span / (span + Math.hypot(a[0] - c[0], a[1] - c[1]))
    const trailing = span / (span + Math.hypot(e[0] - d[0], e[1] - d[1]))
    for (let k = 0; k < n; k++) {
      const u = k / n
      function at(j: number) {
        const slope = d[j] - c[j]
        const start = leading * (d[j] - a[j]) - slope
        const end = slope - trailing * (e[j] - c[j])
        return c[j] + slope * u + u * (1 - u) * ((1 - u) * start + u * end)
      }
      points.push([at(0), at(1)])
    }
  }
  points.push(path[path.length - 1])
  const left = (i: number) => {
    const dx = points[i + 1][0] - points[i][0],
      dy = points[i + 1][1] - points[i][1]
    const scale = 1 / Math.hypot(dx, dy)
    return [-dy * scale, dx * scale]
  }
  const { t, fine } = b
  const last = points.length - 1
  const steps = fine ? 4 : 1
  let previous = 0
  for (let i = 0; i <= last; i++) {
    const [x, y] = points[i]
    const a = left(i ? i - 1 : closed ? last - 1 : 0)
    const c = left(i < last ? i : closed ? 0 : last - 1)
    const nx = a[0] + c[0],
      ny = a[1] + c[1],
      l = Math.hypot(nx, ny)
    const k = width / Math.max(1.8, l * l)
    const head = t.pos.length / 3
    for (let j = 0; j <= steps; j++) {
      const phi = (Math.PI * j) / steps,
        u = Math.cos(phi),
        v = Math.sin(phi)
      const p: V = [x + u * nx * k, y + u * ny * k, lens + (fine ? v * width * 0.5 - 0.001 : 0.015)]
      t.vertex(p, fine ? [(u * nx) / l, (u * ny) / l, v] : Z, m)
      if (!i || !j) continue
      const index = head + j,
        back = previous + j
      t.idx.push(back - 1, index, back, back - 1, index - 1, index)
    }
    previous = head
    if (fine && !closed && (i === 0 || i === last)) {
      const cap: V[] = []
      for (let j = 0; j <= steps; j++) {
        const offset = (head + j) * 3
        cap.push([t.pos[offset], t.pos[offset + 1], t.pos[offset + 2]])
      }
      t.face(cap, m, i ? [a[1], -a[0], 0] : [-c[1], c[0], 0])
    }
  }
}

// An illuminated marker stud. Thin annular seating keeps paint off the eye.
function stud(b: Drawing, x: number, y: number, r: number, m: Coating, z = lens) {
  if (b.fine) {
    b.t.band(zinc, [x, y, z], -0.003, 0.019, r * 1.19, 0, 0.004, 12, [Z, X, Y])
    b.t.turn(
      m,
      [x, y, z],
      [
        [0.012, r],
        [0.024, r * 0.91],
        [0.028, r * 0.7],
        [0.029, 0],
      ],
      12,
      [Z, X, Y],
    )
  } else {
    const a: V[] = []
    for (let j = 0; j < 8; j++) {
      const theta = (j * Math.PI) / 4
      a.push([x + r * Math.cos(theta), y + r * Math.sin(theta), z + 0.021])
    }
    b.t.face(a, m, Z)
  }
}

// The pavement cabinet carries the isolator, battery and reader. Doors
// open on the street side. Only the public exchange has a fare validator.
function supply(b: Drawing, shell: Coating, trim: Coating) {
  const { t, id, fine, p, ink } = b
  const foot = id === 2 ? 1.02 : id === 1 ? 0.79 : 0.862
  t.loft(
    p.rib,
    [
      [0, foot, 0.732, 0.18],
      [0.119, foot, 0.732, 0.18],
      [0.189, foot - 0.062, 0.669, 0.152],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    shell,
    [
      [0.182, 0.666, 0.546, 0.109],
      [0.291, 0.666, 0.546, 0.109],
      [0.49, 0.582, 0.446, 0.097],
      [1.983, 0.582, 0.446, 0.097],
      [2.076, 0.539, 0.419, 0.087],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    trim,
    [
      [2.073, 0.566, 0.441, 0.09],
      [2.13, 0.566, 0.441, 0.09],
      [2.203, 0.519, 0.392, 0.086],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  if (!fine) return
  for (const x of sides)
    for (const s of sides) {
      const at: V = [0.537 * x, 0.188, 0.597 * s]
      t.band(zinc, at, -0.004, 0.017, 0.051, 0, 0, 10, [Y, Z, X])
      t.band(graphite, at, 0.016, 0.043, 0.033, 0, 0, 6, [Y, Z, X])
    }
  facePair(b, () => {
    milled(t, rubber, [0, 1.244, 0.449], 0.887, 1.368, 0.019, 0.075, 0.006, 2)
    milled(t, p.frame, [0, 1.244, 0.464], 0.854, 1.331, 0.022, 0.062, 0.008, 3)
    for (const y of [0.773, 1.688]) {
      t.box(zinc, [-0.433, y, 0.47], [0.074, 0.121, 0.038])
      t.pipe(alloy, [-0.438, y - 0.074, 0.482], [-0.438, y + 0.074, 0.482], 0.017, 10)
      captive(t, [0.379, y, 0.475], 0.039, false)
    }
    milled(t, rubber, [0.36, 1.213, 0.476], 0.081, 0.249, 0.022, 0.029, 0.007, 2)
    t.beam(alloy, [0.36, 1.131, 0.487], [0.36, 1.277, 0.506], 0.036, 0.014, 0.003)
    for (let i = 0; i < 7; i++) {
      const y = 0.685 + 0.037 * i
      t.box(rubber, [0, y, 0.478], [0.509, 0.021, 0.011])
      t.beam(zinc, [-0.272, y + 0.012, 0.485], [0.272, y + 0.012, 0.485], 0.009, 0.028)
    }
    if (id === 0) {
      milled(t, rubber, [0, 1.49, 0.483], 0.615, 0.651, 0.038, 0.059, 0.009, 3)
      legend(t, label.transit, [0, 1.666, 0.503], 0.523, 0.131, 0.494)
      milled(t, p.glass, [0, 1.378, 0.515], 0.352, 0.244, 0.035, 0.038, 0.008, 3)
      for (let i = 0; i < 3; i++)
        t.turn(
          ink,
          [-0.048, 1.378, 0.531],
          [
            [0, 0.036 + i * 0.026],
            [0.004, 0.036 + i * 0.026],
            [0.004, 0.043 + i * 0.026],
          ],
          9,
          [Z, X, Y],
          -0.792,
          0.792,
        )
    } else {
      legend(t, label.isolation, [-0.07, 1.138, 0.476], 0.376, 0.094)
      milled(t, graphite, [0, 1.664, 0.477], 0.517, 0.202, 0.022, 0.031, 0.006, 2)
      for (let j = 0; j < 3; j++)
        stud(b, -0.189 + j * 0.057, 1.67, 0.014, j === 0 ? ink : p.glass, 0.489)
      t.box(alloy, [0.111, 1.668, 0.489], [0.178, 0.041, 0.012])
    }
  })
}

// Interchange. A porcelain fork meets the case at two broad sockets,
// with a clear slot for the incoming power and data lines between them.
function interchange(b: Drawing) {
  const { t, p, fine, theme, ink } = b
  const coat = theme === 'ice' ? metal.enamel(0x284664) : metal.enamel(0x195151)
  supply(b, coat, p.shell)
  for (const s of sides) {
    t.loft(
      p.shell,
      [
        [2.174, 0.175, 0.302, 0.058, s * 0.229],
        [2.58, 0.149, 0.269, 0.052, s * 0.219],
        [4.32, 0.132, 0.211, 0.049, s * 0.244],
        [5.26, 0.139, 0.214, 0.052, s * 0.361],
        [6.07, 0.165, 0.237, 0.051, s * 0.567],
        [6.62, 0.171, 0.243, 0.054, s * 0.605],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    t.band(zinc, [s * 0.604, 6.479, 0], -0.058, 0.093, 0.258, 0, 0.013, fine ? 16 : 8, [Y, Z, X])
    if (fine) {
      formedTube(
        t,
        s < 0 ? alloy : coat,
        [
          [s * 0.042, 2.165, 0],
          [s * 0.042, 4.551, 0],
          [s * 0.299, 5.679, 0],
          [s * 0.298, 6.547, 0],
        ],
        0.031,
        0.23,
        8,
      )
    }
  }
  cabinet(b, 9.442, 1.889, 5.903, 0.399, coat, p.shell, metal.glass(0x112530))
  facePair(b, () => {
    // A tram silhouette above the interchange, dual tail lamps and wheels.
    const y = 11.038
    neon(b, ink, 0.095, [
      [-0.443, y - 0.222],
      [-0.443, y + 0.263],
      [-0.342, y + 0.452],
      [0, y + 0.51],
      [0.342, y + 0.452],
      [0.443, y + 0.263],
      [0.443, y - 0.263],
      [0.404, y - 0.327],
      [0.31, y - 0.355],
      [-0.31, y - 0.355],
      [-0.404, y - 0.327],
      [-0.443, y - 0.222],
    ])
    neon(
      b,
      ink,
      0.065,
      [
        [-0.409, y + 0.01],
        [0.409, y + 0.01],
      ],
      false,
    )
    for (const s of sides) {
      stud(b, s * 0.284, y - 0.163, 0.069, white)
      neon(
        b,
        white,
        0.081,
        [
          [s * 0.28, y - 0.432],
          [s * 0.428, y - 0.611],
        ],
        false,
      )
    }
    neon(
      b,
      ink,
      0.045,
      [
        [-0.182, y + 0.801],
        [0.167, y + 0.801],
        [0, y + 0.567],
      ],
      false,
    )
    lettering(b, 'TRAM', 0, 9.61, 1.502, 0.483, white)
    lettering(b, 'CITY LINE', 0, 9.154, 1.114, 0.195, ink)
    // Three stops in the local network, with the interchange picked out.
    const stops = [
      [-0.412, 7.104],
      [-0.412, 7.627],
      [0.368, 8.351],
    ] as const
    neon(
      b,
      ink,
      0.043,
      [
        [-0.412, 7.021],
        [-0.412, 7.688],
        [0.368, 8.268],
        [0.368, 8.624],
      ],
      false,
    )
    for (const [i, [x, h]] of stops.entries()) {
      stud(b, x, h, i === 1 ? 0.098 : 0.067, i === 1 ? white : jade, lens + 0.01)
      const district = theme === 'ice' ? 'FROST' : theme === 'alpine' ? 'RIDGE' : 'MESA'
      lettering(b, [district, 'PORT', 'CITY'][i], x > 0 ? -0.193 : 0.167, h, 0.723, 0.162, white)
    }
  })
}

// Strata's cobalt airfoil follows the nose of the sleeper train. The two
// bronze longerons carry the load through the hollow throat below it.
function express(b: Drawing) {
  const { t, fine, ink } = b
  const blue = metal.enamel(b.theme === 'ice' ? 0x312f68 : 0x182e4d)
  const moon = metal.optic(0xffd388)
  supply(b, blue, bronze)
  for (const s of sides) {
    t.loft(
      bronze,
      [
        [2.184, 0.117, 0.25, 0.037, s * 0.325],
        [3.633, 0.118, 0.206, 0.037, s * 0.446],
        [5.603, 0.095, 0.166, 0.036, s * 0.722],
        [7.397, 0.082, 0.143, 0.029, s * 0.744],
        [10.305, 0.056, 0.121, 0.019, s * 0.714],
        [12.578, 0.018, 0.097, 0.01, s * 0.387],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    // The split tail carries a narrow raked stabiliser in each direction
    // along the boulevard. Its edge stops well below the active screen.
    t.loft(
      blue,
      [
        [2.184, 0.16, 0.108, 0.042, 0, s * 0.192],
        [2.595, 0.114, 0.36, 0.033, 0, s * 0.4],
        [5.32, 0.084, 0.478, 0.022, 0, s * 0.754],
        [6.591, 0.039, 0.093, 0.018, 0, s * 0.365],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    if (fine) {
      formedTube(
        t,
        alloy,
        [
          [0, 2.23, s * 0.239],
          [0, 2.598, s * 0.743],
          [0, 5.319, s * 1.218],
          [0, 6.591, s * 0.441],
        ],
        0.032,
        0.062,
        8,
      )
      t.beam(ink, [0, 2.811, s * 0.811], [0, 5.115, s * 1.215], 0.052, 0.038, 0.011)
    }
    t.beam(blue, [s * 0.699, 5.538, 0], [0, 6.71, 0], 0.206, 0.19, fine ? 0.038 : 0)
  }
  t.loft(
    blue,
    [
      [6.297, 0.199, 0.464, 0.059],
      [6.853, 0.72, 0.321, 0.12],
      [7.294, 0.77, 0.24, 0.097],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  cabinet(b, 9.47, 1.768, 5.294, 0.737, blue, bronze, metal.glass(0x0b1c3d))
  facePair(b, () => {
    // The rising pair of contrails is the company's device. One cuts in
    // just short of the brass crescent on the illuminated timetable.
    neon(b, moon, 0.066, [
      [0.285, 11.079],
      [0.443, 11.349],
      [0.321, 11.646],
      [0.035, 11.737],
      [-0.18, 11.596],
      [-0.266, 11.393],
      [-0.184, 11.16],
    ])
    neon(b, ink, 0.138, [
      [-0.628, 10.509],
      [-0.36, 10.828],
      [-0.159, 10.911],
      [0.361, 10.926],
      [0.602, 11.114],
    ])
    neon(b, white, 0.074, [
      [-0.542, 10.179],
      [-0.266, 10.52],
      [-0.022, 10.636],
      [0.364, 10.658],
      [0.527, 10.78],
    ])
    lettering(b, 'STRATA', 0, 9.62, 1.403, 0.318, ink, 0.214)
    lettering(b, 'NIGHT EXPRESS', 0, 9.257, 1.266, 0.15, white)
    // A folded perspective of the twin tracks; the lower pair opens
    // into the bevels on either side of the nacelle.
    for (const s of sides) {
      neon(b, ink, 0.039, [
        [s * 0.622, 7.694],
        [s * 0.32, 7.953],
        [s * 0.133, 8.344],
        [s * 0.094, 8.863],
      ])
      neon(b, moon, 0.021, [
        [s * 0.538, 7.521],
        [s * 0.284, 7.729],
        [s * 0.176, 7.899],
        [s * 0.047, 8.283],
        [s * 0.023, 8.863],
      ])
    }
  })
}

// Only the perimeter of adjoining glyph segments gets a raised return.
// The metal die is let into the lens by two millimetres.
function die(b: Drawing, pieces: Point[][], paint: Coating, seat = lens) {
  const edges = new Map<string, [V, V, V]>()
  for (const p of pieces) {
    const q = p.map(([x, y]): V => [x, y, seat + (b.fine ? 0.022 : 0.013)])
    b.t.face(q, paint, Z)
    if (!b.fine) continue
    const sign = Math.sign(
      p.reduce((sum, [x, y], i) => {
        const next = p[(i + 1) % p.length]
        return sum + x * next[1] - y * next[0]
      }, 0),
    )
    for (let i = 0; i < q.length; i++) {
      const a = q[i],
        d = q[(i + 1) % q.length]
      const key = [a.join(','), d.join(',')].sort().join('/')
      if (!edges.delete(key)) edges.set(key, [a, d, [sign * (d[1] - a[1]), sign * (a[0] - d[0]), 0]])
    }
  }
  for (const [a, d, normal] of edges.values()) {
    b.t.face([a, d, [d[0], d[1], seat - 0.002], [a[0], a[1], seat - 0.002]], zinc, normal)
  }
}

// Arc Lift occupies the handling districts. A steel yoke carries a
// replaceable ceramic cassette between twin columns, above the cable run.
function foundry(b: Drawing) {
  const { t, p, fine, ink } = b
  const orange = metal.amber(b.theme === 'badlands' ? 0xd56635 : 0xe68931)
  supply(b, p.frame, orange)
  for (const s of sides) {
    const x = s * 0.923
    t.loft(
      p.frame,
      [
        [0.146, 0.101, 0.38, 0.057, s * 0.871],
        [0.659, 0.101, 0.374, 0.052, s * 0.871],
        [3.44, 0.086, 0.299, 0.045, x],
        [11.817, 0.086, 0.275, 0.042, x],
        [12.381, 0.106, 0.309, 0.052, x],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    for (const k of [2.997, 5.091]) {
      t.beam(p.frame, [0.912 * s, k, 0], [0.008 * s, k - 0.944, 0], 0.131, 0.195)
    }
    // Seat the power feed in the rear flange of each standard.
    if (fine) {
      for (const z of sides) {
        formedTube(
          t,
          orange,
          [
            [x, 0.352, z * 0.329],
            [x, 2.837, z * 0.323],
            [x, 4.826, z * 0.284],
            [x, 11.807, z * 0.27],
          ],
          0.036,
          0.098,
          8,
        )
        for (let i = 0; i < 5; i++) {
          t.box(alloy, [x, 1.178 + 2.117 * i, z * (0.36 - 0.015 * i)], [0.131, 0.083, 0.104], 0.013)
        }
      }
    }
    t.beam(zinc, [s * 0.633, 11.496, 0], [s * 0.633, 12.244, 0], 0.201, 0.195)
    for (const y of [6.39, 11.353]) {
      t.box(orange, [s * 0.869, y, 0], [0.373, 0.403, 0.799], fine ? 0.066 : 0)
      for (const z of sides) {
        t.pipe(graphite, [s * 0.869, y, z * 0.388], [s * 0.869, y, z * 0.431], 0.115, fine ? 16 : 6)
        if (fine) t.pipe(alloy, [s * 0.869, y, z * 0.423], [s * 0.869, y, z * 0.447], 0.071, 6)
      }
    }
  }
  // A mullion behind the two knee braces takes the mid-span bearing.
  for (const y of [2.997, 5.091]) t.beam(zinc, [-0.92, y, 0], [0.92, y, 0], 0.138, 0.226)
  t.box(graphite, [0, 4.206, 0], [0.169, 4.206, 0.211], 0.028)
  t.box(orange, [0, 12.309, 0], [2.106, 0.467, 0.84], fine ? 0.076 : 0)
  cabinet(b, 8.871, 1.677, 5.628, 0.233, p.frame, orange, metal.glass(0x221c17))
  facePair(b, () => {
    for (const x of [-0.684, -0.411, 0.411, 0.684])
      die(
        b,
        [
          [
            [x - 0.051, 12.202],
            [x + 0.051, 12.202],
            [x + 0.183, 12.42],
            [x + 0.081, 12.42],
          ],
        ],
        white,
        0.42,
      )
    // Cargo seal. Three die-cut facets and twin suspended straps.
    const facet = (m: Coating, points: Point[]) =>
      die(b, [points.map(([x, y]): Point => [x, y + 10.621])], m)
    facet(white, [
      [-0.391, 0.162],
      [0, 0.372],
      [0.391, 0.162],
      [0, -0.036],
    ])
    facet(ink, [
      [-0.417, 0.109],
      [-0.033, -0.093],
      [-0.033, -0.48],
      [-0.417, -0.272],
    ])
    facet(metal.optic(0xb44e26), [
      [0.417, 0.109],
      [0.033, -0.093],
      [0.033, -0.48],
      [0.417, -0.272],
    ])
    for (const s of sides) {
      neon(
        b,
        ink,
        0.055,
        [
          [s * 0.524, 10.405],
          [s * 0.524, 10.932],
          [s * 0.177, 11.26],
        ],
        false,
      )
    }
    // Use the carrier's flightline die set for these two words.
    for (const [i, word] of ['ARC', 'LIFT'].entries()) {
      const { paths } = outlines(word)
      const h = i ? 0.277 : 0.505
      const at = ([x, y]: Point): Point => [x * h, (i ? 9.102 : 9.659) - y * h]
      die(
        b,
        paths.map((path) => path.map(at)),
        i ? white : ink,
      )
    }
    lettering(b, 'FOUNDRY', 0, 8.521, 1.134, 0.206, white)
    lettering(b, 'AIR CARGO', 0, 8.273, 1.184, 0.184, ink)
    legend(t, label.cargo, [0, 6.774, lens + 0.013], 1.191, 0.298, 0.525)
    for (const x of [-0.41, 0, 0.41]) {
      stud(b, x, 7.528, 0.088, ink)
      if (fine) {
        t.turn(
          graphite,
          [x, 7.528, lens],
          [
            [0, 0.146],
            [0.076, 0.139],
            [0.076, 0.129],
            [0, 0.123],
          ],
          12,
          [Z, X, Y],
          0.166,
          Math.PI - 0.166,
        )
      }
    }
  })
}

// Nacre tea room. The hanging enamel lantern is cradled between two
// curving arms, with a warm scalloped copper shade and a cable in its stem.
function market(b: Drawing) {
  const { t, fine, ink, theme } = b
  const lacquer = metal.enamel(theme === 'ice' ? 0x3b3257 : 0x692443)
  const rose = metal.optic(0xffb17d)
  const shell = theme === 'ice' ? zinc : bronze
  supply(b, lacquer, shell)
  for (const s of sides) {
    const path: V[] = [
      [s * 0.276, 2.163, 0],
      [s * 0.276, 3.043, 0],
      [s * 0.503, 4.377, 0],
      [s * 0.554, 5.416, 0],
      [s * 0.341, 7.492, 0],
    ]
    if (fine) formedTube(t, shell, path, 0.109, 0.416, 12)
    else for (let i = 1; i < path.length; i++) t.pipe(shell, path[i - 1], path[i], 0.118, 6)
    t.pipe(lacquer, [s * 0.58, 6.995, 0], [s * 0.582, 7.675, 0], 0.058, fine ? 12 : 6)
    if (fine) {
      t.turn(
        shell,
        [s * 0.58, 6.997, 0],
        [
          [0, 0.041],
          [0.067, 0.084],
          [0.116, 0.082],
          [0.17, 0.049],
        ],
        12,
        [Y, Z, X],
      )
    }
  }
  // Matching circular die castings hold the porcelain service lantern.
  t.pipe(graphite, [0, 2.184, 0], [0, 7.519, 0], 0.071, fine ? 12 : 6)
  t.turn(
    lacquer,
    [0, 4.978, 0],
    [
      [-0.677, 0.053],
      [-0.406, 0.211],
      [-0.362, 0.278],
      [0.368, 0.278],
      [0.44, 0.189],
      [0.688, 0.067],
    ],
    fine ? 16 : 8,
    [Y, Z, X],
  )
  t.turn(
    rose,
    [0, 4.978, 0],
    [
      [-0.346, 0.261],
      [-0.273, 0.304],
      [0, 0.339],
      [0.273, 0.304],
      [0.347, 0.263],
    ],
    fine ? 16 : 8,
    [Y, Z, X],
  )
  if (fine) {
    for (const y of [-0.368, 0.368])
      t.band(shell, [0, y + 4.978, 0], -0.031, 0.032, 0.295, 0, 0.008, 16, [Y, Z, X])
  }
  t.loft(
    shell,
    [
      [7.093, 0.401, 0.23, 0.08],
      [7.203, 0.679, 0.271, 0.094],
      [7.317, 0.777, 0.297, 0.106],
      [7.567, 0.74, 0.286, 0.101],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  cabinet(b, 9.591, 1.91, 4.63, 0.787, lacquer, shell, metal.glass(0x301328))
  t.turn(
    shell,
    [0, 11.764, 0],
    [
      [0, 0.365],
      [0.321, 0.337],
      [0.427, 0.247],
      [0.472, 0.089],
      [0.473, 0],
    ],
    fine ? 18 : 8,
    [Y, Z, X],
  )
  // Folded shade overhangs the porcelain, reaching over the driver's
  // face in depth only. Each fold returns to a rolled edge underneath.
  const n = fine ? 44 : 14
  const edge = (j: number, k: number): V => {
    const a = (2 * Math.PI * j) / n
    const radius = [1.041, 1.041, 0.784, 0.511, 0.249][k]
    const h = [11.881, 11.952, 11.995, 12.144, 12.274][k]
    return [
      radius * Math.cos(a),
      h + (k < 2 ? 0.052 * Math.cos(6 * a) : 0),
      0.75 * radius * Math.sin(a),
    ]
  }
  for (let j = 0; j < n; j++) {
    const a = (2 * Math.PI * (j + 0.5)) / n
    for (let k = 0; k < 4; k++) {
      t.face(
        [edge(j, k), edge(j + 1, k), edge(j + 1, k + 1), edge(j, k + 1)],
        k === 0 ? shell : lacquer,
        [Math.cos(a), k === 0 ? 0 : 1, Math.sin(a)],
      )
    }
    t.face([edge(j, 0), edge(j + 1, 0), [0, 11.86, 0]], graphite, [0, -1, 0])
  }
  t.turn(
    shell,
    [0, 12.22, 0],
    [
      [0, 0.264],
      [0.074, 0.255],
      [0.138, 0.103],
      [0.29, 0.058],
      [0.328, 0],
    ],
    fine ? 18 : 8,
    [Y, Z, X],
  )
  facePair(b, () => {
    // A freshwater pearl set between two leaves of the nacre shell.
    stud(b, 0, 10.901, 0.136, white)
    for (const s of sides) {
      neon(b, rose, 0.054, [
        [s * 0.428, 11.237],
        [s * 0.571, 11.021],
        [s * 0.491, 10.791],
        [s * 0.276, 10.59],
        [s * 0.038, 10.432],
      ])
      neon(b, ink, 0.043, [
        [s * 0.446, 11.182],
        [s * 0.312, 11.145],
        [s * 0.261, 11.025],
        [s * 0.31, 10.835],
      ])
      neon(b, jade, 0.028, [
        [s * 0.417, 10.531],
        [s * 0.628, 10.454],
        [s * 0.711, 10.295],
        [s * 0.561, 10.323],
        [s * 0.469, 10.411],
      ])
    }
    // Local lettering made from individually bent tubes. Leave a cold
    // gap at each electrode instead of drawing a line between glyphs.
    const word: Point[][] = [
      [
        [-0.751, 9.266],
        [-0.704, 9.603],
        [-0.66, 9.864],
        [-0.646, 9.895],
        [-0.614, 9.908],
        [-0.582, 9.895],
        [-0.57, 9.864],
        [-0.524, 9.534],
        [-0.51, 9.364],
        [-0.496, 9.332],
        [-0.464, 9.319],
        [-0.432, 9.332],
        [-0.42, 9.364],
        [-0.387, 9.707],
        [-0.311, 9.947],
        [-0.192, 9.98],
      ],
      [
        [-0.121, 9.628],
        [-0.221, 9.669],
        [-0.319, 9.584],
        [-0.333, 9.433],
        [-0.255, 9.378],
        [-0.173, 9.493],
      ],
      [
        [-0.076, 9.686],
        [-0.144, 9.411],
        [-0.102, 9.364],
        [-0.05, 9.402],
      ],
      [
        [0.191, 9.661],
        [0.108, 9.707],
        [0.012, 9.587],
        [0.022, 9.424],
        [0.108, 9.415],
        [0.182, 9.485],
      ],
      [
        [0.225, 9.414],
        [0.286, 9.731],
      ],
      [
        [0.303, 9.593],
        [0.398, 9.716],
        [0.477, 9.691],
      ],
      [
        [0.524, 9.534],
        [0.664, 9.61],
        [0.684, 9.724],
        [0.58, 9.724],
        [0.465, 9.564],
        [0.517, 9.417],
        [0.684, 9.439],
        [0.766, 9.523],
      ],
    ]
    for (const stroke of word) neon(b, ink, 0.042, stroke)
    neon(b, rose, 0.024, [
      [-0.724, 9.089],
      [-0.316, 9.158],
      [0.438, 9.173],
      [0.65, 9.224],
    ])
    lettering(b, 'TEA ROOM', 0, 8.807, 1.29, 0.197, white)
    neon(b, jade, 0.039, [
      [-0.355, 8.151],
      [-0.238, 7.939],
      [0, 7.867],
      [0.234, 7.945],
      [0.355, 8.151],
    ])
    neon(
      b,
      white,
      0.033,
      [
        [-0.366, 8.189],
        [0.366, 8.189],
      ],
      false,
    )
    for (const x of [-0.092, 0.092])
      neon(b, rose, 0.025, [
        [x, 8.261],
        [x + 0.032, 8.339],
        [x - 0.032, 8.446],
        [x, 8.53],
      ])
  })
}

// Preserve each outline, the readable name and the luminous crest where
// the galleries and cable glands fall below a pixel.
function distant(b: Drawing) {
  const { t, p, ink, id } = b
  const [y, w, h, r] = [
    [9.442, 1.889, 5.903, 0.399],
    [9.47, 1.768, 5.294, 0.737],
    [8.871, 1.677, 5.628, 0.233],
    [9.591, 1.91, 4.63, 0.787],
  ][id]
  t.box(p.frame, [0, 1.076, 0], [1.315, 2.152, 1.079])
  t.loft(
    p.glass,
    [
      [-lens, w / 2, h / 2, r * 0.69],
      [lens, w / 2, h / 2, r * 0.69],
    ],
    [0, y, 0],
    [Z, X, Y],
  )
  if (id === 2) {
    for (const s of sides) t.box(p.rib, [s * 0.891, 6.155, 0], [0.231, 12.31, 0.548])
    t.box(p.trim, [0, 12.309, 0], [2.106, 0.467, 0.84])
  } else {
    for (const s of sides)
      t.beam(
        id === 1 ? bronze : p.shell,
        [s * 0.278, 2.039, 0],
        [s * (id === 3 ? 0.337 : 0.576), y - h / 2 + 0.426, 0],
        0.259,
        0.433,
      )
    if (id === 3) {
      t.pipe(bronze, [0, 11.776, 0], [0, 12.502, 0], 1.039, 8, 0.128)
      t.pipe(white, [0, 4.63, 0], [0, 5.32, 0], 0.343, 6)
    }
  }
  facePair(b, () => {
    lettering(b, ['TRAM', 'STRATA', 'ARC', 'NACRE'][id], 0, 9.6, 1.549, 0.489, ink, id % 2 ? 0.202 : 0)
    stud(b, 0, id === 2 ? 10.626 : 11.003, id === 3 ? 0.19 : 0.29, id < 2 ? white : ink)
  })
}

export function marquee(w: Works, theme: PortTheme, id: number, lod: number) {
  const t = w.g,
    first = t.pos.length
  const b: Drawing = {
    w,
    t,
    p: stock[theme],
    theme,
    id,
    ink: metal.optic(marqueeLights[id]),
    fine: lod > 1,
  }
  if (lod === 0) distant(b)
  else [interchange, express, foundry, market][id](b)
  for (const q of [t.pos, t.norm])
    for (let i = first; i < q.length; i += 3) {
      const u = q[i]
      q[i] = q[i + 2]
      q[i + 2] = -u
    }
}
