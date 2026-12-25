// Foam response and snow clearance have different sight lines, attachment
// points and crew stations. Dimensions in metres in the common +Z chassis.
import type { V } from '../vessel/geometry'
import { tile } from '../port/kit'
import {
  type Rig,
  type Station,
  signs,
  steel,
  iron,
  graphite,
  gasket,
  alloy,
  chrome,
  brass,
  rubber,
  fore,
  carbon,
  glass,
  metal,
  scan,
  diode,
  signal,
} from './shop'
import { beacon, cameraHead } from './optics'

const tau = 2 * Math.PI

// Staggered single-seat pressure cells either side of the fixed ground
// monitor. The monitor must clear the roof turret even in its stowed pose.
function blister(r: Rig, side: number, driver: boolean, high: boolean) {
  const x = side * 0.698
  const y = driver ? 2.185 : high ? 2.421 : 2.093
  const tip = driver ? 4.314 : high ? 3.722 : 3.519
  const b = driver ? 1.464 : 1.285
  const w = driver ? 0.508 : 0.457
  const h = driver ? 0.776 : high ? 0.675 : 0.563
  const paint = driver ? r.paint : r.trim
  const face: V = [side, 0, 0]
  // A sprung keel runs into the riser behind each pressure bulkhead.
  r.pod(
    paint,
    [
      [0.315, x, 1.981, 0.327, 0.368],
      [0.638, x, 2.134, w * 0.874, 0.576],
      [1.132, x, y - 0.119, w * 0.991, 0.774],
      [1.938, x, y - 0.362, w + 0.056, y - 1.66],
      [tip - 0.763, x, y - 0.379, w * 0.956, y - 1.64],
      [tip - 0.284, x, y - 0.408, w * 0.714, 0.294],
      [tip + 0.017, x, y - 0.449, w * 0.399, 0.154],
    ],
    0.576,
    0,
    0,
    tau,
    24,
  )
  // One uninterrupted laminated visor. Locate the sill, sealing rail and
  // aft hoop from the same sections at both tessellation levels.
  const frame: Station[] = [
    [b - 0.251, x, y - 0.073, w * 0.939, h * 0.833],
    [b, x, y, w, h],
    [b + 0.494, x, y, w * 1.017, h * 0.989],
    [tip - 1.075, x, y - 0.072, w * 0.988, h * 0.876],
    [tip - 0.568, x, y - 0.156, w * 0.892, h * 0.602],
    [tip - 0.229, x, y - 0.218, w * 0.665, h * 0.344],
    [tip - 0.081, x, y - 0.256, w * 0.467, h * 0.172],
    [tip, x, y - 0.297, w * 0.293, 0.062],
  ]
  r.pod(0x172631, frame, 0.8, driver === r.copper ? 8 : glass, 0, tau, 36)
  r.pod(
    paint,
    [
      [0.388, x, 2.109, w * 0.62, 0.272],
      [0.638, x, y + 0.06, w * 0.817, h * 0.734],
      [b - 0.138, x, y, w + 0.026, h + 0.04],
      [b + 0.088, x, y, w + 0.04, h + 0.059],
      [b + 0.126, x, y, w + 0.017, h + 0.027],
    ],
    0.718,
    0,
    0,
    tau,
    24,
  )
  const hoop = (z: number, a: number, b: number, c: number, m: number) => {
    r.pod(
      m,
      [
        [z - 0.022, x, a, b, c],
        [z, x, a, b + 0.013, c + 0.015],
        [z + 0.045, x, a, b + 0.015, c + 0.018],
        [z + 0.071, x, a, b, c],
      ],
      0.8,
      metal,
      0,
      tau,
      24,
    )
  }
  hoop(b + 0.129, y, w + 0.009, h + 0.013, graphite)
  const rail = (e: number, offset: number, dy: number): V[] =>
    frame.map(([z, mid, elev, a]) => [mid + e * (a + offset), elev + dy, z])
  for (const e of signs) {
    const belt = rail(e, 0.009, -0.041)
    r.hose(driver ? r.stripe : r.paint, belt, 0.067, r.near ? 10 : 4)
    if (r.near) {
      r.hose(gasket, rail(e, 0.003, 0.033), 0.019, 7)
      r.hose(alloy, rail(e, 0.004, -0.113), 0.021, 7)
    }
  }
  // Recessed access spine and rearward-raked exterior hinge.
  const outer = x + side * (w + 0.074)
  r.cheek(
    paint,
    side,
    outer,
    [
      [0.55, 1.693],
      [0.941, y + 0.348],
      [b + 0.039, y + 0.461],
      [b + 0.133, y + 0.258],
      [b - 0.079, 1.773],
      [0.772, 1.613],
    ],
    0.224,
    0.028,
    0,
    0.084,
  )
  r.cheek(
    r.stripe,
    side,
    outer + side * 0.004,
    [
      [0.849, y + 0.027],
      [0.902, y + 0.167],
      [b + 0.103, y + 0.223],
      [b + 0.108, y + 0.093],
    ],
    0.039,
    0.005,
  )
  r.side(tile.number, chrome, outer + side * 0.011, y - 0.194, 1.133, 0.339, 0.187, side)
  if (driver) {
    const z = b - 0.137
    r.pipe(iron, [x, y + h - 0.116, z], [x, y + h + 0.064, z], 0.212, 16)
    beacon(r, x, y + h + 0.047, z, high)
  }
  if (!r.near) return
  hoop(b + 0.552, y - 0.006, w * 1.018, h * 0.996, r.trim)
  const p: V = [outer + side * 0.012, y + 0.317, b - 0.132]
  r.socket(steel, p, face, 0.092)
  r.socket(steel, [outer + side * 0.013, 1.798, 0.864], face, 0.064)
  for (const v of [
    [b + 0.024, 1.895],
    [0.731, 1.813],
    [1.002, y + 0.231],
  ]) {
    r.screw([outer + side * 0.003, v[1], v[0]], face, 0.022)
  }
  const tab = driver ? tip - 0.347 : tip - 0.339
  r.pipe(iron, [x, y - 0.486, tab], [x, y - 0.326, tip - 0.014], 0.116, 14, 0.099)
  cameraHead(r, [x, y - 0.374, tip + 0.027], 0.097)
  // A recessed line of sight along the visor, with a guard under the
  // protruding optic and an emergency pull in the outer sill.
  r.hose(
    steel,
    [
      [x + side * 0.463, y - 0.193, tip - 1.146],
      [x + side * 0.442, y - 0.242, tip - 0.606],
      [x + side * 0.32, y - 0.392, tip - 0.187],
      [x + side * 0.159, y - 0.512, tip + 0.054],
      [x - side * 0.162, y - 0.512, tip + 0.054],
      [x - side * 0.331, y - 0.405, tip - 0.253],
    ],
    0.027,
  )
  for (const v of [tip - 1.02, tip - 1.341])
    r.pipe(steel, [x + side * (w - 0.097), y - 0.198, v], [outer, y - 0.191, v], 0.044)
  r.pipe(brass, [outer, y - 0.191, tip - 1.339], [outer, y - 0.191, tip - 1.023], 0.023)
  r.beam(r.trim, [x, y - 0.412, tip - 0.057], [x, y - 0.607, tip - 0.14], 0.167, 0.193)
  r.strip(
    [x - 0.142, y - 0.523, tip + 0.085],
    [x + 0.142, y - 0.523, tip + 0.085],
    fore,
    0.021,
    driver ? diode : scan,
  )
}

