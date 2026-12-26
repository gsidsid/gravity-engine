import { PODS, airAt, type Tick } from '../simulation/schema.ts'
import { clamp } from '../simulation/frames.ts'
import { equipment } from './vehicle.ts'

export const fuelFraction = (t: Tick) => clamp(t.craft.state.fuel_kg / PODS[t.setup.pod].fuel)
export const clearance = (t: Tick) =>
  Math.max(0, t.craft.altitude_m - (t.air?.ground_m ?? 0) - (t.air?.support_m ?? 0))

// A normalized, renderer-free instrument sample. Values are SI, fractions
// are 0..1, absent equipment stays absent. A cockpit can replace the
// sampler for different tanks or leg geometry without changing any gauge.
export type FlightData = Readonly<{
  fuelKg: number
  capacityKg: number
  fraction: number
  trimKg: number
  deltaV: number
  clearanceM?: number
  verticalMps?: number
  thrust: number
  lift: number
  gear?: Readonly<{
    extension: number
    requested: boolean
    locked: boolean
    moving: boolean
  }>
}>

export function telemetry(t: Tick): FlightData {
  const fit = equipment(t.setup.vehicle)
  const gear = fit.gear, state = t.systems
  const air = airAt(t)
  return {
    fuelKg: t.craft.state.fuel_kg,
    capacityKg: PODS[t.setup.pod].fuel,
    fraction: fuelFraction(t),
    trimKg: t.pose.rcs_kg,
    deltaV: t.craft.delta_v_m_s,
    clearanceM: air && clearance(t),
    verticalMps: air?.vertical_m_s,
    thrust: t.craft.thrust_n / fit.engines.mainN,
    lift: t.actuators?.ventral ?? state?.lift ?? 0,
    gear: gear && state && {
      extension: state.gear,
      requested: state.switches.down,
      locked: state.gear === 1 && clearance(t) < gear.lockHeightM,
      moving: state.gear !== Number(state.switches.down),
    },
  }
}
