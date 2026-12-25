import { type Works, tile } from './kit'
import {
  Rig,
  type Station,
  signs,
  steel,
  chrome,
  graphite,
  amber,
  alloy,
  gasket,
  glass,
  metal,
  carbon,
  diode,
  scan,
  brass,
  signal,
} from '../motorpool/shop'
import { running } from '../motorpool/running'
import type { Terminal } from '../motorpool/index'
import type { V } from '../vessel/geometry'

// Direction-independent cargo sled. There is no conventional cabin. Two
// independent ranging booms flank a low optical bridge at either end of
// the hull. A load can back into a receiving rack without a turning apron.
function tongue(r: Rig, end: number, rail: number, span: number, w: number) {
  const z = (distance: number) => end * (rail - distance)
  const reach = rail - span
  const eye = r.frost ? 0.541 : r.copper ? 0.517 : 0.533
  const glaze = r.copper ? 8 : glass
  const hull = (paint: number, profile: Station[], shape: number, finish = 0) => {
    for (const s of profile) s[0] = z(s[0])
    r.pod(paint, end === 1 ? profile.reverse() : profile, shape, finish)
  }
  // Inset cooled cameras occupy the gap between two replaceable cheeks.
  // Their horizon is unoccluded even with an oversized vessel on the rack.
  hull(
    r.trim,
    [
      [0.029, 0, 1.447, w * 0.51, 0.139],
      [0.32, 0, 1.529, w * 0.679, 0.193],
      [reach * 0.71, 0, 1.651, w * 0.683, 0.271],
      [reach + 0.11, 0, 1.679, w * 0.592, 0.311],
    ],
    0.34,
    carbon,
  )
  hull(
    0x132529,
    [
      [0.067, 0, 1.558, w * 0.53, 0.086],
      [0.151, 0, 1.617, w * 0.635, 0.142],
      [0.376, 0, 1.72, w * eye, 0.189],
      [0.497, 0, 1.732, w * eye, 0.217],
      [reach * 0.704, 0, 1.834, w * 0.452, 0.168],
    ],
    0.388,
    glaze,
  )
  hull(
    r.accent,
    [
      [0.344, 0, 1.866, w * 0.542, 0.041],
      [0.474, 0, 1.941, w * 0.589, 0.044],
      [0.571, 0, 1.938, w * 0.541, 0.041],
      [0.624, 0, 1.86, w * 0.464, 0.036],
    ],
    0.346,
  )
  for (const t of signs) {
    const x = t * w
    r.beam(steel, [x * 0.362, 1.938, z(0.554)], [x * 0.197, 2.049, z(reach * 0.83)], 0.124, 0.084)
    r.beam(steel, [x * 0.363, 1.938, z(0.581)], [x * 0.646, 2.166, z(reach * 0.871)], 0.107, 0.099)
    r.pipe(
      t < 0 ? brass : r.accent,
      [x * 0.394, 1.977, z(0.57)],
      [x * 0.507, 2.099, z(reach * 0.76)],
      0.062,
      11,
    )
  }
  r.box(r.dark, 0, 1.998, z(0.508), 0.479, 0.146, 0.234, 0.051)
  r.strip([-0.208, 2.018, z(0.388)], [0.217, 2.018, z(0.388)], [0, 0, end], 0.048, diode)
  const normal: V = [0, 0, end]
  r.shield(
    graphite,
    end,
    z(-0.046),
    [
      [-0.414, 1.19],
      [-0.277, 1.53],
      [0.287, 1.53],
      [0.427, 1.206],
      [0.264, 0.936],
      [-0.241, 0.936],
    ],
    0.27,
    0.017,
    carbon,
    0.036,
  )
  r.shield(
    alloy,
    end,
    z(-0.059),
    [
      [-0.311, 1.214],
      [-0.23, 1.405],
      [0.23, 1.405],
      [0.326, 1.203],
      [0.208, 1.048],
      [-0.217, 1.048],
    ],
    0.047,
    0.015,
    metal,
    0.031,
  )
  r.end(tile.grating, 0x4a4c46, 0, 1.248, z(-0.069), 0.426, 0.163, end)
  r.strip([-w * 0.382, 1.629, z(0.051)], [w * 0.391, 1.629, z(0.051)], normal, 0.039, scan)
  const wing = w * 0.741
  for (const sign of signs) {
    const tip = (r.id + 1) % 3 === 0 ? 0.032 : 0.133
    const high = (sign === end ? 0.203 : 0.052) + (r.frost ? 0.18 : 0)
    const x = sign * wing
    const edge = sign * (w + 0.014)
    hull(
      r.dark,
      [
        [tip, x * 0.82, 1.446, 0.231, 0.157],
        [0.331, x, 1.668, 0.286, 0.281],
        [reach * 0.719, x, 1.922 + high, 0.327, 0.384],
        [reach * 0.979, x, 2.011 + high, 0.309, 0.422],
        [reach + 0.11, x, 1.899, 0.262, 0.271],
      ],
      0.374,
      carbon,
    )
    hull(
      sign === end ? r.paint : r.ivory,
      [
        [tip + 0.13, x * 0.888, 1.624, 0.207, 0.112],
        [0.486, x, 1.849, 0.283, 0.196],
        [reach * 0.768, x, 2.146 + high, 0.269, 0.211],
        [reach, x, 2.241 + high, 0.233, 0.192],
      ],
      0.371,
    )
    const lens = x * 0.82
    const sweep = (f: number, at: number) => {
      const list: [number, number][] = [
        [0.236, 0.023],
        [0.134, 0.188],
        [-0.161, 0.087],
        [-0.227, -0.117],
        [0.113, -0.146],
      ]
      r.shield(
        f === 1 ? alloy : graphite,
        end,
        z(tip - at),
        list.map(([dx, dy]) => [lens + dx * sign * f, 1.461 + dy * f]),
        f === 1 ? 0.109 : 0.027,
        0.013,
        f === 1 ? metal : carbon,
        0.033,
      )
    }
    sweep(1, 0.019)
    sweep(0.875, 0.039)
    const beam = (d: number, h: number): V => [lens + d * sign, 1.461 + h, z(tip - 0.046)]
    r.strip(beam(-0.132, -0.066), beam(0.054, 0.056), normal, 0.055, diode)
    r.strip(beam(0.083, 0.071), beam(0.126, 0.1), normal, 0.041, signal)
    r.g.lamp([x * 0.82, 1.461, z(tip - 0.076)], 0x809293, 0.477)
    r.cheek(
      r.paint,
      sign,
      edge,
      [
        [z(0.71), 1.411],
        [z(reach * 0.611), 1.98 + high],
        [z(reach * 0.83), 2.212 + high],
        [z(reach + 0.25), 2.194 + high],
        [z(reach + 0.37), 1.589],
        [z(reach - 0.08), 1.395],
      ],
      0.12,
      0.016,
      0,
      0.074,
    )
    r.beam(r.trim, [x, 1.349, z(0.37)], [edge * 0.981, 1.571, z(reach - 0.21)], 0.134, 0.104)
    r.strip(
      [edge + 0.009 * sign, 1.585, z(reach * 0.695)],
      [edge + 0.009 * sign, 1.742, z(reach * 0.88)],
      [sign, 0, 0],
      0.044,
      9,
    )
    r.strip(
      [edge + 0.009 * sign, 1.742, z(reach * 0.88)],
      [edge + 0.009 * sign, 1.742, z(reach + 0.176)],
      [sign, 0, 0],
      0.047,
      diode,
    )
    r.box(steel, edge, 1.911, z(reach - 0.127), 0.116, 0.173, 0.36, 0.027)
    r.side(tile.checker, r.ivory, edge + sign * 0.06, 1.903, z(reach - 0.127), 0.293, 0.112, sign)
    if (!r.near) continue
    // End releases, carbon bumper, radiator skin and protected light bar.
    r.screw([sign * 0.346, 1.213, z(-0.048)], normal, 0.033)
    r.socket(chrome, [0.354 * sign, 1.49, z(-0.052)], normal, 0.043)
    r.hose(
      steel,
      [
        [sign * 0.489, 1.008, z(0.243)],
        [sign * 0.594, 1.129, z(-0.09)],
        [sign * 0.639, 1.293, z(-0.12)],
        [x * 0.79, 1.303, z(-0.13)],
        [x, 1.276, z(0.064)],
      ],
      0.037,
    )
    const y = 2.24 + high
    r.hose(
      r.frost ? amber : alloy,
      [
        [x * 0.741, 1.572, z(0.357)],
        [x * 0.829, y - 0.119, z(reach * 0.805)],
        [x * 0.82, y + 0.044, z(reach * 0.83)],
        [x * 0.793, y + 0.083, z(reach * 0.971)],
      ],
      0.036,
    )
    r.pipe(graphite, [x, 1.718, z(reach - 0.31)], [x, y + 0.179, z(reach - 0.31)], 0.097, 14)
    r.socket(alloy, [x, y + 0.132, z(reach - 0.31)], [0, 1, 0], 0.113)
    for (let n = 0; n < 4; n++) {
      const f = reach * 0.646 + 0.078 * n * reach
      r.beam(
        r.trim,
        [edge * 1.014, 1.783 + high * 0.1, z(f)],
        [edge * 1.014, 1.93 + high * 0.37, z(f + 0.069)],
        0.044,
      )
      r.screw([edge + sign * 0.017, 1.509, z(f)], [sign, 0, 0], 0.017)
    }
    for (let n = 0; n < 3; n++) {
      const x = sign * (0.538 + 0.092 * n)
      r.box(r.ivory, x, 1.883, z(0.393), 0.029, 0.017, 0.069)
    }
    if (sign === end) {
      r.disc(
        steel,
        [x, 2.281 + high, z(reach - 0.16)],
        [0, 1, 0],
        [
          [0, 0.18],
          [0.173, 0.177],
          [0.197, 0.109],
          [0.238, 0.109],
          [0.272, 0.159],
          [0.293, 0.159],
          [0.338, 0.133],
          [0.34, 0],
        ],
        19,
      )
      r.box(gasket, x, 2.521 + high, z(reach - 0.17), 0.231, 0.131, 0.221, 0.031)
      r.strip(
        [x - 0.074, 2.512 + high, z(reach - 0.286)],
        [x + 0.074, 2.512 + high, z(reach - 0.286)],
        normal,
        0.037,
        scan,
      )
    }
  }
  r.box(steel, 0, 1.789, z(reach - 0.371), 0.729, 0.471, 0.536, 0.053)
  r.g.roof(tile.vent, 0, 2.031, z(reach - 0.371), 0.621, 0.421)
  if (r.near) {
    r.pipe(brass, [-0.271, 1.371, z(-0.07)], [0.274, 1.371, z(-0.07)], 0.023, 12)
    for (const sign of signs) {
      r.disc(
        gasket,
        [0.401 * sign, 1.721, z(0.269)],
        normal,
        [
          [0, 0.071],
          [0.101, 0.074],
          [0.109, 0.047],
          [0.117, 0],
        ],
        18,
      )
      r.socket(chrome, [0.401 * sign, 1.721, z(0.155)], normal, 0.034)
    }
  }
}

