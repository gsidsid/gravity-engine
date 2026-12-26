// Independent axial-flux drives on swing links, grouped beneath replaceable
// shoulder shields. The towing sled, deicer and polar carriers also use a
// continuous reinforced belt. Dimensions are in terminal metres.
import { type V, add, mul } from '../vessel/geometry'
import { belted, rimDepth, shoeHalfWidth, idlerHeight, idlerRadius, idlerStations } from './chassis'
import { beltU } from './traction'
import { tile } from '../port/kit'
import {
  type Rig,
  type XY,
  signs,
  iron,
  steel,
  graphite,
  gasket,
  rubber,
  chrome,
  alloy,
  dust,
  brass,
  metal,
  carbon,
  signal,
  diode,
  brake,
  scan,
} from './shop'

/** Tyre and wheel, spinning as one about [x, h, z] and facing along `s`. */
function wheel(r: Rig, s: number, at: V, d: number, b: number, index: number, belt: boolean) {
  const [x, h, z] = at,
    axis: V = [s, 0, 0]
  const turn = (m: number, profile: XY[], n = 24) => r.disc(m, at, axis, profile, n)
  const P = (a: number, u: number, rad: number): V => [
    s * (x * s + u),
    h + rad * Math.cos(a),
    z + rad * Math.sin(a),
  ]
  // One vehicle wears one set of rims.
  const rim = r.id % 3 === 1 ? steel : r.id % 3 ? r.ivory : alloy
  if (!r.near) {
    turn(
      rubber,
      [
        [-d, 0],
        [-d, b],
        [d, b],
        [d, b * 0.64],
      ],
      12,
    )
    turn(
      rim,
      [
        [d, b * 0.64],
        [d - 0.09, b * 0.3],
        [d + 0.05, b * 0.25],
        [d + 0.05, 0],
      ],
      12,
    )
    return
  }
  // The carcass stands between the tread blocks. Its centre rib carries the
  // full rolling radius, so the contact height never depends on a block.
  const base = belt ? b : b - 0.03
  const shoulder = d - 0.024
  turn(
    rubber,
    [
      [-d + 0.03, b * 0.6],
      [-d - 0.012, b * 0.8],
      [-shoulder, base - 0.034],
      [-shoulder + 0.038, base],
      ...(belt
        ? []
        : ([
            [-0.021, base],
            [-0.017, b],
            [0.017, b],
            [0.021, base],
          ] as XY[])),
      [shoulder - 0.038, base],
      [shoulder, base - 0.034],
      [d + 0.019, b * 0.865],
      [d + 0.024, b * 0.81],
      [d + 0.018, b * 0.75],
      [d + 0.023, b * 0.735],
      [d - 0.016, b * 0.655],
    ],
    32,
  )
  // Bead seat, rolled flange, deep barrel and the dished centre.
  const dish = d - 0.108
  turn(
    rim,
    [
      [d - 0.018, b * 0.664],
      [d + 0.008, b * 0.659],
      [d + 0.014, b * 0.643],
      [d - 0.024, b * 0.612],
      [dish, b * 0.55],
      [dish + 0.004, b * 0.47],
      [dish + 0.034, b * 0.365],
      [dish + 0.036, b * 0.2],
    ],
    30,
  )
  // Inboard, the brake drum fills the barrel.
  turn(
    iron,
    [
      [-d + 0.05, 0],
      [-d + 0.05, b * 0.55],
      [-d + 0.03, b * 0.6],
    ],
    12,
  )
  // Hand holes, a dark well inside a pressed lip.
  const holes = 8,
    phase = index * 0.8 + (r.id % 9)
  for (let j = 0; j < holes; j++) {
    const a = phase + (j * Math.PI * 2) / holes
    const seat = P(a, dish + 0.009, b * 0.47)
    r.disc(
      rim,
      seat,
      axis,
      [
        [-0.004, b * 0.088],
        [0.008, b * 0.076],
        [0.004, b * 0.068],
      ],
      9,
    )
    r.disc(
      gasket,
      seat,
      axis,
      [
        [0.004, b * 0.069],
        [0.0035, 0],
      ],
      9,
    )
  }
  // Reduction gear: stud circle, stepped housing, bolted cover and plug.
  const face = dish + 0.036
  for (let j = 0; j < 10; j++) {
    const a = phase + (j * Math.PI) / 5
    r.disc(
      j === 3 ? dust : steel,
      P(a, face, b * 0.312),
      axis,
      [
        [-0.002, 0.019],
        [0.025, 0.013],
        [0.027, 0],
      ],
      6,
    )
  }
  turn(
    graphite,
    [
      [face - 0.002, b * 0.262],
      [face + 0.056, b * 0.236],
      [face + 0.056, b * 0.216],
    ],
    20,
  )
  turn(
    index % 2 ? iron : graphite,
    [
      [face + 0.054, b * 0.22],
      [face + 0.112, b * 0.196],
      [face + 0.121, b * 0.172],
      [face + 0.119, b * 0.09],
      [face + 0.128, b * 0.08],
      [face + 0.128, 0],
    ],
    20,
  )
  for (let j = 0; j < 6; j++)
    r.disc(
      steel,
      P(phase + (j * Math.PI) / 3, face + 0.119, b * 0.133),
      axis,
      [
        [0, 0.011],
        [0.009, 0],
      ],
      6,
    )
  // Valve stem, the one thing on a wheel that shows how it has turned.
  r.pipe(brass, P(phase + 0.2, dish + 0.02, b * 0.55), P(phase + 0.2, d - 0.03, b * 0.52), 0.007, 6)
  if (belt) return
  // Staggered blocks wrap the shoulder. Each has walls, so the grooves are
  // open and the outline of the tyre is broken against the road.
  const blocks = 22,
    pitch = (Math.PI * 2) / blocks
  for (const k of signs)
    for (let j = 0; j < blocks; j++) {
      const a = (j + (k > 0 ? 0 : 0.5)) * pitch
      const wide = pitch * (j % 3 ? 0.62 : 0.68),
        lean = pitch * 0.34
      // Stations from the centre groove outwards: height, then the floor.
      const line: [u: number, top: number, floor: number, shift: number][] = [
        [0.034, b - 0.001, base - 0.004, 0],
        [shoulder - 0.022, b - 0.002, base - 0.004, lean],
        [shoulder + 0.014, b - 0.03, base - 0.04, lean * 1.1],
        [d + 0.013, b * 0.872, b * 0.86, lean * 1.14],
      ]
      for (let i = 1; i < line.length; i++) {
        const [u, top, floor, lag] = line[i - 1],
          [v, crown, bed, late] = line[i]
        const outward: V = [i > 1 ? k * s : 0, Math.cos(a + lag), Math.sin(a + lag)]
        r.flat(
          j % 4 ? 0x1b1d1c : 0x212220,
          [
            P(a + lag, k * u, top),
            P(a + lag + wide, k * u, top),
            P(a + late + wide, k * v, crown),
            P(a + late, k * v, crown),
          ],
          outward,
        )
        // The last step runs out into the sidewall and has no walls to show.
        if (i < 3)
          for (const e of signs) {
            const q = e > 0 ? wide : 0
            r.flat(
              gasket,
              [
                P(a + lag + q, k * u, top),
                P(a + late + q, k * v, crown),
                P(a + late + q, k * v, bed),
                P(a + lag + q, k * u, floor),
              ],
              [0, -e * Math.sin(a + lag), e * Math.cos(a + lag)],
            )
          }
      }
      r.flat(
        gasket,
        [
          P(a, k * 0.034, b - 0.001),
          P(a + wide, k * 0.034, b - 0.001),
          P(a + wide, k * 0.034, base - 0.004),
          P(a, k * 0.034, base - 0.004),
        ],
        [-k * s, 0, 0],
      )
    }
}

