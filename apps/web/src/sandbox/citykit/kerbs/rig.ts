import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { formedTube, metal } from '../../port/metalwork'
import { X, Y, Z, along, type Axes, type Coating, type V } from '../../vessel/geometry'
import { stamp } from '../mobility/waybill.ts'
import { die, rect, rivet, side } from '../mobility/machining.ts'
import { yard } from '../mobility/coachwork.ts'
import { bleed, fretting } from '../mobility/yardwear.ts'
import { optics } from './optics.ts'

const upper: Axes = [Y, Z, X]
const bolt = metal.turned(0x878f91)
const brace = metal.carbon(0x30393e)
const sheath = metal.elastic(0x181e21)
const sides = [-1, 1]
const mastic = metal.grit(0x494945)
const colours = { alpine: 0x44736f, badlands: 0xa94c24, ice: 0xc37c31 }

function anchor(w: Works, stripe: Coating, close: boolean) {
  const g = w.g
  if (close) {
    // Rubber shim, raised casting with a rolled shoulder and four hold-downs.
    die(w, sheath, [0, 0.059, 0], upper, rect(0.708, 0.714), 0.069, 0.086, 2)
    die(w, mastic, [0, 0.218, 0], upper, rect(0.684, 0.69), 0.173, 0.073, 3)
    for (const s of sides)
      for (const k of sides) {
        const p: V = [s * 0.239, 0.218, k * 0.237]
        g.turn(
          brace,
          p,
          [
            [-0.01, 0.044],
            [0.009, 0.049],
            [0.016, 0.043],
            [0.016, 0],
          ],
          10,
          upper,
        )
        g.turn(
          bolt,
          p,
          [
            [0.008, 0.032],
            [0.044, 0.032],
            [0.049, 0.024],
            [0.049, 0],
          ],
          6,
          upper,
          0,
          Math.PI * 2,
          true,
        )
      }
    g.turn(
      stripe,
      [0, 0, 0],
      [
        [0.19, 0.251],
        [0.266, 0.251],
        [0.294, 0.23],
        [0.373, 0.213],
        [0.68, 0.199],
        [0.743, 0.176],
        [0.743, 0.14],
      ],
      20,
      upper,
    )
    g.turn(
      sheath,
      [0, 0, 0],
      [
        [0.684, 0.177],
        [0.719, 0.198],
        [0.751, 0.19],
        [0.764, 0.14],
      ],
      18,
      upper,
    )
    g.turn(
      bolt,
      [0, 0, 0],
      [
        [0.34, 0.214],
        [0.355, 0.222],
        [0.381, 0.221],
        [0.398, 0.205],
      ],
      18,
      upper,
    )
  } else {
    g.loft(
      mastic,
      [
        [-0.01, 0.355, 0.357, 0.081],
        [0.219, 0.327, 0.328, 0.068],
      ],
      [0, 0, 0],
      upper,
    )
    g.turn(
      stripe,
      [0, 0, 0],
      [
        [0.184, 0.247],
        [0.713, 0.196],
        [0.746, 0.144],
      ],
      9,
      upper,
    )
  }
}

function request(w: Works, theme: PortTheme, stripe: Coating, close: boolean) {
  const g = w.g
  const front = side(-1)
  if (!close) {
    g.loft(
      stripe,
      [
        [-0.254, 0.19, 0.128, 0.034],
        [-0.03, 0.202, 0.137, 0.043],
      ],
      [0, 1.11, 0],
    )
    return
  }
  die(w, brace, [-0.233, 1.11, 0], front, rect(0.279, 0.424), 0.22, 0.056, 3)
  die(w, stripe, [-0.254, 1.11, 0], front, rect(0.239, 0.373), 0.036, 0.028, 2)
  const seat: V = [-0.254, 1.07, 0]
  g.turn(
    sheath,
    seat,
    [
      [-0.01, 0.084],
      [0.015, 0.09],
      [0.028, 0.077],
      [0.028, 0.063],
      [0.018, 0.048],
    ],
    22,
    front,
  )
  g.turn(
    bolt,
    seat,
    [
      [-0.006, 0.059],
      [0.023, 0.063],
      [0.034, 0.051],
      [0.034, 0],
    ],
    20,
    front,
  )
  g.turn(
    metal.optic(0xffb659),
    seat,
    [
      [0.027, 0.075],
      [0.03, 0.074],
      [0.03, 0.07],
      [0.027, 0.069],
    ],
    20,
    front,
  )
  for (const d of sides) rivet(w, [-0.254, 1.259, d * 0.082], front, 0.011)
  const a = yard(w, theme, true)
  stamp(a, [-0.254, 1.205, 0], front, 'PUSH', 0.034)
  bleed(a, [-0.254, 1.249, -0.083], front, 0.07, 0.023, 1)
  fretting(a, [-0.254, 0.961, 0], front, 0.18, 0.023, 6, 3)
}

