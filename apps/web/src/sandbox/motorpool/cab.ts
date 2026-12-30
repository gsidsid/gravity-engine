import { cell } from '../citykit/mobility/heavy/apronCell'
import { type V } from '../vessel/geometry'
import { tile } from '../port/kit'
import {
  type Rig,
  signs,
  graphite,
  gasket,
  alloy,
  steel,
  iron,
  chrome,
  brass,
  amber,
  fore,
  up,
  carbon,
  glass,
  diode,
  scan,
  signal,
} from './shop'

import { beacon, cameraHead } from './optics'
import { rescue, iceBridge } from './mission'
export { beacon, cameraHead } from './optics'

export function rackScan(r: Rig, x: number, y: number, z: number, w: number) {
  const a = w * 0.91,
    b = w * 0.68
  r.shield(
    r.paint,
    1,
    z,
    [
      [x - a, y + 0.12],
      [x - b, y + 0.226],
      [x + b, y + 0.209],
      [x + a, y + 0.101],
      [x + w * 0.816, y - 0.148],
      [x - 0.712 * w, y - 0.18],
    ],
    0.511,
    0.042,
    0,
    0.051,
  )
  r.shield(
    gasket,
    1,
    z + 0.018,
    [
      [x - 0.802 * w, y + 0.061],
      [x - 0.66 * w, y + 0.142],
      [x + 0.688 * w, y + 0.134],
      [x + 0.784 * w, y + 0.061],
      [x + 0.671 * w, y - 0.081],
      [x - 0.596 * w, y - 0.097],
    ],
    0.062,
    0.012,
    glass,
    0.027,
  )
  r.strip(
    [x - 0.43 * w, y + 0.071, z + 0.023],
    [x + w * 0.361, y + 0.066, z + 0.023],
    fore,
    0.027,
    scan,
  )
  if (!r.near) return
  for (const s of signs) {
    cameraHead(r, [x + s * w * 0.557, y + 0.041, z + 0.043], 0.068)
    cameraHead(r, [x + s * w * 0.359, y - 0.018, z + 0.041], 0.037, fore, false)
    r.screw([x + s * w * 0.69, y + 0.161, z + 0.005], fore, 0.014)
  }
  r.end(tile.equipment, alloy, x, y - 0.044, z + 0.025, w * 0.453, 0.067)
}

// Terminal identifier and a serial class (one, two or three illuminated
// inlays) live on the load cradle rather than on a driver's windshield.
export function tag(r: Rig, s: number, x: number, y: number, z: number, width: number) {
  const n: V = [s, 0, 0]
  const d = width / 2
  r.cheek(
    r.dark,
    s,
    x,
    [
      [z - d, y - 0.092],
      [z - d + 0.117, y + 0.131],
      [z + d, y + 0.131],
      [z + d - 0.111, y - 0.092],
    ],
    0.048,
    0.015,
  )
  if (!r.near) return
  r.side(tile.company, chrome, x + s * 0.007, y + 0.012, z + 0.046, 0.689 * width, 0.18, s)
  for (let i = 0; i < (r.copper ? 3 : r.frost ? 2 : 1); i++) {
    const q = z - width * 0.424 + i * 0.039
    r.strip(
      [x + s * 0.008, y - 0.035, q],
      [x + s * 0.008, y + 0.094, q + 0.049],
      n,
      0.016,
      r.copper ? signal : diode,
    )
  }
}

