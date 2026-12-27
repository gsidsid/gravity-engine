import { add, X, Y, Z, type V } from '../../vessel/geometry'
import { stamp } from '../civic/joinery.ts'
import { sides, socketHead, strand, tau } from '../foundry/form.ts'
import {
  aft,
  ash,
  at,
  black,
  boot,
  bronze,
  cold,
  hose,
  iron,
  line,
  nickel,
  nose,
  oxide,
  ready,
  trunnion,
  chrome,
  red,
  stripe,
  transverse,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'

// The pane seats only on the annular polyurethane lips. Angular offsets
// of the auxiliary ports follow each route to the dual vacuum circuits.
function suction(m: Rig, c: V, turn: number, primary: boolean) {
  const { g, fine, round, theme, paint, trim } = m
  const z = (d: number) => add(c, [0, 0, d])
  const spoke = (d: number, r: number, a: number) => at(c, nose, d, r * Math.cos(a), r * Math.sin(a))
  const count = fine ? 36 : 10
  const folded: [number, number][] = [
    [2.205, 0.089],
    [2.206, 0.133],
    [2.221, 0.148],
    [2.239, 0.151],
    [2.249, 0.158],
    [2.253, 0.176],
    [2.262, 0.181],
    [2.27, 0.179],
    [2.281, 0.153],
    [2.296, 0.167],
    [2.303, 0.193],
    [2.312, 0.194],
    [2.321, 0.179],
    [2.335, 0.172],
    [2.373, 0.203],
    [2.394, 0.211],
    [2.4, 0.211],
    [2.4, 0.172],
    [2.387, 0.166],
    [2.335, 0.113],
    [2.298, 0.064],
    [2.278, 0.056],
    [2.268, 0.049],
    [2.222, 0.049],
    [2.205, 0.089],
  ]
  const pan = fine ? folded : folded.filter((_, i) => [0, 2, 6, 8, 13, 16, 17, 20, 23, 24].includes(i))
  g.turn(boot, c, pan, count, nose)
  // A sprung main plunger and oiled slip-ring let the head conform to
  // bowed glazing without imposing radial shear on the outer seal.
  g.band(iron, c, 1.947, 2.117, 0.071, 0, 0.005, round, nose)
  g.band(nickel, c, 2.093, 2.227, 0.049, 0, 0, round, nose)
  g.turn(
    paint,
    c,
    [
      [2.141, 0],
      [2.141, 0.07],
      [2.157, 0.102],
      [2.214, 0.15],
      [2.229, 0.145],
      [2.241, 0.083],
      [2.241, 0],
    ],
    round,
    nose,
  )
  g.band(trim, c, 2.207, 2.229, 0.157, 0.131, 0.004, round, nose)
  g.band(black, c, 2.224, 2.27, 0.051, 0, 0.002, round, nose)
  if (theme === 'ice') {
    // Heat tape captured in a divided insulation ring behind the lip.
    g.band(trim, c, 2.299, 2.334, 0.204, 0.172, 0.006, round, nose)
    g.band(bronze, c, 2.309, 2.318, 0.208, 0.19, 0, round, nose)
  }
  if (!fine) return
  g.band(nickel, c, 2.091, 2.109, 0.079, 0.055, 0.002, 24, nose)
  g.band(black, c, 2.104, 2.121, 0.066, 0.043, 0.001, 24, nose)
  g.band(iron, c, 2.147, 2.164, 0.107, 0.093, 0.002, 24, nose)
  g.band(black, c, 2.268, 2.274, 0.047, 0.032, 0.001, 28, nose)
  // Recessed intake cage and pressure check nipple. None of the spokes
  // touches the pane. The inner crown radiates condensate to the gutter.
  for (let i = -2; i <= 2; i++) {
    const r = 0.037
    const x = i * 0.012,
      d = Math.sqrt(r * r - x * x)
    g.pipe(nickel, add(z(2.273), [x, -d, 0]), add(z(2.273), [x, d, 0]), 0.0023, 6)
  }
  for (let k = 0; k < 12; k++) {
    const a = (k * tau) / 12 + turn
    // The moulded passage follows the folded lining all the way from
    // the check valve to the lip, with its root sunk into the rubber.
    strand(
      g,
      ash,
      [
        spoke(2.282, 0.057, a),
        spoke(2.298, 0.062, a),
        spoke(2.318, 0.0885, a),
        spoke(2.335, 0.111, a),
        spoke(2.368, 0.144, a),
        spoke(2.386, 0.166, a),
      ],
      0.00325,
      6,
    )
    if (k % 2 === 0) {
      const a1 = spoke(2.212, 0.141, a)
      g.band(nickel, a1, -0.013, 0.005, 0.012, 0, 0, 6, nose)
      g.band(iron, a1, -0.015, -0.009, 0.007, 0, 0, 8, nose)
    }
  }
  if (theme === 'badlands') {
    const dust: [number, number][] = []
    for (let i = 0; i <= 11; i++) dust.push([2.113 + 0.0042 * i, 0.057 + 0.015 * (i % 2)])
    g.turn(black, c, dust, 18, nose)
  } else {
    const turns = Array.from({ length: 50 }, (_, i) =>
      spoke(2.112 + i * 0.00083, 0.063, turn + i * 0.398),
    )
    strand(g, nickel, turns, 0.0034, 6)
    g.band(black, c, 2.11, 2.155, 0.057, 0.047, 0.002, 18, nose)
  }
  const port = spoke(2.172, 0.114, turn)
  g.pipe(iron, spoke(2.172, 0.079, turn), port, 0.027, 10)
  g.band(bronze, port, -0.023, 0.019, 0.022, 0, 0.002, 6, nose)
  g.band(primary ? red : stripe, port, 0.015, 0.024, 0.014, 0, 0.002, 8, nose)
}

// Wet-service wheel with radial carry arms, eccentric lobes and two
// independently valved sides. The centre bell sits on the rotation axis.
function swivel(m: Rig) {
  const { g, fine, paint, big } = m,
    c: V = [0, 2.18, 0]
  g.band(iron, c, 1.668, 1.922, 0.125, 0, 0.018, big, nose)
  g.band(black, c, 1.733, 1.856, 0.267, 0, 0.009, big, nose)
  g.band(paint, c, 1.775, 1.888, 0.318, 0.213, 0.011, big, nose)
  g.band(nickel, c, 1.874, 1.934, 0.298, 0.209, 0.004, big, nose)
  g.band(iron, c, 1.909, 2.015, 0.292, 0, 0.008, big, nose)
  g.band(m.trim, c, 2.005, 2.053, 0.173, 0.08, 0.007, big, nose)
  g.band(iron, c, 2.001, 2.108, 0.089, 0, 0.005, big, nose)
  for (const s of sides)
    for (const h of sides) {
      const p: V = [s * 0.672, 2.18 + h * 0.492, 1.981]
      const a: V = [s * 0.131, 2.18 + h * 0.107, 1.984]
      const q: V = [s * 0.571, 2.18 + h * 0.422, 1.979]
      const u: V = [s * 0.055, 2.18 + h * 0.243, 1.912]
      const b: V = [s * 0.691, 2.18 + h * 0.435, 1.92]
      g.beam(paint, a, p, 0.12, 0.139, fine ? 0.009 : 0)
      g.beam(zinc, u, b, 0.053, 0.043)
      g.pipe(iron, b, p, 0.054, fine ? 14 : 6)
      g.pipe(iron, u, q, 0.034, fine ? 12 : 6)
      g.band(m.trim, p, -0.068, 0.09, 0.122, 0, 0.007, fine ? 22 : 8, nose)
      g.band(iron, p, 0.081, 0.109, 0.094, 0, 0.004, fine ? 18 : 6, nose)
      g.band(black, p, -0.081, -0.036, 0.081, 0, 0.006, fine ? 18 : 6, nose)
      if (fine) {
        g.band(nickel, p, -0.099, -0.07, 0.058, 0, 0.004, 12, nose)
        socketHead(g, add(p, [0, 0, -0.099]), aft[0], 0.028)
        const v: V = [s * 0.576, p[1] - 0.038 * h, 2.167]
        const branch: V = [s * 0.113, 2.18 + 0.148 * h, 1.973]
        hose(
          m,
          v,
          [s * 0.46, p[1] - 0.123 * h, 2.188],
          [s * 0.313, p[1] + 0.038 * h, 1.804],
          branch,
          0.014,
          h < 0 ? cold : line,
        )
        g.pipe(zinc, [s * 0.193, 2.18 + 0.11 * h, 1.898], [s * 0.193, 2.18 + 0.11 * h, 2.061], 0.026, 9)
        socketHead(g, [s * 0.193, 2.18 + 0.11 * h, 2.061], Z, 0.014)
      }
    }
  if (fine) {
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.45) * tau) / 24,
        x = 0.274 * Math.cos(a),
        y = 2.18 + 0.274 * Math.sin(a)
      g.band(i % 6 ? zinc : bronze, [x, y, 0], 1.758, 1.794, 0.012, 0, 0.0015, 6, nose)
      if (i % 3 === 0) socketHead(g, [x, y, 2.015], Z, 0.009)
    }
    for (const s of sides) {
      const a: V = [s * 0.15, 2.18, 1.874],
        b: V = [s * 0.091, 2.18, 2.173]
      hose(m, a, [s * 0.39, 2.18, 1.919], [s * 0.31, 2.126, 2.17], b, 0.016, s > 0 ? cold : line)
    }
  }
}

