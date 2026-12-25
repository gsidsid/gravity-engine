import { add, mul, type V } from '../vessel/geometry'
import { tile } from '../port/kit'
import {
  type Rig,
  signs,
  steel,
  iron,
  graphite,
  rubber,
  gasket,
  chrome,
  alloy,
  brass,
  fore,
  up,
  blend,
  metal,
  carbon,
  diode,
  signal,
  scan,
} from './shop'
import { tag, cameraHead } from './cab'

// Precision fluid and power couplings. Axial lock ring, bored plug,
// actuator collar, retaining dogs and a colour-coded pressure connection.
export function flange(r: Rig, p: V, d: V, b: number, m: number) {
  r.disc(
    m,
    p,
    d,
    [
      [0, b * 0.81],
      [b * 0.17, b],
      [b * 0.43, b * 0.991],
      [b * 0.51, b * 0.74],
      [b * 0.52, 0],
    ],
    24,
  )
  if (!r.near) {
    r.disc(
      alloy,
      p,
      d,
      [
        [0.523 * b, 0.68 * b],
        [0.84 * b, 0.634 * b],
        [0.84 * b, 0],
      ],
      9,
    )
    return
  }
  const f = (n: number) => add(p, mul(d, n * b))
  r.disc(
    graphite,
    f(0.53),
    d,
    [
      [0, b * 0.838],
      [b * 0.071, b * 0.77],
      [b * 0.072, 0],
    ],
    22,
  )
  r.disc(
    alloy,
    f(0.61),
    d,
    [
      [0, b * 0.58],
      [b * 0.07, b * 0.657],
      [b * 0.21, b * 0.656],
      [b * 0.23, b * 0.442],
      [b * 0.06, b * 0.382],
    ],
    18,
  )
  r.pipe(gasket, f(0.653), f(0.763), b * 0.398, 12)
  for (let i = 0; i < 8; i++) {
    const x = Math.cos((i * Math.PI) / 4) * b * 0.808,
      y = Math.sin((i * Math.PI) / 4) * b * 0.808
    r.screw(add(f(0.484), d[1] ? [x, 0, y] : d[0] ? [0, x, y] : [x, y, 0]), d, b * 0.063)
  }
}

// Reinforced elastomer conduit, finished with radial compression sleeves.
function hosePack(r: Rig, s: number, x: number, y: number, z: number, b: number) {
  const n: V = [s, 0, 0],
    p: V = [x, y, z]
  const center = add(p, mul(n, 0.173))
  r.disc(
    iron,
    p,
    n,
    [
      [0, 0],
      [0, b],
      [0.056, b],
      [0.061, b * 0.73],
      [0.321, b * 0.73],
      [0.324, b],
      [0.369, b],
      [0.376, 0],
    ],
    28,
  )
  if (!r.near) return
  for (let j = 0; j < 5; j++) {
    const a = -0.112 + 0.051 * j
    r.disc(
      j === 3 ? r.accent : rubber,
      center,
      n,
      [
        [a, b * 0.772],
        [a + 0.014, b * 0.932],
        [a + 0.039, b * 0.931],
        [a + 0.051, b * 0.782],
      ],
      24,
    )
  }
  r.disc(
    steel,
    p,
    n,
    [
      [0.374, b * 0.927],
      [0.4, b * 0.956],
      [0.411, b * 0.761],
      [0.384, b * 0.72],
    ],
    26,
  )
  flange(r, add(p, mul(n, 0.387)), n, b * 0.406, brass)
  for (let i = 0; i < 5; i++) {
    const t = i * Math.PI * 0.4
    const at = (rad: number, a: number): V =>
      add(p, [s * 0.417, b * rad * Math.cos(t + a), b * rad * Math.sin(t + a)])
    r.flat(r.trim, [at(0.247, 0.021), at(0.314, 0.367), at(0.904, 0.29), at(0.837, 0.097)], n)
  }
}