function hub(r: Rig, s: number, z: number, index: number) {
  const { wheel: h, half } = r.f,
    belt = belted(r.role, r.site)
  const d = rimDepth(r.role)
  const x = half - d - 0.113
  const b = belt ? h - 0.066 : h
  // Rotate only the wheel. The swing link and pressure line stay on the
  // chassis side of this bearing, independent of the tread speed.
  r.g.articulated(-32 - z, () => wheel(r, s, [s * x, h, z], d, b, index, belt), h * 0.25)
  if (!r.near) return
  // Inboard ball joint, crossed suspension piston and cooling manifold.
  const inside = s * (x - d)
  r.pipe(iron, [s * 0.4, h, z], [inside, h, z], 0.157, 12)
  r.beam(steel, [inside, h, z], [s * 0.461, h + 0.34, z - 0.34], 0.135, 0.144)
  r.pipe(chrome, [inside, h + 0.04, z], [s * 0.62, h + 0.27, z + 0.22], 0.064)
  r.hose(
    graphite,
    [
      [inside, h - 0.07, z],
      [inside - s * 0.13, h + 0.026, z - 0.16],
      [inside - s * 0.16, h + 0.288, z - 0.144],
      [s * 0.421, h + 0.361, z - 0.021],
    ],
    0.045,
  )
}

