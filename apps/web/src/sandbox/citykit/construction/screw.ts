// Frost-heave compensating mast. The return leg and its heat exchanger
// are enclosed in a shear wall. A single coarse screw is accessible in
// the adjacent shadow gap. The insulated car travels on both faces.
import { add, X, Y, Z, type V } from '../../vessel/geometry'
import { formedTube, press } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { forge, shade, sides, skin, socketHead, tau, vertical } from '../foundry/form.ts'
import { scuff, weld, weep } from '../foundry/wear.ts'
import {
  aft,
  amber,
  ash,
  at,
  black,
  boot,
  bronze,
  ceramic,
  chrome,
  cold,
  darkPane,
  hatch,
  hose,
  iron,
  line,
  nickel,
  nose,
  oxide,
  primer,
  ready,
  red,
  side,
  stripe,
  transverse,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'
import { lip, station } from './landing.ts'

function raft(m: Rig) {
  const { g, paint, trim, fine } = m
  // Boat-shaped cast steel receiver nests in two corrugated insulation
  // pads. The undercut provides drainage around the heated core.
  for (const s of sides) {
    const pad: V = [0.439 * s, 0, -0.887]
    g.box(black, add(pad, [0, 0.086, 0]), [0.823, 0.172, 1.862], 0.028)
    g.loft(
      iron,
      [
        [0.084, 0.397, 0.812, 0.084],
        [0.23, 0.425, 0.908, 0.073],
        [0.491, 0.428, 0.894, 0.118],
      ],
      pad,
      vertical,
    )
  }
  g.loft(
    paint,
    [
      [-1.834, 1.048, 0.187, 0.061, 0, 0.448],
      [-1.654, 1.284, 0.284, 0.126, -0.039, 0.468],
      [-0.664, 1.272, 0.309, 0.079, -0.037, 0.49],
      [-0.141, 1.113, 0.232, 0.069, -0.053, 0.422],
      [0.13, 0.931, 0.131, 0.043, -0.083, 0.328],
    ],
    [0, 0, 0],
    nose,
  )
  g.box(iron, [0, 0.359, -0.083], [2.503, 0.271, 0.357], 0.057)
  for (const s of sides) {
    const arm: V = [s * 1.041, 0, 0]
    g.loft(
      iron,
      [
        [-0.389, 0.239, 0.251, 0.037, 0, 0.352],
        [0.77, 0.193, 0.174, 0.038, 0, 0.27],
        [1.133, 0.174, 0.131, 0.025, 0, 0.249],
      ],
      arm,
      nose,
    )
    g.loft(
      black,
      [
        [-0.187, 0.167, 0.085, 0.032, 0, 0.409],
        [0.831, 0.135, 0.066, 0.028, 0, 0.34],
        [1.54, 0.127, 0.062, 0.018, 0, 0.307],
      ],
      arm,
      nose,
    )
    for (const z of [-1.346, 1.414]) {
      const p: V = [s * (z < 0 ? 1.161 : 1.033), 0, z]
      const r = z < 0 ? 0.258 : 0.241
      g.band(boot, p, 0, 0.054, r, 0, 0.008, m.round, up)
      g.band(chrome, p, 0.034, 0.226, r * 0.78, 0, 0.014, m.round, up)
      g.band(iron, p, 0.119, 0.43, r * 0.85, 0, 0.016, m.round, up)
      g.band(trim, p, 0.395, 0.496, r * 0.89, 0, 0.024, m.round, up)
      g.band(black, p, 0.474, 0.543, r * 0.71, 0, 0.013, m.n, up)
      if (!fine) continue
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        const u = at(p, up, 0.486, r * 0.79 * Math.cos(a), r * 0.79 * Math.sin(a))
        g.band(zinc, u, -0.034, 0.039, 0.017, 0, 0.003, 6, up)
      }
      g.band(oxide, p, 0.536, 0.584, 0.11, 0, 0.006, 12, up)
      g.band(chrome, p, 0.571, 0.607, 0.077, 0, 0.009, 6, up)
      socketHead(g, add(p, [0, 0.607, 0]), Y, 0.038)
      const v = add(p, [0, 0.089, 0])
      g.band(iron, v, -0.017, 0.019, r * 0.942, r * 0.773, 0.003, 18, up)
    }
    const cover: V = [s * 1.194, 0.379, 0.418]
    g.box(paint, cover, [0.167, 0.236, 0.598], 0.027)
    hatch(m, add(cover, [s * 0.084, 0, 0]), side(s), 0.522, 0.181, trim, s < 0 ? 'R' : 'B')
    if (!fine) continue
    for (let j = 0; j < 6; j++) {
      const z = 0.079 + j * 0.154
      const h = 0.526 - 0.091 * z
      const p: V = [s * 1.041, h, z]
      g.box(zinc, p, [0.265, 0.042, 0.037], 0.006)
      socketHead(g, add(p, [s * 0.092, 0.021, 0]), Y, 0.014)
    }
    formedTube(
      g,
      cold,
      [
        add(cover, [0, 0, 0.221]),
        [s * 1.272, 0.482, 0.917],
        [s * 1.212, 0.381, 1.198],
        [s * 1.047, 0.311, 1.425],
      ],
      0.036,
      0.108,
      10,
    )
  }
  // Supply box between the feet is independent of the thrust bearing.
  g.loft(
    black,
    [
      [0.244, 0.667, 0.257, 0.026],
      [0.681, 0.644, 0.23, 0.044],
      [0.823, 0.559, 0.143, 0.034],
    ],
    [0, 0, -0.117],
    vertical,
  )
  hatch(m, [0, 0.504, 0.126], nose, 1.116, 0.312, iron)
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.081
    g.box(j % 4 ? zinc : trim, [x, 0.486, 0.154], [0.041, 0.191, 0.048], 0.005)
    if (fine) socketHead(g, [x, 0.421, 0.178], Z, 0.011)
  }
}

