import { Shell, type V, type Axes, X, Y, Z, add, mul, unit, along, tau } from '../vessel/geometry'
import { flightPaint as p } from '../vessel/finish'
import { type Skin, pressure, skin, region, trace } from '../vessel/skin'
import { pressureBody, defaultHull, ramp, mix } from '../vessel/shape'
import { landingGeometry, pin, shutter } from './layout'

const sides = [-1, 1]
const down: Axes = [[0, -1, 0], X, Z]
const axle: Axes = [Z, X, Y]

export function fittingShell(build: (shell: Shell, trim: boolean) => void) {
  const shell = new Shell(true)
  build(shell, false)
  const coarse = shell.idx.length
  build(shell, true)
  return { shell, coarse }
}

// Follow the tangent of the bow before turning out to meet the wider
// service rail. A return wraps the lower edge back into the pressure shell.
const section = pressureBody(defaultHull)
function saddle(g: Shell, s: number, trim: boolean) {
  const hull = pressure(section, s)
  const flank: Skin = (u, v, d = 0) => {
    const x = mix(3.726, 9.057, u)
    const span = ramp(3.726, 5.043, x) * ramp(9.057, 7.942, x)
    const shoulder = hull(x, 1.948 + 0.16 * (1 - span), -0.033)
    const tip = hull(x, 2.387, -0.037)
    const z = mix(Math.abs(tip[2]), 3.044 + 0.021 * Math.sin(u * 6.7), span)
    const y = mix(tip[1], -1.967, span)
    const round = v * v * (3 - 2 * v)
    const bend = span * Math.sin(Math.PI * v)
    return [
      x,
      mix(shoulder[1], y, v) - 0.047 * bend,
      s * (mix(Math.abs(shoulder[2]), z, round) + 0.061 * bend + d),
    ]
  }
  const out: V = [0.07, 0, s]
  if (!trim) {
    for (const [a, b, m] of [
      [0, 0.22, p.shield],
      [0.22, 0.792, p.darkTile],
      [0.792, 1, p.graphite],
    ] as const) {
      skin(g, m, region(flank, [0, 1, a, b]), out, 26, 5, { seam: true })
    }
    skin(
      g,
      p.shield,
      (u, v) => {
        const edge = flank(u, 1)
        const back = hull(edge[0], 2.568, -0.047)
        return [
          edge[0],
          mix(edge[1], back[1], v) - 0.094 * Math.sin(v * Math.PI),
          mix(edge[2], back[2], v),
        ]
      },
      [0, -1, 0],
      26,
      4,
    )
    return
  }
  skin(g, p.steel, region(flank, [0.122, 0.909, 0.177, 0.213]), out, 22, 1, { depth: 0.019 })
  for (const [a, b, paint] of [
    [0.149, 0.344, p.zinc],
    [0.351, 0.637, p.graphite],
    [0.644, 0.857, p.tungsten],
  ] as const) {
    skin(g, paint, region(flank, [a, b, 0.322, 0.706]), out, 11, 5, { depth: 0.026, seam: true })
  }
  // Three ventilated skins are fitted separately. Bridge the louvers
  // with a continuous forward lip and service fasteners at both ends.
  for (let i = 0; i < 7; i++) {
    const u = 0.375 + 0.0347 * i
    const vane: Skin = (t, v) => flank(u + 0.021 * t + 0.037 * v, 0.379 + 0.255 * v, 0.058 - 0.029 * t)
    skin(g, i === 5 ? p.zinc : p.steel, vane, out, 2, 3)
    trace(g, p.nickel, (v) => vane(0, v), 0.008, 3, 4)
  }
  skin(g, p.vermilion, region(flank, [0.696, 0.724, 0.333, 0.704]), out, 2, 4, { depth: 0.038 })
  for (const u of [0.201, 0.292, 0.666, 0.795]) {
    const stud = flank(u, 0.549, 0.033)
    g.pipe(p.carbon, stud, add(stud, [0, 0, 0.031 * s]), 0.048, 8)
    g.pipe(p.steel, stud, add(stud, [0, 0, 0.038 * s]), 0.028, 6)
  }
}

/** Replaceable wells let the fore and aft pressure shells have different
 * section depths while the four swing axles sit on the same service datum. */
