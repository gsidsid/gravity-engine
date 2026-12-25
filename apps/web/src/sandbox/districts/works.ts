import { annex } from './annex'
import { Shell, Y, X, tilt, type Axes, type Coating, type V } from '../vessel/geometry'
import type { District } from '../simulation/sites'

// Common production tooling and occlusion bake with the vessel and terminals.
// Prototype space spans [-10,+10] on both sides and 0..20 above the grade.
// Main masses carry the skyline. Conduits, trussing and access decks have
// their own shorter visibility range, always inside the surveyed volume.
export type Family = District['kind'] | 'apron'
export type Stage = 'mass' | 'fittings' | 'motion' | 'services'
const vertical: Axes = [Y, X, [0, 0, -1]]
const stone: Coating = [0x878780, 0.84, 0],
  metal: Coating = [0x72777a, 0.34, 0],
  dark: Coating = [0x373d40, 0.6, 0]
const enamel: Coating = [0xcfcfc6, 0.48, 0],
  glass: Coating = [0x354b52, 0.17, 1]
const cladding: Coating = [0xb4b4ac, 0.59, 2],
  radiator: Coating = [0x454a48, 0.54, 3]
const solar: Coating = [0x24374c, 0.24, 4],
  stripe: Coating = [0xffffff, 0.55, 5]
const beacon: Coating = [0xff3919, 0.7, 6],
  amber: Coating = [0xffb058, 0.8, 7]
const podium: Coating = [0x6a7377, 0.34, 9]
const concrete: Coating = [0x6e6d67, 0.85, 8]
const sides = [-1, 1]

function terrace(
  g: Shell,
  paint: Coating,
  x: number,
  z: number,
  bottom: number,
  top: number,
  u: number,
  v: number,
  chamfer = 1.1,
) {
  g.loft(
    paint,
    [
      [bottom, u, v, chamfer],
      [top, u, v, chamfer],
    ],
    [x, 0, z],
    vertical,
  )
}
function pedestal(g: Shell, h: number) {
  terrace(g, podium, 0, 0, 0, h, 9.85, 9.85, 1.72)
  terrace(g, stone, 0, 0, h, h + 0.32, 10, 10, 1.75)
}

function habitat(g: Shell, alt: number, stage: Stage) {
  // Setbacks around a lift core leave sun decks on the lee side.
  const home =
    alt === 0
      ? [
          [1.1, 0, 3, 15.9, 7.6, 8, 1.8],
          [-0.3, -1.25, 15.9, 19.5, 6, 5.85, 1.5],
        ]
      : alt === 1
        ? [
            [-3, 1, 3, 18.2, 5.65, 7.3, 2.7],
            [5, -2.4, 3, 12, 3.35, 5, 1.3],
            [-3.5, 0.1, 18.2, 19.5, 4.15, 5.9, 2],
          ]
        : [
            [0, -1, 3, 9.5, 9.2, 7.8, 3],
            [0.8, 0.32, 9.5, 15.3, 7.45, 6.78, 2.55],
            [1.7, 1, 15.3, 19.5, 5.2, 5.75, 2],
          ]
  if (stage === 'mass') pedestal(g, 2.68)
  for (const [x, z, a, b, u, v, k] of home) {
    if (stage === 'mass') {
      terrace(g, glass, x, z, a, b - 0.33, u, v, k)
      terrace(g, alt === 1 ? stripe : enamel, x, z, b - 0.33, b, u + 0.28, v + 0.28, k)
      g.box(cladding, [x - u * 0.52, (a + b) * 0.5, z], [u * 0.36, b - a, 2 * v + 0.22])
    } else {
      for (let h = a + 2.4; h < b - 1; h += 2.4)
        terrace(g, stone, x, z, h, h + 0.092, u + 0.13, v + 0.13, k)
      for (const side of sides) {
        g.box(
          alt === 2 ? stripe : metal,
          [x + side * (u - k - 0.33), (a + b) * 0.5, z],
          [0.35, b - a, 2 * v + 0.37],
        )
        g.box(amber, [x + side * (u - k - 0.33), b - 0.13, z + v + 0.19], [0.36, 0.083, 0.21])
      }
    }
  }
  const [x, z] = home[home.length - 1]
  if (stage === 'mass') {
    g.box(radiator, [x, 19.74, z], [5.3, 0.48, 6.29])
    g.box(beacon, [x - 2.4, 19.91, z + 2.87], [0.38, 0.18, 0.38])
  } else for (const s of sides) g.box(solar, [x + s * 3.45, 19.69, z], [1.32, 0.35, 6.48])
}