function exchanger(m: Rig) {
  const { g, fine, paint, trim } = m
  const wall: V = [-0.478, 0, -1.276]
  g.loft(
    black,
    [
      [0.393, 0.759, 0.451, 0.121],
      [1.047, 0.822, 0.491, 0.103],
      [1.635, 0.762, 0.472, 0.114],
      [5.927, 0.761, 0.451, 0.103],
      [6.291, 0.664, 0.453, 0.122],
    ],
    wall,
    vertical,
  )
  const c: V = [-0.814, 0, -1.262]
  // Continuity ribs and slotted panel returns transmit load past the
  // hatches. One aperture serves two glycol circuits.
  g.loft(
    paint,
    [
      [0.512, 0.471, 0.359, 0.049],
      [0.737, 0.564, 0.41, 0.074],
      [1.627, 0.537, 0.49, 0.057],
      [4.991, 0.516, 0.483, 0.058],
      [5.947, 0.504, 0.401, 0.029],
      [6.279, 0.422, 0.383, 0.072],
    ],
    c,
    vertical,
  )
  for (const z of [-1.59, -0.94]) {
    const rail: V = [-1.303, 3.286, z]
    g.box(iron, rail, [0.204, 5.281, 0.154], 0.019)
    for (let j = 1; j <= 4; j++) {
      const p = add(rail, [0, -2.662 + j * 1.231, 0])
      g.box(black, p, [0.229, 0.188, 0.197], 0.017)
      if (fine) socketHead(g, add(p, [-0.1145, 0, 0]), [-1, 0, 0], 0.034)
    }
  }
  for (let j = 0; j < 3; j++) {
    const p: V = [-1.324, 1.515 + 1.456 * j, -1.264],
      f = side(-1)
    g.box(iron, p, [0.135, 1.378, 0.623], 0.018)
    hatch(
      m,
      at(p, f, 0.064, 0.007, 0.422),
      f,
      0.442,
      0.276,
      j === 1 ? trim : paint,
      j === 2 ? 'F12' : '',
    )
    const louver = at(p, f, 0.059, 0, -0.189)
    g.box(black, louver, [0.077, 0.843, 0.473], 0.016)
    for (let k = 0; k < (fine ? 13 : 6); k++) {
      const y = -0.341 + k * (fine ? 0.057 : 0.134)
      const v = at(louver, f, 0.042, 0, y)
      g.loft(
        k % 5 ? zinc : iron,
        [
          [-0.031, 0.207, 0.018, 0.005, 0, 0.031],
          [0.023, 0.203, 0.015, 0.004, 0, -0.018],
        ],
        v,
        f,
      )
    }
    if (!fine) continue
    const top = at(p, f, 0.0675, -0.186, 0.632)
    scuff(g, top, at(top, f, 0, 0.233, -0.013), f[0], 0.016, j + 41)
    const v = at(p, f, 0.0675, -0.22, 0.219)
    socketHead(g, v, f[0], 0.021)
    weep(g, v, [0, -0.307, 0.002], f[0], 0.036, j + 367)
  }
  // Port return spine and rear jacket. The dark gap at x=.34 is the
  // full-height spindle channel.
  const spine: V = [0.856, 3.331, -1.314]
  g.loft(
    iron,
    [
      [0.464, 0.341, 0.43, 0.091],
      [1.164, 0.352, 0.422, 0.063],
      [1.571, 0.296, 0.408, 0.036],
      [6.183, 0.282, 0.406, 0.046],
    ],
    [0.91, 0, -1.283],
    vertical,
  )
  g.box(black, [0.299, 3.328, -1.547], [1.127, 5.67, 0.398], 0.036)
  g.box(paint, spine, [0.413, 5.631, 0.914], 0.047)
  for (const s of sides) {
    const x = s < 0 ? -0.539 : 0.932
    g.box(iron, [x, 3.377, -0.739], [0.137, 5.606, 0.203], 0.011)
    g.box(chrome, [x, 3.374, -0.62], [0.182, 5.593, 0.064], 0.009)
    g.box(black, [x, 3.357, -1.749], [0.217, 5.521, 0.142], 0.017)
    for (let j = 1; j < 5; j++) {
      const p: V = [x, j * 1.244 + 0.317, -1.798]
      g.box(zinc, p, [0.261, 0.164, 0.102], 0.011)
      if (fine)
        for (const t of sides)
          g.band(nickel, add(p, [0.077 * t, 0, 0]), 0.032, 0.052, 0.034, 0, 0.004, 6, aft)
    }
  }
  const bus: V = [0.208, 3.304, -1.716]
  g.box(iron, bus, [1.023, 5.492, 0.111], 0.012)
  for (let i = 0; i < 5; i++) {
    const p = add(bus, [0, -2.034 + 1.044 * i, -0.054])
    hatch(m, p, aft, 0.924, 0.956, i === 2 ? trim : paint, '', i + 9)
    if (!fine) continue
    const box = add(p, [0.018, 0.214, -0.024])
    g.box(black, box, [0.759, 0.207, 0.042], 0.011)
    g.box(iron, add(box, [0.058, 0, -0.023]), [0.561, 0.169, 0.031], 0.006)
    stamp(
      g,
      ['C1', 'C2', 'C3', 'B1', 'B2'][i],
      add(box, [0.194, 0.004, -0.0385]),
      0.096,
      trim,
      aft[1],
      Y,
      0.001,
    )
    for (let j = 0; j < 4; j++) {
      const bar = add(box, [-0.132 + 0.055 * j, 0.002, -0.041])
      g.box(j === 2 ? oxide : zinc, bar, [0.031, 0.112, 0.018], 0.003)
    }
    const lamp = add(box, [-0.314, 0, -0.022])
    g.band(iron, lamp, -0.022, 0.019, 0.06, 0, 0.004, 12, aft)
    g.band(i === 1 ? red : darkPane, lamp, 0.013, 0.026, 0.042, 0, 0.005, 12, aft)
    for (let j = -2; j <= 2; j++) {
      const q = add(p, [j * 0.163, -0.157, -0.021])
      g.box(j % 3 ? iron : oxide, q, [0.061, 0.358, 0.041], 0.009)
      socketHead(g, add(q, [0, -0.128, -0.0205]), aft[0], 0.013)
    }
  }
}