function secure(r: Rig, x: number, z: number, level: number) {
  const s = Math.sign(x),
    pin = x + 0.122 * s
  r.beam(r.dark, [x * 0.913, 1.599, z], [x, level, z], 0.181, 0.31)
  r.box(r.accent, x, level, z, 0.213, 0.431, 0.481, 0.044)
  r.box(steel, pin, level, z, 0.074, 0.337, 0.341, 0.018)
  if (r.near) {
    r.socket(chrome, [pin + s * 0.03, level, z], [s, 0, 0], 0.144, 0.073)
    for (const p of signs) {
      r.screw([pin + s * 0.05, level + 0.124 * p, z + 0.124], [s, 0, 0], 0.018)
      r.screw([pin + s * 0.05, level + 0.124 * p, z - 0.124], [s, 0, 0], 0.018)
    }
  }
}

function dewar(r: Rig, span: number) {
  // Vacuum-jacketed tanker with a service spine, two exposed hardlines
  // and three saddle rings. Couplings stay on the shaded side.
  r.pod(
    r.ivory,
    [
      [-span, 0.0, 2.879, 0.719, 0.753],
      [-span + 0.129, 0, 2.923, 1.082, 0.994],
      [-span + 0.52, 0, 2.906, 1.31, 1.193],
      [-span + 0.954, 0, 2.917, 1.362, 1.236],
      [span - 0.954, 0, 2.917, 1.362, 1.236],
      [span - 0.52, 0, 2.906, 1.31, 1.193],
      [span - 0.129, 0, 2.923, 1.082, 0.994],
      [span, 0, 2.879, 0.719, 0.753],
    ],
    1,
    metal,
    0,
    Math.PI * 2,
    42,
  )
  for (const p of [-1, 0, 1]) {
    const z = span * 0.779 * p
    r.pod(
      p === 0 ? r.accent : r.dark,
      [
        [z - 0.19, 0, 2.91, 1.346, 1.23],
        [z - 0.146, 0, 2.91, 1.413, 1.285],
        [z + 0.146, 0, 2.91, 1.413, 1.285],
        [z + 0.19, 0, 2.91, 1.346, 1.23],
      ],
      1,
    )
    for (const s of signs) {
      secure(r, s * 1.437, z, 2.834)
      if (r.near)
        for (const t of signs) {
          const y = 2.921 + t * 0.521
          r.pipe(steel, [1.295 * s, y, z - 0.154], [1.295 * s, y, z + 0.154], 0.059, 12)
        }
    }
  }
  for (const s of signs) {
    r.box(r.dark, 1.368 * s, 1.791, 0, 0.373, 0.364, span * 2, 0.054)
    r.side(tile.company, 0xffffff, 1.372 * s, 2.973, s * 1.51, 1.934, 0.562, s)
    r.side(tile.checker, 0xffffff, 1.559 * s, 1.791, -1.599 * s, 2.517, 0.196, s)
    r.disc(
      alloy,
      [0, 2.914, s * span],
      [0, 0, s],
      [
        [0, 0.731],
        [0.063, 0.787],
        [0.168, 0.646],
        [0.171, 0],
      ],
      28,
    )
    r.disc(
      r.dark,
      [0, 2.914, s * span],
      [0, 0, s],
      [
        [0.161, 0.328],
        [0.246, 0.364],
        [0.29, 0.209],
        [0.31, 0],
      ],
      17,
    )
    r.pipe(r.accent, [0, 2.915, (span + 0.279) * s], [0, 3.119, (span + 0.279) * s], 0.176, 12)
    if (r.near) {
      for (let i = 0; i < 4; i++) {
        const theta = Math.PI * 0.468 * i
        r.screw(
          [Math.cos(theta) * 0.543, 2.91 + Math.sin(theta) * 0.543, (span + 0.174) * s],
          [0, 0, s],
          0.037,
        )
      }
      for (let i = 0; i < 3; i++) {
        const y = 3.656 + 0.183 * i,
          x = s * (1.175 - 0.231 * i)
        r.hose(
          i === 1 ? brass : alloy,
          [
            [x, 2.122, -3.74],
            [x, y - 0.448, -3.721],
            [x, y, -3.281],
            [x, y, 3.23],
            [x, y - 0.41, 3.714],
            [x, 1.966, 3.782],
          ],
          0.056,
        )
        for (const z of [-2.42, -0.69, 0.71, 2.42])
          r.pipe(steel, [x, y, z], [x, y, z + 0.093], 0.091, 12)
      }
      for (let j = 0; j < 6; j++) {
        const z = -2.29 + j * 0.809
        r.screw([1.559 * s, 1.717, z], [s, 0, 0], 0.034)
        r.beam(r.trim, [1.399 * s, 1.868, z], [1.221 * s, 2.173, z + 0.29], 0.106, 0.101)
      }
    }
  }
  r.box(r.dark, 0, 4.129, 0.661, 1.028, 0.174, 4.19, 0.061)
  r.g.roof(tile.equipment, 0, 4.22, 0.653, 0.937, 4.03)
}

