import type { Shell, V } from '../vessel/geometry'
import { Y, Z, along, unit, tau } from '../vessel/geometry'
import { formedTube, lens, metal, milled, press } from '../port/metalwork'
import { label, legend } from '../port/legends'
import type { Works } from '../port/kit'
import {
  both,
  front,
  vertical,
  joint,
  frame,
  dark,
  trim,
  steel,
  zinc,
  white,
  gold,
  lamp,
  amber,
  blue,
  face,
  cover,
  ink,
  serial,
  stud,
  type Paint,
} from './shop'

function controls(g: Shell) {
  // Two sprung seats. The steering wheel is canted on the same column
  // axis as the instruments behind it.
  for (const s of both) {
    const z = s * 0.581
    g.pipe(trim, [2.273, 1.421, z], [2.273, 1.733, z], 0.142, 10)
    milled(g, dark, [2.273, 1.707, z], 0.69, 0.137, 0.631, 0.063, 0.041, 2)
    g.loft(
      frame,
      [
        [-0.309, 0.372, 0.079, 0.027],
        [-0.233, 0.442, 0.106, 0.061],
        [0.231, 0.442, 0.106, 0.061],
        [0.309, 0.372, 0.079, 0.027],
      ],
      [2.01, 2.08, z],
      [Z, Y, [-1, 0, 0]],
    )
    g.pipe(zinc, [2.025, 2.42, z], [2.025, 2.633, z], 0.024)
    cover(g, dark, [2.021, 2.568, z], 0.182, 0.189, 0.362, 0.069)
    // Restraint webbing runs out of the B pillar to the lower buckle.
    g.beam(gold, [2.078, 2.436, z + 0.279 * s], [2.106, 1.804, z - 0.239 * s], 0.064, 0.018)
  }
  g.box(dark, [3.354, 1.716, 0], [0.619, 0.252, 2.119], 0.074)
  face(g, -1, () => {
    cover(g, frame, [0.49, 1.874, -3.152], 0.673, 0.271, 0.171, 0.053)
    legend(g, label.regulator, [0.49, 1.879, -3.065], 0.516, 0.136, 0.56)
    for (let i = 0; i < 4; i++)
      cover(g, i === 0 ? blue : trim, [-0.291 - i * 0.1, 1.735, -3.041], 0.068, 0.064, 0.018, 0.017)
  })
  const hub: V = [2.874, 1.911, 0.582],
    tip: V = [3.284, 1.647, 0.582]
  const axes = along(tip, hub)
  g.pipe(trim, tip, hub, 0.049, 12)
  const profile: [number, number][] = []
  for (let i = 0; i <= 8; i++)
    profile.push([0.014 * Math.sin((tau * i) / 8), 0.193 + 0.014 * Math.cos((tau * i) / 8)])
  g.turn(joint, hub, profile, 28, axes)
  g.turn(
    dark,
    hub,
    [
      [-0.062, 0.061],
      [0.015, 0.069],
      [0.022, 0],
    ],
    12,
    axes,
  )
  g.pipe(dark, [hub[0], hub[1], hub[2] - 0.192], [hub[0], hub[1], hub[2] + 0.192], 0.019)
}