export function screw(m: Rig) {
  raft(m)
  exchanger(m)
  leadScrew(m)
  cradle(m)
  returnDuct(m)
  deicer(m)
  coldBox(m)
  brow(m)
}

// Four real surfaces of a continuous coarse buttress thread. The crest
// and pressure root are separate flanks, including around the back.
function leadScrew(m: Rig) {
  const { g, fine, paint, trim } = m
  const center: V = [0.431, 0, -0.709],
    turns = 32,
    n = fine ? 28 : 7
  g.band(nickel, center, 0.621, 6.149, 0.136, 0, 0.015, m.round, up)
  const profile = fine
    ? [
        [0.123, -0.046],
        [0.123, 0.043],
        [0.141, 0.041],
        [0.178, 0.014],
        [0.181, 0.009],
        [0.181, -0.021],
        [0.17, -0.031],
      ]
    : [
        [0.112, -0.041],
        [0.112, 0.038],
        [0.18, 0.014],
        [0.18, -0.029],
      ]
  const rows = Array.from({ length: n * turns + 1 }, (_, j) => {
    const t = (tau * j) / n,
      h = 0.856 + (5.071 * j) / (n * turns)
    return profile.map(([r, d]) => at(center, up, h + d, r * Math.cos(t), r * Math.sin(t)))
  })
  skin(g, rows, (i, k) => shade(chrome, (k === 1 ? 0.461 : 0.89) + 0.079 * Math.cos(i * 0.119)), true)
  g.face(rows[0].slice().reverse(), iron, [-1, 0, 0])
  g.face(rows[rows.length - 1], iron, X)
  // Thrust bearing below the gear case, spring-loaded ice scraper at the
  // guide nut. All cartridges come out on the accessible front side.
  for (const [h, r] of [
    [0.833, 0.228],
    [2.448, 0.201],
    [4.632, 0.209],
    [5.997, 0.219],
  ]) {
    const p = add(center, [0, h, 0])
    g.band(iron, p, -0.144, 0.159, r + 0.039, 0, 0.011, m.round, up)
    g.band(h > 5 ? trim : paint, p, -0.069, 0.109, r + 0.062, 0, 0.014, m.round, up)
    g.band(boot, p, 0.117, 0.183, r + 0.007, 0, 0.009, m.n, up)
    if (!fine) continue
    g.band(zinc, p, 0.167, 0.191, r - 0.013, 0, 0.006, 19, up)
    for (let k = 0; k < 8; k++) {
      const a = (tau * k) / 8
      const v = at(p, up, 0.108, (r + 0.046) * Math.cos(a), (r + 0.046) * Math.sin(a))
      g.band(oxide, v, -0.019, 0.036, 0.012, 0, 0.003, 6, up)
    }
    const union = add(p, [0, 0, r + 0.042])
    g.band(nickel, union, -0.038, 0.041, 0.047, 0, 0.007, 6, nose)
    socketHead(g, add(union, [0, 0, 0.041]), Z, 0.024)
  }
  const cap: V = [0, 6.25, -1.21]
  g.loft(
    iron,
    [
      [-1.333, 0.077, 0.366, 0.022],
      [-1.219, 0.119, 0.462, 0.037],
      [0.042, 0.136, 0.47, 0.024],
      [0.418, 0.133, 0.763, 0.029, 0, 0.169],
      [1.067, 0.086, 0.412, 0.014],
    ],
    cap,
    transverse,
  )
  g.box(black, add(cap, [0, 0.108, 0]), [0.759, 0.09, 0.562], 0.012)
  const motor: V = [-0.409, 6.021, -0.701]
  g.band(iron, motor, -0.609, 0.77, 0.204, 0, 0.011, m.n, transverse)
  g.band(paint, motor, -0.371, 0.438, 0.238, 0, 0.024, m.round, transverse)
  const ribs = fine ? 18 : 6
  for (let j = 0; j < ribs; j++) {
    const p = -0.334 + (j * 0.698) / ribs
    g.band(j % 3 ? black : zinc, motor, p, p + 0.348 / ribs, 0.257, 0.22, 0.002, m.n, transverse)
  }
  for (const s of sides) {
    const p = add(motor, [s * 0.48, 0, 0])
    g.band(trim, p, -0.073, 0.081, 0.276, 0, 0.017, m.round, transverse)
    g.band(oxide, p, -0.104, 0.106, 0.21, 0, 0.011, m.n, transverse)
    if (!fine) continue
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      const v = at(p, side(s), s > 0 ? 0.081 : 0.073, 0.237 * Math.cos(a), 0.237 * Math.sin(a))
      socketHead(g, v, [s, 0, 0], 0.016)
    }
  }
  if (!fine) return
  const boss: V = [-0.696, 5.893, -0.508]
  g.box(black, boss, [0.27, 0.189, 0.147], 0.014)
  hatch(m, add(boss, [0, 0, 0.072]), nose, 0.213, 0.157, iron, 'F')
  for (const s of sides) {
    const p = add(boss, [0.082 * s, -0.064, 0])
    hose(
      m,
      p,
      add(p, [0, -0.441, 0.026]),
      [-1.04, 5.339 + s * 0.106, -0.589],
      [-1.122, 5.434 + s * 0.116, -0.918],
      0.027,
      cold,
    )
  }
}

