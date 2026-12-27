import { metal } from '../../../port/metalwork.ts'
import { X, Z, type V, type Coating } from '../../../vessel/geometry.ts'
import { forge, lateral, shade, skin, socketHead, tau } from '../form.ts'
import { bolt, darkSteel, zinc } from './hardware.ts'
import { black, bright, caution, rubber, sides, steel, type Plant } from './stock.ts'
import { roll } from './sheet.ts'

export const shaft: V = [0, 1.763, 0]
export const running = 1.093
const winding = metal.satin(0x484e50)

// Strand lay is measured continuously over two drops and a half-wrap so
// that the right lay neither changes direction nor jumps at a tangent.
// The six outer bundles are one corrugated, indexed skin. The four shaft
// sockets coincide with actual vertices at the centre of the cut ends.
function rope(p: Plant, x: number) {
  const y = shaft[1],
    wrap = Math.PI * running,
    drop = 46,
    n = 92,
    facets = 24
  const rows: V[][] = []
  for (let j = -drop; j <= n + drop; j++) {
    const phi = (Math.max(0, Math.min(j, n)) * Math.PI) / n
    const z = Math.cos(phi),
      h = Math.sin(phi)
    const base = j < 0 ? (1 + j / drop) * y : j > n ? (1 - (j - n) / drop) * y : y
    const distance =
      j < 0 ? (1 + j / drop) * y : j > n ? y + wrap + ((j - n) / drop) * y : y + (wrap * j) / n
    rows.push(
      Array.from({ length: facets }, (_, i): V => {
        const theta = (i * tau) / facets,
          lay = 6 * (theta - (distance * tau) / 0.389)
        const r = 0.026 - 0.0037 * (0.5 + 0.5 * Math.cos(lay)) ** 2
        return [
          x + r * Math.sin(theta),
          base === 0 ? 0 : base + (running + r * Math.cos(theta)) * h,
          (running + r * Math.cos(theta)) * z,
        ]
      }),
    )
  }
  skin(p.g, rows, (j, k) => shade(winding, 0.91 + 0.171 * Math.cos(j * 0.827 + k * 1.57)), true)
  for (const s of sides) {
    const ring = s === 1 ? rows[0] : rows.at(-1)!
    const at: V = [x, 0, s * running]
    for (let i = 0; i < facets; i++) p.g.face([at, ring[i], ring[(i + 1) % facets]], black, [0, -1, 0])
  }
}

const at = (r: number, a: number, u = 0): V => [u, shaft[1] + Math.cos(a) * r, Math.sin(a) * r]
function spoke(p: Plant, k: number) {
  const { g, panel } = p
  const a = (tau * k) / 7 + 0.22,
    c = Math.cos(a),
    s = Math.sin(a)
  const radial: V = [0, c, s],
    tangent: V = [0, -s, c]
  const enamel = shade(panel, 0.95 + 0.041 * Math.cos(k * 13.93))
  // Torque webs are thickest at the hub. The swept toe is wider at the
  // rim to spread load across the two independent rope landings.
  forge(
    g,
    enamel,
    shaft,
    [radial, tangent, X],
    [
      [0.292, 0.147, 0.219, 0, 0, 3.8],
      [0.356, 0.131, 0.211, 0.013, 0, 3.6],
      [0.408, 0.092, 0.171, 0.027, 0, 3.7],
      [0.477, 0.07, 0.136, 0.052, 0, 4],
      [0.616, 0.064, 0.114, 0.103, 0, 4.2],
      [0.753, 0.07, 0.127, 0.141, 0, 4],
      [0.847, 0.081, 0.16, 0.174, 0, 3.5],
      [0.904, 0.136, 0.212, 0.184, 0, 3.4],
      [0.947, 0.152, 0.226, 0.191, 0, 3.4],
    ],
    20,
    (j, i) => shade(enamel, 0.94 + 0.083 * Math.cos(i * 0.61) + 0.033 * Math.sin(j * 0.49)),
  )
  const center: V = [0, shaft[1] + c * 0.405 - s * 0.035, s * 0.405 + c * 0.035]
  g.band(black, center, -0.181, 0.181, 0.058, 0, 0.011, 16)
  g.band(steel, center, -0.197, 0.197, 0.041, 0, 0.006, 12)
  for (const side of sides) {
    const norm: V = [side, 0, 0]
    bolt(p, [side * 0.196, center[1], center[2]], norm, 0.039)
    const rib = (r: number, q: number, h: number): V => [
      h * side,
      shaft[1] + c * r - s * q,
      s * r + c * q,
    ]
    g.beam(darkSteel, rib(0.489, 0.059, 0.112), rib(0.625, 0.101, 0.106), 0.044, 0.056, 0.009)
    g.beam(zinc, rib(0.619, 0.098, 0.107), rib(0.831, 0.168, 0.144), 0.034, 0.042, 0.009)
  }
}

