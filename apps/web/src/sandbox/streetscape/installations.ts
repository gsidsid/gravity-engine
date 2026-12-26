import { Shell, X, Y, type Coating, type V, type Axes } from '../vessel/geometry'
import { seat, ticket } from './placement'

const anodized: Coating = [0x43505a, 0.39, 1]
const silver: Coating = [0xbfc5c2, 0.26, 1]
const painted: Coating = [0xd9d4c3, 0.38, 0]
const rubber: Coating = [0x1a2125, 0.67, 0]
const seal: Coating = [0x0b101a, 0.25, 1]
const blue: Coating = [0x66f5ff, 0.18, 3]
const gold: Coating = [0xf3bc63, 0.19, 3]
const face: Axes = [[0, 0, -1], X, Y]
const up: Axes = [Y, X, [0, 0, -1]]
const hand = [-1, 1]

function cap(g: Shell, at: V, axes: Axes) {
  g.turn(
    rubber,
    at,
    [
      [0, 0.023],
      [0.003, 0.023],
      [0.003, 0],
    ],
    14,
    axes,
  )
  g.turn(
    silver,
    at,
    [
      [0.003, 0.016],
      [0.007, 0.016],
      [0.01, 0.013],
      [0.01, 0.007],
    ],
    12,
    axes,
  )
  g.turn(
    seal,
    at,
    [
      [0.011, 0.007],
      [0.011, 0],
    ],
    6,
    axes,
  )
}

// A sealed digital print carrier on two cantilever arms fixed to the
// mullions. The lock rail, conduit and ventilation are visible on return.
export function campaignCase() {
  const g = new Shell(true)
  const x = seat[0] + 0.042
  const y = 2.651
  const z = 1.61
  for (const s of hand) {
    const post = x + s * 0.811
    g.box(anodized, [post, y, 1.934], [0.143, 1.619, 0.086], 0.018)
    g.box(rubber, [post, y, 1.875], [0.098, 1.488, 0.036], 0.009)
    for (const t of hand) {
      const h = y + t * 0.608
      g.box(silver, [post, h, 1.809], [0.123, 0.147, 0.177], 0.018)
      g.box(anodized, [post, h, 1.724], [0.256, 0.224, 0.084], 0.017)
      g.pipe(rubber, [post, h, 1.913], [post, h, 1.769], 0.043, 12)
    }
    // Interlocking aluminium extrusion, EPDM seal and inset glass.
    g.box(silver, [x, y + 0.854 * s, z], [3.976, 0.059, 0.203], 0.014)
    g.box(anodized, [x, y + 0.859 * s, z - 0.029], [3.909, 0.072, 0.119], 0.009)
    g.box(rubber, [x, y + 0.811 * s, z - 0.084], [3.865, 0.038, 0.049], 0.007)
    g.box(silver, [x + 1.969 * s, y, z], [0.079, 1.741, 0.204], 0.019)
    g.box(anodized, [x + 1.959 * s, y, z - 0.032], [0.075, 1.666, 0.133], 0.01)
    g.box(rubber, [x + 1.929 * s, y, z - 0.078], [0.036, 1.635, 0.061], 0.007)
    for (const t of hand) {
      cap(g, [x + 1.964 * s, y + 0.765 * t, z - 0.101], face)
      g.box(anodized, [x + 1.83 * s, y + t * 0.891, z - 0.045], [0.204, 0.027, 0.084], 0.004)
      g.box(rubber, [x + 1.734 * s, y + t * 0.895, z - 0.046], [0.033, 0.036, 0.089], 0.004)
    }
    g.box(rubber, [x + s * 0.915, y - 0.861, z - 0.006], [1.523, 0.086, 0.099], 0.013)
    for (let j = -13; j <= 13; j++) {
      const a = x + s * (0.919 + 0.056 * j)
      g.box(anodized, [a, y - 0.902, z], [0.027, 0.019, 0.085], 0.004)
    }
  }
  g.box(anodized, [x, y, z + 0.028], [3.924, 1.717, 0.139], 0.021)
  g.box(seal, [x, y, z - 0.063], [3.861, 1.638, 0.073], 0.011)
  g.box(silver, [x, y - 0.889, z - 0.077], [0.231, 0.058, 0.048], 0.01)
  g.box(rubber, [x, y - 0.892, z - 0.102], [0.196, 0.042, 0.011])
  g.box(gold, [x - 0.067, y - 0.892, z - 0.11], [0.033, 0.01, 0.009])
  g.box(blue, [x + 0.067, y - 0.892, z - 0.11], [0.048, 0.01, 0.009])
  // A protected feed from the transom into the back of the frame.
  const line: V[] = [
    [x - 0.747, 3.812, 1.949],
    [x - 0.752, 3.776, 1.877],
    [x - 0.748, 3.737, 1.808],
    [x - 0.726, 3.699, 1.772],
    [x - 0.68, 3.647, 1.751],
    [x - 0.557, 3.564, 1.748],
    [x - 0.534, 3.413, 1.747],
  ]
  for (let j = 1; j < line.length; j++) g.pipe(rubber, line[j - 1], line[j], 0.019, 10)
  g.box(silver, [x - 0.534, 3.361, 1.721], [0.119, 0.117, 0.086], 0.01)
  g.face(
    [
      [x + 1.92, y + 0.8, z - 0.103],
      [x - 1.92, y + 0.8, z - 0.103],
      [x - 1.92, y - 0.8, z - 0.103],
      [x + 1.92, y - 0.8, z - 0.103],
    ],
    [0xffffff, 0.079, 4],
    face[0],
    undefined,
    0,
  )
  return g
}