// A pressed wraparound canopy. The rear jamb is vertical, while the front
// and intermediate jambs follow the rake of the screen. Transform the
// inverse-transpose of the local slope for the glass and reveal normals.
function windows(g: Shell, p: Paint, glass: boolean, fine: boolean) {
  const start = g.pos.length
  const pane = (x: number, w: number, d: number) => {
    const y = 2.143,
      h = 1.215
    if (glass) {
      lens(g, [x, y, d + 0.019], w - 0.238, h - 0.246, 0.143, 5)
      return
    }
    press(
      g,
      p.body,
      [x, y, d],
      [
        [-0.085, w, h, 0.083],
        [0.018, w, h, 0.083],
        [0.033, w - 0.041, h - 0.041, 0.093],
        [0.034, w - 0.174, h - 0.169, 0.185],
        [0.026, w - 0.215, h - 0.214, 0.173, joint],
        [0.021, w - 0.251, h - 0.25, 0.137, trim],
        [0.003, w - 0.266, h - 0.265, 0.137, joint],
        [-0.085, w - 0.266, h - 0.265, 0.137, dark],
        [-0.085, w, h, 0.083, dark],
      ],
      4,
    )
  }
  if (!fine) {
    g.loft(
      metal.glass(),
      [
        [1.48, 1.114, 1.145, 0.124],
        [2.77, 1.114, 1.145, 0.124],
      ],
      [2.654, 0, 0],
      vertical,
    )
  }
  for (const s of both) {
    face(g, s === 1 ? 0 : 2, () => {
      const x = 2.677 * s
      if (fine) pane(2.657 * s, 2.334, 1.119)
      if (glass) return
      if (!fine) {
        g.box(p.body, [3.717 * s, 2.155, 1.08], [0.13, 1.26, 0.128])
        ink(g, dark, x, 1.327, 1.222, 1.997, 0.218)
        for (const j of both) ink(g, white, x + s * (0.53 + 0.158 * j), 1.327, 1.235, 0.093, 0.144)
        g.box(frame, [3.707 * s, 2.092, 1.338], [0.138, 0.473, 0.224])
        g.box(dark, [3.707 * s, 2.092, 1.241], [0.046, 0.061, 0.327])
        for (const h of [0.418, 0.757]) g.box(trim, [1.727 * s, h, 1.006], [0.468, 0.087, 0.462])
      }
      g.box(frame, [1.763 * s, 2.13, 1.118], [0.055, 1.009, 0.066])
      if (!fine) return
      g.box(joint, [2.981 * s, 2.15, 1.122], [0.052, 0.998, 0.045])
      g.box(trim, [2.981 * s, 2.15, 1.149], [0.026, 0.944, 0.012])
      formedTube(
        g,
        zinc,
        [
          [1.636 * s, 1.629, 1.128],
          [1.636 * s, 1.629, 1.235],
          [1.636 * s, 2.582, 1.235],
          [1.636 * s, 2.582, 1.117],
        ],
        0.022,
        0.051,
        8,
      )
      for (const y of [1.628, 2.578]) {
        cover(g, frame, [3.451 * s, y, 1.152], 0.149, 0.082, 0.052, 0.019)
        stud(g, [3.464 * s, y, 1.182])
      }
    })
  }
  if (fine)
    face(g, 1, () => {
      pane(0, 2.307, 3.78)
      if (glass) return
      // Parked two-arm wipers sit outside the glass and off the centre seal.
      for (const s of both) {
        const a = 0.46 * s
        g.pipe(trim, [a, 1.627, 3.801], [a, 1.627, 3.891], 0.051)
        g.beam(frame, [a, 1.627, 3.883], [a + 0.091, 1.872, 3.863], 0.034)
        g.beam(joint, [a - 0.367, 1.822, 3.836], [a + 0.411, 1.91, 3.836], 0.037, 0.048)
        g.beam(trim, [a - 0.189, 1.841, 3.862], [a + 0.316, 1.9, 3.862], 0.014)
      }
    })
  for (let i = start; i < g.pos.length; i += 3) {
    const x = g.pos[i] - 1.49,
      k = 1 - 0.12 * (g.pos[i + 1] - 1.52)
    g.pos[i] = 1.49 + x * k
    const nx = g.norm[i] / k
    const [a, b, c] = unit([nx, g.norm[i + 1] + 0.12 * x * nx, g.norm[i + 2]])
    g.norm[i] = a
    g.norm[i + 1] = b
    g.norm[i + 2] = c
  }
}

export function canopy(w: Works, p: Paint) {
  windows(w.g, p, true, true)
}

function millPin(g: Shell, x: number, y: number) {
  milled(g, zinc, [x, y, 4.145], 0.167, 0.056, 0.229, 0.024, 0.012, 3)
}