function winchPack(r: Rig, s: number) {
  // Remote winch and foam roller replace the observer seat on the solo unit.
  const x = s * 0.717
  const side: V = [s, 0, 0]
  r.pod(
    r.trim,
    [
      [0.47, x, 1.922, 0.34, 0.372],
      [1.155, x, 1.951, 0.565, 0.712],
      [2.389, x, 1.826, 0.54, 0.557],
      [3.31, x, 1.734, 0.477, 0.453],
      [3.934, x, 1.59, 0.31, 0.242],
    ],
    0.533,
    carbon,
    0,
    tau,
    24,
  )
  r.cheek(
    r.paint,
    s,
    s * 1.293,
    [
      [0.764, 1.698],
      [1.221, 2.582],
      [2.18, 2.461],
      [2.64, 1.695],
      [2.097, 1.491],
      [0.974, 1.552],
    ],
    0.247,
    0.031,
    0,
    0.095,
  )
  r.cheek(
    r.stripe,
    s,
    s * 1.302,
    [
      [1.758, 2.496],
      [2.062, 2.448],
      [2.512, 1.695],
      [2.174, 1.619],
    ],
    0.043,
    0.009,
  )
  const z = 2.761
  const y = 2.34
  // Open spool in a fork, restrained on both ends of a common axle.
  r.pipe(rubber, [x - 0.394, y, z], [x + 0.394, y, z], 0.401, 26)
  for (const e of signs) {
    const end = x + e * 0.41
    r.pipe(r.paint, [end - e * 0.025, y, z], [end + e * 0.038, y, z], 0.473, 26)
    r.beam(steel, [end, y - 0.001, z], [end, 1.734, 3.459], 0.146, 0.153)
    // Stepped hub on the outside of the fork pivot. Keep the drum
    // between the two flanges instead of covering these brake shoes.
    const axis: V = [e, 0, 0]
    const pivot: V = [end + e * 0.074, y, z]
    r.pipe(r.trim, [end + e * 0.033, y, z], pivot, 0.228, 19, 0.197)
    r.socket(alloy, pivot, axis, 0.143)
    if (r.near) {
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        r.screw([end + e * 0.039, y + 0.384 * Math.sin(a), z + 0.384 * Math.cos(a)], axis, 0.024)
      }
    }
  }
  r.socket(steel, [s * 1.293, 2.104, 1.454], side, 0.191)
  r.beam(r.stripe, [x - 0.38, 1.652, 3.906], [x + 0.37, 1.652, 3.906], 0.13, 0.16)
  if (!r.near) return
  for (let j = 0; j < 11; j++) {
    const u = x + (j - 5) * 0.069
    r.pipe(j === 2 || j === 9 ? brass : r.dark, [u - 0.031, y, z], [u + 0.032, y, z], 0.423, 24)
  }
  r.hose(
    brass,
    [
      [x + 0.273, y + 0.114, z + 0.37],
      [x + 0.26, 2.271, 3.255],
      [x + 0.22, 1.99, 3.624],
      [x + 0.184, 1.763, 3.91],
      [x + 0.11, 1.665, 3.944],
    ],
    0.043,
  )
  for (const e of signs) r.socket(steel, [x + e * 0.281, 1.656, 3.985], fore, 0.076)
  r.side(tile.equipment, alloy, s * 1.305, 1.762, 1.566, 0.491, 0.222, s)
}