// End-on reel atop a self-locking brake carrier. Copper rollers store the
// high-current ribbon joining the three cell banks to the receiver.
function reel(r: Rig, x: number, y: number, z: number, s: number, radius: number) {
  const front: V = [0, 0, s],
    hub: V = [x, y, z]
  const turn = (m: number, p: [number, number][], n = 24) =>
    r.disc(
      m,
      hub,
      front,
      p.map(([u, v]) => [u * radius, v * radius]),
      n,
    )
  turn(graphite, [
    [-0.613, 0],
    [-0.613, 0.918],
    [-0.52, 1],
    [-0.434, 1],
    [-0.37, 0.841],
    [0.222, 0.798],
    [0.25, 1],
    [0.32, 0.983],
    [0.32, 0.217],
    [0.32, 0],
  ])
  turn(r.accent, [
    [-0.56, 0.941],
    [-0.52, 1.003],
    [-0.461, 1.003],
    [-0.431, 0.987],
  ])
  turn(brass, [
    [-0.402, 0.82],
    [-0.373, 0.93],
    [0.262, 0.937],
    [0.264, 0.899],
  ])
  turn(
    alloy,
    [
      [0.314, 0.946],
      [0.321, 0.98],
      [0.394, 0.948],
      [0.409, 0.876],
      [0.331, 0.843],
    ],
    32,
  )
  turn(
    steel,
    [
      [0.321, 0.186],
      [0.329, 0.408],
      [0.411, 0.41],
      [0.445, 0.31],
      [0.446, 0],
    ],
    18,
  )
  turn(
    amber,
    [
      [0.449, 0.311],
      [0.483, 0.268],
      [0.505, 0.107],
      [0.51, 0],
    ],
    18,
  )
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3,
      angle2 = angle + 0.34
    const at = (a: number, t: number, d: number): V => [
      x + t * radius * Math.cos(a),
      y + t * radius * Math.sin(a),
      z + d * radius * s,
    ]
    r.beam(
      i % 3 ? r.ivory : r.accent,
      at(angle, 0.328, 0.367),
      at(angle2, 0.912, 0.348),
      0.152 * radius,
      0.101 * radius,
    )
    if (!r.near) continue
    r.screw(at(angle2, 0.805, 0.407), front, 0.052 * radius)
    turn(
      i % 2 ? brass : r.trim,
      [
        [-0.362 + 0.099 * i, 0.939],
        [-0.331 + 0.099 * i, 0.946],
        [-0.304 + 0.099 * i, 0.932],
      ],
      22,
    )
  }
  if (!r.near) return
  r.socket(steel, [x, y, z + 0.546 * radius * s], front, 0.126 * radius, 0.091)
  r.hose(
    brass,
    [
      [x + 0.868 * radius, y - 0.19 * radius, z],
      [x + 1.08 * radius, y - 0.52 * radius, z],
      [x + 1.07 * radius, y - 1.199 * radius, z - 0.06 * s],
      [x + 0.847 * radius, y - 1.498 * radius, z - 0.071 * s],
    ],
    0.038,
  )
}

