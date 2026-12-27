import { tile } from '../../port/kit'
import { type Point, plate, rect, rail } from '../transfer/folds'
import { barricade, carrier, sides, type Bench } from './frames'

function services(d: Bench) {
  const { front, top, dark, leg, steel, seal, strip, light, chalk, active } = d
  const id = d.stop.id
  if (id === 'sounder') return carrier(d, 7.22, 1.883)
  if (id === 'express') {
    carrier(d, 4.6, 1.117)
    // The skids sit on two isolated copper conductors on a test bench.
    // The inner contact gap is the same 732 mm as on the overhead unit.
    const x = 4.551
    const panel = rect(x - 1.131, x + 1.131, 0, 2.839, 0.228)
    plate(front, panel, -1.394, 1.483, leg, dark, 0.073, steel, dark)
    for (const s of sides) {
      const u = x + s * 0.366
      rail(top, [[u, -1.262], [u, 1.212]], 0.14, 2.81, 2.971, strip, steel)
    }
    front.applique(tile.vent, 0x635952, x - 0.934, x + 0.934, 0.269, 1.741, 1.534)
    if (active) {
      rail(front, [[x - 0.766, 2.354], [x + 0.766, 2.354]], 0.196, 1.431, 1.608, light, seal)
      // Each contact skid has its own isolator and a side withdrawal hatch.
      for (const s of sides) {
        const y = d.end(s), q = s * x + 1.131
        plate(y, rect(-1.149, 1.131, 0.271, 2.469, 0.243),
          q - 0.063, q + 0.113, leg, dark, 0.053, steel)
        const chase: Point[] = [[-0.899, 0.468], [-0.899, 1.793], [-0.476, 2.216], [0.898, 2.216]]
        rail(y, chase, 0.163, q + 0.064, q + 0.197, strip, seal)
        y.applique(tile.vent, 0x434642, -0.663, 0.704, 0.452, 1.647, q + 0.173)
        for (let j = 0; j < (d.close ? 7 : 4); j++)
          rail(y, [[-0.617, 0.544 + j * 0.151], [0.667, 0.544 + j * 0.151]],
            0.067, q + 0.137, q + 0.222, steel, dark)
        const u = x + s * 0.941
        rail(front, [[u, 0.324], [u, 2.454]], 0.108, 1.427, 1.644, steel, dark)
      }
      for (let j = 0; j < 6; j++) {
        const q = x - 0.838 + j * 0.289
        rail(front, [[q, 1.848], [q + 0.147, 1.995]], 0.107, 1.419, 1.558, strip, seal)
      }
    }
    return
  }
  if (id === 'post') {
    carrier(d, 5.2, 1.263)
    // The transfer wheel has two capped lateral outlets. The active
    // circuit runs end to end with the bypass above its westbound bore.
    for (const s of sides) {
      const z = -s * 1.113
      plate(top, rect(4.31, 4.67, z - 0.131, z + 0.131, 0.044),
        3.749, 4.087, strip, dark, 0.021, steel, dark)
    }
  } else if (id === 'ash') carrier(d, 6.88, 1.693)
  else {
    carrier(d, 6.22, 1.427)
    // Sump feeds directly into the drain. Nothing hangs from a
    // suspended station without a mechanical path back to the slab.
    const x = 2.697
    plate(top, rect(x - 0.473, x + 0.473, -0.573, 0.573, 0.148), 0, 0.783, dark, steel, 0.093)
    rail(front, [[x, 0.642], [x, 4.132]], 0.227, -0.112, 0.112, steel, dark, seal)
    if (active)
      for (const y of [1.413, 2.83, 3.986])
        rail(front, [[x - 0.17, y], [x + 0.17, y]], 0.124, -0.154, 0.154, strip, seal, dark)
  }
  const start = id === 'post' ? 8.757 : id === 'ash' ? 3.84 : 4.012
  const end = d.stop.size[0] / 2 - 0.56
  const level = id === 'post' ? 4.67 : id === 'ash' ? 6.076 : 5.523
  for (const s of sides) {
    const x = (end + start) * s / 2
    const w = (end - start) * 0.5
    const cover: Point[] = [
      [x - w, 0], [x + w, 0], [x + w, level - 0.134],
      [x + w - 0.134, level], [x - w + 0.134, level], [x - w, level - 0.134],
    ]
    plate(front, cover, -0.679, 0.869, steel, dark, 0, steel, seal)
    const u = x - s * w * 0.412
    rail(front, [[u, 0.381], [u, level - 0.434]], 0.193, 0.837, 0.928, strip, dark)
    if (!active) continue
    for (let j = 0; j < 4; j++) {
      const v = 0.526 + j * 0.589
      rail(front, [[u - 0.227, v], [u + 0.227, v]], 0.083, 0.813, 0.984, chalk, seal)
    }
  }
}

