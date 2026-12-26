import { yards } from './railworks/yard'
import { powerhouse } from './facilities'
// Enclosed, insulated construction on the ice shelf. Raised pressure
// galleries, snow-shedding roofs, wind baffles and protected pipe runs.
import { Y, Z, type Coating, type Shell, type V } from '../vessel/geometry'
import {
  up,
  sides,
  origin,
  steel,
  graphite,
  glass,
  white,
  vermilion,
  nav,
  lantern,
  cells,
  insulated,
  marking,
  plinth,
  rim,
  type Catalog,
  type Builder,
  type Drawing,
} from './engineering'

const across: [V, V, V] = [Z, Y, [-1, 0, 0]]
// One language shared across the winter city: deeply recessed pressure
// glass, massive blade piers and broad weather decks. The rear edge of
// each deck contains a plant level, its windward edge a glazed refuge.
function shelf(
  g: Shell,
  main: boolean,
  level: number,
  h: number,
  w: number,
  v: number,
  x: number,
  z: number,
  d: Drawing,
) {
  const top = level + h
  if (main) {
    // A continuous section from the underside to the roof. Closing
    // every intermediate step makes the buried decks break through the
    // roof when the cockpit depth buffer approaches its precision limit.
    function ring(y: number, a: number, b: number, e: number): V[] {
      return [
        [x + a, y, z + b - e],
        [x + a - e, y, z + b],
        [x - a + e, y, z + b],
        [x - a, y, z + b - e],
        [x - a, y, z - b + e],
        [x - a + e, y, z - b],
        [x + a - e, y, z - b],
        [x + a, y, z - b + e],
      ]
    }
    let lower = ring(level, w * 0.61, v * 0.61, 0.91)
    function band(paint: Coating, upper: V[], vertical = 0) {
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8
        const hint: V = vertical
          ? [0, vertical, 0]
          : [lower[i][0] + lower[j][0] - 2 * x, 0, lower[i][2] + lower[j][2] - 2 * z]
        g.face([lower[i], lower[j], upper[j], upper[i]], paint, hint)
      }
      lower = upper
    }
    g.face(lower, graphite, [0, -1, 0])
    band(graphite, ring(level + 0.32 * h, w - 0.41, v - 0.42, 1.61))
    band(steel, ring(level + 0.36 * h, w - 0.51, v - 0.49, 1.66))
    band(glass, ring(top - 0.42, w - 0.21, v - 0.18, 1.58))
    band(graphite, ring(top - 0.42, w, v, 1.81), -1)
    band(insulated, ring(top, w - 0.24, v - 0.21, 1.76))
    g.face(lower, insulated, Y)
  } else {
    for (const s of sides) {
      g.box(white, [x, level + 0.37 * h, z + s * (v - 0.44)], [2 * w - 3.59, 0.17, 0.33])
      g.box(lantern, [x, level + 0.36 * h, z + s * (v - 0.27)], [2 * w - 4.17, 0.061, 0.079])
      for (let j = 0; j <= d.bays; j++) {
        const px = x + (w - 2.14) * ((2 * j) / d.bays - 1)
        g.beam(
          steel,
          [px, level + 0.37 * h, z + s * (v - 0.46)],
          [px, top - 0.31, z + s * (v - 0.14)],
          0.11,
          0.127,
        )
        if (j % 2 === 0)
          g.beam(
            insulated,
            [px, level + 0.13, z + s * v * 0.63],
            [px, level + 0.32 * h, z + s * (v - 0.27)],
            0.31,
            0.21,
          )
      }
      g.box(steel, [x + s * (w - 0.36), level + 0.62 * h, z], [0.21, 0.091, 2 * v - 3.87])
    }
  }
}

