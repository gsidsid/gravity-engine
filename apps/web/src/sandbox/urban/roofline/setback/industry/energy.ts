import { formedTube, metal, press } from '../../../../port/metalwork'
import type { V } from '../../../../vessel/geometry'
import {
  bark,
  bronze,
  milk,
  seal,
  signs,
  X,
  Y,
  Z,
  zinc,
  type District,
} from '../../../commons/district'
import { controls, graphite, lacquer, lamp, section, type Station } from './fabric'
import { skid } from './shipment'

const firebrick = metal.grit(0xb6754b)
const ember = metal.optic(0xff7c3c)
const earthenware = metal.grit(0xa57552)
const gunmetal = metal.satin(0x516269)
const blued = metal.turned(0x333f43)

// An impeller in a rolled ring. The blades twist back into the panel.
// The ring's rear stop and the central boss are both proud of the grille.
function impeller(d: District, x: number, y: number) {
  const { t } = d
  t.turn(
    gunmetal,
    [x, y, 0.302],
    [
      [0, 0.408],
      [0.133, 0.408],
      [0.156, 0.391],
      [0.156, 0.341],
      [0.104, 0.332],
      [0.005, 0.332],
    ],
    15,
    [Z, X, Y],
  )
  for (let j = 0; j < 9; j++) {
    const a = (2 * Math.PI * j) / 9
    const p = (r: number, q: number, z: number): V => [
      x + r * Math.cos(a + q),
      y + r * Math.sin(a + q),
      z,
    ]
    const tip = p(0.331, 0.714, 0.338)
    const heel = p(0.051, 0.121, 0.394)
    t.face([heel, tip, p(0.321, 0.228, 0.405)], zinc, Z)
    t.face([heel, tip, p(0.053, 0.673, 0.345)], gunmetal, Z)
  }
  t.pipe(blued, [x, y, 0.309], [x, y, 0.418], 0.083, 10, 0.069)
  for (const k of signs)
    t.beam(gunmetal, [x + k * 0.267, y - 0.244, 0.451], [x - k * 0.267, y + 0.244, 0.451], 0.026, 0.031)
}

