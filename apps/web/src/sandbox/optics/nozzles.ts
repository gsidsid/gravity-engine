import { kestrel, trimPorts } from '../simulation/installation.ts'
import type { Tick, Triple } from '../simulation/schema.ts'
import { clamp, dot, mag, scale, unit, zero } from '../simulation/frames.ts'
import { liftN, mainN, trimN, type Nozzles } from '../flightdeck/regulation.ts'
import { drives, exitPoint, layout } from '../thrusters/layout.ts'
import { landingGeometry, liftBalance, liftFactor, type LiftBalance } from '../undercarriage/layout.ts'

const valves = layout().map((port, i) => ({
  ...port, exit: exitPoint(port), share: Math.hypot(...kestrel.attitude[i].force_n)/mainN,
}))
const aft: Triple = [-1, 0, 0]
export const totalArea = drives.reduce((sum, [, radius]) => sum + radius * radius, 0)
const driveShare = drives.map(([, radius]) => radius * radius / totalArea)

export type Delivery = {
  main: number
  lift: number
  vanes: readonly [number, number]
  balance?: LiftBalance
  outlets?: Nozzles['outlets']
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
  const lift = actuators?.ventral ?? (air?.ventral_n ?? 0) / liftN
  const exits = actuators?.outlets
  const trim = gas ? (actuators?.trim ?? zero) : zero
  const parts = hardware?.parts
  // Contact is resolved after this tick's thrust. A separated outlet can
  // still appear in the previous allocation or in a legacy collective.
  // Its plume belongs to the released assembly as soon as it separates.
  const outlets = parts?.some(p => p.away) ? {
    trim: trim.some(Boolean) ? trimPorts.map((m,i) => parts[m.part]?.away ? 0 :
      exits?.trim?.[i] ?? fraction(mag(trim))) : undefined,
    main: fuel ? kestrel.main.map((m,i) => parts[m.part]?.away ? 0 : exits?.main[i] ?? fraction(main)) : [],
    lift: fuel ? kestrel.lift.map((m,i) => parts[m.part]?.away ? 0 :
      exits?.lift[i] ?? fraction(lift*liftFactor(m.at_m,actuators?.balance))) : [],
    jets: gas ? kestrel.attitude.map((m,i) => parts[m.part]?.away ? 0 :
      exits?.jets[i] ?? fraction(dot(m.command,pose.jets))) : [],
  } : exits && {
    main: fuel ? exits.main : [], lift: fuel ? exits.lift : [],
    jets: gas ? exits.jets : [], trim: gas ? exits.trim : undefined,
  }
  return {
    main: outlets
      ? driveShare.reduce((sum, share, i) => sum + share*fraction(outlets.main[i]),0)
      : fuel ? fraction(main) : 0,
    lift: outlets
      ? outlets.lift.reduce((sum, level) => sum + fraction(level),0)/landingGeometry.motors.length
      : fuel ? fraction(lift) : 0,
    vanes: actuators?.vanes ?? [0, 0],
    balance: liftBalance(outlets?.lift,actuators?.balance),
    ...(outlets ? { outlets } : {}),
    jets: gas ? pose.jets : zero,
    trim,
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

export type Translation = { direction: Triple; levels: readonly number[] }
/** The measured vector gives the common gas direction. Each port
 * already includes its own damage and remaining gas duty. */
export function translation({trim, outlets}: Delivery): Translation | undefined {
  if (!(trim[0] || trim[1] || trim[2])) return
  const size = mag(trim)
  if (!(size>1e-8 && Number.isFinite(size))) return
  return {
    direction: scale(trim,-1/size),
    levels: outlets?.trim ?? trimPorts.map(() => fraction(size)),
  }
}

/** One placement and signed valve mask for light, heat and surface impact. */
export function burning(state: Delivery, emit: Emit, cooling = false, pods = translation(state)) {
  if (state.main > 0 || cooling)
    for (let i = 0; i < drives.length; i++) {
      const [exit, radius] = drives[i]
      const power = state.outlets ? fraction(state.outlets.main[i]) : state.main
      if (power || (cooling && !state.outlets))
        emit('drive', exit, aft, power, radius, driveShare[i])
    }
  if (state.lift > 0) {
    const [a, b] = state.vanes
    const direction = unit([-a, -1, -b])
    for (let i = 0; i < landingGeometry.motors.length; i++) {
      const exit = landingGeometry.motors[i]
      const level = state.outlets ? fraction(state.outlets.lift[i]) : state.lift * liftFactor(exit, state.balance)
      if (level > 0) emit('lift', exit, direction, level, 0.61, 1 / landingGeometry.motors.length)
    }
  }
  const jets = state.jets
  if (state.outlets || jets[0] || jets[1] || jets[2])
    for (let i = 0; i < valves.length; i++) {
      const valve = valves[i]
      const command = valve.command
      const level = state.outlets ? fraction(state.outlets.jets[i]) : fraction(jets[0] * command[0] + jets[1] * command[1] + jets[2] * command[2])
      if (level >= 0.0001) emit('jet', valve.exit, valve.direction, level, 0.169, state.outlets ? valve.share : .032)
    }
  if (pods) for (let i=0; i<trimPorts.length; i++) {
    const power = fraction(pods.levels[i])
    if (power) emit('jet',trimPorts[i].at_m,pods.direction,power,.19,trimN/(mainN*trimPorts.length))
  }
}