// A suspended arrival hall built across two independent lift piers. The
// service trench runs uninterrupted through the lower half of the castle.
const citadel: Builder = (g, main, d) => {
  const neck = 10.7 + 1.36 * d.offset
  if (main) plinth(g, 1.61, steel, 2.82)
  for (const s of sides) {
    const x = 4.56 * s
    if (main) {
      g.loft(
        steel,
        [
          [1.51, 3.49, 7.66, 1.31],
          [neck - 1.71, 2.32, 4.41, 0.67],
          [neck + 1.94, 4.24, 7.83, 1.61],
        ],
        [x, 0, 0],
        up,
      )
      g.box(graphite, [x, 6.49, 0], [4.71, 10.31, 11.61])
      g.box(white, [x + s * 2.41, 6.41, 0], [0.81, 10.41, 3.91])
    } else
      for (const t of sides) {
        g.beam(
          insulated,
          [x + t * 1.64, 1.59, t * 7.41],
          [x + t * 1.31, neck - 0.41, 4.71 * t],
          0.54,
          0.37,
        )
        g.beam(
          insulated,
          [x + t * 1.31, neck - 0.41, 4.71 * t],
          [x + t * 2.47, neck + 1.27, t * 8.62],
          0.57,
          0.37,
        )
        g.box(lantern, [x, neck * 0.63, t * 5.91], [0.124, neck * 0.8, 0.17])
      }
  }
  shelf(g, main, neck, 16.44 - neck, 9.91, 9.73, 0, 0, d)
  shelf(g, main, 16.11, 3.09, 8.74, 7.19, 0.21, 0, d)
  if (main) g.box(steel, [0.44, 19.58, 1.81], [6.27, 0.84, 3.41])
  else {
    g.box(nav, [2.63, 19.91, 1.81], [0.31, 0.18, 0.31])
  }
}

const station: Builder = (g, main, d) => {
  const neck = 8.16 + d.offset
  if (main) {
    plinth(g, 1.53, white, 2.46)
    g.loft(
      graphite,
      [
        [1.53, 8.57, 6.64, 1.81],
        [neck - 1.3, 5.11, 4.36, 1.17],
        [15, 4.61, 4.38, 1.23],
      ],
      origin,
      up,
    )
    g.box(insulated, [-2.11, 12.4, 1.21], [4.17, 13.61, 10.23])
  }
  shelf(g, main, neck, 4.86, 9.71, 9.34, 0, 0.17, d)
  shelf(g, main, 14.33, 4.87, 8.77, 6.37, -0.86, 1.21, d)
  for (const s of sides) {
    if (main) g.box(steel, [s * 4.86, 13.92, 2.21], [3.18, 4.56, 6.74])
    else {
      for (const t of sides) {
        g.beam(white, [s * 7.98, 1.41, t * 4.41], [s * 5.21, neck, t * 3.87], 0.68, 0.81)
        g.box(lantern, [s * 6.46, 13.84, 2.17 + t * 2.38], [0.17, 2.61, 0.34])
      }
    }
  }
  if (main) g.box(graphite, [0, 19.61, 0.6], [3.71, 0.78, 5.67])
}

const outriggers: Builder = (g, main, d) => {
  const deck = 10.36 + d.offset
  if (main) {
    plinth(g, 1.53, steel, 1.44)
    g.box(graphite, [0, 9, 0], [6.36, 16.12, 9.68])
    g.box(insulated, [0, 10.51, 0], [3.47, 18.31, 10.31])
    g.box(steel, [0, 19.48, 0], [4.61, 1.04, 12.44])
  }
  for (const s of sides) {
    const h = s < 0 ? 16.16 : 18.86
    const x = s * 5.38
    if (main) {
      g.loft(
        steel,
        [
          [1.31, 1.31, 5.64, 0.81, -1.44 * s],
          [deck - 3.89, 1.21, 3.41, 0.46, -1.51 * s],
          [deck + 1.07, 3.71, 6.57, 0.92],
        ],
        [x, 0, 0],
        up,
      )
      g.box(graphite, [x, h - 3.4, 0], [5.57, 5.74, 12.7])
    } else {
      for (const t of sides)
        g.beam(
          white,
          [s * 4.41, deck - 3.91, t * 1.94],
          [x + s * 3.88, deck + 1.87, t * 6.97],
          0.61,
          0.54,
        )
    }
    shelf(g, main, deck, h - deck, 4.47, 9.72, x, 0, d)
  }
}

