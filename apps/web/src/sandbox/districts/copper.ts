import { yards } from './railworks/yard'
import { powerhouse } from './facilities'
// Sun-cut streets on the mineral plateau. Rammed-earth piers carry deep
// galleries, perforated copper sun screens and finned thermal chimneys.
import { Y, Z, type Shell } from '../vessel/geometry'
import {
  up,
  origin,
  sides,
  steel,
  graphite,
  glass,
  loam,
  limestone,
  patina,
  brass,
  lantern,
  nav,
  cells,
  plinth,
  rim,
  truss,
  roofPlant,
  type Catalog,
  type Builder,
} from './engineering'

function screen(g: Shell, x: number, z: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i <= n; i++) {
    const u = x + w * (i / n - 0.5)
    g.beam(patina, [u - 0.17, y, z], [u + 0.17, y + h, z], 0.13, 0.46)
  }
  g.box(brass, [x, y + h, z], [w + 0.62, 0.22, 0.68])
  g.box(graphite, [x, y, z], [w + 0.62, 0.21, 0.59])
}

// The tall, shaded throat runs through every storey. Its crown carries
// opposed intake vanes and an exterior service ladder.
function catcher(g: Shell, main: boolean, x: number, z: number, h: number) {
  if (main) {
    g.loft(
      limestone,
      [
        [2, 1.84, 2.36, 0.37],
        [h - 3.2, 1.26, 1.67, 0.31],
      ],
      [x, 0, z],
      up,
    )
    g.box(graphite, [x, h - 1.841, z], [2.46, 2.794, 3.16])
    // A folded copper crown with no coplanar insert at the top.
    g.loft(
      patina,
      [
        [h - 0.541, 1.448, 1.772, 0.212],
        [h - 0.321, 1.686, 1.991, 0.246],
        [h, 1.561, 1.824, 0.226],
      ],
      [x, 0, z],
      up,
    )
  } else
    for (const s of sides) {
      g.box(brass, [x + s * 1.32, h - 1.761, z], [0.26, 2.879, 3.49])
      for (let j = 0; j < 4; j++)
        g.loft(
          steel,
          [
            [-1.217, 0.047, 0.261, 0],
            [1.217, 0.047, 0.261, 0],
          ],
          [x, h - 0.796 - j * 0.61, z + s * 1.671],
          [
            [1, 0, 0],
            [0, 0.93969, 0.34202 * s],
            [0, -0.34202 * s, 0.93969],
          ],
        )
      g.box(brass, [x, h - 3.118, z + s * 1.628], [2.941, 0.148, 0.729])
      g.beam(steel, [x + 0.41 * s, 2.13, z - 2.44], [x + 0.41 * s, h - 3.14, z - 1.74], 0.11)
    }
}