function landing(d: Bench) {
  const { front, top, end, dark, leg, steel, strip, seal, glass, light, active } = d
  switch (d.stop.id) {
    case 'lift': {
      carrier(d, 7.18, 2.173)
      // Keep the full rear stroke of the ballast open.
      plate(front, rect(-2.471, 2.471, 0, 7.463, 0.517), -3.374, -3.111, dark, leg, 0.074, steel, dark)
      for (const s of sides) {
        const x = s * 2.119
        plate(top, rect(x - 0.343, x + 0.343, -0.772, 3.293, 0.257), 0, 7.361, steel, leg, 0.123)
        rail(front, [[x, 0.574], [x, 6.726]], 0.219, 0.667, 0.826, strip, seal)
      }
      break
    }
    case 'davit': {
      // The 1.683 m landing runs from z .415 to 1.577 on its +X side.
      const face = rect(-1.189, 4.518, 0, 3.238)
      plate(front, face, -3.242, 1.612, leg, dark, 0, steel, dark)
      front.applique(tile.vent, 0x655e54, -0.818, 4.131, 0.262, 2.632, 1.687)
      barricade(d, end(1), -1.331, 3.101, 3.238, 4.296)
      barricade(d, front, -1.037, 4.138, 3.238, -3.094)
      break
    }
    case 'threshold': {
      plate(top, rect(-3.825, 3.825, -6.892, -1.288, 0.344), 0, 0.516, steel, dark)
      for (const s of sides) {
        const x = 2.521 * s
        barricade(d, front, x - 1.024, x + 1.024, 0.516, 1.641)
      }
      break
    }
    case 'bridge': {
      // Grade up to the two bearing shelves. The bridge crosses the
      // open inspection slot between them, not a solid paved panel.
      plate(top, rect(-2.329, 2.329, 0.093, 6.267, 0.119), 0, 0.162, steel, leg)
      plate(top, rect(-2.171, 2.171, -1.01, 0.158, 0.127), 0, 0.202, steel, dark)
      plate(top, rect(-2.171, 2.171, -5.989, -3.864, 0.127), 0, 0.202, steel, dark)
      for (const s of sides) {
        const x = s * 1.773
        rail(top, [[x, -4.418], [x, -0.764]], 0.44, 0, 0.231, strip, dark)
      }
      break
    }
    case 'crosscut': {
      const x = -4.611
      for (let i = 0; i < 3; i++) {
        const v = -2.8435 - 0.512 * i
        plate(top, rect(x - 1.352, x + 1.352, v - 0.512, v), 0, 0.5625 - 0.1875 * i, steel, dark)
      }
      break
    }
    case 'drift': {
      const line: Point[] = [[-9.912, -2.991], [2.143, -2.991], [2.63, -2.504], [9.774, -2.504]]
      rail(top, line, 0.331, 0, 0.279, strip, seal)
      // Two parking dogs lock the empty alpine skip's keel to the
      // pivot stands while the wagon is uncoupled at the weigh pan.
      if (active && !d.dry && !d.ice) {
        for (const s of sides) {
          const x = -6.42 + s * 1.093
          plate(top, rect(x - 0.12, x + 0.12, -0.594, -0.39, 0.034),
            0.645, 0.739, strip, dark, 0.019, steel, seal)
          plate(top, rect(x - 0.084, x + 0.084, -0.934, -0.05, 0.039),
            0.538, 0.658, steel, leg, 0.022, dark, seal)
        }
      }
      // Isolated operator stand guards the movable weigh pan.
      plate(front, rect(-4.147, -2.086, 0, 1.723, 0.243), 2.93, 3.319, leg, dark, 0.087, steel, seal)
      rail(front, [[-3.771, 1.277], [-2.415, 1.277]], 0.281, 3.207, 3.374, light, seal)
      break
    }
    case 'relief': {
      // Lockout records and the open tool wallet sit on a dry bench.
      plate(front, rect(-4.551, 4.551, 0, 2.907, 0.287), -2.531, -2.119, dark, leg, 0, steel, seal)
      for (const s of sides) {
        const x = s * 4.373
        plate(top, rect(x - 0.187, x + 0.187, -1.688, 2.379, 0.152), 0, 3.16, dark, steel)
      }
      plate(top, rect(-4.746, 4.746, -2.166, 2.737, 0.722),
        2.792, 3.372, steel, leg, 0.175, steel, dark)
      plate(top, rect(0.863, 3.957, -0.319, 1.057, 0.154), 0, 0.82, dark, steel, 0.056)
      rail(front, [[-3.893, 2.426], [3.901, 2.426]], 0.341, -2.197, -2.026, glass, dark)
      rail(front, [[-3.823, 2.474], [2.117, 2.474]], 0.058, -2.131, -1.973, light, seal)
      // The compact shelter vents behind the lockers. A separate
      // insulated trace carries heat or runoff to the outer steel edge.
      const feed: Point[] = [[-4.107, 0.976], [-0.517, 0.976], [0.179, 1.672], [4.161, 1.672]]
      rail(top, feed, 0.481, 3.321, 3.571, d.ice ? d.chalk : dark, steel)
      for (const s of sides) {
        const a = end(s)
        const web: Point[] = [[-1.407, 0.259], [-1.407, 2.035], [-0.79, 2.652], [1.352, 2.652]]
        rail(a, web, 0.208, 4.497, 4.684, leg, dark)
        if (!active) continue
        plate(a, rect(-1.034, 1.199, 0.438, 2.327, 0.317), 4.508, 4.63, dark, steel, 0.059, leg)
        a.applique(d.ice ? tile.vent : tile.ribbon, 0x415257, -0.782, 0.949, 0.849, 2.062, 4.689)
        for (let j = 0; j < (d.dry ? 6 : 3); j++) {
          const y = 0.947 + j * (d.dry ? 0.199 : 0.461)
          rail(a, [[-0.831, y], [0.998, y]], 0.076, 4.6, 4.776, steel, seal)
        }
        rail(a, web.slice(1), 0.064, 4.646, 4.748, strip, dark)
      }
      if (!active) break
      rail(top, feed, 0.139, 3.549, 3.641, strip, dark)
      for (let j = 0; j < (d.dry ? 12 : 7); j++) {
        const x = -3.629 + j * (d.dry ? 0.661 : 1.211)
        rail(top, [[x, -1.733], [x, 0.599]], d.dry ? 0.288 : 0.103, 3.324, 3.487, leg, dark)
      }
      const frame: Point[] = [[-4.368, 0.317], [-4.368, 2.371], [-3.826, 2.913],
        [3.826, 2.913], [4.368, 2.371], [4.368, 0.317]]
      rail(front, frame, 0.178, 1.529, 2.231, steel, dark, seal)
      rail(front, [[-3.787, 3.047], [3.839, 3.047]], 0.122, 2.089, 2.256, dark, steel)
      rail(front, [[1.026, 2.918], [3.673, 2.918]], 0.079, 2.192, 2.279, light, seal)
      front.applique(tile.rib, 0x545d5d, 0.937, 3.871, 1.112, 2.077, -2.017)
      for (let i = 0; i < 3; i++) {
        const x = 1.416 + i * 0.997
        plate(front, rect(x - 0.427, x + 0.427, 0.106, 0.674, 0.086),
          0.267, 0.374, leg, dark, 0.024, steel)
        rail(front, [[x - 0.217, 0.533], [x + 0.217, 0.533]], 0.09, 0.332, 0.411, seal, dark)
      }
    }
  }
}

export function frame(d: Bench) {
  if (['post', 'ash', 'glycol', 'sounder', 'express'].includes(d.stop.id)) services(d)
  else landing(d)
}