function cargo(g: Shell, alt: number, stage: Stage) {
  const bays = alt ? 3 : 2
  const pitch = 18 / bays
  if (stage === 'mass') {
    pedestal(g, 1.75)
    g.box(radiator, [0, 7, 0], [18.74, 11, 17.95])
    g.box(stripe, [0, 12.8, 0], [19.19, 0.86, 18.7])
    for (let i = 0; i < bays; i++) {
      const z = pitch * (i - (bays - 1) * 0.5)
      const rise = alt && i === 1 ? 17.83 : 20
      // North-facing clerestories on staging warehouses.
      g.loft(
        cladding,
        [
          [z - pitch * 0.5, 1.4, 9.18, 0, 14.52],
          [z + pitch * 0.5, (rise - 13) * 0.5, 9.18, 0, (rise + 13) * 0.5],
        ],
        [0, 0, 0],
        [[0, 0, 1], Y, [-1, 0, 0]],
      )
    }
  } else {
    for (const s of sides) {
      for (let i = -2; i <= 2; i++) {
        g.box(metal, [i * 4.22, 7.24, s * 9.26], [0.47, 10.6, 0.67])
        if (i < 2) g.box(amber, [i * 4.22 + 2.11, 11, s * 9.38], [3.16, 0.24, 0.24])
      }
      g.box(glass, [0, 14.35, s * 9.07], [17.62, 1.62, 0.25])
    }
    for (let i = 0; i < bays; i++) {
      const z = pitch * (i - (bays - 1) * 0.5)
      const top = alt && i === 1 ? 17.83 : 20
      for (let j = -1; j <= 1; j++)
        g.beam(
          metal,
          [j * 5.2, 16, z - pitch * 0.49],
          [j * 5.2, top - 0.12, z + pitch * 0.47],
          0.12,
          0.23,
        )
      g.box(glass, [0, top - 1, z + pitch * 0.5], [16, 1.32, 0.16])
    }
  }
}

function plant(g: Shell, alt: number, stage: Stage) {
  const tanks = alt
    ? [
        [-3.46, -2, 4.98, 20],
        [5.74, -3.15, 3.04, 15.12],
        [4.75, 5.75, 3.1, 12],
      ]
    : [
        [-4, -3.28, 4.19, 14.54],
        [4.61, -3.54, 3.26, 20],
        [-3.61, 5.13, 3.39, 8.24],
      ]
  if (stage === 'mass') {
    pedestal(g, 2.5)
    g.box(radiator, [2.32, 3.45, 3.1], [13, 2, 10])
  }
  for (const [x, z, r, b] of tanks) {
    if (stage === 'mass') {
      g.turn(
        alt ? enamel : cladding,
        [x, 0, z],
        [
          [2, r],
          [b - 2, r],
          [b - 0.48, r * 0.69],
          [b, r * 0.22],
          [b, 0],
        ],
        12,
        vertical,
      )
      g.band(alt ? stripe : dark, [x, 0, z], b - 3.7, b - 2.64, r + 0.18, 0, 0, 12, vertical)
    } else {
      for (let h = 5; h < b - 3; h += 3.22)
        g.band(metal, [x, 0, z], h, h + 0.15, r + 0.31, 0, 0, 12, vertical)
      g.box(stripe, [x, b * 0.5, z - r], [0.59, b - 2.7, 0.57])
      g.box(beacon, [x, b - 0.12, z], [0.43, 0.24, 0.43])
    }
  }
  if (stage === 'fittings')
    for (const s of sides) {
      const z = s * 9.25
      g.pipe(metal, [-8.8, 4, z], [8.8, 4, z], 0.34)
      for (let x = -8.8; x <= 9; x += 4.4) g.pipe(dark, [x, 2.27, z], [x, 4, z], 0.23)
    }
}