function cradle(m: Rig) {
  const { g, fine, trim, paint } = m
  const rails = [-0.539, 0.932]
  for (const x of rails) {
    g.box(black, [x, 3.566, -0.458], [0.182, 2.716, 0.19], 0.019)
    for (const h of [2.435, 4.597]) {
      const p: V = [x, h, -0.589]
      g.box(paint, p, [0.323, 0.553, 0.267], 0.036)
      g.box(iron, add(p, [0, 0, 0.131]), [0.317, 0.226, 0.141], 0.011)
      for (const s of sides) {
        const roller = add(p, [s * 0.129, 0, 0.007])
        g.band(boot, roller, -0.081, 0.095, 0.073, 0, 0.007, m.n, up)
        if (!fine) continue
        g.band(chrome, roller, -0.063, 0.071, 0.079, 0, 0.006, 14, up)
        g.band(iron, roller, 0.069, 0.153, 0.036, 0, 0.004, 12, up)
        g.band(iron, roller, -0.153, -0.074, 0.041, 0, 0.004, 12, up)
        for (const t of sides) socketHead(g, at(p, side(s), 0.1615, 0.081, t * 0.184), [s, 0, 0], 0.021)
      }
    }
  }
  for (const h of [2.481, 4.621]) {
    const p: V = [0, h, -0.383]
    g.loft(
      iron,
      [
        [-1.219, 0.069, 0.087, 0.009],
        [-0.946, 0.117, 0.139, 0.016],
        [0.362, 0.153, 0.151, 0.022],
        [1.044, 0.146, 0.142, 0.026],
        [1.163, 0.119, 0.102, 0.017],
      ],
      p,
      transverse,
    )
    if (!fine) continue
    for (const t of sides)
      for (const s of sides) {
        const b = add(p, [s * 0.731, t * 0.046, -0.113])
        g.pipe(oxide, b, add(b, [0, 0, -0.091]), 0.031, 6)
      }
  }
  const block: V = [-0.634, 1.56, -0.642]
  g.loft(
    iron,
    [
      [-0.379, 0.268, 0.248, 0.087],
      [-0.292, 0.324, 0.293, 0.071],
      [0.119, 0.309, 0.288, 0.091],
      [0.178, 0.231, 0.21, 0.079],
    ],
    block,
    nose,
  )
  g.band(black, block, 0.131, 0.222, 0.211, 0, 0.012, m.round, nose)
  g.band(trim, block, 0.188, 0.272, 0.172, 0, 0.011, m.round, nose)
  g.band(iron, block, 0.262, 0.291, 0.112, 0, 0.008, m.n, nose)
  g.band(chrome, block, 0.286, 0.317, 0.066, 0, 0.008, 6, nose)
  if (fine) {
    socketHead(g, add(block, [0, 0, 0.317]), Z, 0.036)
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7
      socketHead(g, at(block, nose, 0.272, 0.138 * Math.cos(a), 0.138 * Math.sin(a)), Z, 0.015)
    }
  }
  // Defrost fluid and return hoses run to the heated deposition tray.
  for (const s of sides) {
    const u = add(block, [0.171 * s, -0.22, 0.066]),
      v: V = [s * 0.331, 0.654, -0.136]
    hose(
      m,
      u,
      add(u, [s * 0.079, -0.496, 0.146]),
      [0.299 * s, 0.927, -0.031],
      v,
      0.039,
      s > 0 ? line : cold,
    )
  }
}

