import { formedTube, metal, milled } from '../../../../port/metalwork'
import {
  bark,
  bronze,
  milk,
  oak,
  seal,
  signs,
  X,
  Y,
  Z,
  zinc,
  type District,
} from '../../../commons/district'
import { controls, graphite, lacquer, lamp, section, wire, type Station } from './fabric'
import { skid } from './shipment'

const oxide = metal.enamel(0x984d33)
const linen = metal.grit(0xbda17b)
const patina = metal.satin(0x546968)

// A stripped traction motor lies on two saddles. Copper windings sit well
// inside the split casing with a through shaft and a keyed bearing.
function armature(d: District, x: number) {
  const { t, box } = d
  for (const s of signs) box(d.iron, x + 0.59 * s, 1.066, 0.01, 0.16, 0.264, 0.68)
  if (!d.fine) {
    t.pipe(d.accent, [x - 0.85, 1.532, 0.01], [x + 0.85, 1.532, 0.01], 0.482, 9)
    t.pipe(zinc, [x - 1.11, 1.532, 0.01], [x + 1.11, 1.532, 0.01], 0.12, 6)
    return
  }
  const c: [number, number, number] = [x, 1.532, 0.01]
  t.turn(
    zinc,
    c,
    [
      [-1.13, 0],
      [-1.13, 0.1],
      [-1.09, 0.128],
      [0.942, 0.128],
      [0.976, 0.104],
      [1.148, 0.104],
      [1.148, 0],
    ],
    16,
  )
  t.turn(
    seal,
    c,
    [
      [-0.644, 0.124],
      [-0.644, 0.369],
      [-0.386, 0.403],
      [0.381, 0.403],
      [0.683, 0.368],
      [0.683, 0.124],
    ],
    20,
  )
  for (const s of signs) {
    const axis: [typeof X, typeof Y, typeof Z] = [[s, 0, 0], Y, [0, 0, s]]
    t.turn(
      d.accent,
      c,
      [
        [0.375, 0.395],
        [0.375, 0.467],
        [0.406, 0.484],
        [0.791, 0.484],
        [0.832, 0.449],
        [0.832, 0.374],
        [0.79, 0.351],
        [0.674, 0.351],
      ],
      20,
      axis,
    )
    t.turn(
      d.iron,
      c,
      [
        [0.675, 0.124],
        [0.675, 0.248],
        [0.715, 0.248],
        [0.751, 0.204],
        [0.751, 0.124],
      ],
      16,
      axis,
    )
    t.turn(
      zinc,
      c,
      [
        [0.689, 0.483],
        [0.689, 0.51],
        [0.749, 0.51],
        [0.749, 0.483],
      ],
      24,
      axis,
    )
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * i) / 7
      const y = c[1] + Math.cos(a) * 0.48,
        z = c[2] + Math.sin(a) * 0.48
      box(d.accent, x + s * 0.54, y, z, 0.274, 0.052, 0.052)
    }
  }
  for (let i = -3; i <= 3; i++) {
    t.turn(
      bronze,
      c,
      [
        [i * 0.102 - 0.047, 0.397],
        [i * 0.102 - 0.04, 0.429],
        [i * 0.102 + 0.04, 0.429],
        [i * 0.102 + 0.047, 0.397],
      ],
      16,
    )
  }
}