function power(g: Shell, alt: number, stage: Stage) {
  if (stage === 'motion') {
    for (let i = 0; i < 4; i++)
      g.box(metal, [0, 19.24, 0], [10.12, 0.19, 0.79], 0, [
        [Math.cos(i * 0.7854), 0, -Math.sin(i * 0.7854)],
        Y,
        [Math.sin(i * 0.7854), 0, Math.cos(i * 0.7854)],
      ])
    g.band(stripe, [0, 0, 0], 18.85, 19.95, 1.27, 0, 0, 10, vertical)
    return
  }
  if (stage === 'mass') {
    pedestal(g, 2.45)
    const skin: [number, number][] = alt
      ? [
          [2.77, 8.4],
          [6.81, 8.4],
          [8.07, 6.8],
          [17.1, 6.8],
          [18.23, 6.1],
        ]
      : [
          [2.77, 9],
          [8, 6.86],
          [13.28, 5.89],
          [16.46, 5.73],
          [18.23, 6.1],
        ]
    g.turn(alt ? metal : cladding, [0, 0, 0], skin, 16, vertical)
    g.turn(
      dark,
      [0, 0, 0],
      [
        [20, 5.31],
        [15, 5.31],
        [15, 0],
      ],
      16,
      vertical,
    )
    g.band(stripe, [0, 0, 0], 18.23, 20, 6.1, 5.28, 0, 16, vertical)
  } else {
    for (const s of sides) {
      g.box(beacon, [5.68 * s, 19.87, 0], [1.1, 0.26, 0.36])
      for (const t of sides) {
        g.box(radiator, [7.5 * s, 4.32, 7 * t], [3.67, 3.32, 4.54])
        g.pipe(metal, [7 * s, 6, 7 * t], [3 * s, 6, 3 * t], 0.52)
      }
    }
    if (alt)
      for (const h of [9, 11, 13.2, 15.9])
        g.band(dark, [0, 0, 0], h, h + 0.42, 7.14, 0, 0, 14, vertical)
    else
      for (const h of [11.5, 14.2])
        g.band(stone, [0, 0, 0], h, h + 0.24, h < 12 ? 6.4 : 6.06, 0, 0, 14, vertical)
  }
}

function array(g: Shell, alt: number, stage: Stage) {
  if (stage === 'mass') pedestal(g, 2)
  if (alt) {
    // Inclined banks share the surveyed envelope, leaving central servicing aisles.
    for (let i = -2; i <= 2; i++) {
      const x = 3.76 * i
      if (stage === 'mass') {
        g.box(radiator, [x, 5.05, 0], [0.64, 6.24, 17])
        g.loft(
          solar,
          [
            [x - 1.63, 0.36, 9.27, 0, 7.8],
            [x + 1.63, 0.36, 9.27, 0, 19.64],
          ],
          [0, 0, 0],
        )
      } else {
        for (const z of [-8, -3, 3, 8]) {
          g.beam(metal, [x, 3, z], [x + 1.52, 19.24, z], 0.17)
          g.beam(enamel, [x - 1.62, 8.21, z], [x + 1.62, 19.85, z], 0.2)
        }
      }
    }
  } else if (stage === 'mass') {
    terrace(g, metal, 0, 0, 2.32, 5, 6, 5)
    g.band(steel, [0, 0, 0], 5, 8.7, 2.23, 0, 0, 12, vertical)
    for (const x of [-8.25, 8.25]) g.box(cladding, [x, 4, 0], [2.47, 4, 9])
  } else if (stage === 'motion') {
    // Concave reflector with a suspended feed. Slews around the vertical axis.
    const axis = tilt(1.229)
    g.turn(
      enamel,
      [0, 8.4, 0],
      [
        [0, 0],
        [0.86, 5.81],
        [4.1, 8.65],
        [4.48, 8.65],
        [1.35, 5.81],
        [0.47, 0],
      ],
      22,
      axis,
    )
    const feed: V = [3.87, 19.42, 0]
    for (const z of [-8.44, 8.44]) g.pipe(metal, [1.47, 12.9, z], feed, 0.114, 5)
    g.pipe(metal, [-6.32, 15.49, 0], feed, 0.124, 5)
    g.box(stripe, feed, [1.46, 1.16, 1.59])
  } else {
    for (const s of sides)
      for (let j = -2; j <= 2; j++) g.box(metal, [s * 8.25, 6, j * 1.83], [2.63, 0.53, 0.41])
  }
}
const steel: Coating = [0x565755, 0.46, 0]