function frame(r: Rig, s: number) {
  const z = (u: number) => s * u
  const shift = 0.228 * s
  const hubHeight = 2.804
  r.shield(
    r.trim,
    s,
    z(3.513),
    [
      [-1.161, 2.151],
      [-1.101, 2.947],
      [-0.71, 3.451],
      [0.667, 3.451],
      [1.103, 2.864],
      [1.124, 2.134],
      [0.394, 1.892],
      [-0.439, 1.892],
    ],
    0.117,
    0.013,
    carbon,
    0.047,
  )
  r.end(tile.vent, 0xbaab91, 0.036, 2.766, z(3.522), 1.943, 1.011, s)
  for (const side of signs) {
    const left = s === side,
      p = 1.146 * side
    r.beam(steel, [p, 1.833, z(4.019)], [p * 0.934, 2.469, z(3.894)], 0.177, 0.219)
    r.beam(r.trim, [p * 0.934, 2.469, z(3.894)], [0.819 * side, 3.948, z(3.61)], 0.191, 0.201)
    r.beam(
      left ? r.accent : r.ivory,
      [p * 0.954, 2.433, z(3.924)],
      [0.717 * side, 3.651, z(4.105)],
      0.139,
      0.174,
    )
    r.beam(steel, [0.724 * side, 3.651, z(4.105)], [0.584 * side, 3.293, z(3.591)], 0.162, 0.165)
    r.beam(graphite, [0.679 * side, 3.788, z(4.103)], [0.676 * side, 3.937, z(3.544)], 0.179)
    r.beam(steel, [p * 0.949, 2.379, z(3.839)], [shift * 0.427, 2.269, z(4.032)], 0.129, 0.17)
    r.socket(alloy, [0.708 * side, 3.664, z(4.173)], [0, 0, s], 0.127, 0.072)
    r.strip([0.939 * side, 2.801, z(4.128)], [0.856 * side, 3.126, z(4.181)], [0, 0, s], 0.064, diode)
    if (!r.near) continue
    for (const k of [0, 1, 2]) {
      const x = (0.44 + 0.124 * k) * side,
        y = 3.561 - 0.086 * k
      r.hose(
        left ? amber : alloy,
        [
          [x, 4.061, z(3.412)],
          [x, 4.071, z(3.637)],
          [x, 3.818, z(3.812)],
          [side * 0.822, y, z(3.887)],
          [side * 0.974, y - 0.353, z(3.826)],
        ],
        0.041,
      )
      r.screw([x, 2.344, z(4.079)], [0, 0, s])
    }
    r.screw([p * 0.969, 2.513, z(4.042)], [0, 0, s], 0.048)
    r.socket(chrome, [p, 2.733, z(3.911)], [side, 0, 0], 0.122, 0.071)
  }
  r.beam(r.dark, [-0.833, 3.66, z(4.11)], [0.831, 3.66, z(4.11)], 0.193, 0.221)
  r.end(tile.checker, 0xffe8c8, 0, 3.641, z(4.239), 1.026, 0.129, s)
  reel(r, shift, hubHeight, z(3.913), s, 0.617)
  reel(r, -0.681 * s, hubHeight - 0.11, z(3.853), s, 0.266)
  r.box(steel, -0.642 * s, 3.212, z(3.899), 0.491, 0.326, 0.519, 0.051)
  r.end(tile.grating, r.ivory, -0.644 * s, 3.212, z(4.173), 0.381, 0.188, s)
  r.box(r.trim, 0, 2.236, z(4.017), 0.782, 0.179, 0.264, 0.039)
  r.end(tile.checker, r.ivory, 0, 2.241, z(4.164), 0.625, 0.083, s)
}