export function wells(g: Shell, trim: boolean) {
  for (const [x, , z] of landingGeometry.feet) {
    const end = Math.sign(x),
      side = Math.sign(z)
    const axes: Axes = [mul(X, end), Y, mul(Z, end)]
    const local = (u: number, y: number, w = 0): V => [x + u * end, y, z + w * side]
    if (end > 0) saddle(g, side, trim)
    if (!trim) {
      // Taper the fairing in all three directions. The bow unit has a
      // deeper saddle to blend into the turn of the pressure shell.
      const h = end > 0 ? 0.445 : 0.357
      const offset = -end * side
      g.loft(
        p.darkTile,
        [
          [-1.907, h * 0.42, 0.262, 0.11, 0.23, 0.38 * offset],
          [-1.53, h * 0.88, 0.568, 0.226, 0.07, 0.196 * offset],
          [-1.12, h, 0.698, 0.225, 0, 0.046 * offset],
          [0.458, h, 0.741, 0.19, 0, 0.079 * offset],
          [1.846, h, 0.673, 0.239, 0, 0.058 * offset],
          [2.147, h * 0.86, 0.552, 0.184, 0.08, 0.089 * offset],
          [2.718, h * 0.36, 0.237, 0.1, 0.28, 0.419 * offset],
        ],
        local(0, -1.888 + h, end > 0 ? -0.396 : 0),
        axes,
      )
      g.box(p.shadow, local(0.445, -1.885), [3.384, 0.078, 1.117], 0.018, axes)
      for (const s of sides) {
        g.loft(
          p.graphite,
          [
            [-1.387, 0.225, 0.051, 0.021, 0.047],
            [-1.139, 0.397, 0.083, 0.034],
            [0.898, 0.396, 0.093, 0.043],
            [2.063, 0.397, 0.084, 0.032],
            [2.216, 0.216, 0.046, 0.026, 0.024],
          ],
          local(0, -2.135, 0.628 * s),
          axes,
        )
        g.beam(
          p.steel,
          local(-1.16, -2.55, 0.57 * s),
          local(2.06, -2.55, 0.57 * s),
          0.071,
          0.091,
          0.016,
        )
      }
      // Solid end cheeks and three hard points behind the rotating pins.
      for (const s of sides) {
        const u = s < 0 ? -1.156 : 2.04
        g.loft(
          p.shield,
          [
            [-0.008, 0.391, 0.626, 0.061],
            [0.117, 0.374, 0.595, 0.114, 0.019],
            [0.416, 0.176, 0.441, 0.099, 0.156],
            [0.539, 0.043, 0.233, 0.038, 0.37],
          ],
          local(u, -2.157),
          [mul(X, s * end), Y, mul(Z, s * end)],
        )
      }
      for (const [u, y, r] of [
        [pin.x, pin.y, 0.118],
        [pin.x - pin.tie, pin.y - pin.lead, 0.036],
        [pin.trunnion, pin.y, 0.076],
      ]) {
        g.band(p.steel, local(u, y), -0.615, 0.615, r, 0, 0, 10, axle)
      }
      continue
    }
    const outer = local(0, -2.137, 0.706)
    const facing: Axes = [mul(Z, side), mul(X, side), Y]
    // Asymmetric service door, inset quarter-turn latches, inspection
    // stripe, copper bypass line and a protected release lever.
    g.loft(
      end > 0 ? p.zinc : p.grey,
      [
        [-1.098, 0.067, 0.024, 0.013, 0.037],
        [-0.916, 0.206, 0.03, 0.021],
        [0.579, 0.209, 0.029, 0.018],
        [1.707, 0.167, 0.019, 0.014, 0.025],
        [1.964, 0.068, 0.014, 0.01, 0.014],
      ],
      outer,
      axes,
    )
    g.loft(
      p.graphite,
      [
        [-0.757, 0.073, 0.011, 0.004],
        [-0.609, 0.132, 0.014, 0.009],
        [0.134, 0.122, 0.013, 0.009],
        [0.351, 0.042, 0.011, 0.005],
      ],
      add(outer, [0, 0.012, side * 0.032]),
      axes,
    )
    g.mark(end > 0 ? 6 : 7, local(-0.207, -2.13, 0.756), [side * 0.749, 0, 0], [0, 0.101, 0])
    g.box(p.vermilion, local(0.89, -2.117, 0.74), [0.111, 0.337, 0.023], 0.005)
    for (const u of [0.55, 1.602]) {
      const point = local(u, -2.141, 0.735)
      g.pipe(p.graphite, point, add(point, [0, 0, 0.018 * side]), 0.047, 9)
      g.pipe(p.polished, point, add(point, [0, 0, 0.023 * side]), 0.021, 6)
    }
    for (const u of [1.16, 1.297, 1.434]) {
      g.beam(p.carbon, local(u, -2.19, 0.739), local(u + 0.07, -2.015, 0.739), 0.043, 0.024)
    }
    trace(
      g,
      p.copper,
      (t) =>
        local(
          -1.11 + 3.076 * t,
          -2.411 + 0.043 * Math.cos(t * 5),
          0.619 + 0.119 * Math.sin(Math.PI * t) ** 0.234,
        ),
      0.019,
      20,
      6,
    )
    for (const u of [-1.059, 1.904]) {
      const fitting = local(u, -2.409 + 0.043 * Math.cos((u + 1.1) * 1.609), 0.673)
      g.band(p.tungsten, fitting, -0.046, 0.044, 0.056, 0, 0.006, 8, facing)
      g.band(p.bronze, fitting, 0.024, 0.058, 0.043, 0, 0, 6, facing)
    }
    for (const u of [pin.x - pin.tie, pin.trunnion]) {
      const cap = local(u, pin.y, 0.716),
        r = u < 0 ? 0.129 : 0.173
      g.band(p.carbon, cap, -0.049, 0.039, r, 0, 0.009, 16, facing)
      g.band(p.zinc, cap, 0.026, 0.068, 0.862 * r, 0.414 * r, 0.011, 14, facing)
      g.band(p.tungsten, cap, 0.039, 0.079, 0.547 * r, 0, 0.006, 12, facing)
      g.band(p.polished, cap, 0.074, 0.088, 0.383 * r, 0, 0, 6, facing)
      g.pipe(p.graphite, add(cap, [0, 0, 0.086 * side]), add(cap, [0, 0, 0.092 * side]), 0.029, 6)
    }
    for (const u of [-0.92, -0.317, 0.585, 1.611]) {
      g.box(
        p.steel,
        local(u, -2.411 + 0.043 * Math.cos((u + 1.139) * 1.604), 0.716),
        [0.061, 0.069, 0.066],
        0.007,
      )
    }
    for (const s of sides) {
      for (const u of [-0.902, 0.217, 1.751]) {
        g.band(p.tungsten, local(u, shutter.y, shutter.hinge * s), -0.183, 0.183, 0.031, 0, 0, 8)
      }
      g.loft(
        p.tungsten,
        [
          [-1.186, 0.116, 0.054, 0.029],
          [-0.878, 0.142, 0.056, 0.023],
          [-0.646, 0.059, 0.051, 0.02],
        ],
        local(0, -1.968, 0.534 * s),
        axes,
      )
      g.box(p.bronze, local(-1.224, -2.348, 0.383 * s), [0.15, 0.125, 0.119], 0.014)
    }
    g.loft(
      p.hazard,
      [
        [-0.145, 0.028, 0.019, 0.012],
        [0.145, 0.028, 0.019, 0.012],
      ],
      add(outer, [1.34 * end, -0.12, side * 0.044]),
      axes,
    )
  }
}