function track(r: Rig, s: number, lo: number, hi: number) {
  const { wheel, half } = r.f,
    d = shoeHalfWidth(r.role)
  const x = half - d - 0.052
  const count = r.near ? 16 : 6
  const stations: V[] = []
  for (const t of signs) {
    const z = t < 0 ? lo : hi
    for (let i = 0; i <= count; i++) {
      const a = (i / count + (t < 0 ? 1 : 0)) * Math.PI
      stations.push([s * x, wheel * (1 + Math.cos(a)), z + wheel * Math.sin(a)])
    }
  }
  for (let i = 0; i < stations.length; i++) {
    const p = stations[i],
      q = stations[(i + 1) % stations.length]
    const normal: V = [0, q[2] - p[2], p[1] - q[1]]
    const length = Math.hypot(...normal)
    const at = (u: number, t: number, b: number): V =>
      add(add(mul(p, 1 - t), mul(q, t)), add([u, 0, 0], mul(normal, b / length)))
    // Up close the pads stand proud of the band and carry the vehicle.
    const band = r.near ? -0.034 : 0
    r.flat(rubber, [at(d, 0, band), at(-d, 0, band), at(-d, 1, band), at(d, 1, band)], normal)
    r.flat(
      r.near ? rubber : iron,
      [at(d * s, 0, band), at(d * s, 0, -0.087), at(d * s, 1, -0.087), at(d * s, 1, band)],
      [s, 0, 0],
    )
    if (!r.near) continue
    r.flat(
      rubber,
      [at(d, 0, -0.087), at(-d, 0, -0.087), at(-d, 1, -0.087), at(d, 1, -0.087)],
      mul(normal, -1),
    )
    const n = Math.ceil(length / 0.135)
    for (let j = 0; j < n; j++) {
      const a = (j + 0.13) / n,
        b = (j + 0.87) / n
      const mid = at((d + 0.014) * s, a, -0.041)
      const f = (j + 0.5) / n
      const arc = Math.PI * wheel,
        span = hi - lo
      const path =
        i < count
          ? (arc * (i + f)) / count
          : i === count
            ? arc + span * f
            : i < 2 * count + 1
              ? arc + span + (arc * (i - count - 1 + f)) / count
              : 2 * arc + span * (1 + f)
      r.g.articulated(
        -52 - path,
        () => {
          // Forged end connectors ride with their shoe and clasp the band.
          const index = Math.floor(path / 0.134) + (r.id % 17)
          const pin = (t: number, height: number, lip = 0.014) => at((d + lip) * s, t, height)
          const plate = index % 17 ? (index % 2 ? iron : steel) : dust
          const c = a + (b - a) * 0.16,
            e = b - (b - a) * 0.16
          r.flat(plate, [pin(c, -0.022), pin(e, -0.022), pin(e, -0.074), pin(c, -0.074)], [s, 0, 0])
          r.disc(
            steel,
            mid,
            [s, 0, 0],
            [
              [0, 0.016],
              [0.011, 0.011],
              [0.012, 0],
            ],
            5,
          )
          // Rubber pad in two halves about the guide groove, with walls.
          const lead = add(at(0, b, 0), mul(at(0, a, 0), -1))
          for (const k of signs) {
            const top = (u: number, t: number) => at(k * u, t, 0),
              foot = (u: number, t: number) => at(k * u, t, -0.036)
            const near = 0.022,
              far = d - 0.012
            r.flat(
              j % 3 ? 0x2b2c29 : 0x32322d,
              [top(near, a), top(far, a), top(far, b), top(near, b)],
              normal,
            )
            r.flat(gasket, [top(near, a), top(far, a), foot(far, a), foot(near, a)], mul(lead, -1))
            r.flat(gasket, [top(near, b), top(far, b), foot(far, b), foot(near, b)], lead)
            if (k === s)
              r.flat(rubber, [top(far, a), top(far, b), foot(far, b), foot(far, a)], [k, 0, 0])
          }
        },
        beltU(r.role),
      )
    }
  }
}