export function tanker(r: Rig) {
  const dual = r.copper ? r.id % 2 === 0 : r.id % 3 === 2
  const count = dual ? [-1, 1] : [0]
  // Vacuum-jacketed storage cassettes hang from a continuous dorsal spine.
  const w = dual ? 0.586 : 1.116,
    y = dual ? 2.108 : 2.562
  const top = y + w
  for (const side of count) {
    const x = side * 0.621
    const m = side < 0 ? r.paint : r.frost ? 0xc1cbd2 : blend(r.ivory, chrome, 0.41)
    const P = (z: number): V => [x, y, z]
    r.pod(
      m,
      [
        [-4.245, x, y, w * 0.252, w * 0.252],
        [-4.106, x, y, w * 0.683, w * 0.683],
        [-3.872, x, y, w * 0.939, w * 0.939],
        [-3.492, x, y, w, w],
        [0.282, x, y, w, w],
        [0.706, x, y, w * 0.949, w * 0.949],
        [1.128, x, y, w * 0.639, w * 0.639],
        [1.238, x, y, w * 0.133, w * 0.133],
      ],
      0.995,
      metal,
      0,
      Math.PI * 2,
      40,
    )
    flange(r, P(-4.214), [0, 0, -1], w * 0.427, r.trim)
    for (const [j, z] of [-3.267, -1.879, -0.873, 0.144].entries()) {
      r.disc(
        j === 1 ? r.accent : steel,
        P(z),
        fore,
        [
          [-0.065, w + 0.018],
          [0.065, w + 0.018],
        ],
        40,
      )
      if (!r.near) continue
      for (const k of signs) {
        r.disc(
          alloy,
          P(z + k * 0.066),
          fore,
          [
            [-0.011, w + 0.028],
            [0.01, w + 0.028],
          ],
          40,
        )
        r.box(iron, x + k * (w + 0.043), y, z, 0.127, 0.195, 0.209, 0.017)
      }
      for (let i = 0; i < 20; i++) {
        const a = i * Math.PI * 0.1
        const n: V = [Math.cos(a), Math.sin(a), 0]
        r.screw(add(P(z), mul(n, w + 0.019)), n, 0.022)
      }
    }
    // Crown valves inside sacrificial roll hoops. A perforated keel
    // doubles as a service path between the two main ports.
    for (const z of [-2.784, -0.166]) {
      r.pipe(iron, [x, top - 0.13, z], [x, top + 0.047, z], w * 0.293, 20)
      flange(r, [x, top + 0.034, z], up, w * 0.289, r.paint)
    }
    for (const s of signs) {
      const k = x + s * w * 0.462
      r.beam(r.trim, [k, top + 0.05, -3.157], [k, top + 0.05, 0.384], 0.083, 0.095)
      for (const z of [-3.088, -1.582, 0.34])
        r.beam(steel, [k, top + 0.054, z], [k + s * 0.073, top - 0.369, z], 0.087, 0.076)
      if (!r.near) continue
      r.pipe(brass, [k, top + 0.129, -3.188], [k, top + 0.129, 0.383], 0.037)
      for (const z of [-2.142, -0.941])
        r.pipe(alloy, [k, top + 0.129, z], [k, top + 0.129, z + 0.081], 0.058)
    }
  }
  r.g.roof(tile.grating, 0, top + 0.025, -1.536, dual ? 0.388 : 0.697, 3.629, chrome)
  for (const s of signs) {
    const x = s * 1.204,
      side: V = [s, 0, 0]
    r.cheek(
      r.dark,
      s,
      x,
      [
        [1.238, 1.896],
        [0.837, 2.246],
        [-3.204, 2.227],
        [-4.128, 1.846],
        [-3.803, 1.223],
        [0.844, 1.241],
      ],
      0.243,
      0.059,
      carbon,
      0.092,
    )
    for (const z of [-3.243, 0.172]) {
      r.cheek(
        r.paint,
        s,
        s * 1.322,
        [
          [z - 0.347, 1.378],
          [z - 0.356, 2.187],
          [z - 0.099, y + 0.28],
          [z + 0.141, y + 0.231],
          [z + 0.439, 1.411],
        ],
        0.163,
        0.037,
        0,
        0.064,
      )
      if (r.near) {
        r.socket(steel, [s * 1.323, y + 0.111, z], side, 0.111)
        for (const h of [1.552, 1.734, 1.921]) r.screw([s * 1.324, h, z - 0.047], side, 0.021)
      }
    }
    tag(r, s, s * 1.27, 1.961, -1.85, 1.535)
    for (let j = 0; j < (r.near ? 4 : 1); j++) {
      const v = 1.415 + j * 0.122
      r.hose(
        j === 2 ? brass : steel,
        [
          [s * 0.391, 1.73, -4.362],
          [s * 0.956, v, -4.393],
          [s * 1.184, v, -4.159],
          [s * 1.354, v, -3.566],
          [s * 1.357, v, 0.748],
          [s * 1.188, v + 0.126, 1.106],
          [s * 0.569, v + 0.146, 1.238],
        ],
        0.047,
        9,
      )
      if (r.near)
        for (const z of [-2.772, -1.421, -0.419])
          r.pipe(alloy, [s * 1.36, v, z], [s * 1.36, v, z + 0.093], 0.063)
    }
    if (r.near) {
      for (const z of [-2.688, -1.338, -0.332])
        r.box(iron, s * 1.417, 1.586, z, 0.062, 0.523, 0.059, 0.022)
      for (let j = 0; j < 3; j++) {
        const x = s * (1.184 + j * 0.052)
        r.hose(
          j === 1 ? r.accent : graphite,
          [
            [x, 1.899, -3.264],
            [x, 2.158, -2.656],
            [x, 2.216, -2.491],
            [x, 2.218, -0.563],
            [x, 2.04, -0.277],
            [x, 1.872, 0.092],
          ],
          0.024,
        )
      }
    }
  }
  // Offset crew pod leaves space beside the nose for a retracting
  // umbilical, heat exchanger and pressure-monitoring face.
  r.pod(
    r.dark,
    [
      [1.211, 0.7, 1.827, 0.423, 0.317],
      [1.477, 0.713, 1.953, 0.589, 0.61],
      [3.534, 0.716, 1.797, 0.548, 0.501],
      [4.193, 0.699, 1.526, 0.458, 0.287],
    ],
    0.444,
    0,
  )
  hosePack(r, 1, 0.819, 1.89, 2.721, 0.503)
  r.g.roof(tile.equipment, 0.662, 2.58, 1.901, 0.732, 0.956, chrome)
  if (r.near) {
    for (let j = 0; j < 9; j++) {
      const z = 1.449 + 0.124 * j,
        y = 2.571 - 0.082 * (z - 1.48)
      r.box(alloy, 0.738, y, z, 0.691, 0.05, 0.053, 0.01)
    }
    for (let j = 0; j < 3; j++)
      flange(r, [(j - 1) * 0.351, 1.686, -4.339], [0, 0, -1], 0.141, j === 2 ? r.accent : steel)
    r.hose(
      brass,
      [
        [0.543, 2.454, 1.645],
        [0.366, 2.574, 1.343],
        [0.281, 2.791, 1.036],
        [0.251, top * 0.911, 0.754],
        [0.246, top + 0.083, 0.329],
      ],
      0.039,
    )
  }
}