/** Four short expansion bells. The emitter starts inside the throat,
 * keeping the lip, cooling collar and visible outflow coaxial. */
export function motors(g: Shell, trim: boolean) {
  for (const origin of landingGeometry.motors) {
    const at: V = [...origin]
    if (!trim) {
      g.turn(
        p.shield,
        at,
        [
          [-1.555, 0.691],
          [-0.683, 0.839],
          [-0.482, 0.816],
          [-0.333, 0.706],
          [-0.28, 0.587],
          [-0.28, 0],
        ],
        24,
        down,
      )
      g.turn(
        p.tungsten,
        at,
        [
          [-0.331, 0.656],
          [-0.224, 0.592],
          [-0.053, 0.559],
          [0, 0.514],
          [0, 0.464],
          [-0.077, 0.423],
          [-0.209, 0.319],
          [-0.283, 0.288],
          [-0.283, 0.641],
        ],
        24,
        down,
      )
      g.turn(
        p.shadow,
        at,
        [
          [-0.21, 0.319],
          [-0.253, 0.249],
          [-0.265, 0],
        ],
        24,
        down,
      )
      g.band(p.nickel, at, -0.054, -0.012, 0.548, 0.469, 0.011, 24, down)
      continue
    }
    g.turn(
      p.steel,
      at,
      [
        [-0.394, 0.71],
        [-0.344, 0.738],
        [-0.314, 0.713],
        [-0.316, 0.634],
      ],
      24,
      down,
    )
    g.turn(
      p.copper,
      at,
      [
        [-0.247, 0.586],
        [-0.22, 0.615],
        [-0.187, 0.61],
        [-0.174, 0.559],
      ],
      24,
      down,
    )
    g.band(p.bronze, at, -0.246, -0.207, 0.317, 0.253, 0.006, 20, down)
    g.band(p.tungsten, at, -0.261, -0.243, 0.173, 0.069, 0.006, 20, down)
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12
      const point = (u: number, r: number) => add(at, [r * Math.cos(a), -u, r * Math.sin(a)])
      const outside = point(-0.419, 0.779),
        inside = point(-0.131, 0.564)
      g.pipe(i % 3 === 0 ? p.copper : p.steel, outside, inside, 0.043, 6, 0.029)
      g.pipe(p.graphite, point(-0.192, 0.623), point(-0.124, 0.587), 0.049, 6)
      g.pipe(p.nickel, point(-0.147, 0.6), point(-0.122, 0.584), 0.052, 6)
      const join = point(-0.095, 0.539)
      g.pipe(i % 3 === 0 ? p.zinc : p.tungsten, join, point(-0.038, 0.545), 0.022, 5)
    }
  }
}