// Cantilevered weather shed with a tool wall and motor bench. Standing
// seams drain into a collector along the low side, away from the tooling.
export function overhaul({ d, u, front }: Station) {
  const { t, box, fine } = d
  const w = Math.min(u * 1.4, 15.5),
    cx = 0.5 * w - u,
    x = cx - 0.61
  const lip = Math.min(front - 0.084, d.dry ? 3.56 : 2.7)
  const high = d.ice ? 3.69 : d.dry ? 3.281 : 3.446
  const under = (z: number) => high - 0.17 + ((2.867 - high) * (z + 0.965)) / (lip + 0.965)
  section(d, d.ice ? milk : d.clay, cx, w, [
    [-0.965, high],
    [lip, 2.867],
    [lip, 2.697],
    [-0.965, high - 0.17],
  ])
  if (!d.mid) {
    box(d.iron, cx, (high - 0.2) * 0.5, -0.694, w - 0.47, high - 0.2, 0.307)
    return
  }
  const n = Math.ceil((w - 0.56) / 4.7)
  for (let i = 0; i <= n; i++) {
    const a = 0.28 - u + ((w - 0.56) * i) / n
    box(d.iron, a, under(-0.764) * 0.5, -0.764, 0.142, under(-0.764), 0.206)
    t.beam(
      d.iron,
      [a, under(-0.8) - 0.044, -0.8],
      [a, under(lip - 0.18) - 0.044, lip - 0.18],
      0.138,
      0.109,
    )
    t.beam(d.accent, [a, 1.976, -0.764], [a, under(lip * 0.44) - 0.092, lip * 0.44], 0.119, 0.094)
    if (i > 0 && i < n) {
      box(d.iron, a, 0.426, -0.068, 0.099, 0.852, 0.871)
      box(d.shadow, a, 0.054, -0.068, 0.326, 0.108, 0.923)
    }
    if (fine) {
      t.beam(
        patina,
        [a, under(-0.907) + 0.184, -0.907],
        [a, under(lip - 0.047) + 0.184, lip - 0.047],
        0.048,
        0.056,
      )
      box(zinc, a, 0.06, -0.764, 0.291, 0.12, 0.33)
      box(d.shadow, a, 1.99, -0.709, 0.187, 0.268, 0.218)
      t.pipe(zinc, [a - 0.115, 2.02, -0.69], [a + 0.115, 2.02, -0.69], 0.036, 10)
    }
  }
  const bar = lip - 0.266
  box(d.iron, cx, under(bar) - 0.083, bar, w - 0.15, 0.183, 0.161)
  lamp(d, x, under(bar) - 0.173, bar, 2.936)
  box(d.ice ? d.p.rib : patina, cx, 1.263, -0.538, w - 0.63, 2.214, 0.117)
  box(zinc, cx, 0.899, -0.007, w - 0.87, 0.107, 1.03, fine ? 0.022 : 0)
  for (const s of signs) {
    const a = cx + s * (w * 0.5 - 1.13)
    box(d.iron, a, 0.424, 0, 1.238, 0.848, 0.893, fine ? 0.038 : 0)
    if (fine)
      for (let i = 0; i < 4; i++) {
        const h = 0.165 + i * 0.186
        section(d, d.accent, a, 1.121, [
          [0.434, h - 0.085],
          [0.487, h - 0.085],
          [0.487, h + 0.008],
          [0.458, h + 0.085],
          [0.434, h + 0.085],
        ])
        box(zinc, a, h + 0.043, 0.481, 0.981, 0.021, 0.03)
      }
  }
  armature(d, x)
  const rack = w - u + 0.795
  const span = u - rack - 0.168
  box(d.iron, rack + span * 0.5, 1.525, -0.611, span, 3.05, 0.614, fine ? 0.046 : 0)
  section(d, patina, rack + span * 0.5, span + 0.11, [
    [-0.967, 3.191],
    [0.463, 3.007],
    [0.463, 2.806],
    [-0.967, 2.901],
  ])
  controls(d, rack + 0.377, 1.464, -0.303)
  const trays = Math.min(5, Math.ceil(span / 3.8))
  for (let j = 0; j < trays; j++) {
    const a = rack + ((j + 0.5) * span) / trays
    const wid = span / trays
    box(d.shadow, a, 0.516, 0.006, span / trays - 0.07, 1.032, 0.676)
    // Lockers under a staggered set of lifting hoods. The folded return
    // shelters the recessed louvres and a transfer cradle at hand height.
    if (j % 2 === 0) {
      section(d, d.ice ? milk : patina, a, wid - 0.169, [
        [-0.819, 3.07],
        [-0.819, 3.572],
        [-0.343, 3.572],
        [0.227, 3.283],
        [0.227, 2.976],
      ])
      if (fine) {
        t.beam(graphite, [a, 3.567, -0.298], [a, 3.342, 0.146], 0.042, wid - 0.298)
        box(zinc, a, 3.583, -0.584, wid - 0.346, 0.049, 0.072)
      }
    }
    if (fine) {
      const f = wid - 0.257
      section(d, d.iron, a, f, [
        [-0.351, 1.665],
        [-0.351, 2.841],
        [0.036, 2.841],
        [0.097, 2.784],
        [-0.048, 1.942],
        [-0.114, 1.665],
      ])
      box(seal, a, 2.184, -0.061, f - 0.083, 0.883, 0.203)
      for (let i = 0; i < 4; i++)
        t.beam(
          i % 2 ? patina : zinc,
          [a, 1.842 + i * 0.204, 0.009 + i * 0.024],
          [a, 1.785 + i * 0.204, 0.174 + i * 0.024],
          0.041,
          f - 0.116,
        )
      box(bark, a, 0.958, 0.342, f + 0.086, 0.104, 0.132)
      box(graphite, a, 0.694, 0.336, f - 0.157, 0.317, 0.046)
      for (const side of signs) {
        const slide = a + side * (f / 2 - 0.136)
        box(patina, slide, 0.542, 0.364, 0.144, 0.73, 0.089)
        box(zinc, slide, 0.74, 0.41, 0.197, 0.083, 0.043)
      }
      d.flat(d.signal, a, 0.702, 0.364, Math.min(0.547, f - 0.518), 0.029)
    }
  }
  if (front > 3.47) skid(d, u - 2, front - 0.81, 3.46, 0.723, 'rotor')
  if (front > 5.6 && w > 8) skid(d, cx - 1.42, front - 1.56, 3.68, 1.01, 'receiver')
  if (!fine) return
  // Tool balancer over the motor. A rail carries the retractable hose
  // reel and lets the driver hang clear of the vise.
  const reel = x + 1.279
  const hz = Math.min(0.461, bar - 0.113)
  const height = under(hz) - 0.133
  box(d.iron, cx, height + 0.088, hz, w - 0.376, 0.123, 0.153)
  box(zinc, reel, height - 0.113, hz, 0.23, 0.349, 0.169)
  const yo = height - 0.27
  for (const k of signs)
    t.pipe(oxide, [reel, yo, hz + k * 0.093], [reel, yo, hz + k * 0.147], 0.212, 12)
  t.pipe(wire, [reel, yo, hz - 0.097], [reel, yo, hz + 0.097], 0.176, 14)
  t.pipe(zinc, [reel, yo, hz + 0.136], [reel, yo, hz + 0.193], 0.067, 10)
  t.pipe(wire, [reel + 0.168, yo, hz], [reel + 0.168, 1.776, hz], 0.018, 6)
  t.pipe(oxide, [reel + 0.168, 1.802, hz], [reel + 0.168, 1.562, hz], 0.08, 10)
  t.pipe(zinc, [reel + 0.168, 1.576, hz], [reel + 0.168, 1.417, hz], 0.036, 8)
  t.beam(wire, [reel + 0.169, 1.715, hz], [reel + 0.365, 1.671, hz], 0.058, 0.092)
  if (w > 7.918)
    for (const k of signs) {
      const p = cx + k * (w * 0.5 - 1.13)
      box(d.iron, p, 1.689, -0.414, 1.126, 0.851, 0.168, 0.019)
      for (let j = 0; j < 3; j++) {
        const y = 1.361 + 0.254 * j
        box(j === 1 ? oxide : patina, p, y, -0.212, 1.069, 0.173, 0.283)
        box(linen, p - 0.277, y, -0.061, 0.351, 0.063, 0.027)
      }
    }
  // Folding vise, two-height peg rails with hanging spanners, rubber return
  // hose to a test connector. A storm drain runs down the end stanchion.
  const vise = cx + 1.458
  box(graphite, vise, 1.089, 0.191, 0.563, 0.282, 0.387, 0.047)
  for (const s of signs) box(zinc, vise + 0.216 * s, 1.264, 0.191, 0.131, 0.182, 0.413, 0.021)
  t.pipe(zinc, [vise - 0.326, 1.076, 0.199], [vise + 0.441, 1.076, 0.199], 0.059, 12)
  t.pipe(zinc, [vise + 0.403, 0.967, 0.223], [vise + 0.403, 1.307, 0.164], 0.019, 8)
  box(d.iron, vise, 2.04, -0.43, 1.672, 0.061, 0.114)
  for (let i = 0; i < 6; i++) {
    const a = vise - 0.55 + i * 0.22
    t.pipe(zinc, [a, 2.04, -0.426], [a, 2.04, -0.274], 0.021, 6)
    t.turn(
      zinc,
      [a, 2.038, -0.33],
      [
        [0, 0.036],
        [0, 0.068],
        [0.034, 0.068],
        [0.034, 0.036],
        [0, 0.036],
      ],
      9,
      [Z, X, Y],
    )
    box(zinc, a, 1.81 + i * 0.016, -0.312, 0.046, 0.359 - i * 0.032, 0.024)
  }
  formedTube(
    t,
    wire,
    [
      [x - 1.373, 1.919, -0.49],
      [x - 1.373, 1.919, -0.032],
      [x - 1.373, 1.341, -0.032],
      [x - 1.699, 1.341, -0.032],
      [x - 1.699, 1.81, -0.032],
      [x - 1.699, 1.81, -0.49],
    ],
    0.023,
    0.092,
    8,
  )
  box(d.iron, cx, 2.7, lip - 0.017, w, 0.103, 0.126, 0.02)
  formedTube(
    t,
    d.ice ? d.accent : zinc,
    [
      [0.266 - u, 2.673, lip],
      [0.266 - u, 2.673, -0.54],
      [0.266 - u, 0.048, -0.54],
    ],
    0.049,
    0.137,
    10,
  )
  box(d.iron, 0.266 - u, 0.057, -0.54, 0.163, 0.114, 0.155, 0.016)
  if (d.ice)
    for (const z of [0.15, lip - 0.27]) box(zinc, cx, under(z) + 0.21, z, w - 0.243, 0.128, 0.089)
  if (!d.ice) {
    const a = cx + w * 0.5 - 1.849
    section(d, d.iron, a, 2.664, [
      [-0.814, 3.028],
      [0.084, 3.028],
      [0.084, 3.374],
      [-0.354, 3.6],
      [-0.814, 3.6],
    ])
    for (let j = 0; j < 6; j++)
      box(d.dry ? bronze : zinc, a - 1.062 + j * 0.427, 3.599, -0.57, 0.147, 0.031, 0.385)
  }
}