export function sheave(p: Plant) {
  const { g, trim, frame } = p
  // Continuous double-groove casting. Each groove bottoms just above
  // the deformed rope radius, with a drain rebate between the grooves.
  roll(
    p,
    frame,
    shaft,
    lateral,
    [
      [-0.327, 0.912, 0.76],
      [-0.345, 0.932, 0.79],
      [-0.35, 0.973, 0.9],
      [-0.35, 1.076, 1],
      [-0.347, 1.112, 1.1],
      [-0.338, 1.126, 1.24],
      [-0.317, 1.137, 1.08],
      [-0.295, 1.14, 0.9],
      [-0.26, 1.135, 0.79],
      [-0.241, 1.113, 0.89],
      [-0.228, 1.084, 1.23],
      [-0.184, 1.081, 0.87],
      [-0.166, 1.075, 0.61],
      [-0.153, 1.07, 0.49],
      [-0.143, 1.069, 0.41],
      [-0.133, 1.07, 0.49],
      [-0.118, 1.075, 0.61],
      [-0.097, 1.081, 0.71],
      [-0.04, 1.081, 0.95],
      [-0.017, 1.064, 0.71],
      [0, 1.064, 0.63],
      [0.019, 1.064, 0.62],
      [0.039, 1.081, 0.77],
      [0.099, 1.081, 0.72],
      [0.118, 1.075, 0.64],
      [0.133, 1.07, 0.46],
      [0.143, 1.069, 0.39],
      [0.153, 1.07, 0.47],
      [0.166, 1.075, 0.59],
      [0.184, 1.081, 0.76],
      [0.228, 1.084, 1.09],
      [0.241, 1.113, 0.89],
      [0.26, 1.135, 0.79],
      [0.295, 1.14, 0.9],
      [0.317, 1.137, 1.17],
      [0.338, 1.126, 1.2],
      [0.347, 1.112, 1.13],
      [0.35, 1.076, 1.01],
      [0.35, 0.973, 0.91],
      [0.345, 0.932, 0.76],
      [0.327, 0.912, 0.71],
      [0.317, 0.909, 0.63],
      [0, 0.909, 0.58],
      [-0.317, 0.909, 0.6],
      [-0.327, 0.912, 0.76],
    ],
    80,
  )
  g.band(steel, shaft, -0.373, 0.374, 0.355, 0.143, 0.021, 40)
  g.band(bright, shaft, -0.974, 0.931, 0.17, 0, 0.011, 32)
  for (let i = 0; i < 7; i++) spoke(p, i)
  for (const s of sides) {
    const norm: V = [s, 0, 0]
    rope(p, s * 0.143)
    for (const [u, r, t, coat] of [
      [0.343, 0.321, 0.061, trim],
      [0.358, 0.255, 0.046, rubber],
      [0.391, 0.218, 0.072, steel],
      [0.443, 0.194, 0.057, black],
      [0.339, 0.969, 0.023, zinc],
      [0.34, 1.048, 0.032, trim],
      [0.343, 1.086, 0.024, darkSteel],
    ] as [number, number, number, Coating][]) {
      const min = u * s - t * 0.5,
        max = u * s + t * 0.5
      g.band(coat, shaft, min, max, r, r < 0.4 ? r - 0.066 : r - 0.022, 0.005, r < 0.4 ? 32 : 64)
    }
    for (let i = 0; i < 14; i++) {
      const a = (tau * i) / 14 + 0.232
      socketHead(g, at(0.289, a, 0.372 * s), norm, 0.0215, bright)
      bolt(p, at(1.001, a, 0.349 * s), norm, 0.033)
      if (i % 2 === 0) {
        const start = at(1.064, a + 0.049, s * 0.351),
          end = at(1.064, a + 0.116, s * 0.351)
        g.beam(i === 2 ? caution : steel, start, end, 0.023, 0.014, 0.003)
      }
    }
  }
}