export function rescue(r: Rig) {
  const issue = r.id % 3,
    lead = issue === 1 ? 1 : -1
  blister(r, lead, true, issue === 1)
  if (issue === 2) winchPack(r, -lead)
  else blister(r, -lead, false, issue === 1)
  // The low attack nozzle has a separate feed from the roof monitor.
  r.pod(
    r.trim,
    [
      [0.54, 0, 1.741, 0.653, 0.47],
      [2.594, 0, 1.521, 0.984, 0.38],
      [3.53, 0, 1.426, 0.872, 0.316],
      [4.398, 0, 1.267, 0.52, 0.185],
    ],
    0.513,
    carbon,
    0,
    tau,
    24,
  )
  r.pipe(rubber, [0, 2.527, 0.239], [0, 1.833, 3.948], 0.153, 16)
  r.pipe(r.paint, [0, 1.964, 3.263], [0, 1.769, 4.094], 0.181, 16)
  r.pipe(iron, [0, 1.766, 3.906], [0, 1.777, 4.257], 0.19, 18, 0.139)
  r.pipe(alloy, [0, 1.777, 4.242], [0, 1.777, 4.284], 0.136)
  r.pipe(gasket, [0, 1.777, 4.282], [0, 1.777, 4.293], 0.097)
  r.beam(steel, [0, 1.533, 4.129], [0, 1.734, 4.127], 0.19, 0.187)
  r.strip([-0.362, 1.309, 4.405], [0.362, 1.309, 4.405], fore, 0.043, scan)
  if (!r.near) return
  for (let i = 1; i <= 8; i++) {
    const z = 0.644 + 0.291 * i,
      y = 2.527 - 0.187 * (z - 0.239)
    r.pipe(i === 2 || i === 7 ? brass : alloy, [0, y, z], [0, y - 0.019, z + 0.101], 0.174, 16)
  }
  for (const s of signs) {
    r.socket(steel, [s * 0.167, 1.788, 4.027], [s, 0, 0], 0.094)
    r.socket(steel, [s * 0.249, 1.219, 4.398], fore, 0.074)
  }
}