// The freight sled couples nose-first to a load cradle. Leave the centre
// open for the capture jaw and fairlead. The two independent tapering horns
// each carry a short-range ranging head, with the elevated scanner off-axis.
function unmanned(r: Rig) {
  const issue = r.id % 3,
    scanner = r.id % 2 ? 1 : -1
  const tip = r.f.nose
  const beamZ = 2.831,
    py = 1.248
  r.beam(r.trim, [-1.054, 1.267, 1.342], [1.054, 1.267, 1.342], 0.357, 0.243)
  // Exposed capstan and two bearing cages behind the open capture slot.
  r.pipe(iron, [-0.821, py, beamZ], [0.826, py, beamZ], 0.176, 17)
  r.pipe(steel, [-0.416, py, beamZ], [0.414, py, beamZ], 0.297, 24)
  for (const s of signs) {
    const tall = s === scanner
    const x = s * 0.918
    const end: V = [x, 1.497, tip - 0.071]
    const hinge: V = [s * 1.178, 1.597, 1.758]
    const n: V = [s, 0, 0]
    const ridge = 1.654 + (tall ? 0.314 : 0.06) + issue * 0.054
    // Angled trapezoidal runner with a replaceable cobalt-steel nose.
    r.pod(
      tall ? r.paint : r.dark,
      [
        [1.108, s * 0.906, 1.422, 0.255, 0.147],
        [1.641, s * 0.899, 1.49, 0.404, ridge - 1.361],
        [2.218, s * 0.919, 1.455, 0.385, ridge - 1.492],
        [3.31, s * 0.947, 1.335, 0.315, 0.254],
        [4.032, s * 0.958, 1.209, 0.317, 0.229],
        [tip - 0.064, s * 0.966, 1.077, 0.224, 0.119],
      ],
      0.536,
      0,
      0,
      2 * Math.PI,
      24,
    )
    r.cheek(
      tall ? r.trim : r.paint,
      s,
      s * 1.278,
      [
        [1.211, 1.381],
        [1.572, ridge + 0.059],
        [1.961, ridge + 0.013],
        [3.638, 1.476],
        [3.332, 1.248],
        [1.713, 1.157],
      ],
      0.235,
      0.038,
      0,
      0.071,
    )
    r.beam(steel, [s * 0.707, 1.451, 1.287], [s * 0.703, 1.396, 3.919], 0.091, 0.127)
    r.beam(r.stripe, [s * 0.774, 1.668, 2.493], [s * 0.787, 1.432, 3.746], 0.065, 0.089)
    r.pipe(r.trim, [s * 0.591, 1.575, 1.758], hinge, 0.19, 16)
    r.pipe(r.dark, [s * 0.402, py, beamZ], [s * 0.459, py, beamZ], 0.362, 16)
    // Guide the terminal pin into the centre of the sled. These skids
    // taper outwards in plan, with no forward bumper between them.
    const throat: V = [s * 0.41, 0.921, 3.076]
    const jaw: V = [s * 0.694, 0.761, tip - 0.168]
    r.beam(r.trim, throat, jaw, 0.182, 0.159)
    r.beam(steel, [s * 0.417, py, beamZ], throat, 0.173, 0.143)
    r.beam(r.accent, [s * 0.494, 0.839, 3.718], jaw, 0.061, 0.195)
    if (tall) {
      r.pipe(steel, [x, ridge - 0.081, 1.817], [x, ridge + 0.218, 1.817], 0.138, 15)
      beacon(r, x, ridge + 0.176, 1.817, issue === 2)
    }
    r.pipe(r.trim, [x, 1.279, tip - 0.287], [x, 1.546, tip - 0.287], 0.092, 11)
    r.strip(
      [x - s * 0.144, 1.38, tip - 0.139],
      [x - s * 0.149, 1.394, tip - 0.411],
      [-s, 1, 0],
      0.035,
      scan,
    )
    if (!r.near) continue
    const toe: V = [s * 0.947, 1.487, tip - 0.487]
    r.pipe(iron, toe, end, 0.145, 17, 0.124)
    cameraHead(r, end, 0.116)
    r.socket(steel, [s * 1.276, 1.596, 1.758], n, 0.174, 0.081)
    r.socket(alloy, [s * 0.676, 0.835, 4.429], n, 0.087)
    r.side(tile.number, chrome, s * 1.285, 1.491, 2.297, 0.359, 0.207, s)
    r.hose(
      graphite,
      [
        [s * 0.507, 1.323, 1.324],
        [s * 0.543, 1.538, 1.748],
        [s * 0.555, 1.502, 2.213],
        [s * 0.591, 1.345, 2.463],
        [s * 0.661, 1.272, 2.688],
        [s * 0.656, 1.277, 3.217],
        [s * 0.75, 1.201, 4.117],
      ],
      0.047,
    )
    for (let j = 0; j < 6; j++) {
      const z = 2.374 + 0.121 * j
      const y = 1.433 + ((ridge - 1.432) * (3.598 - z)) / 1.574
      r.beam(
        j === 0 ? r.stripe : steel,
        [s * 0.809, y + 0.049, z],
        [s * 1.188, y - 0.104, z + 0.081],
        0.036,
        0.083,
      )
    }
    for (const z of [1.524, 2.039, 2.539, 3.24]) r.screw([s * 1.284, 1.405, z], n, 0.022)
    r.hose(
      r.accent,
      [
        [s * 0.919, 1.404, 1.126],
        [s * 0.704, 1.258, 1.274],
        [s * 0.531, 1.176, 1.681],
        [s * 0.484, 1.216, 2.291],
        [s * 0.486, 1.254, beamZ],
      ],
      0.05,
    )
    r.socket(steel, [s * 0.438, py, beamZ], n, 0.135)
    if (tall) {
      r.pipe(r.trim, [x - 0.161, ridge + 0.041, 1.817], [x + 0.166, ridge + 0.041, 1.817], 0.157, 14)
      cameraHead(r, [x, ridge + 0.032, 1.951], 0.098)
    }
  }
  if (!r.near) return
  for (let j = 0; j < 13; j++) {
    const x = (j - 6) * 0.059
    r.pipe(j % 5 === 0 ? brass : graphite, [x - 0.028, py, beamZ], [x + 0.029, py, beamZ], 0.313, 27)
  }
  r.hose(
    brass,
    [
      [0.119, py + 0.296, beamZ],
      [0.11, py + 0.291, 3.059],
      [0.07, py + 0.134, 3.29],
      [0.047, py - 0.046, 3.39],
      [0.037, 1.017, 3.464],
    ],
    0.042,
  )
  r.beam(iron, [-0.515, 0.917, 3.338], [0.513, 0.917, 3.338], 0.147, 0.162)
  r.socket(steel, [0, 0.918, 3.405], fore, 0.108)
}