function cells(r: Rig, span: number) {
  // Quick-change battery pallets. Double-skinned cassettes can be
  // removed individually, leaving black gaps below the cooling ducts.
  for (let j = -1; j <= 1; j++) {
    const z = span * 0.638 * j,
      h = j === 0 ? 2.788 : 2.742
    const out = (s: number): Station[] =>
      s === j
        ? [
            [z + 0.472 * s, 0, h, 1.341, 1.112],
            [z + 0.71 * s, 0, h, 1.188, 0.936],
            [z + 0.937 * s, 0, h, 0.873, 0.661],
          ]
        : [
            [z + 1.104 * s, 0, h, 1.341, 1.112],
            [z + 1.201 * s, 0, h, 1.218, 0.985],
          ]
    r.pod(j === 0 ? r.accent : r.dark, [...out(-1).reverse(), ...out(1)], 0.372, carbon)
    for (const s of signs) {
      const x = 1.362 * s
      r.cheek(
        r.ivory,
        s,
        x,
        [
          [z - 1.08, h - 0.691],
          [z - 1.08, h + 0.467],
          [z - 0.814, h + 0.829],
          [z + 0.926, h + 0.829],
          [z + 1.09, h + 0.546],
          [z + 1.09, h - 0.474],
          [z + 0.667, h - 0.778],
          [z - 0.841, h - 0.778],
        ],
        0.154,
        0.024,
        metal,
        0.073,
      )
      r.side(j === 0 ? tile.company : tile.grating, 0xe2dbd1, x * 1.006, h + 0.133, z, 1.326, 0.476, s)
      r.strip(
        [x * 1.008, h - 0.467, z - 0.806],
        [x * 1.008, h - 0.467, z + 0.424],
        [s, 0, 0],
        0.077,
        diode,
      )
      r.beam(r.dark, [x * 1.079, 1.913, z - 0.916], [x * 1.013, h + 0.887, z - 0.916], 0.232, 0.179)
      secure(r, x * 1.071, z + 0.977, h - 0.112)
      if (r.near) {
        r.socket(steel, [x * 1.009, h - 0.419, z + 0.701], [s, 0, 0], 0.144, 0.039)
        for (const t of signs)
          for (let k = 0; k < 4; k++)
            r.screw([x * 1.006, h + 0.418 * t, z - 0.827 + 0.485 * k], [s, 0, 0], 0.021)
      }
    }
    r.g.roof(tile.vent, 0, h + 1.126, z, 1.881, 1.893)
    for (const s of signs)
      r.beam(steel, [s * 1.271, h + 0.886, z - 0.91], [s * 1.115, h + 1.149, z + 0.867], 0.214, 0.127)
  }
  for (const s of signs) {
    frame(r, s)
    r.box(steel, s * 0.914, 3.982, 0, 0.249, 0.268, 7.192, 0.089)
    r.pipe(amber, [s * 0.914, 4.126, -3.352], [s * 0.914, 4.126, 3.373], 0.074, 10)
  }
}