// A heated bridge slides out of the hollow keel. The lower two stages
// telescope down the outside so the blade bears flush on the landing.
function deicer(m: Rig) {
  const { g, fine, trim, paint } = m
  g.loft(
    iron,
    [
      [-0.519, 1.044, 0.108, 0.044, 0, 2.549],
      [-0.341, 1.277, 0.261, 0.101, 0, 2.416],
      [0.479, 1.308, 0.27, 0.102, 0, 2.412],
      [1.141, 1.148, 0.158, 0.074, 0, 2.521],
    ],
    [0, 0, 0],
    nose,
  )
  g.box(black, [0, 2.648, 0.421], [2.384, 0.143, 1.523], 0.026)
  g.box(ash, [0, 2.699, 0.332], [2.165, 0.062, 1.338], 0.012)
  g.box(iron, [0, 2.61, 1.439], [2.176, 0.199, 0.679], 0.016)
  g.box(black, [0, 2.673, 1.384], [1.986, 0.114, 0.761], 0.018)
  lip(m, 2.073, 0.09, 0.162)
  for (let j = 0; j < 14; j++) {
    const z = 0.027 + j * 0.113
    const t = j % 2 ? 1 : -1
    for (const s of sides) {
      const p: V = [s * 0.462, 2.732, z]
      g.beam(
        j % 5 ? nickel : bronze,
        add(p, [-0.381, 0, -s * t * 0.032]),
        add(p, [0.388, 0, s * t * 0.026]),
        0.009,
        0.032,
      )
    }
  }
  for (const s of sides) {
    const edge: V = [s * 1.123, 2.531, 0.982]
    g.loft(
      black,
      [
        [-0.663, 0.086, 0.179, 0.021],
        [0.183, 0.077, 0.147, 0.023],
        [0.734, 0.068, 0.089, 0.014],
      ],
      edge,
      nose,
    )
    g.band(chrome, edge, 0.06, 0.789, 0.063, 0, 0.006, m.round, nose)
    g.band(trim, edge, -0.311, 0.381, 0.086, 0, 0.008, m.round, nose)
    g.band(black, edge, 0.312, 0.433, 0.094, 0, 0.011, m.round, nose)
    const carriage = add(edge, [0, 0.113, 0.716])
    g.box(paint, carriage, [0.189, 0.256, 0.228], 0.021)
    g.box(zinc, add(edge, [0, 0.193, 0.44]), [0.121, 0.102, 0.736], 0.016)
    const f = side(s)
    const c: V = [s * 1.186, 2.462, 0.306]
    g.box(trim, c, [0.251, 0.317, 1.581], 0.027)
    hatch(m, at(c, f, 0.123, -0.024, 0.019), f, 1.317, 0.191, paint)
    if (!fine) continue
    const heat = at(edge, f, 0.04, 0.003, -0.061)
    formedTube(
      g,
      bronze,
      [
        add(heat, [0, 0, -0.637]),
        add(heat, [0.174 * s, 0.016, -0.242]),
        add(heat, [0.135 * s, 0.023, 0.492]),
        add(carriage, [0.038 * s, -0.01, 0]),
      ],
      0.024,
      0.115,
      12,
    )
    for (let j = 0; j < 3; j++) {
      const p = at(c, f, 0.145, -0.429 + j * 0.426, 0.017)
      g.box(black, p, [0.074, 0.174, 0.147], 0.019)
      g.band(zinc, p, 0.031, 0.047, 0.046, 0, 0.006, 12, f)
      socketHead(g, at(p, f, 0.047, 0, 0), f[0], 0.019)
    }
    g.band(iron, edge, 0.418, 0.481, 0.081, 0, 0.009, 16, nose)
    for (let j = 0; j < 6; j++) {
      const z = 1.131 + j * 0.093
      const p: V = [s * 1.097, 2.772, z]
      g.box(j === 5 ? stripe : iron, p, [0.078, 0.038, 0.067], 0.007)
      socketHead(g, add(p, [0, 0.019, 0]), Y, 0.013)
    }
  }
  // Radiant service cassette and purge circuits below the floor.
  g.box(boot, [0, 2.218, 0.211], [1.563, 0.296, 1.112], 0.053)
  const jaw: V = [0, 2.126, 0.802]
  g.box(iron, jaw, [1.433, 0.207, 0.181], 0.024)
  for (const s of sides) {
    const p = add(jaw, [s * 0.32, 0, 0.084])
    g.box(black, p, [0.526, 0.147, 0.076], 0.017)
    const count = fine ? 13 : 5
    for (let j = 0; j < count; j++) {
      const q = add(p, [0.211 - (j * 0.421) / (count - 1), 0, 0.04])
      g.box(j === 2 ? oxide : zinc, q, [0.261 / count, 0.118, 0.043], 0.003)
    }
    if (!fine) continue
    for (let j = 0; j < 4; j++) {
      const x = s * (0.114 + j * 0.173)
      formedTube(
        g,
        j === 0 ? oxide : bronze,
        [
          [x, 2.178, -0.166],
          [x, 2.03, -0.102],
          [x, 1.998, 0.517],
          [x, 2.134, 0.786],
        ],
        0.041,
        0.096,
        12,
      )
      for (const z of [-0.05, 0.443]) {
        const y = z < 0 ? 2.03 : 2.008
        g.band(iron, [x, y, z], -0.021, 0.031, 0.052, 0.032, 0.003, 14, nose)
      }
    }
  }
}