// Compression legs are clear of the wiring channel at the back of the casting.
// The upper end of the sloping plate lands on the straight part of the boom.
function snowShield(w: Works, stripe: Coating, close: boolean) {
  const g = w.g
  g.loft(
    brace,
    [
      [-2.423, 0.06, 0.115, 0.031, 6.023],
      [-0.071, 0.532, 0.121, 0.048, 5.55],
    ],
    [0, 0, 0],
    [Z, Y, X],
  )
  g.loft(
    stripe,
    [
      [-0.51, 0.017, 0.761, 0.009, 5.923],
      [0.244, 0.033, 0.795, 0.019, 5.809],
    ],
    [0, 0, -4.47],
  )
  if (!close) return
  // Folded heat-return baffle below the tension line. A raised edge on
  // the snow side protects the seam where melt comes off the sunshade.
  g.beam(stripe, [0, 5.035, -0.079], [0, 5.95, -2.418], 0.099, 0.269, 0.018)
  g.beam(sheath, [0, 5.968, -0.271], [0, 5.968, -2.103], 0.102, 0.264, 0.016)
  for (const d of sides) {
    for (const z of [-0.344, -0.618, -0.892, -1.166, -1.44]) {
      const base = 5.05 - 0.393 * (z + 0.085)
      const h = 5.92 - base
      g.loft(
        metal.satin(0x697883),
        [
          [base, 0.048, 0.023, 0.016, z],
          [5.96, 0.048, 0.023, 0.016, z - h * 0.29],
        ],
        [d * 0.121, 0, 0],
        upper,
      )
    }
    g.beam(
      metal.turned(0x879397),
      [-0.49, 5.923, -4.47 + d * 0.74],
      [0.216, 5.82, -4.47 + d * 0.74],
      0.066,
      0.032,
      0.01,
    )
  }
  g.turn(
    metal.satin(0x869292),
    [0, 6.07, 0],
    [
      [-3.863, 0.097],
      [-3.821, 0.154],
      [-2.52, 0.154],
      [-2.493, 0.092],
    ],
    16,
    [Z, X, Y],
  )
  for (const z of [-3.683, -2.674])
    g.pipe(brace, [0, 6.07, z - 0.047], [0, 6.07, z + 0.047], 0.163, 16)
}

function truss(w: Works, stripe: Coating, close: boolean) {
  const g = w.g
  const points: V[] = [
    [0, 5.072, -0.037],
    [0, 6.057, -3.346],
  ]
  g.beam(stripe, points[0], points[1], 0.093, 0.168, close ? 0.017 : 0)
  // Open lattice stays clear of blowing fines. Every brace joins the
  // lower chord, even where the top tube turns through its return.
  for (let i = 0; i < 4; i++) {
    const z = 0.499 + 0.694 * i
    g.beam(
      brace,
      [0, 5.071 + (z - 0.037) * 0.298, -z],
      [0, 6.049, -z - 0.518],
      0.092,
      0.078,
      close ? 0.012 : 0,
    )
    if (close && i < 3)
      g.beam(
        brace,
        [0, 6.061, -z - 0.518],
        [0, 5.071 + (z + 0.657) * 0.298, -z - 0.694],
        0.056,
        0.061,
        0.011,
      )
  }
  g.pipe(bolt, [0, 6.07, -3.387], [0, 6.353, -3.387], 0.032, close ? 10 : 6)
  g.loft(
    stripe,
    [
      [-0.221, 0.062, 0.086, 0.014],
      [0.209, 0.048, 0.064, 0.017],
    ],
    [0, 6.31, -3.387],
  )
  if (!close) return
  die(w, sheath, [-0.236, 6.31, -3.387], side(-1), rect(0.132, 0.092), 0.03, 0.024, 2)
  g.turn(
    metal.glass(0x192b35),
    [0, 6.31, -3.387],
    [
      [-0.251, 0],
      [-0.246, 0.028],
      [-0.23, 0.038],
    ],
    16,
  )
  g.turn(
    brace,
    [0, 6.31, -3.387],
    [
      [-0.229, 0.03],
      [-0.281, 0.041],
      [-0.281, 0.046],
      [-0.225, 0.052],
    ],
    12,
    [X, Y, Z],
    -1.9,
    1.9,
  )
}

// A fork with a pair of adjustable rods is used on the rain coast.
// They straddle the main tube and terminate inside the ferrules.
function stay(w: Works, stripe: Coating, close: boolean) {
  const g = w.g
  for (const d of sides) {
    const a: V = [d * 0.089, 4.952, -0.026],
      b: V = [d * 0.089, 6.048, -2.388]
    g.pipe(brace, a, b, 0.043, close ? 12 : 7)
    if (close) {
      const axis = along(a, b)
      g.turn(
        stripe,
        a,
        [
          [0.067, 0.036],
          [0.097, 0.072],
          [0.283, 0.072],
          [0.316, 0.053],
          [0.369, 0.04],
        ],
        12,
        axis,
      )
      g.turn(
        bolt,
        a,
        [
          [1.755, 0.03],
          [1.778, 0.055],
          [2.082, 0.055],
          [2.12, 0.036],
        ],
        10,
        axis,
      )
    }
  }
  if (close) {
    g.pipe(brace, [0, 4.855, 0], [0, 5.031, 0], 0.147, 16)
    g.pipe(brace, [0, 6.07, -2.465], [0, 6.07, -2.282], 0.141, 16)
  }
}