// Thermal terraces step back from a shaded exchange. The cool side has
// one full-height intake spine. Each sunny end flares into an exposed
// terrace, framed by a pair of deep stair towers and wind screens.
const mesa: Builder = (g, main, d) => {
  const datum = 2.19,
    n = d.bays - 1,
    step = 15.49 / n
  const spine = -8.261,
    chill = d.offset * 1.53
  if (main) {
    // Tripartite base. Clear glass physically returns around all four
    // corners behind the shaded promenade. Part of the lower wall stays
    // solid for the ground service entrance and the connected bridges.
    g.loft(
      graphite,
      [
        [0, 9.64, 9.64, 1.7],
        [0.44, 9.64, 9.64, 1.7],
        [0.56, 9.46, 9.46, 1.61],
      ],
      origin,
      up,
    )
    g.loft(
      glass,
      [
        [0.53, 9.33, 9.33, 1.51],
        [1.9, 9.24, 9.24, 1.51],
      ],
      origin,
      up,
    )
    g.loft(
      loam,
      [
        [1.87, 9.31, 9.31, 1.48],
        [2.09, 9.85, 9.85, 1.74],
        [datum, 9.85, 9.85, 1.74],
      ],
      origin,
      up,
    )
    for (const s of sides)
      for (const t of sides) {
        g.beam(patina, [s * 8.69, 0.407, t * 8.64], [s * 8.93, 2.049, t * 8.98], 0.681, 0.756)
        g.loft(
          steel,
          [
            [0, 0.293, 0.548, 0.104],
            [0.536, 0.286, 0.534, 0.092],
            [1.936, 0.197, 0.457, 0.076],
          ],
          [s * 9.43, 0, t * 4.667],
          up,
        )
      }
    // The continuous thermal chimney feeds a sheltered condenser on top.
    g.loft(
      patina,
      [
        [0, 1.267, 2.667, 0.35],
        [2.159, 1.267, 2.667, 0.35],
        [14.43, 0.97, 2.174, 0.33],
        [18.247, 0.972, 1.837, 0.277],
      ],
      [spine, 0, chill],
      up,
    )
    g.box(graphite, [spine, 18.951, chill], [1.721, 1.723, 3.257])
    g.loft(
      brass,
      [
        [19.606, 0.857, 1.57, 0.137],
        [19.827, 1.107, 1.884, 0.227],
        [19.921, 1.107, 1.884, 0.227],
      ],
      [spine, 0, chill],
      up,
    )
    g.box(graphite, [spine, 19.94, chill], [1.954, 0.062, 3.361])
    for (const s of sides) g.box(patina, [spine + s * 1.012, 19.944, chill], [0.141, 0.112, 3.38])
  } else {
    for (let k = -6; k <= 6; k++) {
      const z = chill + k * 0.235
      g.box(steel, [spine, 19.978, z], [1.826, 0.042, 0.119])
    }
    for (const s of sides) {
      g.box(nav, [spine - 0.994, 19.982, chill + s * 1.526], [0.084, 0.036, 0.178])
      g.box(graphite, [s * 9.568, 1.844, 0], [0.536, 0.13, 15.633])
      g.box(graphite, [s * 9.638, 0.439, 0], [0.184, 0.071, 15.671])
      g.box(brass, [s * 9.687, 0.523, 0], [0.276, 0.106, 15.663])
      for (const t of sides) {
        g.box(lantern, [s * 9.843, 1.831, t * 4.534], [0.037, 0.026, 4.973])
        g.box(steel, [s * 9.403, 1.174, t * 1.483], [0.267, 1.431, 0.222])
        g.beam(
          steel,
          [spine + s * 0.72, 18.103, chill + t * 1.503],
          [spine + s * 0.841, 19.87, chill + t * 1.581],
          0.114,
        )
        g.beam(
          brass,
          [spine - 1.278, 0.07, chill + s * 1.868 + t * 0.247],
          [spine - 0.991, 18.054, chill + s * 1.078 + t * 0.231],
          0.183,
          0.137,
        )
      }
      for (let i = 0; i < 5; i++)
        g.box(brass, [spine + s * 0.916, 18.419 + i * 0.236, chill], [0.316, 0.082, 3.084])
    }
  }
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      w = 8.96 - t * 4.3,
      v = 8.41 - t * 4.93
    const x = -3.49 * t,
      z = 3.14 * t * d.offset,
      y = datum + i * step
    const high = y + step,
      mid = y + step * 0.5
    const at: [number, number, number] = [x, 0, z]
    const earth = i === 0 ? loam : limestone
    if (main) {
      g.loft(
        earth,
        [
          [y - 0.04, w - 0.13, v - 0.16, 0.91],
          [y + 0.244, w - 0.13, v - 0.16, 0.86],
          [y + 0.357, w - 0.426, v - 0.378, 0.8],
        ],
        at,
        up,
      )
      g.loft(
        glass,
        [
          [y + 0.325, w - 0.518, v - 0.487, 0.79],
          [high - 0.449, w - 0.647, v - 0.53, 0.84],
        ],
        at,
        up,
      )
      // Deep folded soffit, narrow shadow line, then a hood ventilated
      // on the leeward edge. No interrupted floor or unbacked end panel.
      g.loft(
        graphite,
        [
          [high - 0.54, w - 0.642, v - 0.51, 0.72],
          [high - 0.309, w + 0.286, v + 0.13, 1.124],
        ],
        at,
        up,
      )
      g.loft(
        patina,
        [
          [high - 0.316, w + 0.296, v + 0.153, 1.108],
          [high - 0.071, w + 0.268, v + 0.173, 1.101],
        ],
        at,
        up,
      )
      g.loft(
        earth,
        [
          [high - 0.08, w + 0.19, v + 0.128, 1.092],
          [high, w + 0.19, v + 0.128, 1.092],
        ],
        at,
        up,
      )
      for (const s of sides) {
        // The ends of each storey carry stair cores, projecting beyond
        // the recessed curtain wall but behind the edge of the sunshade.
        for (const j of sides) {
          const edge = x + s * (w - 0.321)
          g.loft(
            earth,
            [
              [y + 0.116, 0.492, 0.648, 0.181],
              [high - 0.3, 0.348, 0.581, 0.179],
            ],
            [edge, 0, z + j * v * 0.588],
            up,
          )
        }
        g.box(patina, [x - s * w * 0.433, mid, z + s * (v - 0.493)], [0.724, step - 0.35, 0.893])
      }
    } else {
      for (const s of sides) {
        const side = x + s * (w - 0.058)
        // A full-height glazed slot is protected by angled copper
        // screens. Thickened floor plates support a transverse gallery.
        g.box(graphite, [side, mid, z], [0.784, 0.179, v * 1.153])
        g.box(brass, [side + s * 0.351, mid + 0.114, z], [0.201, 0.079, v * 1.162])
        g.box(lantern, [side + s * 0.297, mid - 0.079, z], [0.051, 0.043, v * 0.896])
        g.box(steel, [side + s * 0.36, mid - 0.018, z], [0.117, 0.12, v * 1.152])
        for (const j of sides) {
          const az = z + j * v * 0.588
          g.beam(
            brass,
            [side + s * 0.224, y + 0.227, az],
            [side + s * 0.108, high - 0.276, az],
            0.148,
            0.317,
          )
          g.box(patina, [side, y + 0.188, az], [0.666, 0.369, 0.786])
          g.box(steel, [side, high - 0.412, az], [0.551, 0.233, 0.772])
          g.beam(
            patina,
            [x + s * (w - 0.298), y + 0.243, z + j * v * 0.327],
            [x + s * (w - 0.24), high - 0.417, z + j * v * 0.372],
            0.417,
            0.188,
          )
          g.box(steel, [x + j * (w - 0.848), mid, z + s * (v - 0.587)], [0.45, step - 0.27, 0.452])
          g.beam(
            steel,
            [side - s * 0.344, mid - 0.446, z + j * v * 0.428],
            [side + s * 0.152, mid - 0.137, z + j * v * 0.428],
            0.081,
            0.324,
          )
        }
        g.box(steel, [x, high - 0.512, z + s * (v - 0.259)], [1.72 * w, 0.11, 0.438])
        for (let k = -2; k <= 2; k++) {
          const px = x + 0.311 * k * w
          g.beam(
            patina,
            [px - 0.105, y + 0.257, z + s * (v - 0.302)],
            [px + 0.164, high - 0.391, z + s * (v - 0.16)],
            0.164,
            0.469,
          )
        }
      }
    }
  }
}
// Two courts divide the upper residence. The low south elevation opens
// onto a shaded refectory. A pair of tapering masonry stairs protect the
// flanks, while the occupied rooms continue right around the returns.
const courtyard: Builder = (g, main, d) => {
  if (main) plinth(g, 1.43, limestone, 1.39)
  const gallery = 7.61 + 0.72 * d.offset
  const hall = 3.71
  for (const s of sides) {
    const z = 5.83 * s,
      roof = s > 0 ? 17.34 : 12.51 + 1.08 * d.offset
    const split = roof * 0.53 + hall * 0.47
    if (main) {
      // Operable glazing sits back from the load-bearing jambs. At the
      // ends the glass rounds a pair of solid wind towers in a dog-leg.
      g.box(graphite, [0, (hall + 1.36) * 0.5, z], [14.67, hall - 1.36, 4.57])
      g.box(glass, [0, hall * 0.5 + 0.613, z], [15.13, hall - 1.66, 4.87])
      g.loft(
        loam,
        [
          [hall - 0.61, 7.51, 2.52, 0.47],
          [hall, 8.69, 3.31, 0.81],
        ],
        [0, 0, z],
        up,
      )
      g.loft(
        glass,
        [
          [hall, 8.19, 3.07, 0.684],
          [split - 0.61, 8.19, 3.07, 0.684],
          [split - 0.21, 7.68, 2.81, 0.584],
          [roof, 7.68, 2.81, 0.584],
        ],
        [0, 0, z],
        up,
      )
      g.box(patina, [0, split - 0.409, z], [16.871, 0.383, 6.917])
      g.loft(
        limestone,
        [
          [roof - 0.18, 8.39, 3.31, 0.617],
          [roof + 0.349, 8.63, 3.49, 0.792],
        ],
        [0, 0, z],
        up,
      )
      // Outboard stairwells engage the court side of the residence.
      for (const t of sides) {
        const x = t * 7.471
        g.loft(
          loam,
          [
            [1.41, 1.37, 1.81, 0.349],
            [hall + 0.41, 1.031, 1.624, 0.28],
            [roof + 0.31, 0.879, 0.94, 0.33],
          ],
          [x, 0, z - s * 1.237],
          up,
        )
        g.box(brass, [t * 8.219, (roof + hall) * 0.5, z + s * 0.063], [0.28, roof - hall + 0.067, 0.31])
      }
      g.box(loam, [s * 6.893, 4.648, 0], [1.879, 6.764, 6.64])
      g.box(brass, [s * 6.791, gallery, 0], [3.587, 0.583, 9.37])
      g.box(glass, [s * 6.924, gallery + 1.004, 0], [2.681, 1.661, 7.09])
      g.box(patina, [s * 6.927, gallery + 1.781, 0], [3.349, 0.194, 7.315])
      g.loft(
        patina,
        [
          [roof + 0.294, 3.341, 0.988, 0.19],
          [roof + 0.58, 3.019, 0.827, 0.21],
        ],
        [s * 3.01, 0, z],
        up,
      )
      for (const t of sides) g.box(steel, [s * 3.04, roof + 0.61, z + t * 0.707], [5.967, 0.123, 0.116])
    } else {
      const count = d.bays + 1
      for (let i = 0; i <= count; i++) {
        const x = 13.684 * (i / count - 0.5)
        g.beam(
          patina,
          [x, hall - 0.14, z + s * 3.392],
          [x * 0.929, split - 0.438, z + s * 3.251],
          0.176,
          0.457,
        )
        g.beam(
          brass,
          [x * 0.929, split - 0.402, z + s * 3.17],
          [x * 0.929, roof, z + s * 2.977],
          0.122,
          0.381,
        )
        g.box(steel, [x, hall * 0.51 + 0.738, z + s * 2.596], [0.308, hall - 1.363, 0.514])
      }
      // The court elevation has sheltered terraces rather than another
      // full height expanse of glazing. Each bay has a separate luminaire.
      if (s > 0) {
        for (const y of [gallery, split + 1.61]) {
          g.box(steel, [0, y, z - 2.994], [11.558, 0.171, 1.981])
          g.box(brass, [0, y + 0.151, z - 3.934], [11.518, 0.217, 0.11])
          g.box(graphite, [0, y - 0.134, z - 3.757], [11.507, 0.177, 0.357])
        }
        for (let k = -2; k <= 2; k++) {
          const x = 2.747 * k
          g.box(patina, [x, (roof + hall) * 0.5, z - 3.24], [0.176, roof - hall + 0.169, 1.126])
          g.box(lantern, [x, split + 1.385, z - 3.713], [1.118, 0.073, 0.274])
        }
      }
      for (let i = 0; i < count; i++)
        g.box(
          lantern,
          [13.684 * ((i + 0.5) / count - 0.5), hall - 0.392, z + s * 3.001],
          [0.947, 0.052, 0.344],
        )
      g.box(steel, [0, roof + 0.414, z + s * 2.92], [14.181, 0.266, 0.294])
      for (const t of sides) {
        const rise = roof - hall + 0.08
        g.box(steel, [t * 7.791, (roof + hall) * 0.5, z + s * 1.498], [0.198, rise, 0.213])
        g.box(steel, [t * 8.64, (roof + hall) * 0.5, z - s * 1.772], [0.193, rise, 0.263])
        g.box(brass, [t * 8.734, (roof + hall) * 0.5, z - s * 1.731], [0.088, rise * 0.832, 0.092])
        g.box(patina, [t * 8.131, split - 0.402, z + s * 0.746], [1.127, 0.233, 5.22])
        g.box(brass, [t * 7.611, roof - 0.478, z], [0.576, 0.154, 5.693])
        g.box(brass, [t * 7.53, 2.369, z + s * 3.253], [0.364, 2.193, 0.497])
      }
      truss(
        g,
        brass,
        [s * 8.323, gallery + 0.168, -3.312],
        [s * 8.323, gallery + 0.168, 3.312],
        1.472,
        d.bays,
      )
    }
  }
  // A single shared cooling stack instead of a field of false vents.
  catcher(g, main, -5.432, 5.73, 20)
}