function shoulders(r: Rig, s: number, lo: number, hi: number) {
  const { wheel: h, half: w } = r.f
  const upper = 2 * h + 0.169,
    x = s * (w + 0.029),
    a = lo - h - 0.097,
    b = hi + h + 0.097
  const long = hi - lo > 3
  const lines: XY[] = [
    [a, upper - 0.286],
    [a + 0.257, upper],
    [b - 0.29, upper],
    [b, upper - 0.213],
    [b - 0.087, upper - 0.487],
    [a + 0.11, upper - 0.461],
  ]
  r.cheek(iron, s, x, lines, 0.481, 0.042, carbon, 0.043)
  const apron: XY[] = long
    ? [
        [a + 0.044, upper - 0.237],
        [a + 0.281, upper - 0.019],
        [b - 0.46, upper - 0.019],
        [b - 0.033, upper - 0.243],
        [b - 0.18, upper - 0.619],
        [a + 0.428, upper - 0.564],
      ]
    : [
        [a + 0.014, upper - 0.222],
        [a + 0.256, upper - 0.023],
        [b - 0.283, upper - 0.023],
        [b - 0.022, upper - 0.219],
        [b - 0.194, upper - 0.469],
        [a + 0.192, upper - 0.416],
      ]
  const side = s * (w + 0.093)
  r.cheek(r.paint, s, side, apron, 0.087, 0.019, 0, 0.057)
  // Inlaid identification slashes on the outer shoulders, in the same
  // locations on the distant master and on the articulated close master.
  const badges = 1 + (r.id % 3)
  for (let i = 0; i < badges; i++) {
    const z = a + 0.237 + 0.1 * i
    r.skin(
      i === 0 ? r.stripe : r.accent,
      [
        [side + s * 0.004, upper - 0.212, z - 0.081],
        [side + s * 0.004, upper - 0.045, z + 0.089],
        [side + s * 0.004, upper - 0.045, z + 0.16],
        [side + s * 0.004, upper - 0.212, z - 0.012],
      ],
      [s, 0, 0],
    )
  }
  if (!r.near) return
  const k = s * (w + 0.101)
  const n: V = [s, 0, 0]
  const tail = long ? -0.47 : -0.32
  // Split cladding sits over the drivetrain. Grooves and lips take light
  // independently; a vacant section gives way to the traction control rack.
  if (hi > lo + 0.42) {
    r.cheek(
      r.dark,
      s,
      k,
      [
        [a + 0.38, upper - 0.098],
        [b - 0.419, upper - 0.084],
        [b - 0.614, upper + tail],
        [a + 0.5, upper + tail],
      ],
      0.024,
      0.011,
      carbon,
      0.031,
    )
    r.side(tile.vent, chrome, s * (w + 0.114), upper - 0.193, (a + b) * 0.5, b - a - 1.332, 0.112, s)
    for (const t of signs) {
      const z = t < 0 ? a + 0.42 : b - 0.431
      r.screw([s * (w + 0.113), upper - 0.136, z], n, 0.022)
    }
  }
  const lights: [V, V] = [
    [s * (w + 0.119), upper - 0.245, b - 0.193],
    [s * (w + 0.119), upper - 0.161, b - 0.322],
  ]
  r.strip(...lights, n, 0.051, signal)
  for (const z of [a + 0.174, b - 0.178]) {
    r.screw([k, upper - 0.279, z], n, 0.029)
    r.screw([k, upper - 0.361, z], n, 0.018)
  }
  const z = (lo + hi) / 2
  if (hi - lo < 0.42) {
    // Edge guard at the driven end blends over the reduction gear.
    r.cheek(
      r.trim,
      s,
      k,
      [
        [z - 0.528, upper - 0.308],
        [z - 0.376, upper - 0.047],
        [z + 0.313, upper - 0.047],
        [z + 0.479, upper - 0.177],
        [z + 0.237, upper - 0.342],
      ],
      0.024,
      0.008,
    )
    r.side(tile.number, chrome, s * (w + 0.114), upper - 0.2, z, 0.295, 0.154, s)
  }
  if (long) {
    const count = r.role === 'cargo' ? 6 : 5
    for (let j = 0; j < count; j++) {
      const za = a + 0.478 + ((b - a - 0.896) * j) / count
      const zb = za + (b - a - 0.896) / count - 0.039
      const skin = j === r.id % count ? r.paint : (j + r.id) % 3 === 0 ? r.trim : r.dark
      // Keep the outboard fastener inside the polar carrier's 3.90 m gauge.
      const side = s * (w + 0.116)
      r.cheek(
        skin,
        s,
        side,
        [
          [za, upper - 0.231],
          [zb - 0.085, upper - 0.215],
          [zb, upper - 0.341],
          [zb - 0.141, upper - 0.451],
          [za + 0.033, upper - 0.456],
        ],
        0.035,
        0.017,
        0,
        0.033,
      )
      if (j % 2 === 1) {
        r.side(
          tile.vent,
          chrome,
          side + s * 0.005,
          upper - 0.351,
          (za + zb) * 0.5,
          zb - za - 0.326,
          0.13,
          s,
        )
      } else {
        r.screw([side + s * 0.003, upper - 0.39, za + 0.121], n, 0.026)
        r.strip(
          [side + s * 0.004, upper - 0.304, za + 0.129],
          [side + s * 0.006, upper - 0.307, zb - 0.186],
          n,
          0.025,
          j === 0 ? signal : diode,
        )
      }
    }
  }
  // Flex harness and brake cooling outlet behind the trailing edge.
  const q: V = [s * (w - 0.021), upper - 0.36, a + 0.05]
  r.pipe(iron, q, [q[0], upper - 0.591, a + 0.039], 0.059)
  r.hose(
    steel,
    [
      q,
      [s * (w + 0.004), upper - 0.133, a + 0.148],
      [s * (w + 0.01), upper - 0.068, a + 0.361],
      [s * (w - 0.217), upper - 0.045, a + 0.413],
    ],
    0.032,
  )
}

