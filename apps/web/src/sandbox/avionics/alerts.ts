import { PODS, airAt, type Tick } from '../simulation/schema.ts'
import { gearTime, liftN } from '../flightdeck/regulation.ts'
import { clamp } from '../simulation/frames.ts'

export const fuelFraction = (t: Tick) => clamp(t.craft.state.fuel_kg / PODS[t.setup.pod].fuel)
export const clearance = (t: Tick) =>
  Math.max(0, t.craft.altitude_m - (t.air?.ground_m ?? 0) - (t.air?.support_m ?? 0))

// Severity changes have their own identity. Silencing a low fuel chime
// cannot silence a subsequent critical fuel or pull-up warning.
const messages = {
  terrain: 'Pull up',
  dry: 'Fuel exhausted',
  critical: 'Fuel critical',
  trim: 'Jets depleted',
  gear: 'Gear up',
  lift: 'Lift limit',
  reserve: 'Fuel low',
  jets: 'Jets low',
  low: 'Low altitude',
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

export function flightMonitor() {
  let active: Warnings = []
  let last: { time: number, ground: number, rise: number } | undefined
  function sample(t: Tick): Warnings {
    const air = airAt(t)
    const next: Warning[] = []
    const has = (code: WarningCode) => active.some(w => w.code === code)
    const add = (code: WarningCode, urgent = false, quiet = false) => {
      const acknowledged = !!active.find(w => w.code === code)?.acknowledged
      next.push({ code, title: messages[code], urgent, acknowledged, quiet })
    }
    const ratio = fuelFraction(t)
    const h = clearance(t), env = air?.environment
    const gear = t.systems?.gear ?? 1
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
      const cannotLand = speed > 5 || !!env?.obstruction || (air.tilt_deg ?? 0) > 15
      const timeToGo = h / Math.max(.01, closing)
      const unlocked = t.setup.vehicle === 'kestrel' && gear < 1
      const lateGear = unlocked && (!t.systems?.switches.down || timeToGo < (1 - gear) * gearTime + .4)
      const mass = PODS[t.setup.pod].dry + (t.setup.shield ?? 0) + t.craft.state.fuel_kg
      const braking = Math.max(1, liftN * (t.hardware?.thrust_fraction ?? 1) / mass - 9.81)
      const stop = closing * (.8 + closing / (2 * braking))
      const urgent = (cannotLand || lateGear) && (
        closing > .3 && (timeToGo < (has('terrain') ? 4.5 : 3) || h < stop) ||
        h < 1.5 && (speed > 5 || closing > .1))
      if (urgent) add('terrain', true)
    } else last = undefined

    if (ratio <= 0) add('dry', true)
    else if (ratio <= (has('critical') ? .065 : .05)) add('critical', true)
    if (t.pose.rcs_kg <= 0) add('trim')
    if (air && h < (has('gear') ? 48 : 40) && t.setup.vehicle === 'kestrel' && gear < 1 && !t.systems?.switches.down)
      add('gear')
    if (air && t.systems?.limited) add('lift')
    if (ratio > 0 && !next.some(w => w.code === 'critical') && ratio <= (has('reserve') ? .17 : .15))
      add('reserve')
    if (t.pose.rcs_kg > 0 && t.pose.rcs_kg <= (has('jets') ? 12 : 10)) add('jets')
    if (air && h < (has('low') ? 38 : 30) && !next.some(w => w.code === 'terrain' || w.code === 'gear')) {
      // Keep the indication on a deliberate approach, without sounding
      // an altitude chime throughout a stable flare.
      add('low', false, gear === 1 && air.vertical_m_s >= -3 && air.horizontal_m_s < 5)
    }
    const same = next.length === active.length && next.every((v, i) =>
      v.code === active[i].code && v.quiet === active[i].quiet)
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
