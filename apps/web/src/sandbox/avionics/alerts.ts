import { airAt, dryOf, type Air, type Tick } from '../simulation/schema.ts'
import { equipment } from './vehicle.ts'
import { clearance, fuelFraction } from './telemetry.ts'
import { body, clamp, dot, surfaceVelocity, unit } from '../simulation/frames.ts'
import { runwayFlight } from '../simulation/rollout.ts'
import { damageWarning } from './damage.ts'

// Severity changes have their own identity. Silencing a low fuel chime
// cannot silence a subsequent critical fuel or pull-up warning.
const messages = {
  terrain: 'Pull up',
  damage: 'Airframe damage',
  dry: 'Fuel exhausted',
  critical: 'Fuel critical',
  trim: 'RCS depleted',
  gear: 'Gear up',
  lift: 'Lift limit',
  reserve: 'Fuel low',
  jets: 'RCS low',
  low: 'Low altitude',
  seaGear: 'Water · retract gear',
  seaLock: 'Climb · gear locked',
  seaSpeed: 'Water · slow to 40 m/s',
  seaWings: 'Water · level wings',
  seaSlip: 'Water · align with track',
  seaSink: 'Water · ease descent',
  seaPitch: 'Water · pitch +6°',
  sea: 'Water · gear stowed',
} as const
export type WarningCode = keyof typeof messages
export type Warning = {
  code: WarningCode
  title: string
  urgent: boolean
  acknowledged: boolean
  quiet: boolean
}
export type Warnings = readonly Warning[]
export const sounding = (list: Warnings) => list.find(w => !w.acknowledged && !w.quiet)

// Paired entry/recovery thresholds give every pilot display the same
// hysteresis. An installation can supply a different envelope.
export type AlertPolicy = Readonly<{
  fuel: readonly [number, number]
  critical: readonly [number, number]
  trimKg: readonly [number, number]
  lowM: readonly [number, number]
  gearM: readonly [number, number]
  terrainS: readonly [number, number]
}>
export const standardAlerts: AlertPolicy = {
  fuel: [.15, .17], critical: [.05, .065], trimKg: [10, 12],
  lowM: [30, 38], gearM: [40, 48], terrainS: [3, 4.5],
}

// Aligned, slow and slightly nose-high is the lower-risk entry. Use
// water-relative sink and surface track. A side wind is not sideslip.
function waterApproach(t: Tick, a: Air, closing: number): WarningCode {
  if (t.systems?.gear === 1 && clearance(t) <= (equipment(t.setup.vehicle).gear?.lockHeightM ?? 0))
    return 'seaLock'
  if (t.systems?.switches.down || t.systems?.gear !== 0) return 'seaGear'
  if (a.horizontal_m_s > 45) return 'seaSpeed'
  if (closing > 5) return 'seaSink'
  const { nose, right, roof } = body(t.pose), up = unit(a.state.position_m)
  if (Math.abs(dot(right, up)) > .12 || dot(roof, up) < .94) return 'seaWings'
  const v = surfaceVelocity(a.state)
  if (Math.abs(dot(right, v)) > 3 || dot(nose, v) < -2) return 'seaSlip'
  if (a.horizontal_m_s > 8 && (dot(nose, up) < .02 || dot(nose, up) > .2)) return 'seaPitch'
  return 'sea'
}

