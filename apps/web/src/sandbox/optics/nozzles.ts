import type { Tick, Triple } from '../simulation/schema.ts'
import { clamp, unit, zero } from '../simulation/frames.ts'
import { liftN, mainN } from '../flightdeck/regulation.ts'
import { drives, exitPoint, layout } from '../thrusters/layout.ts'
import { landingGeometry, liftFactor, type LiftBalance } from '../undercarriage/layout.ts'

const valves = layout().map((port) => ({ ...port, exit: exitPoint(port) }))
const aft: Triple = [-1, 0, 0]
const totalArea = drives.reduce((sum, [, radius]) => sum + radius * radius, 0)

export type Delivery = {
  main: number
  lift: number
  vanes: readonly [number, number]
  balance?: LiftBalance
  jets: readonly number[]
  trim: Triple
}

function fraction(x: number) {
  return Number.isFinite(x) ? clamp(x) : 0
}

/** Use delivered forces, including the actuator's own modulation. A selected
 * throttle, ignition switch or armed attitude system does not emit light. */
export function delivered(t: Tick, fallback = 0): Delivery {
  const { craft, pose, hardware, air, actuators } = t
  const stopped = air?.landed || air?.crashed || air?.failed || craft.impact || hardware?.failed
  const fuel = !stopped && craft.state.fuel_kg > 0
  const gas =
    !stopped &&
    pose.rcs_kg > 0 &&
    (hardware?.rcs_fraction ?? 1) > 0 &&
    t.systems?.switches.rcs !== false
  const thrust = air?.thrust_n ?? craft.thrust_n
  const main =
    actuators?.main ??
    (Number.isFinite(thrust) ? thrust / mainN : fallback * (hardware?.thrust_fraction ?? 1))
  return {
    main: fuel ? fraction(main) : 0,
    lift: fuel ? fraction(actuators?.ventral ?? (air?.ventral_n ?? 0) / liftN) : 0,
    vanes: actuators?.vanes ?? [0, 0],
    balance: actuators?.balance,
    jets: gas ? pose.jets : zero,
    trim: gas ? (actuators?.trim ?? zero) : zero,
  }
}

export type Gas = 'drive' | 'lift' | 'jet'
export type Emit = (
  kind: Gas,
  exit: readonly number[],
  direction: Triple,
  power: number,
  radius: number,
  share: number,
) => void

/** One placement and signed valve mask for light, heat and surface impact. */
export function burning(state: Delivery, emit: Emit, cooling = false) {
  if (state.main > 0 || cooling)
    for (const [exit, radius] of drives)
      emit('drive', exit, aft, state.main, radius, (radius * radius) / totalArea)
  if (state.lift > 0) {
    const [a, b] = state.vanes
    const direction = unit([-a, -1, -b])
    for (const exit of landingGeometry.motors) {
      const level = state.lift * liftFactor(exit, state.balance)
      if (level > 0) emit('lift', exit, direction, level, 0.61, 1 / landingGeometry.motors.length)
    }
  }
  const jets = state.jets
  if (jets[0] || jets[1] || jets[2])
    for (const valve of valves) {
      const command = valve.command
      const level = fraction(jets[0] * command[0] + jets[1] * command[1] + jets[2] * command[2])
      if (level >= 0.0001) emit('jet', valve.exit, valve.direction, level, 0.169, 0.032)
    }
}
