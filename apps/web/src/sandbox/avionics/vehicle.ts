import { landingGeometry } from '../undercarriage/layout.ts'
import { exhaust } from '../simulation/frames.ts'

// Flight capabilities are independent of the mesh, instruments and pilot.
// Numerical limits below describe the installed WASM actuators. Changing
// the physical rating of a motor also requires the matching worker adapter.
export type EnginePack = {
  readonly drive?: 'kestrel'
  readonly mainN: number
  readonly mainExhaust: number
  readonly trimN: number
  readonly trimExhaust: number
  readonly liftN: number
  readonly liftExhaust: number
  readonly vaneSlope: number
}
export type Gear = {
  readonly supportM: number
  readonly travelS: number
  readonly lockHeightM: number
}
export type AirControl = {
  readonly engageBelowM: number
  readonly disengageAboveM: number
  readonly engageBelowMps: number
  readonly disengageAboveMps: number
  readonly hoverMps: number
  readonly poweredBrakeMps: number
}
export type VehicleDefinition = {
  readonly engines: EnginePack
  readonly gear?: Gear
  readonly airControl?: AirControl
  readonly contact: { readonly maxSpeedMps: number, readonly maxTiltDeg: number }
}

const chemical: EnginePack = {
  mainN: 200_000, mainExhaust: exhaust,
  liftN: 260_000, liftExhaust: 345 * 9.80665, vaneSlope: .334,
  trimN: 16_000, trimExhaust: 4100,
}
const reference: VehicleDefinition = {
  engines: chemical,
  contact: { maxSpeedMps: 5, maxTiltDeg: 15 },
}

// Stable keys cross worker, save and replay boundaries. An absent vehicle
// denotes the original unfitted scenarios, including the reference lander.
export const vehicles = {
  lander: reference,
  kestrel: {
    ...reference,
    engines: { ...chemical, drive: 'kestrel', mainExhaust: 2150 * 9.80665, liftExhaust: 1150 * 9.80665 },
    gear: { supportM: landingGeometry.deployed, travelS: 3.8, lockHeightM: 1.25 },
    airControl: {
      engageBelowM: 22_000, disengageAboveM: 27_000,
      engageBelowMps: 395, disengageAboveMps: 535,
      hoverMps: 42, poweredBrakeMps: 190,
    },
  },
} as const satisfies Record<string, VehicleDefinition>
export type Vehicle = keyof typeof vehicles
export const knownVehicle = (key: unknown): key is Vehicle =>
  typeof key === 'string' && Object.hasOwn(vehicles, key)
export function equipment(vehicle?: Vehicle): VehicleDefinition {
  if (vehicle === undefined) return reference
  if (!knownVehicle(vehicle)) throw new RangeError('Unknown vehicle')
  return vehicles[vehicle]
}
export const engines = (setup: { vehicle?: Vehicle }) => equipment(setup.vehicle).engines