export function vacuum(m: Rig) {
  if (m.theme === 'ice') sled(m)
  else if (m.theme === 'badlands') sling(m)
  else swivel(m)
  suction(m, [0, 2.18, 0], 0, true)
  for (const s of sides)
    for (const t of sides)
      suction(m, [0.672 * s, 2.18 + 0.492 * t, 0], s < 0 ? 0.112 * t : Math.PI - 0.112 * t, s === t)
}

// A heated rectangular lifting sled. Tall stanchions carry the corner
// seals while the middle cup rides an independent short-stroke plunger.
function sled(m: Rig) {
  const { g, paint, fine, round } = m
  const h = 2.18
  const p: V = [0, h, 1.831]
  g.band(black, p, -0.178, 0.074, 0.191, 0, 0.006, m.big, nose)
  g.band(m.trim, p, -0.059, 0.062, 0.232, 0.171, 0.008, m.big, nose)
  g.box(paint, p, [1.296, 0.21, 0.183], 0.021)
  g.band(iron, p, 0.071, 0.184, 0.13, 0, 0.012, round, nose)
  // Spring latches at the two knees retain the spreader bars while
  // allowing a small amount of independent travel over glazed corners.
  for (const t of sides) {
    const axis: V = [0, h + 0.421 * t, 1.811]
    g.box(iron, axis, [0.207, 0.089, 0.119], 0.009)
    g.band(black, axis, -0.046, 0.088, 0.068, 0, 0.007, m.n, nose)
    if (!fine) continue
    g.band(nickel, axis, 0.076, 0.116, 0.044, 0, 0.004, 10, nose)
    socketHead(g, add(axis, [0, 0, 0.116]), Z, 0.023)
    for (const s of sides) {
      const a: V = [s * 0.183, h + 0.203 * t, 1.87]
      const b = add(axis, [s * 0.074, 0, 0])
      g.pipe(black, b, a, 0.021, 9)
      g.pipe(iron, a, [s * 0.131, h + 0.039 * t, 1.854], 0.026, 10)
      g.band(zinc, b, -0.026, 0.072, 0.028, 0, 0.003, 9, nose)
      socketHead(g, add(b, [0, 0, 0.072]), Z, 0.013)
    }
  }
  for (const s of sides) {
    const x = 0.672 * s,
      c: V = [x, h, 1.809]
    g.box(iron, c, [0.174, 1.246, 0.203], 0.018)
    g.box(m.trim, [x + 0.098 * s, h, 1.819], [0.059, 1.026, 0.179], 0.011)
    g.box(black, [x - 0.094 * s, h, 1.84], [0.058, 0.994, 0.114], 0.009)
    for (const t of sides) {
      const a: V = [x, h + 0.492 * t, 1.884]
      g.box(paint, a, [0.34, 0.257, 0.204], 0.013)
      g.band(nickel, a, 0.072, 0.123, 0.115, 0, 0.006, round, nose)
      g.band(iron, a, 0.11, 0.159, 0.085, 0, 0.003, round, nose)
      g.band(black, a, 0.125, 0.174, 0.079, 0, 0.005, round, nose)
      g.beam(
        zinc,
        [x - 0.012 * s, h + 0.489 * t, 1.818],
        [s * 0.034, h + 0.421 * t, 1.811],
        0.052,
        0.062,
        0.006,
      )
      if (!fine) continue
      g.pipe(black, add(a, [-0.091 * s, 0, -0.051]), [x - 0.104 * s, h + 0.074 * t, 1.909], 0.022, 12)
      const inlet = add(a, [-0.103 * s, -0.017 * t, 0.293])
      hose(
        m,
        inlet,
        [x - 0.154 * s, h + 0.302 * t, 2.117],
        [x - 0.272 * s, h + 0.282 * t, 2.084],
        [0.226 * s, h + 0.047 * t, 1.893],
        0.017,
        cold,
      )
      const heater = add(a, [s * 0.132, -0.017 * t, 0.425])
      hose(
        m,
        heater,
        [x + s * 0.227, h + 0.455 * t, 2.201],
        [x + 0.196 * s, h + 0.243 * t, 1.84],
        add(c, [s * 0.058, 0.089 * t, 0]),
        0.01,
        line,
      )
      for (const q of sides) {
        const p = add(a, [0.135 * s, 0.092 * q, 0.102])
        socketHead(g, p, Z, 0.013)
      }
    }
    if (fine) {
      g.band(iron, add(c, [s * 0.095, 0, 0.087]), -0.213, 0.213, 0.049, 0, 0.004, 18, up)
      for (let j = 0; j < 9; j++) {
        const y = h - 0.171 + 0.045 * j
        g.band(
          j === 6 ? m.trim : zinc,
          [x + 0.095 * s, y, 1.896],
          -0.007,
          0.007,
          0.054,
          0.043,
          0.002,
          14,
          up,
        )
      }
      g.box(black, [0.383 * s, h, 1.926], [0.272, 0.129, 0.044], 0.008)
      stamp(g, s === 1 ? 'T1' : 'T2', [0.383 * s, h, 1.948], 0.069, ready, X, Y, 0.0013)
      g.band(iron, [s * 0.187, h, 1.925], -0.05, 0.047, 0.033, 0, 0.002, 8, nose)
      g.band(ready, [s * 0.187, h, 1.925], 0.037, 0.052, 0.016, 0, 0.001, 8, nose)
    }
  }
}