const gallery: Builder = (g, main, d) => {
  // Complementary galleries share the same datum and dark continuous
  // slit as the high deck. One has open piers, the other a lower bay.
  const open = d.variant === 3
  const mid = (open ? 9.56 : 7.81) + d.offset
  if (main) {
    plinth(g, 1.51, steel, 1.44)
    if (!open) g.box(graphite, [0, mid * 0.58, 0], [17.41, mid, 12.69])
    for (const s of sides) {
      g.loft(
        steel,
        [
          [1.48, 2.69, 6.71, 0.96],
          [mid - 2, 2.27, 4.81, 0.71],
          [mid + 1.42, 3.04, 7.81, 0.96],
        ],
        [s * 5.61, 0, 0],
        up,
      )
      g.box(insulated, [s * 5.61, mid * 0.57, 0], [3.72, mid, 10.53])
    }
    g.box(graphite, [0, 14.86, open ? 1.21 : 0], [16.72, 5.62, 10.74])
    g.box(white, [0, 19.6, 2.31], [10.21, 0.8, 3.44])
  }
  shelf(g, main, mid, 14.27 - mid, 9.94, 9.56, 0, 0, d)
  shelf(g, main, 15.36, 3.84, 9.61, open ? 6.34 : 8.11, 0, open ? 1.21 : -0.83, d)
  if (!main) {
    for (const s of sides) {
      if (!open) g.box(glass, [0, mid * 0.61, s * 6.46], [15.64, mid * 0.37, 0.33])
    }
  }
}

// One broad train bore or paired vehicle tubes. Sectional ribs run on all
// roof panels, right down to the compressed snow line on either flank.
const vault: Builder = (g, main, d) => {
  const n = d.variant + 1
  if (main) plinth(g, 2.11, steel, 1.32)
  for (let i = 0; i < n; i++) {
    const c = ((i - (n - 1) * 0.5) * 18) / n,
      w = 8.89 / n,
      top = i === 0 ? 20 : 14.62 + 4.37 * d.gauge
    if (main) {
      g.loft(
        insulated,
        [
          [2, 9.21, w, 0.54],
          [top * 0.67, 9.21, w, 0.54],
          [top * 0.9, 9.06, w * 0.75, 0.47],
          [top, 8.86, w * 0.41, 0.31],
        ],
        [0, 0, c],
        up,
      )
      for (const s of sides) {
        g.box(graphite, [9.24 * s, 7.19, c], [0.22, 10.67, w * 1.61])
        g.box(vermilion, [9.32 * s, 12.68, c], [0.45, 0.72, w * 1.77])
        g.box(glass, [9.14 * s, 14.38, c], [0.35, 1.72, w * 1.18])
      }
    } else {
      for (const s of sides) {
        for (let j = 0; j < d.bays + 1; j++) {
          const x = -8.72 + (17.44 * j) / d.bays
          const end: V = [x, top * 0.9, c + w * 0.76 * s]
          g.beam(steel, [x, top * 0.668, c + s * w], end, 0.24)
          g.beam(steel, end, [x, top - 0.18, c + w * 0.4 * s], 0.18)
        }
        for (const t of sides) g.box(white, [s * 9.43, 7, c + t * w * 0.84], [0.33, 10.4, 0.41])
        g.box(lantern, [s * 9.47, 12.16, c], [0.23, 0.19, w * 1.52])
      }
      g.box(cells, [0, top - 0.13, c], [14.71, 0.218, w * 0.64])
    }
  }
}
const crossdock: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.13, vermilion, 1.82)
    g.box(graphite, [0, 6.8, 0], [17.76, 9.88, 17.88])
    g.loft(
      insulated,
      [
        [-9.27, 1.2, 9.57, 0, 11],
        [0, 4, 9.57, 0, 16],
        [9.27, 1.2, 9.57, 0, 11],
      ],
      origin,
      across,
    )
    g.box(glass, [0, 14.35, 0], [18.91, 4.26, 8.43])
    g.box(vermilion, [0, 16, -0.51], [19.33, 0.82, 3.61])
  } else {
    for (const s of sides) {
      for (let j = 0; j <= d.bays + 2; j++) {
        const x = -8.7 + (17.4 * j) / (d.bays + 2)
        g.beam(steel, [x, 12.28, s * 9.22], [x, 19.87, 0], 0.21)
        g.box(steel, [x, 6.37, s * 9.13], [0.37, 8.91, 0.64])
      }
      g.box(lantern, [0, 10.25, s * 9.11], [17.36, 0.18, 0.54])
      g.box(glass, [0, 8.94, s * 8.97], [16.41, 2.26, 0.29])
    }
  }
}