// Recirculating refractory furnace. The flue and firing chamber share
// a shouldered mantle. A rail-borne cart returns the cooled setter stack.
export function kiln({ d, u, front }: Station) {
  const { t, fine, box } = d
  const x = 2.182 - u,
    hood = 3.824 - u
  const cart = Math.min(4.68, front - 0.816)
  if (!d.mid) {
    section(d, firebrick, x, 3.947, [
      [-0.926, 0],
      [0.508, 0],
      [0.508, 2.1],
      [0.133, 2.833],
      [-0.926, 2.833],
    ])
    box(d.iron, x - 0.871, 3.237, -0.457, 0.718, 1.058, 0.707)
    return
  }
  section(d, d.ice ? milk : firebrick, x, 3.894, [
    [-0.926, 0.126],
    [0.52, 0.126],
    [0.52, 2.09],
    [0.088, 2.847],
    [-0.781, 2.847],
    [-0.926, 2.47],
  ])
  box(d.iron, x, 0.116, -0.209, 4.12, 0.232, 1.492)
  const stack: V = [x - 0.939, 2.793, -0.459]
  if (!fine) {
    t.pipe(d.iron, stack, [stack[0], 3.728, stack[2]], 0.323, 9)
    box(d.iron, x, 1.164, 0.556, 2.62, 1.7, 0.132)
    d.flat(bark, x, 1.164, 0.627, 2.249, 1.423)
    d.flat(ember, x, 1.746, 0.634, 1.661, 0.059)
  } else {
    t.turn(
      d.iron,
      stack,
      [
        [0, 0.417],
        [0.181, 0.417],
        [0.232, 0.291],
        [0.718, 0.291],
        [0.773, 0.348],
        [0.86, 0.348],
        [0.86, 0.258],
        [0.407, 0.258],
        [0.407, 0],
      ],
      26,
      [Y, Z, X],
    )
    t.turn(
      zinc,
      stack,
      [
        [0.295, 0.29],
        [0.295, 0.317],
        [0.37, 0.317],
        [0.37, 0.29],
      ],
      26,
      [Y, Z, X],
    )
    for (const s of signs) {
      t.pipe(
        zinc,
        [stack[0] + s * 0.319, 3.62, stack[2]],
        [stack[0] + s * 0.319, 3.742, stack[2]],
        0.022,
        8,
      )
      t.beam(d.iron, [x + s * 1.799, 0.17, 0.451], [x + s * 1.799, 2.122, 0.451], 0.183, 0.139, 0.018)
      t.beam(d.iron, [x + s * 1.799, 2.093, 0.455], [x + s * 1.799, 2.863, 0.032], 0.123, 0.132)
      box(lacquer, x + s * 1.788, 0.474, 0.544, 0.196, 0.33, 0.043, 0.007)
    }
    t.pipe(d.accent, [stack[0], 3.722, stack[2]], [stack[0], 3.788, stack[2]], 0.427, 22, 0.233)
    press(
      t,
      d.iron,
      [x, 1.165, 0.518],
      [
        [-0.019, 2.703, 1.814, 0.351],
        [0.146, 2.703, 1.814, 0.351],
        [0.188, 2.604, 1.72, 0.313, zinc],
        [0.188, 2.292, 1.391, 0.196, graphite],
        [0.079, 2.247, 1.351, 0.176, seal],
        [0.079, 2.194, 1.289, 0.159, ember],
        [0.093, 2.151, 1.249, 0.151, bark],
      ],
      5,
      true,
    )
    press(
      t,
      seal,
      [x, 1.268, 0.606],
      [
        [-0.004, 1.745, 0.173, 0.082],
        [0.044, 1.745, 0.173, 0.082],
        [0.044, 1.643, 0.089, 0.044, bronze],
        [0.017, 1.589, 0.079, 0.039, ember],
      ],
      5,
      true,
    )
    for (const s of signs)
      for (const h of [0.853, 1.567]) {
        box(zinc, x + 1.376 * s, h, 0.631, 0.356, 0.132, 0.126, 0.021)
        t.pipe(seal, [x + 1.469 * s, h - 0.144, 0.628], [x + 1.469 * s, h + 0.144, 0.628], 0.071, 12)
      }
    formedTube(
      t,
      bronze,
      [
        [hood - 0.97, 2.687, -0.694],
        [hood - 0.97, 3.116, -0.694],
        [hood + 1.436, 3.116, -0.694],
        [hood + 1.436, 1.71, -0.694],
      ],
      0.09,
      0.181,
      10,
    )
  }
  // Park the car outside only on a gallery with enough room for the rails.
  if (cart > 1.514) {
    for (const s of signs) {
      box(d.iron, x + s * 0.766, 0.067, (cart + 1.326) / 2, 0.124, 0.134, cart + 0.274)
      box(lacquer, x + s * 0.766, 0.163, cart + 0.731, 0.178, 0.322, 0.078)
      if (fine) {
        box(zinc, x + s * 0.766, 0.126, (cart + 1.326) / 2, 0.07, 0.04, cart + 0.294)
        for (const j of signs)
          t.pipe(
            d.iron,
            [x + s * 0.766 - 0.078, 0.244, cart + 0.424 * j],
            [x + s * 0.766 + 0.078, 0.244, cart + 0.424 * j],
            0.106,
            14,
          )
      }
    }
    box(graphite, x, fine ? 0.368 : 0.284, cart, 2.04, fine ? 0.161 : 0.33, 1.217, fine ? 0.027 : 0)
    if (!fine) box(d.clay, x, 0.674, cart, 1.72, 0.458, 1.033)
    if (fine)
      for (let j = 0; j < 3; j++) {
        const y = 0.496 + j * 0.209
        t.loft(
          milk,
          [
            [-0.902, 0.049, 0.544, 0.019],
            [0.902, 0.049, 0.544, 0.019],
          ],
          [x, y, cart],
        )
        for (const s of signs) {
          box(bark, x + s * 0.794, y + 0.097, cart, 0.129, 0.149, 1.015)
          t.turn(
            earthenware,
            [x + s * 0.334, y + 0.046, cart],
            [
              [0, 0],
              [0, 0.172],
              [0.058, 0.271],
              [0.093, 0.283],
              [0.097, 0.252],
              [0.039, 0.161],
              [0.031, 0],
            ],
            10,
            [Y, Z, X],
          )
        }
      }
  }
  const span = u - hood - 1.029,
    center = u - 0.162 - span / 2
  box(d.shadow, center, 0.256, -0.241, span, 0.512, 1.267)
  box(gunmetal, hood + 1.237, 1.216, -0.259, 0.911, 1.427, 1.144, fine ? 0.086 : 0)
  controls(d, hood + 1.244, 1.356, 0.315)
  const bays = Math.min(4, Math.max(1, Math.floor((span - 1.15) / 2.98)))
  const step = (span - 1.087) / bays
  for (let i = 0; i < bays; i++) {
    const a = center - span / 2 + 1.087 + step * (i + 0.5)
    const active = i % 2 === 0 && step > 2.473
    box(active ? gunmetal : d.clay, a, 1.221, -0.279, step - 0.128, 1.43, 1.135, fine ? 0.052 : 0)
    if (fine) {
      box(graphite, a, 1.363, 0.289, step - 0.249, 0.746, 0.044)
      if (active) {
        for (const k of signs) impeller(d, a + 0.26 * step * k, 1.359)
        box(zinc, a, 1.293, 0.312, 0.077, 1.096, 0.112)
      } else {
        for (let j = 0; j < 6; j++)
          t.beam(
            gunmetal,
            [a, 1.066 + j * 0.114, 0.287],
            [a, 1.004 + j * 0.114, 0.409],
            0.041,
            step - 0.263,
          )
      }
      box(active ? d.clay : gunmetal, a, 0.765, 0.301, step - 0.251, 0.254, 0.074, 0.017)
      box(blued, a, 0.751, 0.348, Math.min(1.313, step - 0.611), 0.075, 0.051)
      d.flat(active ? d.signal : bronze, a, 0.754, 0.378, 0.316, 0.022)
    }
  }
  section(d, d.iron, center, span + 0.132, [
    [-0.932, 1.9],
    [-0.932, 2.171],
    [0.142, 2.038],
    [0.591, 1.933],
    [0.591, 1.843],
  ])
  lamp(d, hood + 1.351, 1.852, 0.486, 0.846)
  // The return manifold stands on two insulated headers. Keep it downwind
  // of the hot stack and bring the charging connection into the dry side.
  const length = Math.min(6.845, span - 1.145)
  const hx = center + span * 0.5 - 0.491
  const run = hx - length * 0.5
  for (const side of signs) {
    box(
      gunmetal,
      run + side * (length * 0.5 - 0.053),
      2.354,
      -0.143,
      0.312,
      0.731,
      1.089,
      fine ? 0.043 : 0,
    )
  }
  if (fine) {
    // Anti-vibration saddle and a pressure bottle on the wet return.
    const p = run - 0.193
    box(gunmetal, p, 2.327, -0.143, 0.166, 0.594, 1.054)
    box(zinc, p, 2.74, -0.143, 0.123, 0.27, 0.191)
    box(blued, p, 2.887, -0.143, 0.238, 0.113, 1.018)
    box(earthenware, p, 3.089, -0.143, 0.193, 0.056, 1.018)
    for (const k of signs) box(zinc, p, 2.993, -0.143 + k * 0.462, 0.142, 0.21, 0.053)
    const bottle = hood + 0.971
    t.turn(
      gunmetal,
      [bottle, 2.044, -0.173],
      [
        [0, 0.246],
        [0.211, 0.249],
        [0.315, 0.356],
        [0.66, 0.356],
        [0.763, 0.313],
        [0.842, 0.169],
        [0.862, 0],
      ],
      14,
      [Y, Z, X],
    )
    t.pipe(earthenware, [bottle, 2.564, -0.173], [bottle, 2.626, -0.173], 0.362, 14)
    t.pipe(blued, [bottle, 2.484, 0.155], [bottle, 2.484, 0.276], 0.122, 10)
    t.pipe(milk, [bottle, 2.484, 0.269], [bottle, 2.484, 0.291], 0.094, 10)
    t.beam(seal, [bottle, 2.484, 0.293], [bottle + 0.042, 2.544, 0.293], 0.009)
    for (const z of [-0.49, -0.145, 0.2]) {
      formedTube(
        t,
        d.ice ? milk : bronze,
        [
          [hx - length, 2.546, z],
          [hx - length, 2.995, z],
          [hx, 2.995, z],
          [hx, 2.546, z],
        ],
        0.091,
        0.189,
        9,
      )
      for (const side of signs) {
        const a = run + side * (length * 0.5 - 0.284)
        t.pipe(zinc, [a - 0.043, 2.995, z], [a + 0.043, 2.995, z], 0.116, 12)
      }
    }
    if (d.dry) {
      for (const side of signs)
        box(zinc, run + side * (length * 0.5 - 0.072), 2.949, -0.143, 0.134, 0.709, 0.113)
      section(d, d.clay, run, length + 0.387, [
        [-0.84, 3.321],
        [-0.84, 3.446],
        [0.528, 3.256],
        [0.528, 3.156],
      ])
    }
  } else box(d.ice ? milk : bronze, run, 2.788, -0.145, length, 0.341, 0.811)
  if (front > 3.476) skid(d, u - 1.652, front - 0.804, 2.827, 0.529, 'setter')
  if (front > 5.91 && span > 7.942) skid(d, center - 1.091, front - 1.226, 3.619, 0.368, 'brick')
}