const terraces: Builder = (g, main, d) => {
  // A rising staircase of independent inhabited fins occupies the plot.
  const n = d.bays - 1,
    pitch = 17.79 / n
  if (main) plinth(g, 2.08, brass, 1.48)
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) * 0.5) * pitch,
      y = 17.73 - (9.11 * i) / (n - 1),
      z = d.offset * Math.sin(i * 1.7)
    if (main) {
      g.box(loam, [x, 0.5 * (y + 2), z], [pitch * 0.87, y - 2, 16.56])
      g.box(glass, [x, y * 0.57, z], [pitch * 0.68, y * 0.71, 16.89])
      g.box(limestone, [x, y - 0.22, z], [pitch, 0.44, 17.48])
      if (i === 0) g.box(patina, [x, y + 1.14, z], [pitch * 0.71, 2.26, 10.47])
    } else {
      for (const s of sides) {
        g.box(brass, [x, y * 0.57, z + 8.67 * s], [0.33, y * 0.76, 0.41])
        g.box(lantern, [x, y - 0.78, z + 8.61 * s], [pitch * 0.61, 0.11, 0.24])
        for (let j = 0; j < 3; j++)
          g.box(patina, [x, 3.52 + (j * (y - 4.71)) / 3, z + 8.54 * s], [pitch * 0.84, 0.23, 0.88])
      }
      if (i > 0)
        for (let j = -2; j <= 2; j++)
          g.box(cells, [x, y + 0.28, z + j * 2.81], [pitch * 0.82, 0.55, 2.48])
    }
  }
}