export function flightMonitor(policy = standardAlerts) {
  let active: Warnings = []
  let last: { time: number, ground: number, rise: number } | undefined
  function sample(t: Tick): Warnings {
    const air = airAt(t)
    const next: Warning[] = []
    const limit = (code: WarningCode, pair: readonly [number, number]) =>
      pair[Number(active.some(w => w.code === code))]
    const fit = equipment(t.setup.vehicle)
    const add = (code: WarningCode, urgent = false, quiet = false) => {
      const acknowledged = !!active.find(w => w.code === code)?.acknowledged
      next.push({ code, title: messages[code], urgent, acknowledged, quiet })
    }
    const ratio = fuelFraction(t)
    const h = clearance(t), env = air?.environment
    const gear = t.systems?.gear ?? 1
    const runway = runwayFlight(t,h)
    const sea = env?.water && !env.obstruction && t.setup.vehicle==='kestrel'
    let advice: WarningCode | undefined
    if (air && !air.landed && !air.crashed && !air.failed) {
      const ground = air.ground_m ?? 0, time = t.craft.state.time_s
      const dt = time - (last?.time ?? time)
      // Radar altitude closes on rising slopes even in level flight.
      // Exclude suspension travel. Water already reports its heave rate.
      let rise = dt === 0 ? last?.rise ?? 0 : 0
      if (last && dt > 0 && dt < 1)
        rise = last.rise + (1 - Math.exp(-dt / .22)) * (clamp((ground - last.ground) / dt, -250, 250) - last.rise)
      last = { time, ground, rise }
      const closing = Math.max(0, (env?.water ? env.wave_speed_m_s : rise) - air.vertical_m_s)
      const speed = Math.hypot(air.horizontal_m_s, closing)
      const cannotLand = speed > fit.contact.maxSpeedMps || !!env?.obstruction || (air.tilt_deg ?? 0) > fit.contact.maxTiltDeg
      const timeToGo = h / Math.max(.01, closing)
      const lateGear = fit.gear && gear < 1 &&
        (!t.systems?.switches.down || timeToGo < (1 - gear) * fit.gear.travelS + .4)
      const mass = dryOf(t.setup, t.hardware) + (t.setup.shield ?? 0) + t.craft.state.fuel_kg
      const rated = fit.airControl ? fit.engines.liftN : fit.engines.mainN
      const braking = Math.max(1, rated * (t.hardware?.thrust_fraction ?? 1) / mass - 9.81)
      const stop = closing * (.8 + closing / (2 * braking))
      const urgent = (cannotLand || lateGear) && (
        closing > .3 && (timeToGo < limit('terrain', policy.terrainS) || h < stop) ||
        h < 1.5 && (speed > fit.contact.maxSpeedMps || closing > .1))
      const afloat = sea && !!air.ditching && !air.ditching.capsized
      const rising = sea && air.vertical_m_s > 1 && closing === 0
      if (sea && !afloat && !rising && h < policy.gearM[Number(active.some(w => w.code.startsWith('sea')))])
        advice = waterApproach(t, air, closing)
      if (urgent && !runway && !afloat && !rising && advice !== 'sea') add('terrain', true)
    } else last = undefined

    if (ratio <= 0) add('dry', true)
    else if (ratio <= limit('critical', policy.critical)) add('critical', true)
    const damage = t.setup.vehicle==='kestrel' && damageWarning(t.hardware)
    if (damage) {
      // A second lost engine must rearm a previously silenced warning.
      const acknowledged = !!active.find(w=>w.code==='damage' && w.title===damage.title)?.acknowledged
      next.push({code:'damage',...damage,acknowledged,quiet:false})
    }
    if (t.pose.rcs_kg <= 0) add('trim')
    if (advice) add(advice, false, advice === 'sea')
    if (air && !sea && h < limit('gear', policy.gearM) && fit.gear && gear < 1 && !t.systems?.switches.down)
      add('gear')
    if (air && t.systems?.limited) add('lift')
    if (ratio > 0 && !next.some(w => w.code === 'critical') && ratio <= limit('reserve', policy.fuel))
      add('reserve')
    if (t.pose.rcs_kg > 0 && t.pose.rcs_kg <= limit('jets', policy.trimKg)) add('jets')
    if (air && !runway && !sea && h < limit('low', policy.lowM) && !next.some(w => w.code === 'terrain' || w.code === 'gear')) {
      // Keep the indication on a deliberate approach, without sounding
      // an altitude chime throughout a stable flare.
      add('low', false, gear === 1 && air.vertical_m_s >= -3 && air.horizontal_m_s < fit.contact.maxSpeedMps)
    }
    const same = next.length === active.length && next.every((v, i) =>
      v.code === active[i].code && v.quiet === active[i].quiet && v.title === active[i].title)
    if (!same) active = next
    return active
  }
  return {
    sample,
    current: () => active,
    silence() {
      const acknowledge = active.some(w => !w.acknowledged)
      active = active.map(w => ({ ...w, acknowledged: acknowledge }))
      return active
    },
    reset() { last = undefined; active = [] },
  }
}