function yards(g: Shell, alt: number, stage: Stage) {
  if (stage === 'motion') {
    // A running hoist and its spreader on the two parallel runway girders.
    g.box(stripe, [0, 18.82, 0], [3.65, 1.63, 18.44])
    for (const x of sides)
      for (const z of sides) g.box(dark, [1.32 * x, 15.5, 1.13 * z], [0.17, 5.52, 0.17])
    g.box(metal, [0, 12.62, 0], [3.42, 0.94, 3.99])
    return
  }
  if (stage === 'mass') {
    pedestal(g, 1.32)
    g.box(cladding, [0, 4.6, 1.5], [16.84, 6, 10.84])
    if (alt) {
      g.box(radiator, [-4, 9.16, 2], [6.29, 3.16, 7.6])
      g.box(glass, [3.57, 8.46, 3.2], [6.6, 1.77, 5.1])
    } else g.box(radiator, [0, 8.43, 3], [13.5, 1.73, 6])
    for (const s of sides) {
      for (const x of sides) g.box(steel, [x * 8.76, 9.3, 8.35 * s], [1.25, 17, 1.47])
      g.box(alt ? enamel : stripe, [0, 17.13, s * 8.35], [19.79, 1.6, 2])
      g.box(beacon, [s * 8.76, 18.96, s * 8.35], [0.76, 2.08, 0.76])
    }
  } else {
    for (const s of sides) {
      for (let j = -2; j < 2; j++)
        g.beam(
          metal,
          [s * 8.76, j % 2 ? 2.6 : 16, j * 4.05],
          [s * 8.76, j % 2 ? 16 : 2.6, (j + 1) * 4.05],
          0.58,
        )
      g.box(glass, [0, 6.2, 1.5 + s * 5.51], [16.24, 1.52, 0.36])
    }
    for (let j = -3; j <= 3; j++)
      g.box(j % 2 ? stripe : metal, [j * 2.53, 3.81, -6.45], [2.26, 4.39, 2.68])
  }
}

// Fine-scale equipment belongs to the lowest approach band. Shared
// vehicles and service cabinets do not add batches to a distant skyline.
function service(g: Shell, family: Family) {
  const high = family === 'habitat'
  const utility = family === 'power' || family === 'plant'
  const top = high ? 2.04 : utility ? 1.71 : 1.193
  for (const s of sides) {
    const z = s * 9.679
    // Cover a glazed loading apron with truss-supported weather screens.
    g.box(steel, [0, top, z], [13.64, 0.117, 0.58])
    g.box(high ? amber : metal, [0, top - 0.101, z], [13.54, 0.077, 0.569])
    for (let j = -3; j <= 3; j++) {
      const x = j * 2.23
      g.beam(dark, [x - 0.176, 0.12, s * 9.759], [x + 0.252, top - 0.075, s * 9.91], 0.134)
      if (j < 3) {
        g.box(high ? glass : metal, [x + 1.11, top * 0.479, s * 9.861], [1.852, top * 0.679, 0.117])
        g.box(j % 2 ? dark : stripe, [x + 1.214, top * 0.13, s * 9.941], [1.84, 0.087, 0.109])
      }
    }
    if (utility) {
      g.pipe(metal, [9.677 * s, 3.517, -7.17], [9.677 * s, 3.517, 7.17], 0.174, 8)
      for (let q = -3; q <= 3; q++) g.box(dark, [9.697 * s, 2.37, 2.22 * q], [0.351, 2.735, 0.159])
    } else if (high) {
      // Stair head and illuminated maintenance spine at the podium ends.
      g.box(metal, [s * 9.418, 2.853, 2.11], [0.986, 4.481, 2.17])
      for (let j = 1; j < 5; j++) g.box(amber, [9.927 * s, j + 0.625, 2.12], [0.139, 0.173, 2.18])
    }
  }
}
function freight(g: Shell) {
  // Rail-mounted loading shuttle moving inside the bay envelope.
  g.box(dark, [0, 2.173, -9.714], [4.12, 0.315, 0.543])
  g.box(stripe, [-0.532, 2.668, -9.681], [2.88, 0.736, 0.54])
  g.box(metal, [1.413, 2.81, -9.731], [1.14, 1.014, 0.488])
  g.box(glass, [1.473, 3.014, -9.741], [1.021, 0.379, 0.514])
  for (const side of sides) g.box(amber, [1.979 * side, 2.412, -9.771], [0.193, 0.209, 0.423])
}

// About 53 pixels per facade in the shared visibility baker. Reserving
// the vessel's full occlusion resolution per secondary building would
// rasterise hundreds of millions of samples at every planetary handoff.
export const radius = 2.5
export function shape(family: Family, alt: number, stage: Stage) {
  const g = new Shell(true)
  if (family === 'apron') {
    // Retaining wall bottom at the local datum minus nineteen metres.
    g.box(concrete, [0, 10, 0], [20, 20, 20])
  } else if (stage === 'services') service(g, family)
  else if (stage === 'motion' && family === 'cargo') freight(g)
  else if (annex(g, family, alt, stage)) {
    if (stage === 'mass') pedestal(g, 1.68)
  } else ({ habitat, plant, cargo, array, power, yards })[family](g, alt, stage)
  for (let i = 0; i < g.pos.length; i++)
    g.pos[i] = (g.pos[i] - (i % 3 === 1 ? 10 : 0)) * (radius / 10)
  return g
}