const terrace: Builder = (g, main, d) => {
  // A refinery mess hall opens towards a sunken terrace.
  const sill = 7.31 + 1.12 * d.offset
  if (main) {
    plinth(g, 1.68, loam, 0.82)
    g.box(loam, [0, (sill + 1.5) * 0.5, 0], [18.16, sill - 1.44, 15.71])
    g.box(patina, [0, sill, 0], [18.64, 0.67, 16.62])
    g.box(glass, [0, (sill + 18.89) * 0.5, 2.36], [15.32, 18.86 - sill, 10.28])
    g.box(limestone, [0, 18.83, 2.36], [16.23, 0.57, 11.88])
    g.box(loam, [6.64, 10, 0], [2.18, 20, 12.89])
    g.box(brass, [-1.13, sill + 2.74, -4.33], [13.73, 0.34, 8.16])
  } else {
    screen(g, -1.16, -2.92, sill, 12.16, 18.42 - sill, d.bays * 2)
    for (const s of sides) {
      g.box(brass, [s * 5.61, sill + 1.39, -7.56], [0.23, 2.68, 0.21])
      g.box(steel, [s * 4.61, 19.31, 2.41], [1.37, 0.64, 7.32])
      g.box(lantern, [s * 4.11, sill + 2.62, -8.42], [4.13, 0.19, 0.24])
    }
  }
}
const windworks: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.31, patina, 1.21)
    g.loft(
      loam,
      [
        [2.3, 9.12, 8.81, 0.71],
        [8, 7.34, 6.18, 0.62],
        [13.41, 5.48, 5.34, 0.46],
      ],
      origin,
      up,
    )
    g.box(glass, [0, 11.53, 0], [11.42, 2.96, 11.98])
    g.box(limestone, [0, 13.41, 0], [13.73, 0.57, 13.86])
  } else {
    roofPlant(g, [0, 13.67, 0], patina, d.bays)
    for (const s of sides) {
      screen(g, 0, 6.33 * s, 9.96, 11.61, 3.12, d.bays + 2)
      for (let i = -2; i <= 2; i++)
        g.beam(limestone, [i * 3.62, 2.37, s * 8.74], [i * 2.71, 8.52, s * 6.37], 0.71)
    }
  }
  for (const s of sides) catcher(g, main, s * 4.68, s * 2.8, s < 0 ? 20 : 16.94 + d.offset * 1.53)
}