// Dual thermal shoes are clamped to the service covers of the two
// ticket machines. The clear optical opening is nearly a metre across.
export function projectionHead() {
  const g = new Shell(true)
  const [x, y, z] = ticket
  for (const s of hand) {
    const foot = x + s * 0.5935
    g.box(rubber, [foot, y + 0.012, z], [0.683, 0.026, 0.499], 0.007)
    g.box(anodized, [foot, y + 0.041, z], [0.622, 0.061, 0.481], 0.016)
    g.box(painted, [foot, y + 0.095, z], [0.708, 0.063, 0.5], 0.022)
    for (const t of hand) {
      g.box(silver, [foot + t * 0.26, y + 0.053, z - 0.218], [0.037, 0.11, 0.14], 0.006)
      cap(g, [foot + t * 0.26, y + 0.074, z - 0.29], face)
    }
  }
  g.loft(
    anodized,
    [
      [0.113, 1.018, 0.366, 0.092],
      [0.231, 1.069, 0.426, 0.091],
      [0.246, 1.063, 0.415, 0.079],
    ],
    [x, y, z],
    up,
  )
  g.loft(
    rubber,
    [
      [0.244, 0.963, 0.337, 0.078],
      [0.263, 0.927, 0.311, 0.063],
    ],
    [x, y, z],
    up,
  )
  for (const s of hand) {
    g.box(silver, [x + s * 0.924, y + 0.209, z], [0.061, 0.147, 0.683], 0.021)
    g.box(rubber, [x + s * 0.707, y + 0.264, z], [0.274, 0.033, 0.568], 0.014)
    for (let i = -6; i <= 6; i++)
      g.box(anodized, [x + s * 0.707, y + 0.286, z + i * 0.042], [0.251, 0.035, 0.021], 0.006)
    for (const t of hand) {
      cap(g, [x + s * 0.924, y + 0.283, z + 0.247 * t], up)
      g.box(seal, [x + s * 0.626, y + 0.208, z + t * 0.41], [0.679, 0.084, 0.049], 0.009)
      g.box(blue, [x + s * 0.602, y + 0.208, z + t * 0.438], [0.432, 0.022, 0.012], 0.004)
    }
  }
  for (let j = -7; j <= 7; j++) {
    const a = x + j * 0.071
    g.box(anodized, [a, y + 0.277, z], [0.062, 0.057, 0.424], 0.016)
    g.box(blue, [a, y + 0.306, z], [0.029, 0.015, 0.393], 0.006)
  }
  g.box(rubber, [x, y + 0.216, z - 0.419], [0.42, 0.092, 0.041], 0.011)
  for (let j = -2; j <= 2; j++)
    g.box(j === -2 ? gold : blue, [x + j * 0.052, y + 0.214, z - 0.443], [0.033, 0.013, 0.011])
  return g
}