// Chamfered insulated panels front and back. Clearances are measured
// from the innermost gasket, including the projection of its fasteners.
function coldBox(m: Rig) {
  const { g, fine, paint, trim } = m
  const back: V = [0, 3.827, -0.273]
  g.box(iron, back, [2.316, 2.627, 0.239], 0.051)
  press(
    g,
    black,
    back,
    [
      [0.081, 1.97, 2.175, 0.186],
      [0.126, 1.962, 2.162, 0.169],
      [0.158, 1.876, 2.122, 0.134],
      [0.161, 1.771, 2.066, 0.142, trim],
      [0.146, 1.737, 2.004, 0.147, boot],
    ],
    fine ? 5 : 2,
    true,
  )
  g.box(paint, add(back, [0, 0, 0.151]), [1.704, 1.946, 0.043], 0.04)
  const port: V = [-0.207, 4.091, -0.109]
  g.band(black, port, -0.041, 0.045, 0.487, 0, 0.018, m.big, nose)
  g.band(trim, port, 0.02, 0.065, 0.462, 0.373, 0.016, m.big, nose)
  g.band(darkPane, port, 0.027, 0.057, 0.386, 0, 0.009, m.big, nose)
  g.band(iron, port, 0.05, 0.073, 0.367, 0.341, 0.007, m.round, nose)
  for (const s of sides) g.box(black, add(port, [s * 0.117, 0, 0.057]), [0.034, 0.695, 0.022], 0.003)
  hatch(m, [0.562, 4.06, -0.102], nose, 0.393, 1.067, iron, 'A2')
  hatch(m, [-0.047, 3.201, -0.103], nose, 1.41, 0.453, trim)
  if (fine) {
    for (let j = 0; j < 14; j++) {
      const a = (tau * j) / 14
      const p = at(port, nose, 0.065, 0.417 * Math.cos(a), 0.417 * Math.sin(a))
      socketHead(g, p, Z, 0.017)
      if (j % 3 === 2) weep(g, p, [0.001, -0.038, 0], Z, 0.023, j + 5)
    }
    for (let j = -4; j <= 4; j++) {
      const p: V = [j * 0.14 - 0.044, 3.2, -0.093]
      g.box(j === 2 ? primer : paint, p, [0.103, 0.327, 0.043], 0.007)
      socketHead(g, add(p, [0, 0.119, 0.0215]), Z, 0.011)
    }
    weld(g, [0.318, 3.453, -0.1005], [0.423, 3.453, -0.1005], Z, 0.004, 16)
    const valve: V = [0.543, 3.751, -0.106]
    g.band(black, valve, -0.019, 0.034, 0.113, 0, 0.011, 24, nose)
    g.band(oxide, valve, 0.027, 0.053, 0.089, 0, 0.007, 14, nose)
    g.band(bronze, valve, 0.049, 0.081, 0.044, 0, 0.004, 6, nose)
    socketHead(g, add(valve, [0, 0, 0.081]), Z, 0.024)
  }

  for (const s of sides) {
    const f = side(s)
    const body: V = [1.146 * s, 0, 0.443]
    // Three sections step round the slim viewing slit.
    g.loft(
      paint,
      [
        [2.492, 0.139, 0.713, 0.057],
        [2.761, 0.201, 0.808, 0.092],
        [3.367, 0.192, 0.782, 0.113],
        [3.554, 0.166, 0.681, 0.081],
        [3.684, 0.144, 0.643, 0.053],
      ],
      body,
      vertical,
    )
    g.loft(
      iron,
      [
        [4.489, 0.131, 0.667, 0.064],
        [4.566, 0.164, 0.733, 0.072],
        [4.933, 0.194, 0.773, 0.067],
        [5.076, 0.117, 0.69, 0.034],
      ],
      body,
      vertical,
    )
    const slit: V = [s * 1.134, 4.097, 0.449]
    g.box(boot, slit, [0.219, 1.051, 1.347], 0.093, f)
    forge(
      g,
      darkPane,
      slit,
      f,
      [
        [-0.134, 0.476, 0.582],
        [-0.112, 0.515, 0.639],
        [0.091, 0.519, 0.643],
        [0.163, 0.452, 0.566],
      ],
      fine ? 32 : 12,
    )
    for (const z of [-0.219, 1.078]) {
      const post: V = [s * 1.126, 4.014, z]
      g.box(trim, post, [0.253, 1.132, 0.228], 0.033)
      g.box(black, at(post, f, 0.107, 0, 0.057), [0.089, 0.961, 0.131], 0.019)
    }
    const braceA: V = [s * 1.297, 3.419, 0.893],
      braceB: V = [s * 1.292, 4.707, 0.487]
    g.beam(iron, braceA, braceB, 0.129, 0.107, 0.014)
    const visor: V = [s * 1.298, 4.588, 0.315]
    g.box(trim, visor, [0.211, 0.111, 1.393], 0.025)
    const plate: V = [s * 1.297, 3.077, 0.436]
    g.box(black, plate, [0.173, 0.651, 1.179], 0.043)
    hatch(m, at(plate, f, 0.085, 0.007, 0.012), f, 1.041, 0.493, s > 0 ? trim : paint)
    const jamb: V = [s * 1.048, 3.755, 1.176]
    g.box(black, jamb, [0.138, 2.257, 0.207], 0.021)
    g.box(trim, add(jamb, [0, 0.012, 0.07]), [0.184, 2.193, 0.146], 0.019)
    if (s < 0) station(m, add(jamb, [-0.018, 0.001, 0.138]))
    else {
      const guide = add(jamb, [0.006, 0.113, 0.109])
      g.box(iron, guide, [0.181, 0.771, 0.133], 0.016)
      g.box(boot, add(guide, [0, 0, 0.057]), [0.129, 0.676, 0.087], 0.011)
      g.box(ready, add(guide, [0, 0.041, 0.092]), [0.029, 0.461, 0.036], 0.006)
    }
    if (!fine) continue
    for (const p of [braceA, braceB]) {
      g.band(zinc, p, -0.106, 0.074, 0.083, 0, 0.009, 19, f)
      g.band(nickel, p, 0.071, 0.097, 0.053, 0, 0.004, 6, f)
      socketHead(g, at(p, f, 0.097, 0, 0), f[0], 0.024)
    }
    for (let j = -3; j <= 3; j++) {
      const p = at(plate, f, 0.101, 0.128 * j, 0.011)
      g.box(j === -2 ? oxide : zinc, p, [0.049, 0.34, 0.063], 0.009)
      for (const q of sides) socketHead(g, at(p, f, 0.0245, 0, 0.127 * q), f[0], 0.012)
    }
    const a: V = [s * 1.294, 3.339, 0.081],
      b: V = [s * 1.191, 3.337, -0.368]
    formedTube(
      g,
      iron,
      [a, add(a, [0.087 * s, 0.111, 0]), [s * 1.366, 3.516, -0.31], b],
      0.037,
      0.089,
      11,
    )
    for (let j = 0; j < 9; j++) {
      const p = add(jamb, [0, j * 0.217 - 0.846, 0.141])
      if (Math.abs(j - 4) < 2) continue
      g.box(j === 1 ? stripe : iron, p, [0.118, 0.124, 0.047], 0.013)
      socketHead(g, add(p, [0, 0, 0.0235]), Z, 0.019)
    }
  }
}