const oreHall: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.12, patina, 0.83)
    g.box(graphite, [0, 6.87, 0], [17.51, 9.74, 17.97])
    g.loft(
      loam,
      [
        [-9.21, 1.43, 9.36, 0, 11.47],
        [-2.8, 3.46, 9.36, 0, 16.54],
        [7.62, 1.19, 9.36, 0, 12.79],
        [9.21, 0.67, 9.36, 0, 11.84],
      ],
      origin,
      [Z, Y, [-1, 0, 0]],
    )
    g.box(glass, [0, 13.8, -2.9], [18.47, 4.83, 6.71])
  } else {
    for (let i = 0; i <= d.bays; i++) {
      const x = -8.8 + (i * 17.6) / d.bays
      for (const s of sides) {
        g.beam(limestone, [x, 2, s * 9.28], [x, 11.92, s * 8.69], 0.63)
        g.beam(patina, [x, 12.51, s * 9.23], [x, 19.78, -2.81], 0.29)
      }
    }
    for (const s of sides) {
      g.box(patina, [0, 11.32, 9.13 * s], [18.71, 0.61, 0.61])
      g.box(lantern, [0, 10.84, 9 * s], [16.36, 0.18, 0.38])
    }
    g.beam(steel, [-9.54, 19.81, -2.8], [9.54, 19.81, -2.8], 0.33)
  }
}