// A hand pallet truck at rest. The 74 mm forks fit the two 132 mm pockets
// between runners, entering from the shop side to keep the public side free.
function palletTruck(d: District, x: number, z: number) {
  const { t, box, fine } = d
  const axle = z - 1.249
  for (const k of signs) {
    const u = x + 0.294 * k
    section(d, oxide, u, 0.159, [
      [axle, 0.034],
      [z + 0.417, 0.034],
      [z + 0.478, 0.068],
      [z + 0.425, 0.108],
      [axle, 0.108],
    ])
    if (!fine) continue
    t.pipe(seal, [u - 0.071, 0.043, z + 0.296], [u + 0.071, 0.043, z + 0.296], 0.043, 9)
    t.pipe(zinc, [u - 0.086, 0.043, z + 0.296], [u + 0.086, 0.043, z + 0.296], 0.017, 7)
    const wheel = x + 0.092 * k
    t.pipe(seal, [wheel - 0.039, 0.094, axle], [wheel + 0.039, 0.094, axle], 0.094, 12)
    t.pipe(zinc, [wheel - 0.045, 0.094, axle], [wheel + 0.045, 0.094, axle], 0.067, 10)
  }
  section(d, oxide, x, 0.749, [
    [z - 1.198, 0.028],
    [z - 0.863, 0.028],
    [z - 0.787, 0.141],
    [z - 0.852, 0.437],
    [z - 0.987, 0.489],
    [z - 1.106, 0.388],
  ])
  t.beam(wire, [x, 0.186, axle], [x, 0.992, axle - 0.231], 0.061, 0.053)
  if (!fine) return
  box(seal, x, 0.226, z - 1.061, 0.674, 0.147, 0.132, 0.026)
  box(zinc, x, 0.266, z - 1.216, 0.263, 0.078, 0.327)
  t.pipe(zinc, [x, 0.096, axle], [x, 0.467, axle], 0.064, 9)
  t.pipe(patina, [x, 0.443, axle], [x, 0.517, axle], 0.097, 9)
  t.beam(patina, [x, 0.471, axle], [x, 0.376, z - 0.986], 0.087, 0.098)
  t.pipe(oxide, [x - 0.08, 0.389, axle - 0.044], [x + 0.08, 0.389, axle - 0.044], 0.061, 8)
  formedTube(
    t,
    seal,
    [
      [x, 0.967, axle - 0.223],
      [x - 0.216, 1.041, axle - 0.242],
      [x - 0.194, 1.237, axle - 0.304],
      [x + 0.194, 1.237, axle - 0.304],
      [x + 0.216, 1.041, axle - 0.242],
      [x, 0.967, axle - 0.223],
    ],
    0.024,
    0.058,
    8,
  )
  t.pipe(oxide, [x - 0.139, 1.167, axle - 0.286], [x + 0.139, 1.167, axle - 0.286], 0.014, 7)
  t.beam(oxide, [x + 0.131, 1.167, axle - 0.284], [x + 0.208, 1.128, axle - 0.276], 0.022)
}