function rack(r: Rig, s: number, lo: number, hi: number) {
  const x = r.f.half,
    a = lo + 0.03,
    b = hi - 0.03,
    width = b - a
  if (width < 0.21) return
  const n: V = [s, 0, 0],
    g = r.near
  r.cheek(
    iron,
    s,
    s * (x - 0.143),
    [
      [a, 0.574],
      [a + 0.098, 1.209],
      [b - 0.14, 1.199],
      [b, 0.774],
      [b - 0.198, 0.431],
      [a + 0.194, 0.431],
    ],
    0.613,
    0.043,
    carbon,
    0.032,
  )
  const N = Math.min(5, Math.max(1, Math.floor(width / 0.752)))
  const d = (width - 0.174) / N
  for (let i = 0; i < N; i++) {
    const z = a + 0.087 + (i + 0.5) * d
    const m = i === r.id % N ? r.accent : r.trim
    const v = s * (x - 0.064)
    r.cheek(
      m,
      s,
      v,
      [
        [z - d * 0.48, 0.631],
        [z - d * 0.348, 1.124],
        [z + d * 0.423, 1.124],
        [z + d * 0.488, 0.571],
        [z - d * 0.304, 0.544],
      ],
      0.144,
      0.028,
      0,
      0.026,
    )
    r.side(
      i === r.id % N ? tile.equipment : tile.grating,
      alloy,
      v + s * 0.009,
      0.833,
      z + 0.029,
      d * 0.534,
      0.292,
      s,
    )
    if (!g) continue
    r.strip(
      [v + s * 0.012, 1.033, z - d * 0.244],
      [v + s * 0.012, 1.033, z + d * 0.04],
      n,
      0.022,
      i === 0 ? scan : diode,
    )
    r.screw([v + s * 0.012, 1.032, z + d * 0.322], n, 0.016)
    r.screw([v + s * 0.012, 0.606, z - d * 0.236], n, 0.018)
    for (const k of signs) r.box(steel, v + s * 0.013, 0.819, z + k * d * 0.36, 0.04, 0.355, 0.024)
  }
  if (!g) return
  r.pipe(steel, [s * (x - 0.069), 0.511, a + 0.209], [s * (x - 0.069), 0.511, b - 0.153], 0.049)
  for (let i = 0; i < 3; i++) {
    const h = 1.226 + 0.039 * i
    r.hose(
      i === 1 ? brass : graphite,
      [
        [s * (x - 0.238), 1.044, a],
        [s * (x - 0.076), h, a + 0.13],
        [s * (x - 0.061), h + 0.019, a + 0.259],
        [s * (x - 0.043), h, b - 0.32],
        [s * (x - 0.067), h, b - 0.166],
        [s * (x - 0.309), 1.127, b],
      ],
      0.017,
    )
  }
}

// Load roller and outer flange rotate about the stub axle. The exposed
// hydraulic arm, oil line and shaft cap beyond the flange stay fixed.
function roller(r: Rig, s: number, at: V, n: V, index: number) {
  const [x, h, z] = at
  const p = (a: number, w: number, radius: number): V => [
    x + s * w,
    h + radius * Math.cos(a),
    z + radius * Math.sin(a),
  ]
  r.g.articulated(
    -90 - z,
    () => {
      if (!r.near) {
        r.disc(rubber, at, n, [
          [-0.187, 0.371],
          [-0.176, 0.454],
          [0.204, idlerRadius],
          [0.238, 0.36],
        ])
        r.disc(iron, at, n, [
          [0.238, 0.36],
          [0.182, 0.24],
          [0.279, 0.19],
          [0.279, 0],
        ])
        return
      }
      r.disc(
        rubber,
        at,
        n,
        [
          [-0.187, 0.371],
          [-0.176, 0.44],
          [-0.15, idlerRadius],
          [0.196, idlerRadius],
          [0.222, 0.438],
          [0.232, 0.394],
          [0.216, 0.35],
        ],
        24,
      )
      r.disc(
        iron,
        at,
        n,
        [
          [0.214, 0.352],
          [0.228, 0.342],
          [0.221, 0.33],
          [0.172, 0.305],
          [0.182, 0.24],
          [0.242, 0.205],
          [0.279, 0.19],
          [0.279, 0],
        ],
        20,
      )
      const phase = (r.id % 13) + index * 2.08
      for (let i = 0; i < 6; i++)
        r.disc(
          i ? steel : dust,
          p(phase + (i * Math.PI) / 3, 0.176, 0.273),
          n,
          [
            [0, 0.021],
            [0.024, 0.014],
            [0.026, 0],
          ],
          6,
        )
    },
    h * 0.25,
  )
}