// Exposed hose drum with a ratchet guard and paired relief couplings. The
// winding occupies an actual bay and changes sides with the hydraulic pack.
function hoseBay(r: Rig, s: number, z: number, y: number) {
  const n: V = [s, 0, 0]
  const a = z - 0.131
  r.cheek(
    graphite,
    s,
    s * 1.433,
    [
      [z - 0.476, y - 0.284],
      [z - 0.385, y + 0.321],
      [z + 0.432, y + 0.326],
      [z + 0.398, y - 0.279],
    ],
    0.033,
    0.018,
    carbon,
    0.049,
  )
  r.pipe(steel, [s * 1.428, y, a], [s * 1.457, y, a], 0.329, 32)
  r.pipe(r.accent, [s * 1.448, y, a], [s * 1.497, y, a], 0.292, 32)
  r.pipe(iron, [s * 1.468, y, a], [s * 1.518, y, a], 0.103, 17)
  if (!r.near) return
  for (let i = 0; i < 4; i++) {
    const radius = 0.132 + i * 0.041
    r.disc(
      i === 0 ? brass : blend(r.accent, steel, 0.194),
      [s * 1.48, y, a],
      n,
      [
        [0.007, radius - 0.019],
        [0.027, radius - 0.016],
        [0.034, radius],
        [0.029, radius + 0.015],
        [0.008, radius + 0.02],
      ],
      28,
    )
  }
  for (let i = 0; i < 3; i++) {
    const t = (i * Math.PI * 2) / 3 + 0.223
    const pt = (d: number): V => [s * 1.534, y + d * Math.sin(t), a + d * Math.cos(t)]
    r.beam(r.stripe, pt(0.049), pt(0.307), 0.041, 0.042)
    r.screw(pt(0.223), n, 0.016)
  }
  r.socket(alloy, [s * 1.532, y, a], n, 0.081)
  for (const k of signs)
    r.socket(k > 0 ? brass : steel, [s * 1.453, y + 0.128 * k, z + 0.326], n, 0.094)
  r.side(tile.equipment, chrome, s * 1.446, y - 0.219, z - 0.377, 0.141, 0.099, s)
}