function heatExchanger(r: Rig) {
  // Open regenerative stack on a return trip. Insulated copper
  // connections and broad radiators are visible through the frame.
  for (const s of signs) {
    const x = 0.783 * s
    r.pod(
      r.paint,
      [
        [-3.83, x, 2.643, 0.437, 0.662],
        [-3.527, x, 2.663, 0.702, 0.887],
        [3.527, x, 2.663, 0.702, 0.887],
        [3.83, x, 2.643, 0.437, 0.662],
      ],
      0.836,
      metal,
    )
    r.pipe(graphite, [x, 2.63, -3.912], [x, 2.63, 3.912], 0.539, 19)
    for (let n = -2; n <= 2; n++) {
      const z = n * 1.617
      secure(r, 1.523 * s, z, 2.562)
      r.pipe(n % 2 ? brass : r.dark, [x, 2.643, z - 0.093], [x, 2.643, z + 0.093], 0.926, 18)
      r.beam(steel, [1.51 * s, 2.687, z], [0.719 * s, 3.757, z], 0.146, 0.198)
      r.beam(r.trim, [0.719 * s, 3.757, z], [0, 3.912, z], 0.171, 0.177)
      if (!r.near) continue
      for (const t of signs) {
        const u = t * 0.312
        r.pipe(steel, [x, 2.643, z + u], [x, 2.643, z + u + t * 0.033], 0.899, 21)
        r.hose(
          amber,
          [
            [x, 3.398, z + u],
            [x * 0.778, 3.791, z + u],
            [0.357 * s, 3.807, z + u],
            [0.211 * s, 4.13, z + u],
          ],
          0.057,
        )
      }
    }
    r.pipe(alloy, [0.21 * s, 4.116, -3.697], [0.21 * s, 4.116, 3.697], 0.112, 13)
    r.pipe(steel, [1.422 * s, 1.777, -3.62], [1.422 * s, 1.777, 3.62], 0.127, 14)
    r.box(r.dark, s * 1.506, 2.711, 0.78, 0.232, 0.754, 1.279, 0.052)
    r.side(tile.number, r.ivory, s * 1.629, 2.719, 0.78, 1.074, 0.618, s)
  }
}