// The deicer is a suspended one-piece heated observation cell. Horizontal
// sections tilt down over the plough, preserving the sight line to its apex.
// Rotate the longitudinal loft to +Y and shear it about Z, with the inverse
// transpose on smooth normals. The arm pivots are outside the pressure hull.
export function iceBridge(r: Rig) {
  const issue = r.id % 4
  const slope = [0.151, 0.255, 0.192, 0.082][issue]
  const lift = [0.038, 0.171, 0.09, -0.074][issue]
  const shift = [0, -0.134, 0.138, 0][issue]
  const center = 1.09 + shift
  const height = (y: number, z: number) => y + lift - slope * (z - center)
  const power = issue === 2 ? 0.818 : 0.641
  const point = (a: number, h: number, z: number, w: number, d: number): V => {
    const f = (v: number) => Math.sign(v) * Math.abs(v) ** power
    const along = z + shift + d * f(Math.cos(a))
    return [w * f(Math.sin(a)), height(h, along), along]
  }
  const tier = (m: number, k: number, profile: [number, number, number, number][]) => {
    const { pos, norm } = r.g.g
    const first = pos.length
    r.pod(
      m,
      profile.map(([h, z, w, d]): Station => [h, 0, -(z + shift), w, d]),
      power,
      k,
      0,
      tau,
      36,
    )
    for (let i = first; i < pos.length; i += 3) {
      const z = -pos[i + 1],
        y = pos[i + 2]
      pos[i + 1] = height(y, z)
      pos[i + 2] = z
      const a = norm[i],
        b = norm[i + 2],
        c = slope * b - norm[i + 1]
      const f = 1 / Math.hypot(a, b, c)
      norm[i] = a * f
      norm[i + 1] = b * f
      norm[i + 2] = c * f
    }
  }
  tier(r.trim, carbon, [
    [1.878, 1.071, 0.524, 1.161],
    [2.038, 1.162, 0.864, 1.477],
    [2.354, 1.234, 1.042, 1.581],
    [2.519, 1.25, 1.145, 1.634],
  ])
  tier(r.paint, 0, [
    [2.195, 1.177, 1.01, 1.565],
    [2.409, 1.257, 1.167, 1.701],
    [2.508, 1.244, 1.186, 1.692],
    [2.571, 1.23, 1.154, 1.657],
  ])
  tier(gasket, carbon, [
    [2.518, 1.215, 1.161, 1.674],
    [2.58, 1.225, 1.173, 1.672],
    [2.631, 1.222, 1.146, 1.655],
  ])
  tier(0x263233, issue < 2 ? glass : 8, [
    [2.58, 1.181, 1.139, 1.65],
    [2.754, 1.213, 1.183, 1.707],
    [2.997, 1.218, 1.213, 1.722],
    [3.199, 1.137, 1.167, 1.65],
    [3.342, 1.079, 1.089, 1.555],
  ])
  tier(graphite, carbon, [
    [3.254, 1.117, 1.159, 1.635],
    [3.32, 1.107, 1.164, 1.618],
    [3.378, 1.082, 1.105, 1.588],
  ])
  tier(issue === 1 ? r.dark : r.stripe, 0, [
    [3.312, 1.096, 1.172, 1.651],
    [3.446, 1.079, 1.148, 1.637],
    [3.544, 0.958, 0.981, 1.332],
    [3.615, 0.774, 0.714, 0.975],
  ])
  // Baffle the sight glass against snow glare. Narrow, amber working
  // lamps follow the lower rim outside the two sight lines to the blade.
  const rim = (angle: number) => point(angle, 2.423, 1.258, 1.189, 1.716)
  for (const e of signs) {
    const trim = (t: number) => rim(e * t)
    const a = issue === 1 ? 0.053 : 0.199
    const b = [0.681, 0.949, 1.117, 0.767][issue]
    const count = issue === 3 ? 3 : 5
    for (let j = 0; j < count; j++) {
      const start = a + ((b - a) * j) / count
      const end = a + ((b - a) * (j + 0.853)) / count
      r.strip(
        trim(start),
        trim(end),
        [e * Math.sin(start), 0, Math.cos(start)],
        issue === 2 ? 0.067 : 0.044,
        issue === 0 && j === 0 ? diode : signal,
      )
    }
    if (!r.near) continue
    const edge = (ang: number): V[] => [
      point(ang, 2.467, 1.25, 1.186, 1.693),
      point(ang, 2.608, 1.225, 1.172, 1.689),
      point(ang, 2.754, 1.213, 1.194, 1.718),
      point(ang, 2.997, 1.218, 1.225, 1.735),
      point(ang, 3.199, 1.137, 1.178, 1.66),
      point(ang, 3.328, 1.108, 1.168, 1.628),
    ]
    const theta = e * [0.856, 0.577, 0.907, 1.073][issue]
    r.hose(iron, edge(theta), 0.038, 10)
    r.hose(steel, edge(theta + 0.043 * e), 0.013, 7)
    const rail = (h: number, z: number, w: number, d: number) =>
      Array.from({ length: 13 }, (_, i) => point(e * i * 0.116, h, z, w, d))
    r.hose(iron, rail(2.535, 1.228, 1.185, 1.69), 0.035, 8)
    r.hose(alloy, rail(3.296, 1.102, 1.175, 1.657), 0.024, 7)
    if (issue === 2 || issue === 3) {
      // Protective top rail with a deicing line inside the seal.
      r.hose(r.paint, rail(3.416, 1.079, 1.159, 1.651), 0.062, 9)
      r.hose(brass, rail(3.347, 1.09, 1.177, 1.666), 0.016, 7)
    }
  }
  const eye: V = [0, height(2.265, 2.878 + shift), 2.878 + shift]
  r.beam(iron, [0, height(2.277, 2.529 + shift), 2.529 + shift], eye, 0.367, 0.202)
  if (r.near) {
    cameraHead(r, eye, 0.123)
    for (const t of signs) r.screw([t * 0.146, eye[1], eye[2] + 0.003], fore, 0.022)
  }
  const base = height(3.613, 0.661 + shift)
  r.pipe(iron, [0, base - 0.18, 0.661 + shift], [0, base + 0.052, 0.661 + shift], 0.323, 18)
  beacon(r, 0, base + 0.015, 0.661 + shift, issue % 2 === 1)
  for (const s of signs) {
    const n: V = [s, 0, 0]
    const lower: V = [s * 0.876, 1.285, 1.23],
      elbow: V = [s * 1.042, 1.939, 0.371 + shift]
    const front: V = [s * 1.047, height(2.364, 1.812 + shift), 1.812 + shift]
    const top: V = [s * 1.039, height(2.604, 0.465 + shift), 0.465 + shift]
    r.beam(steel, lower, elbow, 0.288, 0.293)
    r.beam(r.paint, elbow, top, 0.261, 0.194)
    r.beam(r.trim, lower, front, 0.221, 0.246)
    r.pipe(steel, [s * 1.002, 1.315, 0.097], front, 0.074, 13)
    r.pipe(r.trim, elbow, [s * 0.724, 1.9, 0.415 + shift], 0.194, 12)
    r.socket(alloy, elbow, n, 0.184, 0.088)
    // Thermal return trunks and sweeping rear quarter shutters.
    r.cheek(
      r.paint,
      s,
      s * 1.204,
      [
        [-0.521 + shift, 2.782 + lift],
        [-0.284 + shift, 3.442 + lift],
        [0.338 + shift, 3.528 + lift],
        [0.807 + shift, 2.621 + lift],
        [0.423 + shift, 2.323 + lift],
        [-0.226 + shift, 2.396 + lift],
      ],
      0.562,
      0.052,
      0,
      0.121,
    )
    r.cheek(
      r.stripe,
      s,
      s * 1.216,
      [
        [-0.284 + shift, 3.279 + lift],
        [0.41 + shift, 3.362 + lift],
        [0.481 + shift, 3.221 + lift],
        [-0.318 + shift, 3.135 + lift],
      ],
      0.035,
      0.012,
    )
    r.side(tile.vent, alloy, s * 1.217, 2.864 + lift, 0.091 + shift, 0.574, 0.316, s)
    // External shroud and a rear heat exchanger laid along the roof.
    const ventZ = issue === 0 ? 0.016 : issue === 2 ? 0.847 : 0.361
    const vz = ventZ + shift
    const vl = height(3.577, vz)
    r.pipe(r.trim, [s * 0.611, vl - 0.124, vz], [s * 0.611, vl + 0.041, vz], 0.214, 15, 0.181)
    r.pipe(steel, [s * 0.611, vl + 0.036, vz], [s * 0.611, vl + 0.071, vz], 0.146)
    if (r.near) r.g.roof(tile.grating, s * 0.611, vl + 0.074, vz, 0.199, 0.212, alloy)

    if (!r.near) continue
    const y = 2.096 + lift
    r.hose(
      brass,
      [
        [s * 1.27, 2.206, -1.379],
        [s * 1.163, 2.245, -0.748],
        [s * 1.086, 2.229, -0.571],
        [s * 1.163, 2.426, -0.261 + shift],
        [s * 1.146, 2.633, -0.136 + shift],
      ],
      0.046,
    )
    r.hose(
      graphite,
      [
        [s * 0.869, 1.356, -0.597],
        [s * 1.013, 1.548, -0.025],
        [s * 1.051, 1.732, 0.192 + shift],
        elbow,
      ],
      0.067,
    )
    r.hose(
      r.accent,
      [
        [s * 1.103, 2.523, 0.153 + shift],
        [s * 1.183, y + 0.19, 0.318 + shift],
        [s * 1.183, y, 0.341 + shift],
        [s * 1.099, y - 0.107, 0.413 + shift],
      ],
      0.036,
    )
    r.pipe(iron, lower, [s * 1.022, 1.364, 1.327], 0.163, 12)
    r.socket(r.paint, [s * 1.044, 1.397, 1.349], n, 0.132, 0.061)
    r.socket(iron, [s * 1.064, front[1], front[2]], n, 0.138)
    r.socket(steel, [s * 1.181, top[1], top[2]], n, 0.098)
    r.beam(
      steel,
      [s * 1.124, front[1] - 0.075, front[2] - 0.013],
      [s * 1.111, 1.412, 1.204],
      0.063,
      0.064,
    )
    for (const z of [-0.253, 0.327]) r.screw([s * 1.212, 3.141 + lift, z + shift], n, 0.024)
  }
}