function suspension(r: Rig) {
  const { axles, half: w, tail, nose, wheel: h } = r.f
  // The cargo crossmember carries the winch. End the centre extrusion
  // at its bearing rather than filling the capture slot between the arms.
  const centreEnd = r.role === 'cargo' ? nose - 1.934 : nose
  const z = (tail + centreEnd) / 2
  // Twin structural spines tied through the reduction gear end plates.
  r.pod(
    graphite,
    [
      [tail + 0.18, 0, 0.849, 0.516, 0.192],
      [tail + 0.53, 0, 0.854, 0.887, 0.368],
      [centreEnd - 0.607, 0, 0.854, 0.873, 0.348],
      [centreEnd - 0.134, 0, 0.976, 0.54, 0.187],
    ],
    0.47,
    carbon,
  )
  for (const s of signs) {
    r.beam(
      steel,
      [s * 0.438, 0.844, tail + 0.23],
      [s * 0.459, 0.831, r.role === 'cargo' ? 3.123 : nose - 0.272],
      0.338,
      0.351,
    )
    for (const [j, station] of axles.entries()) hub(r, s, station, j)
    if (belted(r.role, r.site)) {
      if (r.role === 'cargo') {
        for (const [index, z] of idlerStations.entries()) {
          const side: V = [s, 0, 0],
            at: V = [s * (w - 0.413), idlerHeight, z]
          roller(r, s, at, side, index)
          r.beam(
            r.paint,
            [s * (w - 0.122), idlerHeight, z],
            [s * (w - 0.053), 1.046, z - 0.258],
            0.144,
            0.118,
          )
          if (r.near) {
            r.socket(r.trim, add(at, [s * 0.322, 0, 0]), side, 0.146)
            r.pipe(
              chrome,
              [s * (w - 0.159), 0.564, z - 0.096],
              [s * (w - 0.101), 0.891, z - 0.534],
              0.054,
            )
            r.pipe(
              r.dark,
              [s * (w - 0.117), 0.719, z - 0.334],
              [s * (w - 0.101), 0.939, z - 0.61],
              0.085,
            )
          }
        }
      }
      track(r, s, axles[0], axles.at(-1)!)
      shoulders(r, s, axles[0], axles.at(-1)!)
    } else {
      const rear = axles.filter((p) => p < 0),
        front = axles.filter((p) => p > 0)
      shoulders(r, s, rear[0], rear.at(-1)!)
      shoulders(r, s, front[0], front.at(-1)!)
      rack(r, s, rear.at(-1)! + h + 0.14, front[0] - h - 0.134)
    }
    r.beam(
      r.trim,
      [s * (w - 0.532), h * 2 + 0.028, tail + 0.412],
      [s * (w - 0.532), h * 2 + 0.028, nose - 0.431],
      0.197,
      0.216,
    )
  }
  if (r.near) {
    const span = centreEnd - tail - 1.198
    for (let j = 0; j < 8; j++) {
      const at = z + span * ((j + 0.5) / 8 - 0.5)
      r.beam(r.dark, [-0.765, 0.681, at - 0.193], [0.765, 0.677, at + 0.193], 0.147, 0.072)
      for (const s of signs) r.pipe(steel, [s * 0.516, 0.494, at], [s * 0.541, 0.728, at], 0.049)
    }
  }
}