// A snow-plough profile throws melt water past the sill. The underside
// contains the return slot of a folding pressure curtain and its radiant
// defogger. Lines to the outer brow remain accessible from the roof.
function brow(m: Rig) {
  const { g, fine, trim, paint } = m
  g.loft(
    iron,
    [
      [-0.481, 1.192, 0.177, 0.071, 0, 4.982],
      [-0.21, 1.26, 0.244, 0.137, 0, 5.016],
      [0.856, 1.298, 0.282, 0.136, 0, 5.059],
      [1.236, 1.271, 0.211, 0.112, 0, 5.012],
      [1.512, 1.132, 0.119, 0.034, 0, 4.974],
    ],
    [0, 0, 0],
    nose,
  )
  g.loft(
    paint,
    [
      [-0.361, 1.114, 0.09, 0.038, 0, 5.232],
      [-0.059, 1.234, 0.142, 0.046, 0, 5.236],
      [0.707, 1.21, 0.11, 0.058, 0, 5.306],
      [1.152, 1.183, 0.083, 0.039, 0, 5.223],
      [1.471, 1.159, 0.041, 0.013, 0, 5.098],
    ],
    [0, 0, 0],
    nose,
  )
  const runner: V = [0, 4.816, 1.27]
  g.box(black, runner, [2.197, 0.119, 0.246], 0.015)
  g.box(boot, add(runner, [0, -0.032, 0.029]), [1.933, 0.057, 0.141], 0.009)
  for (const s of sides) {
    const p: V = [s * 0.897, 4.974, 1.509]
    g.box(black, p, [0.374, 0.132, 0.058], 0.012)
    g.box(ready, add(p, [0, 0.009, 0.023]), [0.21, 0.047, 0.044], 0.008)
    const f = side(s)
    const r: V = [s * 1.239, 5.008, 0.481]
    g.box(zinc, r, [0.188, 0.322, 1.457], 0.042)
    g.box(black, at(r, f, 0.091, -0.019, 0.013), [0.12, 0.221, 1.326], 0.021)
    if (!fine) continue
    for (let j = -3; j <= 3; j++) {
      const q = at(r, f, 0.148, 0.171 * j, 0.007)
      g.box(j === 1 ? oxide : paint, q, [0.036, 0.156, 0.133], 0.011)
      for (const t of sides) socketHead(g, at(q, f, 0.018, 0, 0.047 * t), f[0], 0.013)
    }
    for (const t of sides) {
      const v = add(p, [0.134 * t, 0, 0.029])
      socketHead(g, v, Z, 0.013)
      weep(g, v, [0.002, -0.061, 0], Z, 0.017, s + t + 9)
    }
    const duct: V = [s * 0.777, 5.409, 0.472]
    g.box(black, duct, [0.38, 0.156, 0.936], 0.021)
    g.box(zinc, add(duct, [0, 0.069, -0.006]), [0.297, 0.073, 0.864], 0.019)
    for (let j = -4; j <= 4; j++) {
      const q = add(duct, [0.009, 0.101, 0.088 * j])
      g.box(j === 3 ? oxide : iron, q, [0.251, 0.047, 0.053], 0.007)
      scuff(g, add(q, [-0.096, 0.0235, 0.007]), add(q, [-0.026, 0.0235, -0.003]), Y, 0.009, j + 33)
    }
    for (const t of sides) {
      const p = add(duct, [0.082 * t, 0.018, 0.419])
      formedTube(
        g,
        t === 1 ? nickel : bronze,
        [
          p,
          add(p, [s * 0.035, 0.043, 0.193]),
          [s * 0.874 + 0.124 * t, 5.302, 1.233],
          [s * 0.937 + 0.086 * t, 5.107, 1.378],
        ],
        0.024,
        0.082,
        9,
      )
    }
    for (let j = -2; j <= 2; j++) {
      const x = s * (0.456 + j * 0.159)
      const q = add(runner, [x, -0.027, 0.084])
      g.box(iron, q, [0.132, 0.071, 0.083], 0.011)
      g.box(zinc, add(q, [0, -0.018, 0.038]), [0.111, 0.044, 0.063], 0.006)
      socketHead(g, add(q, [0.027, -0.018, 0.0695]), Z, 0.013)
    }
    // Continuous grab rail on the insulated side. Keep its lowest
    // profile outside the clear rectangle, including the plated ends.
    const u: V = [s * 1.064, 3.59, 0.085],
      v: V = [s * 1.061, 3.59, 0.939]
    formedTube(
      g,
      chrome,
      [u, [s * 0.972, 3.653, 0.159], [s * 0.976, 3.649, 0.846], v],
      0.024,
      0.068,
      10,
    )
  }
  const sign: V = [-0.163, 4.982, 1.493]
  g.box(black, sign, [1.093, 0.174, 0.107], 0.013)
  g.box(trim, add(sign, [0, 0, 0.053]), [0.968, 0.122, 0.038], 0.009)
  if (!fine) return
  stamp(g, 'R2', add(sign, [-0.312, 0, 0.072]), 0.083, iron, X, Y, 0.001)
  for (let j = 0; j < 10; j++) {
    const p = add(sign, [-0.109 + 0.059 * j, 0, 0.076])
    g.beam(j > 6 ? stripe : iron, add(p, [-0.017, -0.041, 0]), add(p, [0.009, 0.04, 0]), 0.023, 0.019)
  }
  for (const z of [0.143, 0.704]) {
    const u: V = [0, 5.383, z]
    g.box(iron, u, [0.942, 0.145, 0.477], 0.023)
    hatch(m, add(u, [0, 0.0725, 0]), vertical, 0.831, 0.374, paint, z < 0.4 ? 'L2' : '')
    for (const s of sides)
      for (const t of sides) {
        const p = add(u, [0.314 * s, 0.091, 0.115 * t])
        g.band(black, p, -0.023, 0.012, 0.041, 0, 0.004, 14, up)
        socketHead(g, add(p, [0, 0.012, 0]), Y, 0.018)
      }
  }
  for (let j = -3; j <= 3; j++) {
    const p: V = [0.112 * j, 4.784, 0.644]
    g.box(ceramic, p, [0.081, 0.047, 0.353], 0.009)
    g.box(amber, add(p, [0, -0.021, 0.012]), [0.036, 0.016, 0.271], 0.005)
  }
}