function canisters(r: Rig) {
  for (const s of signs) {
    const x = s * 0.481
    const height = r.id === 0 ? 2.338 : r.id === 1 ? 2.289 : 2.512
    r.pod(
      s > 0 ? r.ivory : r.paint,
      [
        [-1.592, x, height, 0.391, 0.431],
        [-1.366, x, height, 0.477, 0.683],
        [1.366, x, height, 0.477, 0.683],
        [1.592, x, height, 0.391, 0.431],
      ],
      r.id === 0 ? 1 : 0.373,
      metal,
    )
    for (const z of [-1.32, 0, 1.32]) {
      secure(r, 1.024 * s, z, 2.317)
      r.beam(r.dark, [1.066 * s, 2.248, z], [0.92 * s, height + 0.619, z], 0.146, 0.143)
      r.box(z === 0 ? r.accent : steel, s * 0.526, height + 0.707, z, 0.981, 0.146, 0.221, 0.042)
    }
    r.side(
      r.id === 2 ? tile.company : tile.equipment,
      0xc6c6c1,
      0.972 * s,
      height,
      0.656,
      1.029,
      0.412,
      s,
    )
    r.side(tile.grid, 0xeec579, 0.972 * s, height, -0.656, 1.029, 0.412, s)
    if (r.id !== 1) {
      r.pipe(
        r.accent,
        [s * 0.392, height + 0.727, -1.251],
        [s * 0.392, height + 0.727, 1.274],
        0.077,
        12,
      )
      r.socket(steel, [0.442 * s, height + 0.703, 0.831], [0, 1, 0], 0.178, 0.177)
    }
    if (r.near) {
      r.hose(
        alloy,
        [
          [1.21 * s, 1.723, -1.613],
          [1.21 * s, 1.887, -1.283],
          [1.21 * s, 1.887, 1.283],
          [1.21 * s, 1.723, 1.613],
        ],
        0.046,
      )
      r.hose(
        brass,
        [
          [0.685 * s, height + 0.427, -1.456],
          [0.685 * s, height + 0.723, -1.142],
          [0.685 * s, height + 0.723, 1.142],
          [0.685 * s, height + 0.437, 1.473],
        ],
        0.026,
      )
    }
  }
}

export function lineHaul(g: Works, site: Terminal, large: boolean, variant: number, near: boolean) {
  const paint =
    site === 'frost'
      ? [0xc66933, 0x8b9dac, 0x7e4631]
      : site === 'copper'
        ? [0xe0b365, 0x778587, 0xaa6941]
        : [0xd4bd7a, 0x909d92, 0xae6841]
  const r = new Rig(g, large ? 'carrier' : 'tug', {
    site,
    variant,
    paint: paint[variant % 3],
    detail: near ? 'near' : 'road',
  })
  running(r)
  const l = (r.f.nose - r.f.tail) * 0.5 - 0.148,
    w = r.f.half - 0.196
  r.pod(
    r.dark,
    [
      [-l, 0.0, 1.27, w * 0.56, 0.238],
      [-l + 0.84, 0, 1.33, w, 0.38],
      [l - 0.84, 0, 1.33, w, 0.38],
      [l, 0, 1.27, w * 0.56, 0.238],
    ],
    0.39,
    carbon,
  )
  const span = large ? 3.941 : 1.647
  for (const s of signs) tongue(r, s, l, span, w)
  if (!large) canisters(r)
  else [dewar, cells, heatExchanger][variant % 3](r, span)
}