function harness(w: Works, theme: PortTheme) {
  const g = w.g
  // The cable returns to the protruding gland on the back plate with a
  // strain-relieving bend, behind the heat fins and below the deflector.
  const lead = metal.cord(0x192127)
  formedTube(
    g,
    lead,
    [
      [0.081, 4.382, 0.066],
      [0.098, 6.148, 0.051],
      [0.13, 6.148, -3.8],
    ],
    0.019,
    theme === 'ice' ? 0.394 : theme === 'badlands' ? 0.613 : 0.879,
    9,
  )
  g.pipe(sheath, [0.13, 6.148, -3.728], [0.13, 6.148, -3.874], 0.028, 10)
  formedTube(
    g,
    lead,
    [
      [0.13, 6.148, -3.81],
      [0.134, 6.148, -4.47],
      [0.282, 6.148, -4.47],
      [0.282, 5.578, -4.47],
      [0.239, 5.578, -4.47],
    ],
    0.019,
    0.034,
    9,
  )
  for (const z of [-0.881, -1.933, -3.052]) {
    if (theme !== 'ice' || z !== -3.052)
      g.pipe(brace, [0, 6.07, z - 0.064], [0, 6.07, z + 0.064], 0.143, 16)
    g.box(brace, [0.114, 6.148, z], [0.094, 0.096, 0.072], 0.016)
  }
  for (const y of [0.774, 2.107, 2.341, 4.497]) {
    const r = y < 1 ? 0.187 : y < 3 ? 0.16 : 0.131
    g.turn(
      brace,
      [0, y, 0],
      [
        [-0.047, r - 0.031],
        [-0.034, r],
        [0.034, r],
        [0.048, r - 0.031],
      ],
      16,
      upper,
    )
  }
}

export function armature(w: Works, theme: PortTheme, close: boolean) {
  const g = w.g
  const ice = theme === 'ice',
    dust = theme === 'badlands'
  const stripe = metal.enamel(colours[theme])
  const stem = metal.satin(ice ? 0x939d9f : dust ? 0x715d52 : 0x69726d)
  anchor(w, stripe, close)
  // Swaged joints carry a 45 degree knee, with the flexible electrical
  // lead behind it. All three frames share the same optical datum.
  const leg = ice ? .316 : dust ? .452 : .586
  const spring = 6.07 - leg
  const a: V = [0, spring + .033, -.033]
  const b: V = [0, 6.037, -leg + .033]
  if (close) {
    g.pipe(stem, [0, .18, 0], [0, 4.59, 0], .162, 18, .109)
    g.pipe(stem, [0, 4.521, 0], [0, spring - .036, 0], .106, 18)
    g.pipe(stem, a, b, .102, 18)
    g.pipe(stem, [0, 6.07, -leg - .036], [0, 6.07, -5.104], .106, 18)
    g.pipe(brace, [0, 6.07, -5.193], [0, 6.07, -5.048], .123, 18)
  } else {
    // Omit the buried end caps and share the spun shoulder where the
    // two vertical tubes meet. Retain the sealed optical end casting.
    g.turn(stem, [0, 0, 0], [[.18, .162], [4.59, .109], [spring - .036, .106]], 6, upper)
    g.turn(stem, a, [[0, .102], [(leg - .066) * Math.SQRT2, .102]], 6, along(a, b))
    g.turn(stem, [0, 6.07, 0], [
      [-5.193, 0], [-5.193, .123], [-5.048, .123], [-5.048, .106], [-leg - .036, .106],
    ], 6, [Z, X, Y])
  }
  for (const [y, z] of [[spring, 0], [6.07, -leg]]) {
    g.box(brace, [0, y, z], [.254, .264, .268], close ? .041 : 0)
    if (close) {
      g.pipe(stripe, [-.137, y, z], [.137, y, z], .083, 12)
      g.pipe(bolt, [-.146, y, z], [.146, y, z], .049, 6)
    }
  }
  for (const z of [-4.96, -3.98]) {
    g.box(brace, [0, 5.914, z], [0.142, 0.362, 0.083], close ? 0.015 : 0)
    if (close) g.pipe(bolt, [0, 6.07, z - 0.064], [0, 6.07, z + 0.064], 0.136, 18)
  }
  if (ice) snowShield(w, stripe, close)
  else if (dust) truss(w, stripe, close)
  else stay(w, stripe, close)
  optics(w, close, stripe, dust ? 0.519 : ice ? 0.372 : 0.443)
  request(w, theme, stripe, close)
  if (close) harness(w, theme)
}