const shadedShed: Builder = (g, main, d) => {
  // Sawtooth roofs harvest light on the back face only. A second,
  // perforated skin shades the occupied level under each aisle.
  if (main) plinth(g, 2.17, limestone, 0.56)
  const n = d.variant + 1,
    pitch = 18.42 / n
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) * 0.5) * pitch,
      y = i === 0 ? 20 : 16.71 + Math.sin(i + d.offset) * 2.61
    if (main) {
      g.box(loam, [x, 6.14, 0], [pitch - 0.19, 8.28, 17.84])
      g.box(graphite, [x, 5.74, 0], [pitch * 0.81, 7.72, 18.17])
      g.loft(
        limestone,
        [
          [x - pitch * 0.49, 1.58, 9.26, 0, 11.71],
          [x + pitch * 0.49, (y - 10) * 0.5, 9.26, 0, (y + 10) * 0.5],
        ],
        origin,
      )
      g.box(glass, [x + pitch * 0.47, (y + 10) * 0.5, 0], [0.35, y - 10, 16.97])
    } else {
      for (const s of sides) {
        screen(g, x, s * 9.33, 2.23, pitch * 0.82, 7.81, d.bays)
        g.box(lantern, [x, 9.72, s * 9.08], [pitch * 0.74, 0.15, 0.61])
      }
      for (let j = 0; j < d.bays; j++) {
        const z = -8.66 + (17.32 * j) / (d.bays - 1)
        g.beam(patina, [x - pitch * 0.47, 13.28, z], [x + pitch * 0.47, y - 0.21, z], 0.26)
      }
    }
  }
}