// Pressure recovery and compressor plants. Deep setbacks put the
// bank of condenser fins under the protective windward canopy.
const recovery: Builder = (g, main, d) => {
  const double = d.variant === 1
  if (main) {
    plinth(g, 1.71, steel, 1.37)
    g.box(graphite, [0, 5.21, 0], [16.33, 7.43, 16.77])
    g.box(white, [0, 9.02, 0], [18.41, 0.93, 17.63])
    g.box(glass, [0, 7.33, 0], [16.84, 2.67, 16.91])
  }
  const n = double ? 2 : 1
  for (let i = 0; i < n; i++) {
    const x = (i - 0.5 * (n - 1)) * 8.9,
      w = 8.46 / n,
      top = i === 0 ? 20 : 16.27 + d.offset * 1.55
    if (main) {
      g.loft(
        insulated,
        [
          [9.31, w, 7.84, 0.61],
          [top - 3.83, w * 0.83, 6.41, 0.41],
          [top, w * 0.83, 4.61, 0.27],
        ],
        [x, 0, 0],
        up,
      )
      g.box(graphite, [x, top - 1.21, 0], [1.36 * w, 2.16, 12.08])
    } else {
      for (const s of sides) {
        for (let j = 0; j < d.bays; j++) {
          const px = x + 0.74 * w * ((2 * j) / (d.bays - 1) - 1)
          g.beam(steel, [px, 9.39, s * 7.82], [px, top - 0.29, s * 5.92], 0.37, 0.49)
        }
        g.pipe(steel, [x - w * 0.86, 4.66, s * 8.82], [x + w * 0.86, 4.66, s * 8.82], 0.37)
        g.box(lantern, [x, 8.62, s * 8.83], [1.67 * w, 0.19, 0.22])
      }
      for (let j = 0; j < 5; j++) g.box(steel, [x, top - 0.16, j * 1.57 - 3.14], [w * 1.42, 0.31, 0.39])
    }
  }
}
const exchanger: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.16, steel, 1.92)
    g.box(insulated, [0, 5.6, 0], [17.8, 7.41, 15.71])
    g.loft(
      graphite,
      [
        [9.2, 7.86, 6.7, 1.31],
        [20, 6.57, 3.41, 1.73],
      ],
      origin,
      up,
    )
    g.box(vermilion, [0, 18.63, 0], [13.94, 0.95, 7.85])
  } else {
    for (const s of sides) {
      for (let k = 0; k < d.bays + 2; k++) {
        const x = -6 + (12 * k) / (d.bays + 1)
        g.beam(white, [x, 9.1, s * 6.75], [x, 19.78, s * 3.76], 0.61, 0.37)
      }
      g.pipe(steel, [-8.32, 6.61, s * 8.61], [8.32, 6.61, s * 8.61], 0.61)
      for (const t of sides) g.pipe(steel, [t * 8.31, 6.61, s * 8.61], [t * 8.31, 2, s * 8.61], 0.54)
    }
    rim(g, steel, 0, 0, 19.41, 6.72, 4.08)
  }
}

const turbine = powerhouse('ice')
const geothermal: Builder = (g, main, d) => {
  if (main) plinth(g, 2.18, vermilion, 2.2)
  for (const side of [-1, 0, 1]) {
    const h = 20 - Math.abs(side) * (5.72 + side * d.offset * 2),
      x = side * 5.64
    if (main) {
      g.loft(
        insulated,
        [
          [2.17, 2.6, 8.59, 1.23],
          [h - 2, 2.58, 5.7, 1.43],
          [h, 2.51, 4.12, 1.36],
        ],
        [x, 0, 0],
        up,
      )
      g.box(graphite, [x, h - 1.58, 0], [5.54, 1.81, 10.85])
    } else
      for (const s of sides) {
        g.box(steel, [x, h * 0.43, s * 7.43], [1.34, h * 0.65, 1.5])
        g.box(marking, [x, h - 2.65, s * 5.61], [4.61, 0.86, 1.27])
        for (let j = 0; j < d.bays; j++)
          g.box(steel, [x, h - 1.41, -4.4 + (j * 8.8) / (d.bays - 1)], [5.67, 1.31, 0.31])
      }
  }
}

