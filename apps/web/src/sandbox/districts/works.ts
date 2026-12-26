import { freight, yards } from './railworks/yard'
import { warehouse } from './foundry'
import { gallery } from './forecourt'
import { auxiliaries } from './concourse'
import { component } from './hardware'
import { viaduct } from './viaduct'
import { gateway, needle, cascade, exchange, canyon } from './range'
import { recovery, powerhouse } from './facilities'
import { annex } from './annex'
import { Shell, Y, X, tilt, type Axes, type Coating, type V } from '../vessel/geometry'
import type { WorldKey } from '../simulation/worlds'
import { frost } from './frost'
import { foundation } from './platform'
import { service, livery } from './services'
import { copper } from './copper'
import { drawing, type Catalog, type Drawing, type Region, type Role, type Stage } from './engineering'
export type { Stage } from './engineering'

// Common production tooling and occlusion bake with the vessel and terminals.
// Prototype space spans [-10,+10] on both sides and 0..20 above the grade.
// Main masses carry the skyline. Conduits, trussing and access decks have
// their own shorter visibility range, always inside the surveyed volume.
export type Family = Role | 'apron' | 'equipment'
const vertical: Axes = [Y, X, [0, 0, -1]]
const stone: Coating = [0x878780, 0.84, 0],
  metal: Coating = [0x72777a, 0.34, 0]
const enamel: Coating = [0xcfcfc6, 0.48, 0]
const cladding: Coating = [0xb4b4ac, 0.59, 2],
  radiator: Coating = [0x454a48, 0.54, 3]
const solar: Coating = [0x24374c, 0.24, 4],
  stripe: Coating = [0xffffff, 0.55, 5]
const podium: Coating = [0x6a7377, 0.34, 9]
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

const towers = [needle, gateway, canyon, cascade, exchange]
function habitat(g: Shell, alt: number, stage: Stage, d: Drawing) {
  towers[alt](g, stage === 'mass', d)
}

function cargo(g: Shell, alt: number, stage: Stage, drawing: Drawing) {
  warehouse(g, alt === 1, stage === 'mass', drawing)
}

function plant(g: Shell, _alt: number, stage: Stage, d: Drawing) {
  recovery(g, stage === 'mass', d)
}

const fan = powerhouse('alpine')
function power(g: Shell, alt: number, stage: Stage, drawing: Drawing, style: Region = 'alpine') {
  if (stage === 'motion') {
    const blades = style === 'ice' ? 6 : style === 'badlands' ? 5 : 4
    for (let i = 0; i < blades; i++)
      g.box(metal, [0, 19.24, 0], [10.12, 0.19, 0.79], 0, [
        [Math.cos((i * Math.PI) / blades), 0, -Math.sin((i * Math.PI) / blades)],
        Y,
        [Math.sin((i * Math.PI) / blades), 0, Math.cos((i * Math.PI) / blades)],
      ])
    g.band(livery(style), [0, 0, 0], 18.85, 19.95, 1.27, 0, 0, 10, vertical)
    return
  }
  fan(g, stage === 'mass', drawing)
}

function array(g: Shell, alt: number, stage: Stage, drawing: Drawing) {
  if (stage === 'mass') pedestal(g, 2)
  if (alt) {
    // Inclined banks share the surveyed envelope, leaving central servicing aisles.
    for (let i = 0; i < drawing.bays; i++) {
      const x = 3.26 * (i - (drawing.bays - 1) * 0.5)
      if (stage === 'mass') {
        g.box(radiator, [x, 5.05, 0], [0.64, 6.24, 17])
        g.loft(
          solar,
          [
            [x - 1.56, 0.36, 9.27, 0, 7.8],
            [x + 1.56, 0.36, 9.27, 0, 19.64],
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

// A regional library supplies a fixed working set of prototypes. A
// district can multiply it into thousands of buildings with no per-lot
// mesh upload. Structural recipes and moving fittings share the same
// envelope, while the nearest service details are common to each role.
const alpineBuilders = { habitat, plant, cargo, array, power, yards }
function alpinePlans(family: Role, names: string[]) {
  return names.map((name, variant) => ({
    name,
    motion:
      family === 'cargo' ||
      family === 'yards' ||
      (family === 'array' && variant === 0) ||
      (family === 'power' && variant < 2),
    build(g: Shell, main: boolean, d: Drawing) {
      const stage = main ? 'mass' : 'fittings'
      if (annex(g, family, variant, stage, d)) {
        if (main) pedestal(g, 1.68)
      } else alpineBuilders[family](g, variant, stage, d)
    },
  }))
}
const alpine: Catalog = {
  habitat: alpinePlans('habitat', [
    'Raking glass lance',
    'Bridge towers',
    'High court',
    'Terrace steps',
    'Station exchange',
  ]),
  cargo: alpinePlans('cargo', ['Inbound warehouse', 'Sorting hall', 'Vaulted shed']),
  plant: alpinePlans('plant', ['Water recovery', 'Condensing bank', 'Fractionation train']),
  power: alpinePlans('power', ['Recuperator', 'Turbine house', 'Boiler hall']),
  array: alpinePlans('array', ['Radio telescope', 'Photovoltaic bank', 'Telemetry exchange']),
  yards: alpinePlans('yards', ['Gantry quay', 'Customs shelter', 'Rail siding']),
}

function joinedPlans(base: Catalog, region: Region): Catalog {
  return { ...base, habitat: [...base.habitat, ...auxiliaries(region)] }
}
const programs = {
  alpine: joinedPlans(alpine, 'alpine'),
  ice: joinedPlans(frost, 'ice'),
  badlands: joinedPlans(copper, 'badlands'),
}
export type Edition = Pick<WorldKey, 'theme' | 'seed'>
export function region({ theme }: Edition): Region {
  return theme === 'ice' || theme === 'badlands' ? theme : 'alpine'
}
export function catalog(edition: Edition): Catalog {
  return programs[region(edition)]
}

// About 53 pixels per facade in the shared visibility baker. Reserving
// the vessel's full occlusion resolution per secondary building would
// rasterise hundreds of millions of samples at every planetary handoff.
export const radius = 2.5
export function shape(
  family: Family,
  alt: number,
  stage: Stage,
  edition: Edition = { theme: 'alpine', seed: 7 },
) {
  const g = family === 'equipment' ? component(alt, region(edition)) : new Shell(true)
  if (family === 'equipment') {
    /* pre-built in catalogue metres */
  } else if (family === 'apron') {
    if (alt === 1) viaduct(g, region(edition))
    else if (alt === 2) gallery(g)
    else foundation(g, region(edition))
  } else if (stage === 'services') service(g, family, region(edition))
  else {
    const d = drawing(edition.seed, family, alt)
    if (stage === 'motion') {
      if (family === 'cargo') freight(g, region(edition))
      else alpineBuilders[family](g, 0, stage, d, region(edition))
    } else catalog(edition)[family][alt].build(g, stage === 'mass', d)
  }
  for (let i = 0; i < g.pos.length; i++) g.pos[i] = (g.pos[i] - (i % 3 === 1 ? 10 : 0)) * (radius / 10)
  return g
}