// Return manifold and the heat trace jackets over the inspection side.
function returnDuct(m: Rig) {
  const { g, fine, paint } = m
  const c: V = [1.182, 3.532, -1.266]
  g.box(black, c, [0.118, 4.718, 0.652], 0.031)
  for (const s of sides) {
    const run = add(c, [0.035, 0, s * 0.207])
    g.band(oxide, run, -2.441, 2.504, 0.081, 0, 0.012, m.n, up)
    g.band(iron, run, -1.926, 2.227, 0.099, 0, 0.016, m.n, up)
    for (let j = -2; j <= 2; j++) {
      const y = j * 0.917
      g.band(j === 1 ? nickel : paint, run, y - 0.091, y + 0.093, 0.113, 0, 0.009, m.n, up)
      if (!fine) continue
      g.band(black, run, y - 0.017, y + 0.035, 0.122, 0.101, 0.006, m.n, up)
      const stud = add(run, [0.111, y, 0.011])
      g.band(zinc, stud, -0.019, 0.041, 0.062, 0, 0.004, 6, side(1))
      socketHead(g, add(stud, [0.041, 0, 0]), X, 0.023)
    }
    const band: V = [-1.022, 3.654, -1.715]
    const x = band[0] + s * 0.081
    g.pipe(iron, [x, 0.742, -1.72], [x, 5.847, -1.697], 0.064, m.n)
    if (fine) {
      for (let j = 0; j < 6; j++) {
        const p: V = [x, 0.963 + j * 0.941, -1.683]
        g.box(paint, p, [0.118, 0.257, 0.167], 0.021)
        socketHead(g, add(p, [0, 0, -0.0835]), aft[0], 0.021)
      }
    }
  }
  if (!fine) return
  for (const y of [1.615, 2.591, 3.216, 4.689, 5.673]) {
    const p: V = [1.266, y, -1.274]
    g.box(iron, p, [0.133, 0.287, 0.372], 0.029)
    g.band(black, p, 0.045, 0.114, 0.116, 0, 0.009, 18, side(1))
    g.band(bronze, p, 0.089, 0.136, 0.081, 0, 0.011, 6, side(1))
    g.band(nickel, p, 0.121, 0.152, 0.039, 0, 0.004, 10, side(1))
    socketHead(g, add(p, [0.152, 0, 0]), X, 0.018)
  }
  for (const s of sides) {
    const p: V = [s * 0.231, 6.403, -1.21]
    for (const t of sides) {
      const stud = add(p, [0, 0, t * 0.174])
      g.band(iron, stud, -0.011, 0.006, 0.058, 0, 0.003, 10, up)
      g.band(chrome, stud, 0.001, 0.016, 0.037, 0, 0.003, 6, up)
    }
    scuff(g, add(p, [-0.046, 0, -0.224]), add(p, [0.096, 0, -0.211]), Y, 0.021, s + 41)
  }
}