// Stock yard with a cantilever rack feeding a gang saw, fencing around the
// blade, a roller table and a return pallet of shorter finished lengths.
export function joinery({ d, u, front }: Station) {
  const { box, t, fine } = d
  const saw = u - 3.04,
    stop = saw - 1.32
  const stock = d.ice ? zinc : d.dry ? bronze : oak
  const face = d.ice ? d.iron : d.dry ? seal : bark
  const width = stop + u,
    cx = (stop - u) * 0.5
  if (!d.mid) {
    section(d, stock, cx, width, [
      [-0.822, 0],
      [0.56, 0],
      [0.56, 2.429],
      [-0.822, 2.921],
    ])
    box(d.accent, saw, 0.979, 0, 1.622, 1.958, 1.33)
    return
  }
  const quantity = Math.ceil(width / 5.2)
  const support = (i: number) => 0.211 - u + (i * (width - 0.422)) / quantity
  for (let i = 0; i <= quantity; i++) {
    const x = support(i)
    box(d.iron, x, 1.435, -0.718, 0.112, 2.871, 0.203)
    box(d.iron, x, 0.096, -0.052, 0.224, 0.189, 1.71)
    for (const h of [0.974, 1.895]) box(d.iron, x, h, -0.027, 0.114, 0.118, 1.237)
    if (fine) {
      t.beam(d.iron, [x, 2.761, -0.714], [x, 2.643, 0.478], 0.107, 0.092)
      for (const h of [0.974, 1.895]) {
        t.beam(d.accent, [x, h - 0.362, -0.708], [x, h - 0.054, 0.192], 0.066, 0.054)
        box(lacquer, x, h + 0.072, 0.537, 0.136, 0.253, 0.099, 0.019)
      }
      box(zinc, x, 0.156, 0.776, 0.235, 0.29, 0.054)
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = [0.191, 1.032, 1.954][i],
      h = [0.476, 0.425, 0.561][i]
    // Stock is ordered in usable lengths. Adjacent packs share a seat on
    // a cantilever, leaving a small handling gap over its centre.
    const packages = quantity
    for (let j = 0; j < packages; j++) {
      // Leave the saw infeed exposed. One raised bay near the middle
      // takes long stock off the stillage without disturbing the aisle.
      const throat = j === packages - 1 && i === 1
      if ((j === Math.floor((quantity - 1) * 0.5) && i === 2) || (quantity >= 4 && j === 1 && i === 0))
        continue
      const start = j === 0 ? 0.064 - u + i * 0.053 : support(j) + 0.021
      const end = j === packages - 1 ? stop - i * 0.062 : support(j + 1) - 0.021
      const x = (start + end) * 0.5
      if (throat) {
        for (const s of signs) box(patina, x, 0.991, s * 0.395 - 0.045, end - start, 0.094, 0.092)
        if (fine) {
          const count = Math.floor((end - start) / 0.322)
          for (let k = 1; k < count; ++k) {
            const a = start + ((end - start) * k) / count
            t.pipe(zinc, [a, 1.016, -0.485], [a, 1.016, 0.388], 0.052, 9)
          }
          box(lacquer, start + 0.166, 1.082, -0.011, 0.159, 0.208, 0.843, 0.021)
          t.beam(d.iron, [start + 0.097, 0.666, -0.064], [end - 0.186, 0.985, -0.064], 0.071, 0.126)
          for (const hand of signs)
            box(stock, x, 1.09, hand * 0.209 - 0.016, end - start - 0.677, 0.055, 0.167)
        }
        continue
      }
      const rows = i === 2 ? (j % 3 === 0 ? 2 : 4) : i === 1 ? 3 : 4
      const n = (rows * h) / 4
      if (fine) {
        // Rolled corners read as separate sawn members at
        // eye level. The cut ends sit on the arms, never in thin air.
        const step = h / 4
        for (let row = 0; row < rows; row++) {
          const skin = d.ice || d.dry ? stock : (row + j) % 3 === 0 ? linen : stock
          const trim = row % 2 === 0 ? 0 : 0.012
          t.loft(
            skin,
            [
              [start + trim, step * 0.5, 0.509, 0.009],
              [end - trim, step * 0.5, 0.509, 0.009],
            ],
            [0, y + step * (row + 0.5), -0.06],
          )
        }
      } else box(stock, x, y + n * 0.5, -0.06, end - start, n, 1.022)
      if (!fine) continue
      box(wire, x, y + n * 0.5, 0.453, 0.064, n + 0.019, 0.022)
      box(wire, x, y + n + 0.002, -0.06, 0.064, 0.024, 1.043)
      box(zinc, x, y + 0.11, 0.465, 0.093, 0.112, 0.032)
      for (let col = 1; col <= 4; col++) {
        const v = -0.57 + col * 0.204
        if (j === 0) box(face, start, y + n / 2, v, 0.009, n, 0.013)
        if (j === packages - 1) box(face, end, y + n / 2, v, 0.009, n, 0.013)
        t.face(
          [
            [start + 0.019, y + n + 0.003, v],
            [end - 0.019, y + n + 0.003, v],
            [end - 0.019, y + n + 0.003, v + 0.011],
            [start + 0.019, y + n + 0.003, v + 0.011],
          ],
          face,
          Y,
        )
      }
    }
  }
  section(d, d.ice ? d.concrete : patina, cx + 0.041, width + 0.082, [
    [-0.96, 2.822],
    [-0.96, 2.962],
    [0.789, d.ice ? 2.742 : 2.875],
    [0.789, d.ice ? 2.602 : 2.735],
  ])
  const loader = width / quantity
  const feed = support(quantity - 1) + loader * 0.5
  for (const a of [feed - loader * 0.397, feed + loader * 0.397]) {
    t.beam(d.iron, [a, 2.731, 0.423], [a, 3.375, 0.251], 0.107, 0.084)
    t.beam(zinc, [a, 2.876, -0.512], [a, 3.386, 0.254], 0.071, 0.058)
  }
  section(d, d.ice ? milk : oxide, feed, loader * 0.859, [
    [-0.697, 3.071],
    [-0.661, 3.188],
    [0.431, 3.548],
    [0.456, 3.441],
  ])
  if (fine) {
    if (d.ice) box(zinc, cx, 2.806, 0.512, width, 0.136, 0.067)
    else box(d.iron, cx, 2.907, 0.713, width, 0.092, 0.109)
    for (let i = 0; i <= quantity; i++) {
      const top = d.ice ? 2.76 : 2.889
      t.beam(d.dry ? bronze : zinc, [support(i), 2.966, -0.926], [support(i), top, 0.684], 0.041, 0.064)
    }
  }
  box(d.iron, cx, 2.624, 0.478, width, 0.112, 0.148)
  lamp(d, stop - 1.249, 2.57, 0.478, 1.846)
  if (!fine)
    for (const a of [0.211 - u, stop - 0.211])
      t.beam(d.iron, [a, 2.761, -0.714], [a, 2.643, 0.478], 0.107, 0.092)
  // Cast machine bed, throat and asymmetric lift-back safety cover.
  box(d.iron, saw, 0.485, -0.149, 1.769, 0.97, 1.357, fine ? 0.05 : 0)
  box(zinc, saw, 1.016, -0.127, 2.204, 0.104, 1.444, fine ? 0.016 : 0)
  box(d.accent, saw, 1.516, -0.656, 1.115, 0.936, 0.37)
  section(d, lacquer, saw, 0.847, [
    [-0.784, 1.965],
    [-0.366, 2.276],
    [0.31, 2.106],
    [0.52, 1.562],
    [0.52, 1.346],
    [-0.784, 1.346],
  ])
  controls(d, saw - 0.539, 0.745, 0.53)
  const table = saw + 1.98
  for (const a of signs) {
    box(d.iron, table, 0.48, a * 0.393, 0.143, 0.96, 0.139)
    box(d.accent, table, 0.924, a * 0.393, 1.797, 0.134, 0.098)
  }
  if (!fine) box(graphite, table, 0.963, 0, 1.721, 0.107, 0.723)
  if (front > 3.75) skid(d, saw - 2.57, front - 0.763, 3.671, 0.476, 'board')
  if (front > 4.67) palletTruck(d, saw - 2.57, front - 0.763)
  if (!fine) return
  // Suspended e-stop and dust collection branch above the transfer bed.
  const cut = stop - 0.592
  t.pipe(d.iron, [cut, 1.574, 0.697], [cut, 2.769, 0.697], 0.034, 9)
  box(patina, cut, 1.497, 0.696, 0.169, 0.425, 0.146, 0.029)
  t.pipe(lacquer, [cut, 1.542, 0.758], [cut, 1.542, 0.833], 0.069, 10)
  box(milk, cut, 1.374, 0.769, 0.073, 0.031, 0.028)
  for (const s of signs) {
    t.beam(d.iron, [feed + s * loader * 0.394, 3.347, 0.236], [feed, 3.118, -0.516], 0.064, 0.066)
    box(zinc, feed + s * loader * 0.397, 2.853, 0.399, 0.239, 0.217, 0.19)
    t.beam(bark, [table + s * 0.461, 1.042, -0.41], [table + s * 0.434, 1.349, -0.328], 0.051)
  }
  box(d.iron, table, 1.338, -0.326, 1.543, 0.051, 0.07)
  box(stock, table - 0.179, 1.103, -0.073, 1.527, 0.073, 0.361, 0.012)
  box(oxide, table + 0.647, 1.149, -0.056, 0.11, 0.196, 0.545, 0.019)
  for (let i = -4; i <= 4; i++)
    t.pipe(zinc, [table + 0.19 * i, 1, -0.416], [table + 0.19 * i, 1, 0.416], 0.067, 10)
  t.turn(
    zinc,
    [saw, 1.557, -0.01],
    [
      [-0.024, 0],
      [-0.024, 0.445],
      [0.024, 0.445],
      [0.024, 0],
    ],
    24,
  )
  milled(t, d.iron, [saw, 1.461, 0.534], 0.674, 0.169, 0.112, 0.04, 0.018, 3)
  box(seal, saw, 1.461, 0.592, 0.553, 0.096, 0.028, 0.012)
  for (let i = -6; i <= 6; i++) {
    const theta = (Math.PI * i) / 19
    const a = 1.557 - 0.425 * Math.cos(theta),
      z = -0.01 + 0.425 * Math.sin(theta)
    t.pipe(graphite, [saw - 0.036, a, z], [saw + 0.036, a, z], 0.024, 6)
  }
  formedTube(
    t,
    graphite,
    [
      [saw, 2.061, -0.174],
      [saw, 3.19, -0.174],
      [saw + 0.674, 3.19, -0.174],
      [saw + 0.674, 0.761, -0.174],
    ],
    0.121,
    0.193,
    12,
  )
  for (const h of [2.399, 2.59, 2.781])
    t.pipe(zinc, [saw, h, -0.174], [saw, h + 0.042, -0.174], 0.137, 16)
  for (const s of signs) {
    box(face, table + s * 0.21, 0.132, 0, 0.055, 0.087, 0.828)
    box(zinc, table + s * 0.21, 0.068, 0, 0.148, 0.136, 0.876, 0.019)
    t.beam(d.iron, [table, 0.812, s * 0.392], [table + s * 0.21, 0.13, s * 0.392], 0.061, 0.057)
  }
}
