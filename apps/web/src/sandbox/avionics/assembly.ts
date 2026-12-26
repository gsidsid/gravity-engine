import { kestrelScan, type HullScan } from './hullScan'
import { createCockpit, createManeuverScreen, createShipComputers, pilotRegions } from '../cockpit'
import { createVessel } from '../vessel'
import { createThrusters } from '../thrusters'
import { createHeat } from '../heat'
import { createUndercarriage } from '../undercarriage'
import { wheels, type WheelProfile } from '../undercarriage/layout'
import { defaultPlate, type PlateProfile } from './footprint'
import { chartPalette, type TerrainPalette } from './terrainPalette'

type Rect = Readonly<{ left: number, top: number, width: number, height: number }>
type ScreenFactory<T extends (...args: never[]) => { update: unknown, dispose: unknown }> =
  (...args: Parameters<T>) => Pick<ReturnType<T>, 'update' | 'dispose'>

// One scene owns a hull and its attachments. Other hulls can mount their
// own thrusters, thermal effects or landing gear against the same root.
export type ShipAssembly = Readonly<{
  vessel: typeof createVessel
  thrusters: typeof createThrusters
  heat: typeof createHeat
  undercarriage: typeof createUndercarriage
  wheels: WheelProfile
  scan: HullScan
}>

// A replacement cockpit owns the display surfaces AND their hit rectangles.
// All factories receive the same scene, camera and sampled flight as the
// stock deck. Texture upload and display technology stay behind update().
export type CockpitAssembly = Readonly<{
  frame: typeof createCockpit
  computers: ScreenFactory<typeof createShipComputers>
  scope: ScreenFactory<typeof createManeuverScreen>
  regions: Readonly<Record<keyof typeof pilotRegions, Rect>>
  plate: Readonly<PlateProfile>
  palette: TerrainPalette
}>
export type Assembly = { ship: ShipAssembly, cockpit: CockpitAssembly }

export const kestrelAssembly: Assembly = {
  ship: {
    vessel: createVessel, thrusters: createThrusters, heat: createHeat,
    undercarriage: createUndercarriage, wheels, scan: kestrelScan,
  },
  cockpit: {
    frame: createCockpit, computers: createShipComputers, scope: createManeuverScreen,
    regions: pilotRegions, plate: defaultPlate, palette: chartPalette,
  },
}