export type Flood = { lens: V; axis: V; radius: number }
export const floods: Flood[] = sides.flatMap((s) => [
  { lens: [9.131, -1.715, s * 2.322] as V, axis: unit([0.88, -0.442, 0.136 * s]), radius: 0.198 },
  { lens: [8.824, -2.254, s * 2.407] as V, axis: unit([0.482, -0.796, 0.37 * s]), radius: 0.119 },
])

export function lamps(g: Shell, trim: boolean) {
  for (const { lens, axis, radius: r } of floods) {
    const orient = along([0, 0, 0], axis)
    if (!trim) {
      g.turn(
        p.graphite,
        lens,
        [
          [-0.841, r * 0.88],
          [-0.404, r * 1.27],
          [-0.163, r * 1.39],
          [-0.027, r * 1.298],
          [0.009, r * 1.151],
          [0.009, r],
          [-0.099, r * 0.88],
          [-0.099, 0],
        ],
        16,
        orient,
      )
      g.band(p.nickel, lens, -0.031, 0.007, r * 1.213, r * 0.956, 0.007, 20, orient)
      g.turn(
        p.solar,
        lens,
        [
          [-0.031, r],
          [0, r * 0.68],
          [0.018, 0],
        ],
        20,
        orient,
      )
      continue
    }
    g.band(p.bronze, lens, -0.186, -0.154, r * 1.421, r * 1.339, 0.005, 16, orient)
    const ring = add(lens, mul(axis, -0.302))
    g.band(p.tungsten, ring, -0.052, 0.042, r * 1.457, 0, 0.016, 16, orient)
    g.band(p.nickel, ring, -0.018, 0.006, r * 1.497, r * 1.414, 0.004, 16, orient)
    if (r > 0.15) {
      const s = Math.sign(lens[2])
      const anchor: V = [8.454, -1.793, s * 2.61]
      const ear = add(ring, [0, 0, s * 0.261])
      g.beam(p.graphite, anchor, ear, 0.158, 0.116, 0.019)
      g.pipe(p.steel, ear, add(ear, [0, 0, s * 0.069]), 0.082, 12)
      g.pipe(p.tungsten, ear, add(ear, [0, 0, s * 0.083]), 0.056, 8)
      trace(
        g,
        p.copper,
        (t) =>
          add(add(mul(anchor, 1 - t), mul(ear, t)), [0, -0.21 * Math.sin(t * Math.PI), s * 0.042 * t]),
        0.018,
        9,
      )
    }
    for (let i = 0; i < 8; i++) {
      const angle = (tau * i) / 8
      const direction = add(mul(orient[1], Math.cos(angle)), mul(orient[2], Math.sin(angle)))
      const at = add(lens, mul(direction, r * 1.12))
      g.pipe(p.tungsten, at, add(at, mul(axis, 0.014)), r * 0.074, 6)
      g.pipe(
        p.steel,
        add(at, mul(axis, -0.349)),
        add(add(at, mul(axis, -0.163)), mul(direction, r * 0.288)),
        0.018,
        5,
      )
    }
    // Capture rings on the front element and a shallow shielding brow.
    g.turn(
      p.polished,
      lens,
      [
        [-0.023, r * 0.909],
        [-0.016, r * 0.87],
      ],
      20,
      orient,
    )
    g.turn(
      p.tungsten,
      lens,
      [
        [-0.124, r * 1.315],
        [-0.062, r * 1.465],
        [0.069, r * 1.321],
        [0.067, r * 1.242],
        [-0.108, r * 1.239],
      ],
      10,
      orient,
      -1.112,
      1.112,
    )
  }
}
