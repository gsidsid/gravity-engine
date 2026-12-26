import { body, dot, mag, surfaceVelocity } from '../simulation/frames.ts'
import { airAt, dryOf, type Tick, type Triple } from '../simulation/schema.ts'
import { observeAirframe } from './observation.ts'

/** Camera-local metres and radians. Sound and optics consume this same
 * observation. Nothing here writes to a controller, pose or checkpoint. */
export type Vibration = {
  awake: boolean
  position: Triple
  rotation: Triple
  energy: number
  pitch: number
  frictionRate: number
  pan: number
  strike?: { strength: number; pan: number; pitch: number; seed: number }
}

const tau = 2 * Math.PI
const silent: Vibration = {
  awake: false,
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  energy: 0,
  pitch: 1,
  frictionRate: 1,
  pan: 0,
}
const bound = (n: number, min = 0, max = 1) =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0
const signed = (n: number) => bound(n, -1, 1)

// Older flights report only the axial motor. Profiled craft also carry
// resolved body thrust fractions from their flight controller.
type Flight = Tick & { actuators?: { main: number; ventral: number; trim: Triple } }

function loads(t: Flight) {
  const { craft, pose, setup, hardware } = t
  const air = airAt(t)
  const stop = !!(air?.landed || air?.crashed || craft.impact)
  const failed = !!(hardware?.failed || air?.failed)
  const mass =
    dryOf(setup, hardware) +
    bound(craft.state.fuel_kg, 0, 1e6) +
    bound(air?.thermal?.coating_kg ?? setup.shield ?? 0, 0, 500)
  const compliance = 1 - bound(Math.min(hardware?.drive.integrity ?? 1, hardware?.cabin.integrity ?? 1))
  // Tuning masses and modal frequencies describe the occupied cabin. A
  // heavier pod changes both the acceleration and the ringing frequency.
  const tuning = Math.sqrt(13900 / mass)
  const pitch = bound((0.56 + 0.44 * tuning) * (1 - 0.092 * compliance), 0.71, 1.18)
  const response = (1 + 0.28 * compliance) * bound(12600 / mass, 0.36, 1.32)
  const jets = t.actuators
  const trim = jets?.trim ?? [0, 0, 0]
  const drive = (bound(jets?.main ?? craft.thrust_n / 2e5) + 0.3 * signed(trim[0])) * response
  const [roll, yaw, pitchJet] = pose.jets.map(signed)
  const q = bound(air?.dynamic_pressure_pa ?? 0, 0, 1e7)
  let slip = 0,
    shake = 0
  if (q > 0) {
    const { right, nose } = body(pose)
    const flow = air?.environment?.relative_air_m_s ?? surfaceVelocity(craft.state)
    const speed = Math.max(1, mag(flow))
    slip = signed(dot(right, flow) / speed)
    const face = signed(dot(nose, flow) / speed)
    const incidence = Math.sqrt(1 - face * face)
    shake =
      (q / (q + 16500)) * (0.53 + 0.42 * incidence + 0.28 * bound(mag(pose.omega_rad_s))) * response
  }
  const turn = Math.hypot(roll, yaw, pitchJet)
  const lateral = (0.38 * roll + 0.5 * yaw + 0.38 * signed(trim[2])) * response - 0.32 * slip * shake
  const lift = 0.77 * bound(jets?.ventral ?? 0) + 0.31 * signed(trim[1])
  const vertical = (lift + 0.48 * pitchJet) * response
  const effort = Math.hypot(
    drive,
    0.42 * turn * response,
    0.76 * shake,
    lift * response,
    0.38 * signed(trim[2]) * response,
  )
  // A stopped worker holds the last contact snapshot, including residual
  // pressure, nozzle force and jet commands. Those must unload just once.
  const ended = stop || failed
  const impact = !stop ? 0 : (air?.environment?.speed_m_s ?? mag(surfaceVelocity(craft.state)))
  const contact =
    Math.sqrt(bound(impact / 8)) * (air?.environment?.water ? 0.45 : air?.on_pad ? 1 : 0.81)
  return {
    time: craft.state.time_s,
    pitch,
    lateral: ended ? 0 : lateral,
    vertical: ended ? 0 : vertical,
    drive: ended ? 0 : drive,
    effort: ended ? 0 : effort,
    contact,
    ended,
  }
}

type Load = ReturnType<typeof loads>

// Coupled directions at the anti-vibration mounts. The imaginary
// part is proportional to velocity. A load step changes velocity without
// instantaneously jumping the dashboard. Free ringing has an exact solution.
function mount(hz: number, decay: number) {
  let x = 0,
    v = 0
  return {
    excite(amount: number) {
      v = bound(v + amount, -2, 2)
    },
    step(dt: number, tuning: number) {
      const a = tau * hz * tuning * dt
      const fade = Math.exp(-dt / decay)
      const c = Math.cos(a) * fade,
        s = Math.sin(a) * fade
      const next = x * c + v * s
      v = v * c - x * s
      x = next
      return x
    },
    reset() {
      x = v = 0
    },
  }
}

/** Create one observer per cockpit. Real display seconds are used only for
 * the spring and acoustic decay. Load changes come from solver snapshots,
 * even during warp. This also lets an actual contact ring briefly after
 * the physics clock has stopped. */