export function cab(w: Works, p: Paint, fine: boolean) {
  const g = w.g
  // The driver sits over the front axle. Access is by recessed steps
  // behind the tyre, through a sliding door on either side.
  g.loft(
    p.body,
    [
      [1.049, 1.156, 1.244, 0.149],
      [1.272, 1.209, 1.277, 0.144],
      [1.587, 1.162, 1.212, 0.155],
    ],
    [2.684, 0, 0],
    vertical,
  )
  g.loft(
    frame,
    [
      [0.399, 1.074, 0.229, 0.087],
      [0.967, 1.152, 0.269, 0.099],
      [1.241, 1.154, 0.269, 0.122],
    ],
    [3.662, 0, 0],
    vertical,
  )

  g.loft(
    p.body,
    [
      [2.669, 1.186, 1.123, 0.162],
      [2.82, 1.207, 1.125, 0.172],
      [2.936, 1.097, 1.007, 0.162],
    ],
    [2.451, 0, 0],
    vertical,
  )
  g.box(frame, [1.528, 2.137, 0], [0.101, 1.157, 2.194])
  windows(g, p, false, fine)
  if (fine) {
    controls(g)
    g.loft(
      trim,
      [
        [2.93, 0.584, 0.599, 0.088],
        [3.058, 0.528, 0.478, 0.131],
      ],
      [2.327, 0, 0],
      vertical,
    )
    for (let i = -4; i <= 4; i++) g.box(dark, [2.282 + i * 0.09, 3.061, 0], [0.062, 0.018, 0.832])
    g.turn(
      dark,
      [1.725, 2.899, 0.73],
      [
        [0, 0.086],
        [0.175, 0.063],
        [0.18, 0.023],
        [0.53, 0.009],
        [0.54, 0],
      ],
      10,
      vertical,
    )
    g.box(dark, [2.468, 2.701, 0], [1.64, 0.068, 1.711], 0.028)
    g.box(lamp, [2.346, 2.654, 0], [0.409, 0.026, 0.177], 0.011)
  }
  for (const s of both)
    face(g, s === 1 ? 0 : 2, () => {
      const x = 2.677 * s
      if (fine) {
        cover(g, dark, [x, 1.329, 1.186], 2.102, 0.436, 0.084, 0.064)
        cover(g, p.body, [x, 1.329, 1.231], 2.062, 0.403, 0.066, 0.058)
        cover(g, frame, [x, 1.352, 1.265], 1.977, 0.24, 0.018, 0.028)
        serial(g, white, 'F12', [x + s * 0.543, 1.352, 1.279], 0.169)
        legend(g, label.identity, [x - s * 0.307, 1.351, 1.279], 0.716, 0.169, 0.073)
        cover(g, joint, [x - 0.837 * s, 1.359, 1.277], 0.223, 0.107, 0.031, 0.042)
        g.box(zinc, [x - 0.837 * s, 1.371, 1.296], [0.164, 0.024, 0.021], 0.008)
        for (const h of [0.376, 0.643, 0.922]) {
          g.box(frame, [1.749 * s, h, 1.013], [0.51, 0.074, 0.427], 0.026)
          g.box(gold, [1.749 * s, h + 0.028, 1.224], [0.493, 0.036, 0.036], 0.009)
          for (let j = -3; j <= 3; j++)
            g.box(trim, [(1.749 + 0.067 * j) * s, h + 0.043, 1.071], [0.024, 0.014, 0.233])
        }
        for (const j of both)
          g.box(trim, [(1.749 + j * 0.223) * s, 0.724, 0.884], [0.036, 0.869, 0.077])
        // Guarded rear-view mirror with articulated stalks.
        for (const y of [1.861, 2.254])
          formedTube(
            g,
            trim,
            [
              [3.564 * s, y, 1.087],
              [3.737 * s, y, 1.313],
              [3.737 * s, y, 1.434],
            ],
            0.021,
            0.053,
            8,
          )
        cover(g, frame, [3.737 * s, 2.055, 1.439], 0.11, 0.48, 0.251, 0.052)
        g.box(metal.glass(), [3.677 * s, 2.061, 1.437], [0.019, 0.394, 0.193], 0.008)
        ink(g, zinc, 2.444 * s, 2.831, 1.194, 1.362, 0.027)
      }
      g.box(lamp, [x + 0.379 * s, 2.754, 1.204], [0.418, 0.053, 0.026])
      g.box(frame, [x + 0.198 * s, 2.936, 0.889], [0.488, 0.091, 0.204])
      g.box(amber, [x + 0.198 * s, 3.019, 0.889], [0.427, 0.099, 0.162], fine ? 0.041 : 0)
    })
  face(g, 1, () => {
    if (fine) {
      // A continuous alloy beam carries replaceable rubber corners. The
      // clevis plates straddle each shackle and its captive vertical pin.
      milled(g, trim, [0, 0.489, 3.806], 2.404, 0.337, 0.435, 0.097, 0.046, 6)
      cover(g, frame, [0, 0.49, 4.018], 1.579, 0.294, 0.072, 0.064, 4)
      cover(g, joint, [0, 0.479, 4.052], 0.614, 0.188, 0.046, 0.059, 4)
      legend(g, label.identity, [0, 0.483, 4.076], 0.463, 0.118)
      for (const s of both) {
        milled(g, dark, [s * 0.978, 0.503, 3.875], 0.528, 0.377, 0.446, 0.117, 0.046, 5)
        milled(g, zinc, [s * 0.964, 0.544, 4.065], 0.453, 0.214, 0.12, 0.061, 0.021, 4)
        cover(g, joint, [s * 0.969, 0.543, 4.113], 0.385, 0.153, 0.054, 0.051, 4)
        cover(g, amber, [s * 0.974, 0.542, 4.143], 0.312, 0.079, 0.024, 0.034, 3)
        for (let k = 0; k < 3; k++)
          g.box(frame, [s * 1.233, 0.477, 3.747 + 0.098 * k], [0.036, 0.198, 0.051], 0.014)
        for (const t of both) {
          const x = s * 0.519 + t * 0.143
          stud(g, [x, 0.49, 4.057], 0.027)
          millPin(g, s * 0.519, 0.489 + t * 0.077)
        }
        g.turn(
          gold,
          [s * 0.519, 0.489, 4.194],
          [
            [-0.136, 0],
            [-0.136, 0.032],
            [0.08, 0.032],
            [0.1, 0.047],
            [0.129, 0.047],
            [0.129, 0],
          ],
          14,
          vertical,
        )
        for (const y of [0.397, 0.433]) g.box(trim, [s * 0.978, y, 4.098], [0.267, 0.018, 0.019], 0.006)
      }
      cover(g, joint, [0, 0.946, 3.924], 1.448, 0.499, 0.061, 0.091)
      for (let j = -3; j <= 3; j++) {
        g.box(trim, [0, 0.946 + j * 0.064, 3.974], [1.28, 0.026, 0.056], 0.01)
        for (const s of both) g.box(frame, [0.381 * s, 0.946 + j * 0.064, 3.969], [0.032, 0.069, 0.076])
      }
      cover(g, dark, [0, 1.381, 3.948], 1.48, 0.226, 0.049, 0.051)
      for (const s of both) {
        cover(g, lamp, [0.409 * s, 1.381, 3.976], 0.591, 0.081, 0.031, 0.036)
        cover(g, joint, [0.906 * s, 0.955, 3.935], 0.315, 0.45, 0.073, 0.087)
        for (const j of both) {
          const p: V = [0.906 * s, 0.955 + j * 0.096, 3.963]
          g.band(steel, p, 0, 0.052, 0.09, 0.068, 0.008, 18, front)
          g.turn(
            lamp,
            p,
            [
              [0.011, 0.073],
              [0.037, 0.066],
              [0.048, 0],
            ],
            16,
            front,
          )
        }
      }
    }
    if (!fine) g.box(trim, [0, 0.489, 3.807], [2.403, 0.337, 0.436])
    for (const s of both) {
      if (!fine) {
        g.box(dark, [s * 0.978, 0.503, 3.875], [0.528, 0.377, 0.446])
        g.box(amber, [0.987 * s, 0.521, 4.098], [0.229, 0.079, 0.033])
        g.box(lamp, [0.871 * s, 0.961, 3.946], [0.319, 0.144, 0.039])
        ink(g, dark, 0.37 * s, 1.377, 3.967, 0.737, 0.241)
        ink(g, lamp, 0.409 * s, 1.381, 3.981, 0.591, 0.081)
        ink(g, joint, 0.302 * s, 0.912, 3.943, 0.602, 0.417)
      }
    }
  })
  for (const s of both) w.lamp([4.013, 1.386, 0.402 * s], 0xffebcd, 0.478)
  w.lamp([4.198, 1.165, 0], 0xffecd1, 2.176, -1.71)
  w.lamp([2.893, 3.084, 0.889], 0xff9147, 0.46, 1)
}
