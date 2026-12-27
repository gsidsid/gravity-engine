import { tile } from '../../port/kit'
import { type Finish, type Point, plate, rect, rail } from '../transfer/folds'
import { angle, high, ray, rise, steps } from '../civic/winding.ts'
import { sides, type Bench } from './frames'

// A single low-cost survey drawing per complete installation. It uses
// the same landing surfaces, track centres and overhead mounting planes
// as the fully detailed Works modules. All dimensions are metres.
export function silhouette(d: Bench) {
  const { top, front, end, leg, dark, steel, strip, seal, glass, chalk, light } = d
  const box = (
    x: number, z: number, base: number, height: number, w: number, depth: number,
    m: Finish = leg, cut = 0,
  ) => plate(top, rect(x - w, x + w, -z - depth, -z + depth, cut),
    base, height, steel, m, 0, steel, base > 0 ? dark : undefined)
  const upright = (x: number, z: number, h: number, w: number, size: number) =>
    box(x, z, 0, h, w, size, leg, Math.min(0.146, w * 0.33))
  const housing = (x: number, z: number, y: number, w: number, h: number, depth: number) => {
    const shape = rect(x - w, x + w, y - h, y + h, Math.min(0.415, h * 0.484))
    plate(front, shape, z - depth, z + depth, steel, leg, 0, steel, dark)
  }
  const line = (a: number, b: number, y: number, z: number, gauge: number, m: Finish) =>
    rail(front, [[a, y], [b, y]], gauge, z - gauge * 0.5, z + gauge * 0.5, m, dark, seal)
  switch (d.stop.id) {
    case 'post':
      line(-8.788, 8.788, 3.931, 0, 0.561, steel)
      line(-8.79, 8.79, 4.466, -0.197, 0.289, strip)
      for (const [x, w] of [[1.1, 1.669], [4.49, 1.422], [7.39, 1.253]]) {
        housing(x, 0, 4.054, w, 0.556, x === 4.49 ? 1.022 : 0.619)
        box(x + 0.427, 0, 4.324, 5.211, 0.203, 0.612, dark)
      }
      for (const x of [-7.959, -1.555]) box(x, 0, 3.811, 5.228, 0.118, 0.421, dark)
      upright(-4.216, 0.531, 2.613, 1.321, 0.712)
      front.applique(tile.shutter, 0x867569, -5.218, -3.264, 0.722, 2.218, 1.338)
      break
    case 'glycol':
      for (const s of sides) line(-4.038, 4.038, 5.174, s * 0.315, 0.434, steel)
      for (const x of [-2.583, 0.114, 2.697]) {
        housing(x, 0, 5.397, 0.765, 0.52, 0.646)
        box(x, 0, 5.253, 6.267, 0.431, 0.591, dark)
      }
      box(2.697, 0, 4.126, 5.219, 0.217, 0.247, strip)
      break
    case 'ash':
      line(-3.913, 3.913, 5.551, -0.066, 0.571, steel)
      housing(0, 0, 5.218, 2.717, 1.377, 1.262)
      for (const s of sides) {
        box(2.78 * s, 0, 4.993, 6.918, 0.261, 0.61, dark)
        upright(1.418 * s, 0.06, 2.543, 0.219, 0.291)
        housing(1.418 * s, 0.286, 2.127, 0.282, 0.289, 0.262)
        line(1.418 * s - 0.164, 1.418 * s + 0.164, 2.179, 0.551, 0.104, light)
      }
      break
    case 'express':
      box(-2.911, 0, 3.275, 3.712, 3.422, 0.736, steel)
      for (const x of [-5.713, -3.531, -2.291, -0.109]) box(x, 0, 3.333, 4.642, 0.149, 0.58, dark)
      for (const x of [1.572, 4.551]) {
        box(x, 0, 3.721, 4.637, 0.619, 0.554, leg, 0.201)
        housing(x, 0, 3.721, 0.633, 0.312, 0.579)
      }
      for (const s of sides) box(4.551 + s * 0.366, 0, 2.971, 3.761, 0.089, 0.523, dark)
      upright(-2.281, 0.188, 1.94, 0.668, 0.475)
      break
    case 'sounder':
      housing(0, 0, 5.803, 2.468, 1.213, 1.613)
      for (const s of sides) {
        box(1.944 * s, 0, 6.729, 7.256, 0.267, 0.497, dark)
        upright(-0.776 + s * 0.651, 0.307, 1.19, 0.238, 0.691)
      }
      line(-1.312, -0.24, 0.916, 0.326, 0.143, strip)
      upright(1.971, 0.496, 2.565, 0.138, 0.213)
      housing(1.971, 0.593, 2.127, 0.392, 0.284, 0.239)
      break
    case 'lift':
      for (const s of sides) {
        upright(0.923 * s, -1.362, 7.18, 0.297, 0.54)
        upright(1.896 * s, 2.646, 4.379, 0.311, 0.489)
      }
      box(0, -1.357, 6.547, 7.192, 1.589, 0.538, leg, 0.217)
      box(0, 2.646, 3.173, 4.397, 2.113, 0.514, steel)
      box(0, -2.261, 2.221, 4.8, 0.856, 0.541, dark)
      line(-1.532, 1.532, 3.506, 3.171, 0.141, light)
      break
    case 'drift': {
      const z = 0.492
      for (const s of sides) {
        const q = -z + s * 0.321
        rail(top, [[-10.34, q], [7.66, q]], 0.121, 0, 0.192, steel, dark)
        rail(top, [[0.677, q], [2.056, q], [3.816, q + 1.76], [10.34, q + 1.76]],
          0.096, 0, 0.189, leg, seal)
      }
      for (const [x, w] of [[-9.16, 1.143], [-6.42, 1.536], [-3, 1.811]])
        box(x, z, 0.151, x < -4 ? 0.611 : 0.42, w, 0.617, dark, 0.147)
      // Open V-section ore hopper and a standing inspection car. Preserve
      // the large shadow under the hopper and the outrigger scales.
      for (const s of sides) {
        rail(end(1), [[-z + s * 0.087, 0.567], [-z + s * 0.798, 1.278], [-z + s * 0.798, 1.721]],
          0.109, -7.499, -5.341, leg, dark, steel)
        line(-7.555, -5.285, 1.732, z + s * 0.796, 0.104, strip)
        const u = -9.16 + s * 0.844
        box(u, z, 0.473, 1.536, 0.089, 0.586, steel)
      }
      for (const x of [-7.548, -5.291])
        plate(end(1), [[-z - 0.159, 0.591], [-z + 0.159, 0.591], [-z + 0.741, 1.173],
          [-z + 0.741, 1.654], [-z - 0.741, 1.654], [-z - 0.741, 1.173]],
          x - 0.075, x + 0.075, leg, steel, 0, steel, dark)
      if (d.ice) box(-6.42, z, 1.617, 1.997, 1.138, 0.85, chalk, 0.229)
      if (d.dry) box(-6.42, z, 0.597, 1.869, 0.089, 0.697, strip)
      line(-10.061, -8.302, 1.437, z - 0.559, 0.089, steel)
      if (d.ice || d.dry) box(-9.166, z, 1.489, 1.731, 1.074, 0.699, leg, 0.16)
      upright(4.031, z - 2.871, 1.364, 0.321, 0.311)
      rail(front, [[4.049, 1.061], [4.049, 1.763], [4.643, 2.357]], 0.141, -2.495, -2.302, strip, dark, seal)
      upright(8.966, z - 1.76, 1.267, 1.29, 0.637)
      upright(-3.719, z - 1.791, 2.43, 0.241, 0.289)
      break
    }
    case 'crosscut': {
      const z = -2.476
      upright(-4.611, z, 0.561, 2.146, 1.793)
      // Keep the landing open. The cabin is offset aft, with an
      // uninterrupted loading route between the front posts.
      box(-4.611, z - 0.921, 0.491, 2.732, 1.816, 0.607, leg, 0.416)
      front.applique(tile.ribbon, 0x586b76, -5.883, -3.339, 1.219, 2.44, z - 0.221)
      box(-4.611, z, 2.613, 2.946, 1.947, 1.529, d.ice ? chalk : leg, 0.58)
      for (const s of sides) {
        const u = -4.611 + 1.622 * s
        box(u, z + 0.817, 0.482, 2.843, 0.106, 0.128, steel)
        box(u, z + 0.082, 0.524, d.ice ? 2.713 : 1.401, 0.114, 1.112, d.ice ? glass : dark)
        line(u - 0.192, u + 0.192, 2.785, z + 1.203, 0.109, light)
      }
      if (d.dry) for (let i = 0; i < 4; i++)
        box(-5.808 + 0.801 * i, z, 2.902, 3.102, 0.201, 1.362, steel)
      line(-2.621, 6.438, 0.317, z, 0.476, steel)
      upright(5.487, z, 1.336, 1.261, 0.684)
      housing(3.277, z, 0.666, 0.817, 0.492, 0.498)
      front.applique(tile.vent, 0x675d4e, 4.862, 6.313, 0.337, 1.139, z + 0.761)
      for (const s of sides) line(-2.461, 2.427, 0.694, z + s * 0.209, 0.171, dark)
      for (const x of [-2.117, 0.043, 2.168]) upright(x, z, 0.784, 0.123, 0.52)
      box(-4.611, 1.0935, 0.289, 0.5625, 1.011, 1.75, steel)
      for (const s of sides) {
        const u = -4.611 + s * 0.947
        for (const v of [-0.419, 2.571]) box(u, v, 0.426, 2.713, 0.072, 0.079, steel)
        rail(end(1), [[-2.739, 1.627], [0.502, 1.627]], 0.107, u - 0.059, u + 0.059, strip, dark, steel)
        rail(end(1), [[-2.685, 2.631], [0.507, 2.631]], 0.151, u - 0.085, u + 0.085, leg, dark, steel)
      }
      box(-4.611, 1.109, 2.651, 2.892, 1.021, 1.608, leg, 0.257)
      break
    }
    case 'threshold':
      for (const s of sides) {
        box(s * 3.065, 3.97, 0.513, 4.169, 0.213, 2.132, leg, 0.176)
        const q = s * 1.065 + 0.047
        rail(end(1), [[-1.339, 1.609], [6.316, 1.124]], 0.092, q - 0.062, q + 0.062, steel, leg, dark)
        for (let j = 0; j < 4; j++)
          box(q, 1.201 - 2.426 * j, 0.511 - 0.153 * j, 1.637 - 0.153 * j, 0.051, 0.053, dark)
      }
      line(-2.876, 2.876, 3.741, 6.193, 0.153, light)
      box(0, 3.97, 3.725, 4.426, 3.437, 2.317, steel, 0.647)
      for (let j = -2; j <= 2; j++) box(1.146 * j, 4.973, 0.514, 1.691, 0.187, 0.838)
      rail(end(1), [[-1.361, 0.547], [6.421, 0.063]], 0.093,
        -1.113, 1.207, leg, steel, dark)
      break
    case 'bridge':
      for (const s of sides) {
        box(1.49 * s, -3.096, 0.14, 3.276, 0.146, 2.632, glass)
        const u = 0.704 * s
        rail(end(1), [[-4.611, 0.693], [-3.311, 1.993], [-1.551, 1.993], [-0.251, 0.693]],
          0.149, u - 0.069, u + 0.069, strip, steel, dark)
        rail(end(1), [[-4.614, 1.968], [-0.254, 1.968]], 0.116, u - 0.057, u + 0.057, dark, steel, seal)
        for (const z of [0.361, 4.527]) box(u, z, 0.619, 2.02, 0.078, 0.081, steel)
        for (const z of [-5.312, -3.294, -1.14]) box(1.497 * s, z, 0.147, 3.314, 0.179, 0.137, leg)
      }
      box(0, -3.096, 3.158, 3.724, 1.742, 2.814, leg, 0.357)
      box(0, 2.438, 0.177, 0.713, 0.783, 2.333, steel)
      break
    case 'davit': {
      const path: Point[] = [[2.371, 3.222], [2.371, 4.443], [0.231, 6.583], [-3.114, 6.583]]
      rail(end(1), path, 0.393, 1.213, 2.027, strip, steel, dark)
      box(1.651, 2.997, 4.084, 6.589, 0.097, 0.141, dark)
      // Keep every tread, the rising outside rail and the full transfer
      // landing on their real datums, even in the survey model.
      const x = -2.872
      upright(x, 0, 4.396, 0.271, 0.277)
      const point = (i: number, r: number, h: number) => {
        const p = ray(i, r, h)
        p[0] += x
        return p
      }
      const foot = (i: number, r: number): Point => {
        const [u, , z] = point(i, r, 0)
        return [u, -z]
      }
      const lip = (i: number) => point(i, 1.57, rise * i + 1.101)
      for (let i = 0; i < steps; i++) {
        const a = i + 0.003, b = i + 0.997, h = (i + 1) * rise
        plate(top, [foot(a, 0.21), foot(a, 1.61), foot(b, 1.61), foot(b, 0.21)],
          h - 0.109, h, d.ice ? chalk : d.dry ? strip : steel, leg, 0, steel, dark)
        d.g.g.beam(d.ice ? steel : strip, lip(i), lip(i + 1), 0.088, 0.092)
        if (!(i % 2)) d.g.g.beam(steel, point(i, 1.57, Math.max(0, h - 0.19)), lip(i), 0.093, 0.093)
        if (i % 2 || i > 17 || !(d.ice || d.dry && i % 6)) continue
        const c = i + 1.969
        plate(top, [foot(i + 0.042, 1.566), foot(i + 0.042, 1.668), foot(c, 1.668), foot(c, 1.566)],
          Math.max(0.046, h - 0.317), Math.min(h + (d.ice ? 1.917 : 1.586), 4.403),
          steel, d.ice && i % 4 ? glass : leg, 0, steel, dark)
      }
      plate(top, [[x + Math.tan(angle(0)) * 1.577, -1.577], [-1.189, -1.577],
        [-1.189, -0.415], [x + Math.tan(angle(0)) * 0.415, -0.415]],
        high - 0.119, high, steel, leg, 0, steel, dark)
      for (const z of [0.458, 1.542]) {
        const u = x + z * Math.tan(angle(0))
        line(u - 0.022, -1.244, 4.339, z, 0.087, steel)
        box(-1.315, z, 3.166, 4.352, 0.059, 0.06, leg)
      }
      break
    }
    case 'relief':
      box(-0.863, -0.614, 0, 0.381, 1.279, 0.618, dark, 0.127)
      box(-0.863, -0.604, 0.343, 0.623, 1.147, 0.566, chalk, 0.144)
      box(-1.713, -0.609, 0.621, 0.892, 0.231, 0.433, steel, 0.126)
      for (const x of [-2.097, 0.382]) box(x, -0.614, 0.214, 1.693, 0.051, 0.608, leg)
      box(-0.863, -0.639, 1.583, 1.786, 1.281, 0.567, leg, 0.108)
      line(-1.956, -0.478, 1.643, -0.021, 0.139, light)
      upright(-3.471, 0.432, 1.817, 0.379, 0.483)
      box(1.583, -0.218, 0.817, 1.314, 0.363, 0.313, dark)
      box(3.053, -0.431, 0.812, 1.344, 0.396, 0.244, strip)
  }
}