export function airframe() {
  const sway = mount(6.43, 0.085)
  const heave = mount(8.21, 0.101)
  const surge = mount(5.74, 0.128)
  // A contact takes a different path through struts and deck. An unloading
  // belly engine and a touchdown can otherwise cancel one another exactly.
  const deck = mount(10.79, 0.074)
  let before: Load | undefined
  let flight = ''
  let spool = 0,
    phase = 0,
    age = 0,
    tail = 0

  function reset() {
    before = undefined
    flight = ''
    sway.reset()
    heave.reset()
    surge.reset()
    deck.reset()
    spool = phase = age = tail = 0
  }

  function sample(t: Flight, active: boolean, cockpit: boolean, seconds: number): Vibration {
    observeAirframe(t)
    // An observer entering mid-burn will hear steady transmission without
    // a fresh ignition. A paused frame is not an engine cutoff.
    if (
      !cockpit ||
      !Number.isFinite(seconds) ||
      seconds < 0 ||
      !Number.isFinite(t.craft.state.time_s)
    ) {
      reset()
      return silent
    }
    const current = loads(t)
    const { mission, pod, stand, seed = 0 } = t.setup
    const key = [mission, pod, stand, seed].join('/')
    if (
      before &&
      (key !== flight ||
        current.time < before.time ||
        current.time - before.time > 2 ||
        (before.ended && !current.ended) ||
        seconds > 0.25)
    )
      reset()
    if ((!active && !current.ended) || (current.ended && !before)) {
      reset()
      return silent
    }
    const dt = before ? bound(seconds, 0, 0.25) : 0
    if (!before) {
      flight = key
      before = current
      spool = current.effort
      age = (current.time % 513) + (seed % 151) * 0.37
      phase = (age * 8.11) % 1
    }
    const prior = before
    const terminal = current.ended && !prior.ended
    if (current.ended && !terminal && tail <= 0) {
      reset()
      return silent
    }
    const rise = prior.effort >= spool ? 0.088 : 0.072
    const gap = spool - prior.effort
    // Integrate the varying shaft rate through the exponential, rather
    // than changing a sine's frequency at the current absolute time.
    const reduction = -Math.expm1(-dt / rise)
    const integral = dt * prior.effort + gap * rise * reduction
    spool -= gap * reduction
    age += dt
    phase = (phase + (dt * 6.61 + integral * 1.64) * prior.pitch) % 1
    const amp = current.effort
    const x = sway.step(dt, prior.pitch),
      y = heave.step(dt, prior.pitch),
      z = surge.step(dt, prior.pitch),
      bump = deck.step(dt, prior.pitch)
    let strike: Vibration['strike']
    if (terminal || current.time > prior.time) {
      const drive = current.drive - prior.drive
      const side = current.lateral - prior.lateral
      const up = current.vertical - prior.vertical
      const thump = terminal ? current.contact : 0
      if (terminal) tail = 0.61
      sway.excite(side - 0.115 * drive + 0.075 * up)
      deck.excite(1.36 * thump)
      heave.excite(up + 0.34 * drive)
      surge.excite(-drive - 0.117 * side + 0.49 * thump)
      const kick = Math.hypot(0.83 * drive, 0.91 * side, 0.86 * up, thump)
      if (kick > 0.065) {
        const spread = Math.imul(Math.floor(current.time * 1000) ^ seed, 0x9e3779b1) >>> 0
        strike = {
          strength: bound(kick - 0.065),
          pan: signed((0.83 * side) / kick),
          pitch: current.pitch * (drive < 0 ? 0.84 : 1.04),
          seed: spread,
        }
      }
      before = current
    }
    if (current.ended && !terminal) tail = Math.max(0, tail - dt)
    const w = tau * phase
    const loose = Math.sin(6.72 * age) * Math.sin(4.341 * age)
    const roll = Math.sin(w + 0.61 * Math.sin(10.63 * age)) * spool
    const bend = Math.sin(w + 17.142 * age + 0.51 * loose) * spool
    const twist = Math.sin(37.6 * age - 0.43 * loose) * spool
    const slide = 0.181 * x + 0.038 * bend + 0.021 * twist
    const lift = 0.185 * (y + bump) + 0.034 * roll - 0.026 * twist
    const thrust = 0.188 * z + 0.043 * twist - 0.017 * bend
    // Calibrate in mm and mrad, then apply a soft stop. No exterior
    // orbit, hull transform, aiming ray or player command sees this offset.
    const limit = (mm: number) => 0.00032 * Math.tanh(mm / 0.32)
    return {
      awake: true,
      position: [limit(slide), limit(lift), limit(thrust)],
      rotation: [
        limit(0.57 * lift + 0.21 * thrust),
        limit(-0.58 * slide),
        limit(0.41 * slide + 0.022 * roll),
      ],
      energy: bound((0.72 * spool + 0.28 * amp) * (0.87 + 0.095 * loose + 0.061 * Math.sin(w))),
      pitch: current.pitch * (0.887 + 0.136 * bound(spool) + 0.023 * loose),
      // Sliding contacts speed up and slow down under changing pressure.
      // Keep this independent of the rail's resonant pitch, so a steady
      // burn cannot lock into the period of the friction source.
      frictionRate:
        current.pitch *
        (0.75 +
          0.29 * bound(spool) +
          0.115 * Math.sin(1.51 * age) +
          0.12 * Math.sin(2.931 * age - 0.425 * loose)),
      pan: signed((0.91 * current.lateral) / Math.max(0.36, amp)),
      strike,
    }
  }
  return { sample, reset }
}
