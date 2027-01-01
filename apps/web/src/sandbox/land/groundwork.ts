import type { Region, Spot } from '../simulation/survey'
import type { WorldKey } from '../simulation/worlds'
import { summerOver } from '../simulation/sun.ts'
import { grid, type LandData } from './field.ts'
import { relief, skin } from './relief.ts'
import { woodlandSoil } from './duff.ts'
import { crag } from './outcrop.ts'
import { gravelBed } from './gravel.ts'
import { climates, roof } from '../genesis/forest.ts'

/** Pixels along one side of the rock relief. */
export const reliefSize = 512
export const wooded = (theme: WorldKey['theme']) => theme === 'alpine' || theme === 'meadow'

/** What the ground is drawn with, up to the graphics card. Takes several
 * frames, so another thread does it where there is one. */
export type Groundwork = { geometry: ReturnType<typeof grid>; paint: ReturnType<typeof mix> }

/** Every chart of this seed uses the same pictures, including the colour
 * table for all climates. Season and local climate select texels at draw time. */
export function commonPaint(seed: number) {
  const veins = relief(seed, reliefSize)
  return {
    veins,
    skin: skin(veins, reliefSize),
    gravel: gravelBed(seed),
    crags: crag(seed, reliefSize),
    roof: roof(seed),
    climates: climates(),
  }
}
export function mix(theme: LandData['theme'], seed: number) {
  return { ...commonPaint(seed), soil: wooded(theme) ? woodlandSoil(seed) : undefined }
}
export function groundOf(world: WorldKey, d: Region, at?: Spot, town?: LandData['town']): LandData {
  return {
    theme: world.theme as LandData['theme'],
    seed: world.seed,
    port: world.port,
    place: world.place,
    town,
    at,
    axis: d.east,
    south: d.south,
    vertices: d.vertices,
    biomes: d.biomes,
    soils: d.soils,
    wind: world.globe ? d.wind : undefined,
    globe: world.globe,
    summer: summerOver(world),
    northSummer: world.globe ? summerOver({ ...world, place: [90e6, 0] }) : undefined,
    sea: d.waves.length ? d.sea : undefined,
    districts: d.site?.districts,
    roads: d.site?.roads,
  }
}
export const prepare = (data: LandData): Groundwork => ({
  geometry: grid(data),
  paint: mix(data.theme, data.seed),
})