export function service(r: Rig) {
  // Longitudinal foam reservoirs, split jackets and elevating monitor.
  const permit = r.id % 2 === 0
  const frontZ = permit ? 0.963 : 0.669
  r.pod(
    r.paint,
    [
      [-4.266, 0, 1.822, 0.947, 0.392],
      [-3.813, 0, 2.002, 1.16, 0.641],
      [-0.588, 0, 2.218, 1.162, 0.536],
      [frontZ, 0, 1.842, 0.892, 0.412],
    ],
    0.512,
  )
  for (const s of signs) {
    const x = s * 0.847,
      side: V = [s, 0, 0]
    r.pod(
      r.id % 3 === 1 ? r.paint : r.id % 3 === 2 ? blend(r.ivory, r.paint, 0.29) : r.ivory,
      [
        [-4.341, x, 2.234, 0.192, 0.241],
        [-4.101, x, 2.318, 0.41, 0.482],
        [-2.864, x, 2.452, 0.496, 0.618],
        [-0.529, x, 2.343, 0.537, 0.687],
        [0.523, x, 2.207, 0.459, 0.576],
        [1.217, x, 1.857, 0.332, 0.294],
      ],
      0.715,
    )
    flange(r, [x, 2.22, -4.302], [0, 0, -1], 0.216, steel)
    r.cheek(
      iron,
      s,
      s * 1.364,
      [
        [-4.093, 1.657],
        [-3.756, 2.357],
        [-0.16, 2.492],
        [0.658, 2.075],
        [0.317, 1.469],
        [-3.462, 1.418],
      ],
      0.392,
      0.051,
      carbon,
      0.091,
    )
    for (let j = 0; j < 3; j++) {
      const z = -3.158 + j * 1.214
      const b = 1.431 + j * 0.021
      r.cheek(
        j === 1 ? r.paint : r.trim,
        s,
        s * 1.422,
        [
          [z - 0.56, b + 0.019],
          [z - 0.462, b + 0.829],
          [z + 0.541, b + 0.857],
          [z + 0.475, b + 0.07],
        ],
        0.081,
        0.021,
        0,
        0.027,
      )
      if (j === ((r.id + (s > 0 ? 1 : 0)) % 2) + 1) {
        hoseBay(r, s, z, b + 0.42)
        continue
      }
      r.side(
        j === 0 && !r.copper ? tile.grating : tile.shutter,
        chrome,
        s * 1.433,
        b + 0.42,
        z,
        0.835,
        0.577,
        s,
      )
      if (r.near) {
        for (const k of signs) r.screw([s * 1.436, b + 0.765, z + 0.396 * k], side, 0.022)
        r.strip(
          [s * 1.44, b + 0.776, z - 0.294],
          [s * 1.44, b + 0.782, z + 0.243],
          side,
          0.028,
          j === 1 ? signal : diode,
        )
        r.box(alloy, s * 1.456, b + 0.184, z, 0.051, 0.048, 0.384, 0.012)
      }
    }
    tag(r, s, s * 1.336, 2.561, -1.621, 1.53)
    if (!r.near) continue
    r.pipe(steel, [x, 3.011, -2.966], [x, 3.02, -0.621], 0.081)
    for (let j = 0; j < 3; j++) {
      const v = x + s * 0.108 * j
      r.hose(
        j === 1 ? brass : rubber,
        [
          [v, 2.278, -4.137],
          [v, 2.709, -3.661],
          [v, 2.946, -3.273],
          [v, 3.055, -2.246],
          [v, 3.039, -0.688],
          [v, 2.769, -0.254],
          [v * 0.7, 2.489, 0.112],
        ],
        0.043,
      )
    }
    for (const z of [-3.527, -2.681, -0.879, -0.267])
      r.box(r.paint, x, 2.947, z, 0.558, 0.194, 0.096, 0.027)
    r.hose(
      r.dark,
      [
        [s * 1.413, 1.497, 0.353],
        [s * 1.26, 1.66, 0.888],
        [s * 1.229, 1.71, 2.812],
        [s * 0.998, 1.588, 3.667],
      ],
      0.056,
    )
  }
  r.pipe(iron, [0, 2.46, -2.713], [0, 3.134, -2.713], 0.415, 20)
  r.pipe(r.trim, [0, 3.118, -2.713], [0, 3.513, -2.626], 0.321, 16)
  const end = permit ? 0.319 : -0.612
  r.pipe(steel, [0, 3.447, -2.811], [0, 3.532, end], 0.167, 16)
  r.pipe(r.paint, [0, 3.517, end - 0.312], [0, 3.532, end + 0.088], 0.242, 18, 0.187)
  flange(r, [0, 3.531, end + 0.074], fore, 0.182, alloy)
  if (!r.near) return
  for (const s of signs) {
    r.socket(r.paint, [s * 0.301, 3.303, -2.713], [s, 0, 0], 0.164)
    r.hose(
      brass,
      [
        [s * 0.202, 3.184, -2.764],
        [s * 0.292, 3.065, -2.429],
        [s * 0.27, 3.024, -1.694],
        [s * 0.156, 3.266, -1.17],
        [s * 0.131, 3.491, -0.998],
      ],
      0.038,
    )
    for (let j = 0; j < 6; j++) r.screw([s * 0.12, 3.357, -2.116 + j * 0.165], [s, 0, 0], 0.021)
  }
  for (let j = 0; j < 6; j++)
    r.pipe(
      j % 2 ? r.accent : steel,
      [0, 3.483, -1.94 + j * 0.183],
      [0, 3.483, -1.866 + j * 0.183],
      0.199,
      14,
    )
  cameraHead(r, [0, 3.24, end - 0.166], 0.091)
  r.end(tile.equipment, alloy, 0, 1.818, -4.284, 0.966, 0.482, -1)
}