// Hopper pairs use a rectangular mouth and a closed transfer trench.
// Long slant plates and box-section ribs keep the ore side visually distinct.
const hopper: Builder = (g, main, d) => {
  if (main) plinth(g, 1.63, steel, 0.68)
  for (const s of sides) {
    const x = 4.72 * s
    if (main) {
      g.loft(
        loam,
        [
          [3.17, 1.31, 4.87, 0],
          [10.16, 4.04, 6.73, 0],
          [18.31, 4.04, 6.73, 0],
        ],
        [x, 0, 0],
        up,
      )
      g.box(graphite, [x, 18.51, 0], [8.31, 0.41, 13.96])
      for (const t of sides) {
        g.box(brass, [x + 4.12 * t, 19.16, 0], [0.43, 1.68, 14.11])
        g.box(patina, [x, 19.16, 6.91 * t], [8.17, 1.68, 0.45])
      }
      g.box(graphite, [x, 2.76, 0], [6.08, 2.28, 17.43])
    } else {
      for (const i of sides)
        for (const j of sides)
          g.beam(steel, [x + i * 3.87, 1.54, j * 5.12], [x + i * 3.89, 17.69, j * 6.67], 0.54)
      for (let j = 1; j <= d.bays; j++)
        g.box(steel, [x, 18.94, 12.4 * (j / (d.bays + 1) - 0.5)], [7.86, 0.42, 0.23])
      for (const t of sides) g.box(steel, [x + t * 1.42, 4.67, 0], [0.27, 0.92, 17.39])
    }
  }
}
const still: Builder = (g, main, d) => {
  const mid = 8.3 + d.offset
  if (main) {
    plinth(g, 1.61, loam, 1.21)
    g.box(graphite, [0, 10.76, 0], [8.93, 18.48, 12.46])
    g.box(loam, [0, mid * 0.5 + 0.94, 0], [14.81, mid, 15.12])
    g.box(brass, [0, mid + 1.22, 0], [15.84, 0.61, 15.77])
    for (const s of sides) {
      g.box(steel, [7.74 * s, 6.37, 0], [3.24, 9.8, 13.74])
      g.box(patina, [3.31 * s, 18.16, 0], [2.11, 3.49, 14.46])
    }
  } else {
    for (let j = 0; j < d.bays; j++) {
      const h = mid + 1.69 + ((17.92 - mid - 1.69) * j) / (d.bays - 1)
      g.box(brass, [0, h, 0], [10.16, 0.31, 13.6])
    }
    for (const s of sides) {
      g.pipe(patina, [s * 7.76, 11.31, -6], [s * 7.76, 11.31, 6], 0.46)
      for (const t of sides) {
        g.pipe(steel, [s * 7.76, 11.31, 6 * t], [s * 7.76, 8.21, 6 * t], 0.36)
        g.pipe(patina, [s * 7.76, 11.31, t * 4.6], [s * 3.76, 17.14, t * 4.6], 0.53)
      }
      g.box(lantern, [s * 7.97, 9.81, 6.92], [2.26, 0.22, 0.41])
    }
  }
}
const gallery: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.25, brass, 1.21)
    g.box(loam, [0, 5.81, 0], [17.68, 7.93, 16.77])
    g.loft(
      patina,
      [
        [9.61, 7.79, 3.4, 0.45],
        [17.74, 7.67, 2.6, 0.41],
        [20, 6.41, 2.38, 0.29],
      ],
      origin,
      up,
    )
    for (const s of sides) g.box(graphite, [0, 10.42, 6.42 * s], [14.74, 1.77, 3.48])
  } else {
    for (const s of sides) {
      for (let i = 0; i < d.bays; i++) {
        const x = -6.84 + (13.68 * i) / (d.bays - 1)
        g.pipe(brass, [x, 11.31, s * 6.38], [x, 17.28, s * 2.67], 0.48)
        g.pipe(steel, [x, 19.64, s * 2.58], [x, 11.23, s * 2.96], 0.33)
      }
      g.box(limestone, [0, 19.56, s * 2.47], [13.43, 0.57, 0.53])
      g.box(glass, [0, 6.91, s * 8.41], [16.37, 2.42, 0.49])
    }
  }
}

const draft = powerhouse('badlands')
const heliostat: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.16, patina, 0.8)
    g.loft(
      loam,
      [
        [2.15, 4.84, 4.84, 0.62],
        [17.18, 2.04, 2.04, 0.31],
      ],
      origin,
      up,
    )
    g.box(brass, [0, 17.72, 0], [5.44, 4.56, 5.44])
    for (const s of sides)
      for (const z of sides) g.box(cells, [6.17 * s, 3.41, z * 6.17], [6.41, 2.76, 6.41])
  } else {
    for (const s of sides) {
      g.box(graphite, [s * 2.74, 17.82, 0], [0.29, 3.21, 4.73])
      g.box(lantern, [0, 17.83, s * 2.81], [3.74, 1.67, 0.18])
      for (let i = 0; i <= d.bays; i++)
        g.beam(
          patina,
          [s * 4.71, 2.38, -4 + (8 * i) / d.bays],
          [s * 2.21, 15.42, -1.71 + (3.42 * i) / d.bays],
          0.29,
        )
    }
    rim(g, steel, 0, 0, 19.68, 2.78, 2.78)
  }
}