// Outrigged nacelles carry the scan heads and lamps clear of the load.
// Keep lamp anchors identical to the cone edges in the port projector.
function pylon(r: Rig, s: number, front: boolean) {
  const { half, nose, tail } = r.f
  const x = s * (half - (front ? 0.387 : 0.349)),
    at = front ? nose : tail
  const c = front ? 1 : -1
  const y = front ? 0.957 : 0.814
  const edge = 0.32
  const n: V = [0, 0, c]
  const w = front ? 0.317 : 0.309
  const lens = front ? diode : brake
  const p = at + c * (front ? 0.033 : 0.014)
  const pods = front && (r.role === 'tanker' || r.role === 'plow')
  const uprights = front && (r.role === 'service' || r.role === 'tug')
  const slash = front && (r.role === 'cargo' || r.role === 'carrier')
  const optic = r.id % 3
  const frame: XY[] = slash
    ? [
        [x - 0.277, y - 0.304],
        [x - 0.28, y + 0.385],
        [x + 0.278, y + 0.385],
        [x + 0.279, y - 0.169],
      ]
    : uprights
      ? [
          [x - 0.227, y - 0.286],
          [x - 0.198, y + 0.429],
          [x + 0.291, y + 0.352],
          [x + 0.177, y - 0.4],
        ]
      : [
          [x - (w - 0.046), y - 0.27],
          [x - w, y + 0.112],
          [x - 0.21, y + 0.32],
          [x + 0.149, y + 0.32],
          [x + w, y + 0.118],
          [x + w - 0.054, y - 0.286],
        ]
  r.shield(front ? r.trim : iron, c, at, frame, 0.572, 0.039, metal, 0.074)
  // Projector families use the same bumper hard points, optical centre
  // and independent turn circuits, with lenses shaped for the application.
  if (front && r.role === 'service') {
    // Two-stage angled warning array recessed behind a sacrificial shroud.
    r.shield(
      gasket,
      c,
      p,
      [
        [x - s * 0.147, y + 0.288],
        [x + s * 0.126, y + 0.248],
        [x + s * 0.129, y - 0.096],
        [x - s * 0.092, y - 0.134],
        [x - s * 0.163, y + 0.067],
      ],
      0.062,
      0.017,
      carbon,
      0.041,
    )
    const z = p + 0.005
    const h = y + 0.186 - 0.047 * optic
    r.strip([x - s * 0.096, h, z], [x + s * 0.07, h - 0.034, z], n, 0.044, signal)
    r.strip([x + s * 0.07, h - 0.034, z], [x + s * 0.068, y - 0.066, z], n, 0.044, diode)
    for (let j = 0; j <= optic; j++) {
      const v = y - 0.044 + 0.046 * j
      r.strip([x - s * 0.086, v, z], [x + s * 0.019, v - 0.01, z], n, 0.027, diode)
    }
  } else if (front && r.role === 'plow') {
    // Blade flood projectors. The long throw optics sit on the cabin.
    r.shield(
      graphite,
      c,
      p,
      [
        [x - 0.239, y + 0.062],
        [x - 0.167, y + 0.189],
        [x + 0.167, y + 0.189],
        [x + 0.239, y + 0.062],
        [x + 0.203, y - 0.104],
        [x - 0.203, y - 0.104],
      ],
      0.071,
      0.023,
      carbon,
      0.028,
    )
    for (let j = 0; j < 3 + optic; j++) {
      const u = x + s * ((0.29 * j) / (2 + optic) - 0.141)
      r.strip(
        [u - s * 0.017, y - 0.046, p + 0.005],
        [u + s * 0.018, y + 0.084, p + 0.005],
        n,
        0.042,
        signal,
      )
    }
    r.strip([x - 0.13, y + 0.129, p + 0.005], [x + 0.13, y + 0.129, p + 0.005], n, 0.018, diode)
  } else if (uprights) {
    r.shield(
      iron,
      c,
      p,
      [
        [x - 0.135, y - 0.16],
        [x - 0.108, y + 0.349],
        [x + 0.172, y + 0.297],
        [x + 0.117, y - 0.179],
      ],
      0.075,
      0.015,
      carbon,
      0.047,
    )
    for (const t of signs)
      r.strip(
        [x + t * (0.083 - 0.015 * optic), y - 0.125 + 0.045 * optic, p + 0.004],
        [x + t * (0.055 + 0.019 * optic), y + 0.232, p + 0.004],
        n,
        0.047,
        t * s > 0 ? diode : signal,
      )
  } else if (pods) {
    const z = at + 0.062
    for (const i of [0, 1]) {
      const a = x + s * (i - 0.51) * 0.239,
        b = y + 0.035 + (optic - 1) * (2 * i - 1) * 0.046
      r.disc(
        steel,
        [a, b, z],
        n,
        [
          [-0.087, 0.136],
          [0, 0.124],
          [0.006, 0.097],
          [0.0001, 0],
        ],
        20,
      )
      for (let j = 0; j < (r.near ? 16 : 6); j++) {
        const h = (i: number): V => [a + Math.cos(i) * 0.081, b + Math.sin(i) * 0.081, z + 0.014]
        const t = (Math.PI * 2) / (r.near ? 16 : 6)
        r.strip(h(j * t), h((j + 1) * t), n, i && optic === 2 ? 0.039 : 0.024, i ? diode : signal)
      }
    }
  } else if (slash) {
    r.shield(
      gasket,
      c,
      p,
      [
        [x - 0.241, y - 0.084],
        [x - 0.217, y + 0.21],
        [x + 0.236, y + 0.171],
        [x + 0.204, y - 0.133],
      ],
      0.061,
      0.019,
      carbon,
      0.035,
    )
    if (r.role === 'carrier') {
      // Protected, rectangular short range eyes between the cargo skids.
      const z = p + 0.004
      for (const t of signs) {
        const a = x + 0.092 * t,
          b = y + 0.113 - (s === t ? 0.03 : 0)
        r.strip([a - 0.069, b, z], [a + 0.069, b, z], n, 0.028, t === s ? signal : diode)
        r.strip([a + 0.057 * s, b - 0.007, z], [a + 0.057 * s, y - 0.057, z], n, 0.029, diode)
        if (optic !== 0) r.strip([a - 0.056, y - 0.05, z], [a + 0.052, y - 0.05, z], n, 0.026, diode)
        if (optic === 2)
          r.strip([a - 0.051 * s, y - 0.028, z], [a - 0.051 * s, b - 0.029, z], n, 0.027, signal)
      }
    } else
      for (let i = -1; i <= 1; i++) {
        const a = x + i * 0.116
        r.strip(
          [a - s * 0.036, y - 0.053 + i * s * 0.014 * optic, p + 0.004],
          [a + s * 0.041, y + 0.119 - i * s * 0.008 * optic, p + 0.004],
          n,
          0.059,
          i === s ? signal : diode,
        )
      }
  } else {
    r.shield(
      gasket,
      c,
      p,
      [
        [x - w + 0.041, y - 0.027],
        [x - w + 0.111, y + 0.132],
        [x + w - 0.059, y + 0.164],
        [x + w - 0.027, y - 0.047],
        [x - w + 0.131, y - 0.102],
      ],
      0.069,
      0.014,
      carbon,
      0.039,
    )
    if (optic === 0) {
      r.strip([x - 0.176, y, p + c * 0.003], [x + 0.169, y + 0.038, p + c * 0.003], n, 0.066, lens)
    } else if (optic === 1) {
      for (const e of signs)
        r.strip(
          [x + e * 0.172, y + 0.036, p + c * 0.003],
          [x + e * 0.024, y + 0.017, p + c * 0.003],
          n,
          0.068,
          lens,
        )
    } else {
      r.strip(
        [x - 0.176, y + 0.038, p + c * 0.003],
        [x + 0.169, y + 0.083, p + c * 0.003],
        n,
        0.027,
        lens,
      )
      r.strip(
        [x - 0.173, y - 0.016, p + c * 0.003],
        [x + 0.178, y + 0.014, p + c * 0.003],
        n,
        0.028,
        lens,
      )
    }
    if (r.near) {
      r.strip(
        [x - 0.127, y - 0.048, p + c * 0.004],
        [x + 0.045, y - 0.029, p + c * 0.004],
        n,
        0.018,
        lens,
      )
      r.strip(
        [x - 0.118, y + 0.083, p + c * 0.004],
        [x + 0.135, y + 0.112, p + c * 0.004],
        n,
        0.017,
        signal,
      )
    }
  }
  const indicator = 9
  const hz = at + c * 0.011
  r.strip([x - 0.171, y - 0.188, hz], [x + 0.171, y - 0.188, hz], n, 0.046, indicator)
  if (r.near) {
    // Repeater wraps around the lower outer cheek. It remains readable
    // alongside the machine when both end faces are edge-on.
    const side: V = [s, 0, 0]
    const sx = x + s * (w + 0.066)
    r.strip([sx, y + 0.068, at - c * 0.126], [sx, y + 0.082, at - c * 0.434], side, 0.051, indicator)
  }
  r.g.lamp(
    [x, y + 0.004, at + c * (front ? 0.073 : 0.023)],
    front ? (pods ? 0x493826 : uprights ? 0x233943 : slash ? 0x354148 : 0x453728) : 0x5e1209,
    front ? (pods ? 0.38 : uprights ? 0.52 : slash ? 0.32 : 0.44) : 0.47,
  )
  if (!r.near) return
  for (const i of signs) {
    r.screw([x + i * 0.179, y + 0.208, at + c * 0.005], n, 0.017)
    r.screw([x + i * 0.146, y - 0.185, at + c * 0.005], n, 0.026)
  }
  const f = at - c * 0.132
  r.pipe(steel, [x + s * edge, y - 0.039, f], [x + s * (edge + 0.083), y - 0.039, f], 0.068)
  r.cheek(
    r.paint,
    s,
    x + s * (w + 0.061),
    [
      [at - c * 0.051, y - 0.201],
      [at - c * 0.087, y + 0.148],
      [at - c * 0.301, y + 0.34],
      [at - c * 0.537, y + 0.317],
      [at - c * 0.513, y - 0.166],
    ],
    0.078,
    0.024,
    0,
    0.032,
  )
  r.side(tile.checker, alloy, x + s * (w + 0.066), y - 0.082, at - c * 0.311, 0.241, 0.086, s)
}