export function tug(r: Rig) {
  // Articulated twin rails capture a landing gear pin in the open throat.
  const x = -0.732
  r.pod(
    steel,
    [
      [-3.214, 0, 1.237, 1.187, 0.214],
      [-2.476, 0, 1.298, 1.317, 0.314],
      [-0.814, 0, 1.341, 1.029, 0.282],
      [1.827, 0, 1.255, 0.929, 0.226],
    ],
    0.517,
  )
  for (const s of signs) {
    const p = s * 0.968
    r.pod(
      r.paint,
      [
        [-3.212, p, 1.428, 0.307, 0.113],
        [-2.736, p, 1.468, 0.376, 0.227],
        [-1.141, p, 1.44, 0.356, 0.207],
        [2.511, p, 1.314, 0.329, 0.162],
        [3.038, p, 1.087, 0.224, 0.113],
      ],
      0.507,
    )
    r.cheek(
      r.paint,
      s,
      s * 1.473,
      [
        [3, 1.136],
        [2.328, 1.543],
        [-2.696, 1.709],
        [-3.078, 1.379],
        [-2.56, 0.956],
        [2.311, 0.953],
      ],
      0.313,
      0.042,
      0,
      0.087,
    )
    tag(r, s, s * 1.488, 1.373, 0.383, 1.34)
    r.beam(iron, [s * 0.206, 1.016, 1.779], [s * 0.484, 0.71, 3.096], 0.186, 0.294)
    r.pipe(steel, [s * 0.488, 0.419, 3.061], [s * 0.488, 0.921, 3.061], 0.136, 14)
    if (!r.near) continue
    for (let j = 0; j < 12; j++) {
      const z = -2.417 + 0.186 * j
      r.beam(steel, [s * 1.506, 1.21, z], [s * 1.506, 1.529, z - 0.126], 0.059, 0.041)
    }
    for (let i = 0; i < 3; i++) {
      const z = 1.392 + i * 0.217
      r.socket(i === 0 ? brass : alloy, [s * 1.481, 1.278, z], [s, 0, 0], 0.099)
    }
    r.pipe(alloy, [s * 0.268, 0.847, 2.195], [s * 0.462, 0.662, 2.998], 0.055, 14)
    r.hose(
      brass,
      [
        [s * 0.393, 0.851, 2.314],
        [s * 0.481, 0.937, 2.452],
        [s * 0.519, 0.958, 2.681],
        [s * 0.482, 0.852, 3.038],
      ],
      0.019,
    )
    r.strip([s * 1.489, 1.379, 2.569], [s * 1.489, 1.205, 2.814], [s, 0, 0], 0.041, scan)
  }
  r.cover(
    r.trim,
    1.631,
    [
      [x - 0.436, -2.59],
      [x + 0.297, -2.586],
      [x + 0.51, -2.084],
      [x + 0.487, 1.159],
      [x - 0.212, 1.639],
      [x - 0.461, 1.238],
    ],
    0.319,
    0.044,
  )
  r.g.roof(tile.grating, x, 1.643, -0.465, 0.714, 2.833, alloy)
  flange(r, [0, 1.618, -2.331], up, 0.488, r.accent)
  r.pipe(steel, [0, 1.683, -2.34], [0, 2.214, -2.34], 0.134, 16)
  r.pipe(r.paint, [0, 2.089, -2.34], [0, 2.221, -2.34], 0.271, 16)
  if (!r.near) return
  for (let j = 0; j < 3; j++) {
    const q = x - 0.251 + j * 0.202
    r.hose(
      j === 2 ? brass : graphite,
      [
        [q, 1.55, -2.36],
        [q, 1.74, -1.883],
        [q, 1.787, -1.741],
        [q, 1.781, 0.971],
        [q, 1.612, 1.243],
      ],
      0.066,
    )
    for (const z of [-1.631, -0.321, 0.979])
      r.pipe(chrome, [q, 1.784, z], [q, 1.784, z + 0.124], 0.081, 10)
  }
  r.end(tile.checker, chrome, 0, 0.66, 3.322, 0.429, 0.104)
}

