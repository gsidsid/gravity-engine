// Close approach hardware. This batch is shared per production role, so
// every recipe has a clear two-metre frontage (in prototype coordinates).
// The overhead transport layer belongs to the individual building.
import { X, Y, Z, type Shell } from '../vessel/geometry'
import {
  steel,
  graphite,
  glass,
  lantern,
  marking,
  white,
  patina,
  brass,
  vermilion,
  truss,
  sides,
  type Role,
  type Region,
} from './engineering'

export function livery(style: Region) {
  return style === 'ice' ? vermilion : style === 'badlands' ? brass : marking
}

export function service(g: Shell, role: Role, style: Region) {
  const high = role === 'habitat'
  const plant = role === 'power' || role === 'plant'
  const tint = livery(style),
    trim = style === 'ice' ? white : style === 'badlands' ? patina : steel
  const top = high ? 2.04 : plant ? 1.71 : 1.61
  for (const s of sides) {
    const z = s * 9.67
    // A glazed arcade under a trussed service canopy. The vents on the
    // outer pair of piers double as charging sockets at the rail yards.
    g.box(trim, [0, top, z], [13.64, 0.117, 0.58])
    g.box(steel, [0, top - 0.101, z], [13.54, 0.077, 0.569])
    for (let j = -3; j <= 3; j++) {
      const x = j * 2.23
      g.beam(graphite, [x - 0.176, 0.12, s * 9.759], [x + 0.252, top - 0.075, s * 9.91], 0.134)
      if (j === 3) break
      g.box(high ? glass : graphite, [x + 1.11, top * 0.48, s * 9.86], [1.85, top * 0.68, 0.117])
      g.box(j % 2 ? graphite : tint, [x + 1.214, top * 0.16, s * 9.941], [1.84, 0.087, 0.109])
      g.box(lantern, [x + 1.15, top - 0.123, 9.958 * s], [1.49, 0.059, 0.06])
      g.box(trim, [x + 0.23, top * 0.491, 9.938 * s], [0.29, top * 0.74, 0.068])
      if (j === -2 || j === 1) {
        g.box(steel, [x + 0.53, top * 0.46, 9.935 * s], [0.364, 0.64, 0.123])
        g.box(lantern, [x + 0.54, top * 0.53, 9.986 * s], [0.237, 0.113, 0.026])
      }
    }
    if (plant) {
      // Paired feed and return manifolds on a ladder rack. The high
      // bypass lets the truck lane pass underneath the remote machinery.
      const x = s * 9.68
      for (let k = 0; k < 2; k++) {
        const y = 3.42 + 0.51 * k
        g.pipe(k ? trim : steel, [x, y, -7.19], [x, y, 7.19], 0.174, 8)
        for (const j of [-3, -1, 1, 3])
          g.band(k ? steel : tint, [x, y, j * 2.22], -0.11, 0.11, 0.224, 0, 0, 8, [Z, X, Y])
      }
      for (let q = -3; q <= 3; q++) {
        g.box(graphite, [x, 2.52, 2.22 * q], [0.39, 3.23, 0.159])
        g.box(steel, [x, 3.68, 2.22 * q], [0.57, 0.17, 0.41])
      }
      for (const t of sides) {
        g.pipe(steel, [x, 1.31, t * 7.12], [x, 3.97, t * 7.12], 0.187)
        g.box(tint, [x, 2.38, t * 7.12], [0.52, 0.38, 0.67])
        g.band(
          graphite,
          [x, 2.39, t * 7.12],
          s > 0 ? 0.19 : -0.3,
          s > 0 ? 0.3 : -0.19,
          0.41,
          0.31,
          0,
          10,
        )
      }
    } else if (high) {
      // Lift bank, horizontal sun grilles and a projecting lobby entrance.
      const x = s * 9.378
      g.box(trim, [x, 2.631, 2.11], [0.99, 4.46, 2.17])
      g.box(graphite, [s * 9.892, 2.631, 2.11], [0.1, 4.51, 1.94])
      for (let j = 1; j <= 4; j++) {
        g.box(lantern, [9.94 * s, j + 0.37, 2.12], [0.116, 0.065, 1.47])
        g.box(tint, [9.91 * s, j + 0.48, 2.12], [0.157, 0.12, 1.96])
      }
      g.box(steel, [x, 2.36, -3.25], [1.21, 0.13, 5.34])
      truss(g, trim, [9.87 * s, 2.48, -5.81], [9.87 * s, 2.48, -0.74], 0.48, 7, 0.091)
      for (let j = 0; j < 4; j++) {
        const u = -5.71 + j * 1.66
        g.box(trim, [s * 9.71, 1.11, u], [0.27, 2.22, 0.14])
        if (j < 3) {
          g.box(glass, [s * 9.77, 1.23, u + 0.83], [0.19, 1.89, 1.47])
          g.box(lantern, [s * 9.81, 2.201, u + 0.83], [0.23, 0.056, 1.59])
        }
      }
    } else if (role === 'array') {
      // Inverter bank with individual rain hoods and input disconnects.
      for (let j = -3; j <= 3; j++) {
        const u = 2.23 * j
        g.box(graphite, [s * 9.33, 2.71, u], [0.99, 2.13, 1.91])
        g.box(trim, [s * 9.33, 3.83, u], [1.23, 0.19, 2.06])
        for (let k = 0; k < 4; k++) g.box(steel, [s * 9.871, 2.8 + k * 0.19, u], [0.22, 0.081, 1.53])
        g.box(tint, [s * 9.91, 2.45, u], [0.14, 0.19, 1.74])
        g.box(lantern, [s * 9.89, 3.61, u + 0.51], [0.12, 0.092, 0.36])
      }
    } else {
      // Two sheltered delivery gates at the short ends of each shed. The
      // longitudinal rail stays vacant for the moving loading shuttle.
      for (const t of sides) {
        const x = 9.46 * s,
          u = 5.04 * t
        g.box(graphite, [x, 3.53, u], [0.68, 4.71, 4.48])
        g.box(trim, [x, 5.94, u], [0.97, 0.31, 4.99])
        g.box(lantern, [9.89 * s, 5.67, u], [0.17, 0.11, 3.94])
        for (let j = 0; j <= 6; j++) g.box(steel, [9.85 * s, 1.93 + j * 0.52, u], [0.11, 0.17, 4.27])
        for (const k of sides) g.box(tint, [9.49 * s, 3.47, u + k * 2.28], [0.87, 4.88, 0.27])
      }
      if (role === 'cargo') {
        g.box(steel, [0, 1.94, z], [18.8, 0.13, 0.61])
        for (let j = -5; j <= 5; j++) g.box(graphite, [1.75 * j, 1.58, z], [0.24, 0.68, 0.51])
      }
    }
  }
}