export function cab(r: Rig) {
  const { nose, half } = r.f
  const trim = r.frost ? r.accent : r.dark
  const rig = r.role
  if (rig === 'tanker') {
    cell(r, 'tanker')
    rackScan(r, 0.757, 1.471, 4.317, 0.579)
    beacon(r, -0.579, 3.085, 2.278)
  } else if (rig === 'cargo') {
    return unmanned(r)
  } else if (rig === 'plow') {
    iceBridge(r)
  } else if (rig === 'service') {
    rescue(r)
  } else if (rig === 'tug') {
    rackScan(r, 0, 1.432, nose - 0.307, 0.619)
    cell(r, 'tug')
    beacon(r, 0.423, 2.34, -0.559)
  } else if (rig === 'crane') {
    cell(r, 'crane')
    beacon(r, -0.846, 3.043, -2.804)
    rackScan(r, -0.528, 1.502, nose - 0.12, 0.786)
  } else {
    rackScan(r, 0, 1.342, nose - 0.106, 0.827)
    beacon(r, -1.098, 1.843, nose - 0.713)
  }
  // Collision skids and an articulated central sensor mount. Avoid a
  // traditional radiator grille on the all-electric drive platform.
  for (const s of signs) {
    const x = s * (half - 0.36)
    const hasCab = rig !== 'tug' && rig !== 'crane' && rig !== 'carrier'
    const h = hasCab ? 1.64 : 1.369
    const mark = r.copper ? signal : diode
    if (rig === 'carrier' || rig === 'tug') {
      const zh = nose - 0.027
      r.shield(
        rig === 'carrier' ? r.dark : r.paint,
        1,
        zh,
        [
          [x - 0.324, h - 0.488],
          [x - 0.313, h - 0.096],
          [x - 0.138, h + 0.045],
          [x + 0.26, h + 0.061],
          [x + 0.307, h - 0.416],
        ],
        1.18,
        0.043,
        carbon,
        0.109,
      )
    } else
      r.pod(
        trim,
        [
          [nose - 1.283, x, h - 0.363, 0.221, 0.286],
          [nose - 0.743, x, h - 0.248, 0.314, 0.346],
          [nose - 0.312, x, h - 0.356, 0.297, 0.312],
          [nose - 0.043, x, h - 0.48, 0.193, 0.168],
        ],
        0.656,
        0,
        0,
        Math.PI * 2,
        18,
      )
    r.strip(
      [x - 0.118, h - 0.481, nose - 0.037],
      [x + 0.118, h - 0.481, nose - 0.037],
      fore,
      0.031,
      mark,
    )
    if (!r.near) continue
    const outside = s * (half - 0.024)
    r.hose(
      r.frost ? brass : alloy,
      [
        [outside, h - 0.436, nose - 0.194],
        [outside, h - 0.179, nose - 0.599],
        [outside - s * 0.061, h - 0.125, nose - 1.129],
        [outside - s * 0.172, h - 0.303, nose - 1.667],
      ],
      0.031,
    )
    r.pipe(iron, [x, h - 0.161, nose - 0.801], [x, h + 0.071, nose - 0.801], 0.108)
    cameraHead(r, [x, h + 0.109, nose - 0.719], 0.084)
    r.socket(steel, [x, h + 0.088, nose - 0.812], up, 0.117)
  }
  // Detachable crash cartridge between the two independent side drives.
  // Flatbeds carry two tow pintles, crew vehicles an optical docking clamp.
  if (rig !== 'plow') {
    const tow = rig === 'tug' || rig === 'carrier' || rig === 'crane'
    const front = nose - 0.034,
      d = tow ? 0.573 : 0.457,
      c = tow ? 0.719 : 0.896
    r.shield(
      r.trim,
      1,
      front,
      [
        [-d, c + 0.071],
        [-d * 0.721, c + 0.174],
        [d * 0.721, c + 0.174],
        [d, c + 0.071],
        [d * 0.794, c - 0.133],
        [-d * 0.794, c - 0.133],
      ],
      0.317,
      0.024,
      carbon,
      0.043,
    )
    r.shield(
      gasket,
      1,
      front + 0.011,
      [
        [-d * 0.86, c + 0.076],
        [d * 0.838, c + 0.076],
        [d * 0.627, c - 0.095],
        [-d * 0.658, c - 0.095],
      ],
      0.035,
      0.012,
      0,
      0.032,
    )
    if (!r.near) r.box(steel, 0, c - 0.025, front + 0.045, d * 0.794, 0.097, 0.069)
    if (r.near) {
      r.end(tile.equipment, chrome, 0, c - 0.022, front + 0.015, d * 0.708, 0.109)
      for (const s of signs) {
        const u = s * d * 0.521
        r.socket(r.copper ? brass : steel, [u, c, front + 0.015], fore, 0.065)
        r.screw([u, c + 0.13, front + 0.006], fore, 0.016)
        const x = s * d * 0.816
        r.beam(
          r.accent,
          [x, c - 0.081, front + 0.022],
          [x * 0.79, c - 0.166, front + 0.073],
          0.063,
          0.064,
        )
        r.hose(
          tow ? amber : alloy,
          [
            [x, c - 0.045, front - 0.036],
            [x, c - 0.008, front + 0.093],
            [x * 0.81, c - 0.082, front + 0.098],
            [x * 0.7, c - 0.109, front + 0.016],
          ],
          0.023,
          9,
        )
      }
    }
  }
  if (r.near && rig !== 'carrier' && rig !== 'tug') {
    for (const s of signs) {
      r.beam(steel, [s * 0.41, 0.916, nose - 0.399], [s * 0.263, 0.631, nose - 0.67], 0.144, 0.071)
      r.hose(
        graphite,
        [
          [s * 0.821, 0.746, nose - 0.096],
          [s * 0.547, 0.721, nose - 0.099],
          [s * 0.238, 0.628, nose - 0.193],
          [s * 0.163, 0.599, nose - 0.341],
        ],
        0.057,
      )
    }
  }
}