// Spring-applied calliper shoe. The hand release locks into either
// detent on the outer side, away from the running rope.
export function shoe(p: Plant) {
  const { g, panel, frame, accent } = p
  const base: V = [1.062, 1.654, -0.392]
  g.band(steel, shaft, 0.881, 1.234, 0.433, 0, 0.018, 48)
  g.band(darkSteel, shaft, 0.894, 0.923, 0.442, 0.417, 0.006, 48)
  g.band(rubber, shaft, 1.144, 1.204, 0.438, 0.411, 0, 48)
  g.band(bright, shaft, 1.217, 1.244, 0.416, 0.341, 0.008, 48)
  g.band(frame, shaft, 1.201, 1.739, 0.226, 0, 0.019, 32)
  g.band(panel, shaft, 1.285, 1.602, 0.251, 0.208, 0.022, 32)
  g.band(rubber, shaft, 1.599, 1.641, 0.24, 0.197, 0.01, 24)
  g.band(zinc, shaft, 1.706, 1.818, 0.175, 0, 0.011, 24)
  g.band(bright, shaft, 1.788, 1.883, 0.154, 0, 0.019, 24)
  g.band(frame, shaft, 1.872, 1.912, 0.119, 0, 0.01, 24)
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10
    bolt(p, at(0.302, a, 1.233), X, 0.041)
    const q = at(0.221, a, 1.297),
      r = at(0.221, a, 1.583)
    g.beam(zinc, q, r, 0.053, 0.077, 0.007)
  }
  for (let j = 0; j < 6; j++) socketHead(g, at(0.096, (j * tau) / 6, 1.911), X, 0.008, bright)
  forge(
    g,
    frame,
    base,
    lateral,
    [
      [-0.257, 0.169, 0.114, 0, 0, 4],
      [-0.252, 0.189, 0.129, 0, 0, 4.1],
      [-0.198, 0.217, 0.152, 0.017, 0.021, 4.3],
      [0.167, 0.225, 0.161, 0.002, 0.01, 4.2],
      [0.217, 0.178, 0.13, -0.011, 0.01, 4.2],
    ],
    32,
  )
  for (const s of sides) {
    g.band(black, base, s * 0.211 - 0.015, s * 0.211 + 0.018, 0.167, 0.039, 0.006, 24)
    g.pipe(
      accent,
      [base[0] + s * 0.2, base[1], base[2]],
      [base[0] + s * 0.26, base[1], base[2]],
      0.126,
      24,
      0.086,
    )
    socketHead(g, [base[0] + s * 0.259, base[1], base[2]], [s, 0, 0], 0.043)
  }
  const lever: V = [1.064, 0, -0.452]
  g.pipe(black, [lever[0], 1.496, lever[2]], [lever[0], 2.149, lever[2]], 0.079, 20)
  g.pipe(zinc, [1.072, 1.912, -0.449], [1.072, 2.159, -0.449], 0.053, 16)
  g.pipe(accent, [0.937, 2.139, -0.451], [1.24, 2.139, -0.451], 0.042, 16)
  g.band(rubber, [0, 2.139, -0.451], 0.916, 1.005, 0.048, 0.031, 0.006, 16)
  g.band(rubber, [0, 2.139, -0.451], 1.164, 1.26, 0.048, 0.031, 0.006, 16)
  g.pipe(darkSteel, [1.193, 1.767, -0.371], [1.193, 1.767, -0.248], 0.076, 16)
  bolt(p, [1.193, 1.767, -0.248], Z, 0.045)
}