const antenna: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.21, loam, 0.81)
    g.loft(
      limestone,
      [
        [2.16, 5.93, 5.93, 0.54],
        [7.41, 2.48, 2.48, 0.31],
      ],
      origin,
      up,
    )
    g.band(patina, origin, 6.52, 8.73, 2.69, 0, 0, 10, up)
    for (const s of sides) g.box(graphite, [s * 7.62, 3.58, 0], [2.87, 2.86, 16.14])
  } else
    for (const s of sides) {
      for (let j = 0; j < d.bays; j++)
        g.box(cells, [s * 7.61, 5.13, -6.8 + (j * 13.6) / (d.bays - 1)], [3.77, 0.371, 1.96])
      g.box(lantern, [s * 7.6, 4.68, -8.17], [2.39, 0.33, 0.37])
    }
}
const troughs: Builder = (g, main, d) => {
  const n = d.bays,
    step = 18.87 / n
  if (main) plinth(g, 2.41, brass, 0.53)
  for (let j = 0; j < n; j++) {
    const x = (j - (n - 1) * 0.5) * step
    if (main) {
      g.box(graphite, [x, 5.26, 0], [0.63, 6.18, 15.78])
      g.loft(cells, [
        [x - step * 0.46, 0.43, 9.26, 0, 19.57],
        [x, 0.48, 9.26, 0, 8.33],
        [x + step * 0.46, 0.43, 9.26, 0, 19.57],
      ])
    } else {
      g.pipe(brass, [x, 13.12, -9.31], [x, 13.12, 9.31], 0.128, 5)
      for (const s of sides) {
        g.beam(steel, [x, 6.81, s * 8.53], [x, 13.12, s * 8.53], 0.28)
        g.beam(steel, [x, 7.32, s * 8.53], [x + s * step * 0.44, 19.43, s * 8.53], 0.27)
      }
    }
  }
}
const lattice: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.12, patina, 0.49)
    g.box(graphite, [0, 10, 0], [1.11, 20, 1.11])
    g.box(limestone, [0, 4.46, 0], [16.53, 4.92, 12.62])
    for (const s of sides) g.box(cells, [s * 5.46, 10.24, 0], [7.78, 0.82, 16.54])
  } else {
    for (const s of sides) {
      for (const t of sides)
        g.beam(brass, [s * 7.74, 6.64, t * 5.76], [s * 0.32, 19.71, t * 0.33], 0.32)
      for (let j = 0; j < d.bays; j++) {
        const y = 12.4 + (6.82 * j) / d.bays
        g.box(patina, [s * (3.44 - 0.43 * j), y, 0], [6.81 - 0.84 * j, 0.26, 0.59])
      }
      truss(g, steel, [-9.14, 8.55, s * 6.22], [9.14, 8.55, s * 6.22], 1.21, 10)
    }
    g.box(nav, [0, 19.68, 0], [1.23, 0.51, 1.23])
  }
}

const sorter: Builder = (g, main, d) => yards(g, d.variant, main ? 'mass' : 'fittings', d, 'badlands')

export const copper: Catalog = {
  habitat: [
    { name: 'Mesa terraces', build: mesa },
    { name: 'Courtyard house', build: courtyard },
    { name: 'Sun stair', build: terraces },
    { name: 'Service terrace', build: terrace },
    { name: 'Wind towers', build: windworks },
  ],
  cargo: [
    { name: 'Receiving hall', build: oreHall, motion: true },
    { name: 'Twin sheds', build: shadedShed, motion: true },
    { name: 'Sorting sheds', build: shadedShed, motion: true },
  ],
  plant: [
    { name: 'Ore silos', build: hopper },
    { name: 'Evaporator', build: still },
    { name: 'Copper gallery', build: gallery },
  ],
  power: [
    { name: 'Chimney', build: draft, motion: true },
    { name: 'Collector', build: draft, motion: true },
    { name: 'Solar boiler', build: heliostat },
  ],
  array: [
    { name: 'Signal terrace', build: antenna, motion: true },
    { name: 'Thermal troughs', build: troughs },
    { name: 'Interferometer', build: lattice },
  ],
  yards: [
    { name: 'Bulk receiver', build: sorter, motion: true },
    { name: 'Sorting bins', build: sorter, motion: true },
    { name: 'Ore transfer bank', build: sorter, motion: true },
  ],
}