export function running(r: Rig) {
  suspension(r)
  const { tail, nose, half: w } = r.f
  for (const s of signs) {
    pylon(r, s, true)
    pylon(r, s, false)
    const aft = w - 0.349
    r.beam(iron, [s * aft, 0.841, tail + 0.429], [s * 0.496, 0.811, tail + 0.67], 0.259, 0.208)
    r.beam(steel, [s * (w - 0.387), 0.943, nose - 0.37], [s * 0.619, 0.693, nose - 0.666], 0.174, 0.118)
    if (!r.near) continue
    // End-eye brake manifold between the rear lamps and power pack.
    r.hose(
      brass,
      [
        [s * aft, 0.983, tail + 0.134],
        [s * (aft - 0.316), 0.994, tail + 0.162],
        [s * (aft - 0.59), 0.798, tail + 0.226],
        [s * 0.187, 0.794, tail + 0.147],
      ],
      0.036,
    )
  }
  r.shield(
    r.trim,
    -1,
    tail + 0.073,
    [
      [-0.531, 0.713],
      [-0.331, 1.069],
      [0.309, 1.069],
      [0.527, 0.758],
      [0.31, 0.557],
      [-0.371, 0.557],
    ],
    0.365,
    0.031,
    0,
    0.051,
  )
  r.end(tile.vent, alloy, 0, 0.769, tail + 0.064, 0.61, 0.151, -1)
  if (r.near) r.socket(steel, [0, 0.951, tail + 0.066], [0, 0, -1], 0.086, 0.079)
}