const polarRadar: Builder = (g, main, d) => {
  if (main) {
    plinth(g, 2.05, steel, 2.19)
    g.loft(
      insulated,
      [
        [2, 7.4, 5.08, 2.56],
        [8.64, 2.27, 2.32, 0.81],
      ],
      origin,
      up,
    )
    g.box(vermilion, [0, 7.32, 0], [7, 0.89, 6.47])
    for (const s of sides) g.box(graphite, [0, 3.18, s * 7.51], [15.68, 2.41, 3.77])
  } else
    for (const s of sides) {
      for (let i = 0; i < d.bays; i++)
        g.box(white, [-6.73 + (i * 13.46) / (d.bays - 1), 4.44, s * 7.51], [0.57, 0.44, 4.62])
      g.box(lantern, [0, 4.23, s * 9.43], [12.41, 0.28, 0.19])
    }
}
const detector: Builder = (g, main, d) => {
  const shelf = 9.5 + d.offset
  if (main) {
    plinth(g, 1.69, steel, 1.63)
    g.loft(
      graphite,
      [
        [1.68, 7.77, 5.31, 1.41],
        [shelf - 1.91, 4.61, 3.21, 0.72],
        [shelf, 8.68, 7.74, 1.21],
      ],
      origin,
      up,
    )
    g.box(insulated, [0, shelf + 0.68, 0], [19.34, 1.36, 16.28])
    g.box(steel, [0, (shelf + 20) * 0.5, 0], [3.16, 20 - shelf, 7.11])
    g.box(cells, [0, 16.79, 0], [16.29, 5.37, 1.81])
  } else {
    for (let j = -3; j <= 3; j++) g.box(steel, [j * 2.41, 16.81, 0], [0.23, 5.93, 2.19])
    for (const s of sides) {
      g.box(white, [0, 16.71 + s * 2.87, 0], [17.37, 0.46, 2.74])
      g.beam(steel, [s * 5.41, shelf + 0.92, 0], [s * 3.11, 16.87, 0], 0.49)
    }
  }
}
const fence: Builder = (g, main, d) => {
  if (main) plinth(g, 2.14, steel, 1.44)
  for (const s of sides) {
    const z = 4.93 * s
    if (main) {
      g.loft(
        cells,
        [
          [2.1, 8.91, 0.66, 0, 0, 1.71],
          [20, 8.91, 0.66, 0, 0, -1.71],
        ],
        [0, 0, z],
        up,
      )
      g.box(insulated, [0, 4.29, z], [17.84, 4.53, 4.26])
    } else {
      for (let j = 0; j < d.bays + 1; j++) {
        const x = -8.74 + (17.48 * j) / d.bays
        g.beam(steel, [x, 6.4, z - 1.57], [x, 19.84, z + 1.63], 0.49)
        g.beam(white, [x, 2.11, z - 4.13], [x, 17.2, z + 1.41], 0.26)
      }
      g.box(vermilion, [0, 19.71, z + 1.71], [18.7, 0.42, 1.68])
    }
  }
}

const sled: Builder = (g, main, d) => yards(g, d.variant, main ? 'mass' : 'fittings', d, 'ice')

export const frost: Catalog = {
  habitat: [
    { name: 'Crown citadel', build: citadel },
    { name: 'Upper station', build: station },
    { name: 'Outrigger', build: outriggers },
    { name: 'Pillar concourse', build: gallery },
    { name: 'Lower station', build: gallery },
  ],
  cargo: [
    { name: 'Train bore', build: vault, motion: true },
    { name: 'Pressure docks', build: vault, motion: true },
    { name: 'Crossdock', build: crossdock, motion: true },
  ],
  plant: [
    { name: 'Recovery plant', build: recovery },
    { name: 'Pump house', build: recovery },
    { name: 'Heat exchanger', build: exchanger },
  ],
  power: [
    { name: 'Fan station', build: turbine, motion: true },
    { name: 'Forced draft', build: turbine, motion: true },
    { name: 'Geothermal stacks', build: geothermal },
  ],
  array: [
    { name: 'Polar radar', build: polarRadar, motion: true },
    { name: 'Heated fence', build: fence },
    { name: 'Phased receiver', build: detector },
  ],
  yards: [
    { name: 'Sled berth', build: sled, motion: true },
    { name: 'Supply interchange', build: sled, motion: true },
    { name: 'Ice drill stores', build: sled, motion: true },
  ],
}
