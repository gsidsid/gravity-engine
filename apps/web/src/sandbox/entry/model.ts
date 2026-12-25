/** Renderer data for the independent 3 m capsule. All times are elapsed SI seconds. */
export type Frame = {
  altitude: number
  time: number
  angle: number
  pitch: number
  heat: number
  skin: number
  shield: number
  failed: boolean
  mach: number
  pressure: number
  core: number
  watts: number
  coating: number
}
export type Study = {
  frames: Frame[]
  events: { time: number; label: string }[]
  peak: number
  raw: string
}

type Telemetry = {
  at_us: string
  altitude_m: number
  position_m: [number, number, number]
  attitude_xyzw: [number, number, number, number]
  aerodynamic_w: number
  mach: number
  dynamic_pressure_pa: number
  cells: { skin_k: number; core_k: number; coating_kg: number; failed: boolean }[]
}
type Effect =
  | string
  | {
      ablation_began?: { cell: number }
      coating_exhausted?: { cell: number }
      thermal_limit?: { cell: number; skin_k: number; core_k: number; effect: string }
    }
type Report = {
  initial: Telemetry
  trace: Telemetry[]
  final_state: Telemetry
  events: { at_us: string; effect: Effect }[]
}

function timestamp(value: string) {
  if (typeof value !== 'string' || !/^-?\d+$/.test(value))
    throw Error('Expected a decimal microsecond epoch')
  return BigInt(value)
}

// Find the first knot at or after t. Inserted event times need not be whole seconds.
function index(frames: Frame[], t: number) {
  let lo = 0,
    hi = frames.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (frames[mid].time < t) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Linear interpolation within the short, continuous angular arc of this fixture.
 * A hardware failure takes effect at its timestamp and persists thereafter. */
export function sample(study: Study, t: number): Frame {
  const frames = study.frames
  if (!frames.length || Number.isNaN(t)) throw Error('Invalid capsule timeline')
  const i = index(frames, t)
  if (i === frames.length) return frames[i - 1]
  const b = frames[i]
  if (i === 0 || b.time === t) return b
  const a = frames[i - 1]
  const u = (t - a.time) / (b.time - a.time)
  const mix = (x: number, y: number) => x + u * (y - x)
  return {
    time: t,
    angle: mix(a.angle, b.angle),
    pitch: mix(a.pitch, b.pitch),
    altitude: mix(a.altitude, b.altitude),
    heat: mix(a.heat, b.heat),
    skin: mix(a.skin, b.skin),
    shield: mix(a.shield, b.shield),
    failed: a.failed,
    mach: mix(a.mach, b.mach),
    pressure: mix(a.pressure, b.pressure),
    core: mix(a.core, b.core),
    watts: mix(a.watts, b.watts),
    coating: mix(a.coating, b.coating),
  }
}

export function study(raw: string): Study {
  const report: Report = JSON.parse(raw)
  // The scenario starts beyond Number.MAX_SAFE_INTEGER. Subtract before converting.
  const epoch = timestamp(report.initial.at_us)
  const seconds = (at: string) => Number(timestamp(at) - epoch) / 1e6
  const frames: Frame[] = []
  let peakW = 0,
    peak = 0
  for (const row of [report.initial, ...report.trace, report.final_state]) {
    const time = seconds(row.at_us)
    const last = frames.at(-1)
    if (last && time === last.time) continue // final_state is normally the last trace sample
    if (last && time < last.time) throw Error('Out-of-order capsule trace')
    const [x, y, z, w] = row.attitude_xyzw
    const heading = Math.atan2(2 * (x * y + w * z), 1 - 2 * (y * y + z * z))
    const angle = Math.atan2(row.position_m[1], row.position_m[0])
    const cell = row.cells[0]
    const frame: Frame = {
      time,
      angle,
      pitch: Math.PI / 2 + angle - heading,
      altitude: row.altitude_m,
      heat: 0,
      watts: row.aerodynamic_w,
      skin: cell.skin_k,
      core: cell.core_k,
      failed: cell.failed,
      coating: cell.coating_kg,
      shield: cell.coating_kg / 80,
      mach: row.mach,
      pressure: row.dynamic_pressure_pa,
    }
    if (
      typeof frame.failed !== 'boolean' ||
      Object.values(frame).some((v) => typeof v !== 'boolean' && !Number.isFinite(v))
    )
      throw Error('Invalid capsule telemetry')
    if (frame.watts > peakW) {
      peakW = frame.watts
      peak = time
    }
    frames.push(frame)
  }
  // The report supplies a tick-level maximum, but timestamps only the trace.
  // Use its strongest recorded sample for both the peak marker and visual gain.
  for (const f of frames) f.heat = peakW > 0 ? Math.max(0, f.watts / peakW) : 0
  const result: Study = { frames, events: [], peak, raw }
  for (const event of report.events) {
    const time = seconds(event.at_us)
    const effect = event.effect
    const i = index(frames, time)
    if (time < 0 || i === frames.length) throw Error('Event outside capsule trace')
    const frame = { ...sample(result, time) }
    let label: string
    if (typeof effect !== 'string' && effect.ablation_began) {
      label = 'Ablation begins'
      frame.coating = frames[Math.max(0, i - 1)].coating
      frame.shield = frame.coating / 80
    } else if (typeof effect !== 'string' && effect.coating_exhausted) {
      label = 'Shield exhausted'
      frame.coating = 0
      frame.shield = 0
    } else if (typeof effect !== 'string' && effect.thermal_limit) {
      const limit = effect.thermal_limit
      label = limit.effect === 'disconnect_feed' ? 'Fuel feed disconnected' : 'Thermal limit reached'
      frame.failed = true
      frame.skin = limit.skin_k
      frame.core = limit.core_k
    } else {
      const tag = typeof effect === 'string' ? effect : Object.keys(effect)[0]
      label = tag.replaceAll('_', ' ')
    }
    // Pin discrete changes to solver events rather than rounding to trace cadence.
    if (frames[i].time === time) frames[i] = frame
    else frames.splice(i, 0, frame)
    result.events.push({ time, label })
  }
  return result
}