// Open wire-rope lifting yoke. Twin independently damped lower links
// parry wind and the crank bias of the two transfer winches.
function sling(m: Rig) {
  const { g, fine, paint } = m
  for (const s of sides) {
    const t: V = [0.718 * s, 2.733, 1.901]
    trunnion(m, t, transverse, 0.093, 0.109, iron)
    const high: V = [s * 0.672, 2.672, 1.943]
    const low: V = [s * 0.672, 1.688, 1.943]
    g.beam(oxide, high, low, 0.078, 0.086, 0.006)
    g.beam(paint, [0.007 * s, 2.179, 1.883], high, 0.062, 0.087, 0.006)
    g.beam(zinc, [s * 0.182, 1.754, 1.884], [s * 0.602, 2.118, 1.939], 0.054, 0.034, 0.003)
    const end: V = [s * 0.864, 1.876, 1.376],
      link: V = [s * 0.664, 1.74, 1.861]
    g.pipe(iron, [s * 1.027, 1.824, 1.327], end, 0.058, m.n)
    g.pipe(chrome, end, link, 0.039, m.n)
    trunnion(m, link, transverse, 0.072, 0.081, iron)
    g.pipe(black, add(end, [0, 0.009, -0.039]), add(link, [0, 0.048, -0.016]), 0.034, m.n)
    for (const c of [low, high]) {
      g.band(m.trim, c, -0.056, 0.139, 0.127, 0, 0.007, m.n, nose)
      g.band(black, c, 0.107, 0.169, 0.107, 0, 0.007, m.n, nose)
      if (!fine) continue
      const top = c[1] > 2
      const inlet = add(c, [-0.106 * s, 0, 0.216])
      const joint: V = [0.127 * s, top ? 2.28 : 2.002, 1.977]
      hose(
        m,
        inlet,
        add(c, [-0.3 * s, 0.022, 0.229]),
        [0.254 * s, top ? 2.682 : 1.579, 1.997],
        joint,
        0.017,
        cold,
      )
      for (const j of [-1, 1]) {
        const p = add(c, [0.093 * s, 0.021 * j, 0.138])
        socketHead(g, p, Z, 0.013)
      }
    }
  }
  for (const y of [1.688, 2.672]) {
    g.loft(
      paint,
      [
        [-0.914, 0.073, 0.064, 0.007],
        [-0.848, 0.083, 0.093, 0.007],
        [-0.421, 0.069, 0.095, 0.011],
        [0.424, 0.081, 0.093, 0.008],
        [0.817, 0.082, 0.093, 0.009],
        [0.875, 0.063, 0.047, 0.006],
      ],
      [0, y, 1.888],
      transverse,
    )
    if (fine)
      for (let j = -4; j <= 4; j++) {
        g.box(j % 3 ? stripe : black, [j * 0.103, y, 1.987], [0.089, 0.087, 0.043], 0.006)
      }
  }
  g.loft(
    m.trim,
    [
      [1.653, 0.112, 0.111, 0.006],
      [1.776, 0.148, 0.147, 0.006],
      [2.247, 0.177, 0.177, 0.007],
      [2.702, 0.073, 0.122, 0.009],
    ],
    [0, 0, 1.866],
    up,
  )
  g.band(iron, [0, 2.18, 0], 1.904, 2.076, 0.131, 0, 0.011, m.round, nose)
  if (fine) {
    g.box(boot, [0, 2.443, 1.999], [0.228, 0.119, 0.081], 0.009)
    stamp(g, 'A3', [0, 2.443, 2.0395], 0.075, zinc, X, Y, 0.001)
  }
}