// A free-standing generator cartridge. The inlet has a real recessed rotor,
// a tapered boss and fixed guide vanes inside a rolled annular flange.
export function turbine({ d, u, front }: Station) {
  const { t, box, fine } = d
  const x = 3.424 - u,
    z = -0.018
  const c: V = [x, 1.402, z]
  const a = x + 3.112,
    w = u - a - 0.138,
    cx = a + w * 0.5
  if (!d.mid) {
    section(d, d.accent, x, 5.34, [
      [-0.92, 0.42],
      [0.881, 0.42],
      [0.881, 1.8],
      [0.424, 2.336],
      [-0.92, 2.336],
    ])
    box(d.iron, cx, 1.046, 0, w, 2.092, 1.519)
    return
  }
  box(d.iron, x, 0.156, z, 6.236, 0.312, 1.706, fine ? 0.056 : 0)
  for (const r of [-1.655, 1.264]) {
    box(d.shadow, x + r, 0.46, z, 0.423, 0.315, 1.533)
    for (const dir of signs)
      t.beam(zinc, [x + r, 0.374, z + 0.662 * dir], [x + r, 1.477, z + 0.464 * dir], 0.188, 0.257)
  }
  if (fine) {
    t.turn(
      d.iron,
      c,
      [
        [-2.797, 0.87],
        [-2.747, 0.932],
        [-2.495, 0.932],
        [-2.412, 0.876],
        [-1.186, 0.876],
        [-1.024, 0.638],
        [1.467, 0.638],
        [1.68, 0.49],
        [2.473, 0.49],
        [2.587, 0.365],
        [2.587, 0],
      ],
      26,
    )
    t.turn(
      zinc,
      c,
      [
        [-2.19, 0],
        [-2.19, 0.724],
        [-2.741, 0.724],
        [-2.797, 0.761],
        [-2.797, 0.87],
      ],
      26,
    )
    t.turn(
      d.accent,
      c,
      [
        [-2.749, 0],
        [-2.749, 0.146],
        [-2.621, 0.241],
        [-2.16, 0.241],
      ],
      24,
    )
    for (let j = 0; j < 15; j++) {
      const theta = (j * Math.PI * 2) / 15
      const at = (axial: number, radial: number, sweep: number): V => [
        x + axial,
        1.402 + radial * Math.cos(theta + sweep),
        z + radial * Math.sin(theta + sweep),
      ]
      t.face(
        [
          at(-2.572, 0.229, 0),
          at(-2.574, 0.73, 0.116),
          at(-2.268, 0.73, 0.457),
          at(-2.332, 0.229, 0.359),
        ],
        graphite,
        [-1, 0, 0],
      )
    }
    for (const n of [-2.332, -1.376])
      t.turn(
        lacquer,
        c,
        [
          [n, 0.872],
          [n, 0.918],
          [n + 0.079, 0.918],
          [n + 0.079, 0.872],
        ],
        24,
      )
    for (let j = 0; j < 9; j++) {
      const n = 0.473 + 0.096 * j
      t.turn(
        zinc,
        c,
        [
          [n, 0.637],
          [n, 0.729],
          [n + 0.034, 0.729],
          [n + 0.034, 0.637],
        ],
        18,
      )
    }
    box(d.accent, x - 0.338, 1.395, 0.604, 1.235, 0.601, 0.217, 0.084)
    controls(d, x - 0.408, 1.442, 0.714)
    formedTube(
      t,
      bronze,
      [
        [x - 1.899, 2.189, 0.094],
        [x - 1.899, 2.591, 0.094],
        [x + 0.196, 2.591, 0.094],
        [x + 0.196, 1.832, 0.094],
      ],
      0.074,
      0.152,
      12,
    )
    formedTube(
      t,
      graphite,
      [
        [x + 2.487, 1.431, z],
        [x + 2.83, 1.431, z],
        [x + 2.83, 0.246, z],
      ],
      0.119,
      0.182,
      12,
    )
  } else {
    t.pipe(d.iron, [x - 2.8, 1.402, z], [x - 1.029, 1.402, z], 0.931, 10)
    t.pipe(d.accent, [x - 1.035, 1.402, z], [x + 2.543, 1.402, z], 0.648, 10, 0.554)
  }
  // Separate wet coolant headers from the dry busbar duct. Only long runs
  // have multiple battery bays and intermediate junction boxes.
  const bays = Math.max(1, Math.min(6, Math.floor(w / 2.63)))
  const h = d.ice ? 2.052 : d.dry ? 1.599 : 1.928
  box(d.iron, cx, 0.122, 0, w, 0.244, 1.427)
  for (let i = 0; i < bays; i++) {
    const j = w / bays,
      q = a + (i + 0.5) * j
    const breaker = i === 0 || i === bays - 1
    box(breaker ? gunmetal : d.clay, q, h * 0.5 + 0.237, -0.039, j - 0.14, h, 1.134, fine ? 0.097 : 0)
    box(d.iron, q, h * 0.5 + 0.27, 0.529, 0.167, h - 0.284, 0.085)
    if (!fine) continue
    for (const s of signs) {
      const center = q + s * (j - 0.057) * 0.253
      box(d.iron, center, h - 0.026, 0.531, j * 0.5 - 0.339, 0.235, 0.071, 0.017)
      box(s === -1 ? bronze : zinc, center, h + 0.057, 0.576, j * 0.5 - 0.543, 0.039, 0.057)
      for (let m = 0; m < 4; m++)
        box(graphite, center, 0.567 + m * 0.081, 0.524, j * 0.5 - 0.393, 0.033, 0.058)
    }
    box(earthenware, q, 0.915, 0.584, 0.169, 0.278, 0.053, 0.016)
    d.flat(d.signal, q, 0.983, 0.613, 0.07, 0.027)
    if (breaker) {
      // Paired manual disconnects in a sloping, rain-shielded recess.
      const y = h * 0.5 + 0.231
      section(d, blued, q, j - 0.342, [
        [0.473, y - 0.197],
        [0.623, y - 0.189],
        [0.721, y + 0.19],
        [0.721, y + 0.239],
        [0.473, y + 0.239],
      ])
      for (const k of signs) {
        const a = q + j * 0.244 * k
        t.pipe(k > 0 ? bronze : zinc, [a, y, 0.611], [a, y, 0.727], 0.126, 10)
        t.pipe(seal, [a, y, 0.715], [a, y, 0.754], 0.086, 8)
        t.beam(milk, [a - 0.084, y - 0.096, 0.765], [a + 0.087, y + 0.104, 0.765], 0.047, 0.055)
        box(zinc, a + 0.263 * k, y, 0.682, 0.104, 0.177, 0.039)
      }
    }
  }
  box(gunmetal, cx, h + 0.288, 0, w + 0.056, 0.127, 1.654)
  for (let j = 1; j < bays; j++) {
    const p = a + (j * w) / bays
    box(blued, p, h + 0.46, 0, 0.161, 0.257, 1.013)
    box(zinc, p, h + 0.654, 0, 0.135, 0.048, 1.033)
    for (const k of signs) box(gunmetal, p, h + 0.594, k * 0.466, 0.104, 0.123, 0.038)
    if (fine) {
      box(blued, p, 1.218, 0.514, 0.119, 1.941, 0.098)
      box(zinc, p, 1.162, 0.564, 0.083, 1.067, 0.053)
    }
  }
  lamp(d, a + 0.894, h + 0.226, 0.691, 1.361)
  if (fine) {
    for (const s of signs)
      formedTube(
        t,
        s === 1 ? zinc : bronze,
        [
          [a + 0.185, h + 0.283, 0.363 * s],
          [a + 0.185, h + 0.592, 0.363 * s],
          [u - 0.37, h + 0.592, 0.363 * s],
          [u - 0.37, h + 0.251, 0.363 * s],
        ],
        0.069,
        0.133,
        9,
      )
    if (d.dry) {
      for (const dir of signs)
        box(d.iron, cx + dir * (w * 0.5 - 0.095), h + 0.68, 0, 0.092, 0.731, 0.087)
      section(d, milk, cx, w + 0.147, [
        [-0.918, h + 1.12],
        [-0.918, h + 1.203],
        [0.893, h + 0.993],
        [0.893, h + 0.907],
      ])
    }
  }
  if (front > 3.946) skid(d, cx, front - 0.768, Math.min(4.171, w - 0.127), 1.038, 'bus')
  if (front > 5.972 && u > 7) skid(d, x + 0.165, front - 1.641, 3.822, 0.748, 'receiver')
}
