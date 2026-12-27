import { metal } from '../../port/metalwork'
import type { Works } from '../../port/kit'
import { cross, sub, mul, add, unit, type V, type Coating } from '../../vessel/geometry'
import { web, edge, type Section } from './sections'

// Continuous pan-to-back curve of a pressed shell. Dimensions are in
// metres: depth from the cabin centre, height from the running rope,
// half width, side bolster and thickness at that station.
const mould = [
  [1.282, -5.678, 0.232, 0.002, 0.043],
  [1.288, -5.646, 0.262, 0.003, 0.068],
  [1.306, -5.625, 0.277, 0.004, 0.089],
  [1.338, -5.614, 0.281, 0.009, 0.103],
  [1.425, -5.613, 0.281, 0.023, 0.107],
  [1.552, -5.623, 0.271, 0.038, 0.114],
  [1.642, -5.624, 0.266, 0.046, 0.107],
  [1.686, -5.608, 0.264, 0.048, 0.104],
  [1.712, -5.578, 0.262, 0.046, 0.108],
  [1.723, -5.524, 0.26, 0.045, 0.11],
  [1.713, -5.411, 0.252, 0.042, 0.116],
  [1.717, -5.341, 0.25, 0.038, 0.121],
  [1.739, -5.252, 0.253, 0.041, 0.114],
  [1.778, -5.164, 0.266, 0.051, 0.098],
  [1.803, -5.103, 0.273, 0.038, 0.082],
  [1.808, -5.079, 0.275, 0.031, 0.077],
  [1.815, -5.071, 0.274, 0.029, 0.071],
  [1.819, -5.06, 0.273, 0.027, 0.069],
  [1.814, -5.051, 0.272, 0.023, 0.076],
  [1.813, -5.001, 0.256, 0.013, 0.083],
  [1.831, -4.971, 0.244, 0.006, 0.066],
  [1.858, -4.956, 0.222, 0.002, 0.038],
]

// Position across the seat, share of bolster height, share of cushion
// thickness. A casing return and two narrow seams follow the same die.
const half = [
  [0, 0, 0],
  [0.41, 0.16, 0],
  [0.644, 0.38, -0.026],
  [0.681, 0.41, -0.081],
  [0.704, 0.51, -0.038],
  [0.796, 0.86, 0],
  [0.871, 1, -0.023],
  [0.919, 0.97, -0.101],
  [0.938, 0.95, -0.161],
  [0.977, 0.86, -0.287],
  [1, 0.63, -0.486],
  [0.998, 0.37, -0.754],
  [0.978, 0.19, -0.917],
  [0.929, 0.062, -1],
]
const belt = [
  ...half
    .slice(1)
    .reverse()
    .map(([x, r, b]) => [-x, r, b]),
  ...half,
]
const last = mould.length - 1,
  edgeIndex = belt.length - 1
const centreIndex = half.length - 1
const cap = [
  0, -0.002, -0.008, -0.012, -0.016, -0.036, -0.059, -0.086, -0.108, -0.205, -0.478, -0.744, -0.92, -1,
]
const piping = metal.elastic(0x94908a),
  lap = metal.elastic(0x242a2f)

function bucket(g: Works, s: Section, x: number, k: number, cover: Coating, trim: Coating) {
  const t = g.g
  const points = mould.map(([z, y, w, r, d], i) => {
    const a = mould[Math.max(0, i - 1)],
      b = mould[Math.min(last, i + 1)]
    const n = unit([0, b[0] - a[0], k * (a[1] - b[1])])
    return belt.map(([u, v, m], j) => {
      // Crimp the piping into a smooth end cap at the knee and crest.
      const h = i === 0 || i === last ? d * cap[Math.abs(j - centreIndex)] : r * v + d * m
      return add([x + w * u, y, k * z], mul(n, h))
    })
  })
  // A common tangent at each vertex keeps both the long lumbar curve
  // and the shoulder radius continuous through the upholstered corners.
  const normals = points.map((row, i) =>
    row.map((_, j) => {
      const along = sub(points[Math.min(last, i + 1)][j], points[Math.max(0, i - 1)][j])
      const across = sub(row[Math.min(edgeIndex, j + 1)], row[Math.max(0, j - 1)])
      return mul(unit(cross(along, across)), k)
    }),
  )
  for (let i = 1; i <= last; i++) {
    const a = points[i - 1],
      b = points[i],
      na = normals[i - 1],
      nb = normals[i]
    for (let j = 1; j <= edgeIndex; j++) {
      const side = Math.abs(belt[j][0] + belt[j - 1][0]) * 0.5
      const m =
        side > 0.97
          ? s.skin
          : side > 0.95
            ? lap
            : side > 0.92
              ? piping
              : (side > 0.678 && side < 0.704) || i === 17
                ? lap
                : side > 0.704 || i >= 18
                  ? trim
                  : cover
      t.face([a[j - 1], a[j], b[j], b[j - 1]], m, na[j], [na[j - 1], na[j], nb[j], nb[j - 1]])
    }
    const out = mul(add(na[centreIndex], nb[centreIndex]), -1)
    t.face([a[0], a[edgeIndex], b[edgeIndex], b[0]], s.skin, out)
  }
  for (const i of [0, last]) {
    const row = points[i]
    const n: V = i ? [0, 1, 0] : [0, 0, -k]
    const centre = mul(add(add(row[0], row[edgeIndex]), mul(row[centreIndex], 2)), 0.25)
    for (let j = 0; j <= edgeIndex; j++) t.face([centre, row[j], row[(j + 1) % row.length]], s.skin, n)
  }
}

// Three 563 mm seats at a 594 mm pitch. Armrests end behind the pole
// sockets. A shared beam takes the load through two pedestal feet.
export function seats(g: Works, s: Section, k: number) {
  const t = g.g
  const [fabric, contrast] =
    s.theme === 'ice'
      ? [0x476175, 0x283d52]
      : s.theme === 'alpine'
        ? [0x43756d, 0x264847]
        : [0x91503d, 0x543937]
  const cover = metal.elastic(fabric),
    trim = metal.elastic(contrast)
  t.box(web, [0, -5.806, k * 1.571], [1.742, 0.175, 0.322], 0.048)
  t.box(edge, [0, -5.754, k * 1.537], [1.801, 0.088, 0.467], 0.021)
  for (const j of [-1, 0, 1]) {
    const x = j * 0.594
    bucket(g, s, x, k, cover, trim)
    t.beam(web, [x, -5.825, k * 1.628], [x, -5.441, k * 1.851], 0.094, 0.35, 0.021)
    t.box(s.trim, [x, -5.8, k * 1.399], [0.153, 0.037, 0.057])
  }
  for (const j of [-1, 1]) {
    const x = j * 0.658
    t.box(web, [x, -5.947, k * 1.56], [0.196, 0.236, 0.279], 0.028)
    t.box(edge, [x, -6.039, k * 1.554], [0.247, 0.063, 0.354], 0.021)
    t.box(edge, [x, -5.936, k * 1.416], [0.116, 0.157, 0.032], 0.011)
    const side = j * 0.887
    t.beam(edge, [side, -5.762, k * 1.624], [side, -5.354, k * 1.687], 0.064, 0.044, 0.014)
    t.box(lap, [side, -5.355, k * 1.544], [0.083, 0.055, 0.369], 0.027)
  }
}