export function plow(r: Rig) {
  // Diverging heated blades running on a three-pin suspension. Their
  // trailing scoops continue below the drive into replaceable wear shoes.
  const levels = r.near ? 12 : 3
  for (const s of signs) {
    const at = (k: number, t: number): V => [
      s * (0.014 + k * 1.587),
      0.103 + t * 1.531,
      4.261 - 0.658 * k + 0.227 * Math.cos(t * 2 * Math.PI),
    ]
    for (let i = 0; i < levels; i++) {
      const t = i / levels,
        q = (i + 1) / levels
      const row = [at(0, t), at(1, t), at(1, q), at(0, q)]
      const band = t >= 2 / 3 && r.id % 2 === 0
      r.skin(
        i === 0 ? alloy : band ? r.trim : blend(r.paint, r.ivory, 0.164 + 0.087 * (r.id % 3)),
        row,
        [s, 0, 1],
        metal,
      )
      r.flat(
        steel,
        row.map((p) => add(p, [0, 0, -0.06])),
        [0, 0, -1],
      )
    }
    // Box the blade edge and route the stiffeners behind the curved scoop.
    // A straight spar from lip to shoe would protrude through the snow face.
    const behind = (k: number, t: number, d: number): V => add(at(k, t), [0, 0, -d])
    for (const k of [0, 1]) {
      for (let i = 0; i < levels; i++) {
        const a = i / levels,
          b = (i + 1) / levels
        r.flat(steel, [at(k, a), at(k, b), behind(k, b, 0.06), behind(k, a, 0.06)], [k ? s : -s, 0, 0])
      }
    }
    const apex = at(1, 1)
    r.pipe(r.accent, apex, add(apex, [0, 0.636, 0]), 0.039, 10)
    r.pipe(alloy, add(apex, [0, 0.553, 0]), add(apex, [0, 0.734, 0]), 0.056, 10)
    r.beam(iron, at(0, 0.024), at(1, 0.024), 0.122, 0.086)
    r.beam(r.dark, at(0, 0.984), at(1, 0.984), 0.087, 0.124)
    const piston = behind(0.566, 0.514, 0.152)
    const reaction = behind(0.391, 0.32, 0.181)
    r.beam(r.trim, [s * 0.781, 1.11, 2.362], piston, 0.228, 0.214)
    r.beam(steel, behind(0.32, 0.483, 0.137), behind(0.692, 0.483, 0.137), 0.152, 0.14)
    r.pipe(steel, [s * 0.419, 0.56, 2.693], reaction, 0.138)
    r.beam(r.trim, reaction, piston, 0.121, 0.149)
    if (!r.near) continue
    for (let j = 0; j < 12; j++) {
      const k = (j + 0.213) / 12
      r.screw(add(at(k, 0.067), [0, 0, 0.008]), fore, 0.037)
      r.screw(add(at(k, 0.934), [0, 0, 0.008]), fore, 0.019)
    }
    for (const k of r.id % 2 ? [0.096, 0.32, 0.562, 0.775, 0.965] : [0.113, 0.39, 0.687, 0.934]) {
      for (let i = 0; i < levels; i++) {
        const a = i / levels,
          b = (i + 1) / levels
        const w = 0.024
        const n: V = [-s, 0, -1]
        r.flat(
          r.accent,
          [
            behind(k - w, a, 0.131),
            behind(k - w, b, 0.131),
            behind(k + w, b, 0.131),
            behind(k + w, a, 0.131),
          ],
          n,
        )
        for (const t of signs) {
          const e = k + t * w
          r.flat(
            r.trim,
            [behind(e, a, 0.057), behind(e, b, 0.057), behind(e, b, 0.131), behind(e, a, 0.131)],
            [s * t, 0, 0],
          )
        }
      }
      r.pipe(chrome, [s * 0.649, 0.993, 2.846], behind(k, 0.547, 0.107), 0.032)
    }
    r.strip(
      add(at(0.017, 0.923), [0, 0, 0.031]),
      add(at(0.972, 0.923), [0, 0, 0.031]),
      fore,
      0.024,
      signal,
    )
    r.hose(
      brass,
      [
        [s * 0.329, 1.112, 2.614],
        [s * 0.447, 1.33, 2.99],
        [s * 0.637, 1.164, 3.183],
        [s * 0.803, 1.115, 3.618],
      ],
      0.041,
    )
  }
  r.pod(
    r.trim,
    [
      [-4.458, 0, 2.112, 0.641, 0.373],
      [-3.827, 0, 2.066, 0.964, 0.686],
      [-1.362, 0, 2.09, 1.123, 0.724],
      [-0.651, 0, 1.994, 0.746, 0.542],
    ],
    0.61,
  )
  for (const s of signs) {
    const x = s * 1.246
    r.pod(
      r.paint,
      [
        [-4.393, x, 1.873, 0.194, 0.416],
        [-3.724, x, 1.927, 0.293, 0.592],
        [-1.316, x, 2.012, 0.281, 0.613],
        [-0.431, x, 1.735, 0.126, 0.176],
      ],
      0.736,
    )
    tag(r, s, s * 1.533, 2.074, -2.27, 1.611)
    flange(r, [x, 1.79, -4.292], [0, 0, -1], 0.347, iron)
    if (!r.near) continue
    for (let j = 0; j < 6; j++) {
      const z = -3.783 + j * 0.339
      r.beam(steel, [s * 1.363, 2.476, z], [s * 0.876, 2.731, z + 0.169], 0.078, 0.067)
    }
    r.hose(
      r.accent,
      [
        [s * 1.284, 1.592, -4.071],
        [s * 1.466, 1.611, -2.933],
        [s * 1.426, 1.749, -1.301],
        [s * 1.224, 1.82, -0.41],
        [s * 1.037, 1.717, 0.531],
      ],
      0.067,
    )
  }
  r.cover(
    steel,
    2.823,
    [
      [-0.48, -3.949],
      [0.477, -3.949],
      [0.756, -3.437],
      [0.6, -1.258],
      [-0.55, -1.254],
      [-0.716, -3.414],
    ],
    0.19,
    0.052,
  )
  r.g.roof(tile.grating, 0, 2.834, -2.664, 1.013, 2.257, chrome)
  const issue = r.id % 4
  if (issue === 0) {
    if (r.near) for (const z of [-3.181, -2.149]) flange(r, [0, 2.843, z], up, 0.421, steel)
  } else if (issue === 3) {
    // Glare-ice clearance rig. A gimballed scanner faces the newly
    // cleared surface behind the blade and moves with the rigid deck.
    const aft: V = [0, 0, -1]
    r.pipe(iron, [0, 2.81, -3.002], [0, 2.959, -3.002], 0.449, 18, 0.389)
    r.pipe(r.accent, [0, 2.941, -3.002], [0, 3.066, -3.002], 0.331, 18)
    r.pipe(steel, [-0.454, 3.239, -3.004], [0.454, 3.239, -3.004], 0.196, 17)
    r.pod(
      r.paint,
      [
        [-3.739, 0, 3.118, 0.331, 0.152],
        [-3.403, 0, 3.216, 0.411, 0.243],
        [-2.87, 0, 3.28, 0.396, 0.268],
        [-2.613, 0, 3.229, 0.32, 0.13],
      ],
      0.614,
      0,
      0,
      Math.PI * 2,
      24,
    )
    for (const sign of signs) {
      const x = sign * 0.418
      r.beam(r.trim, [sign * 0.226, 2.967, -2.96], [x, 3.257, -2.981], 0.162, 0.191)
      if (!r.near) continue
      r.socket(steel, [x, 3.241, -3.004], [sign, 0, 0], 0.128, 0.087)
      cameraHead(r, [sign * 0.148, 3.117, -3.745], 0.105, aft)
      r.hose(
        rubber,
        [
          [x, 3.209, -2.896],
          [x, 3.154, -2.598],
          [sign * 0.325, 3.048, -2.454],
          [sign * 0.252, 2.803, -2.258],
        ],
        0.037,
      )
    }
    if (r.near) flange(r, [0, 2.843, -1.906], up, 0.338, alloy)
  } else {
    // A removable cradle takes either two brine bottles or a single
    // larger accumulator. Flexible lines descend into the heater jacket.
    const radius = issue === 1 ? 0.303 : 0.479
    const y = 2.914 + radius
    for (const z of [-3.411, -1.832]) {
      r.box(r.trim, 0, 2.891, z, 1.419, 0.182, 0.196, 0.029)
    }
    for (const x of issue === 1 ? [-0.359, 0.359] : [0]) {
      const point = (z: number): V => [x, y, z]
      r.pod(
        issue === 1 ? r.ivory : r.paint,
        [
          [-3.974, x, y, 0.092, 0.092],
          [-3.812, x, y, 0.756 * radius, 0.756 * radius],
          [-3.577, x, y, radius, radius],
          [-1.741, x, y, radius, radius],
          [-1.522, x, y, 0.701 * radius, 0.711 * radius],
          [-1.357, x, y, 0.126, 0.126],
        ],
        0.972,
        metal,
        0,
        Math.PI * 2,
        24,
      )
      for (const z of [-3.411, -1.832]) {
        r.pipe(r.trim, point(z - 0.057), point(z + 0.057), radius + 0.017, 21)
        if (!r.near) continue
        r.pipe(alloy, point(z - 0.023), point(z + 0.023), radius + 0.024, 24)
        for (const e of signs) {
          const u = x + e * (radius - 0.066)
          r.beam(steel, [u, 2.896, z], [u, y - 0.109, z], 0.077, 0.106)
          r.screw([x + e * radius, y, z], [e, 0, 0], 0.025)
        }
      }
      if (!r.near) continue
      flange(r, point(-3.966), [0, 0, -1], 0.128, brass)
      for (const e of signs) {
        const u = x + e * 0.108
        r.hose(
          rubber,
          [
            [x, y, -1.387],
            [u, y - 0.043, -1.23],
            [u, y - 0.137, -1.128],
            [u, y - 0.238, -1.112],
            [u, 2.824, -1.173],
            [u, 2.726, -1.394],
          ],
          0.043,
        )
      }
    }
  }
}
