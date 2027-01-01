import { body, dot, local, mag, surfaceVelocity, unit, zero } from '../simulation/frames.ts'
import { airAt, type Tick, type Triple } from '../simulation/schema.ts'
import { falloutAt, hydrometeors } from '../simulation/weather.ts'
import { stopped } from '../simulation/burn.ts'
import { worldFor } from '../simulation/worlds.ts'

/** Nearest assigned berth. Fractions are positions, including a stopped lift. */
export type BayAudio = {
  bay?: { capital?: unknown, id?: string }
  seconds?: number
  openRate?: number
  warning?: number
  distance: number
  open: number
  lift: number
  inside: boolean
  pan?: number
}

export const limit = (x: number, lo = 0, hi = 1) =>
  Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : 0
const signed = (x: number) => limit(x, -1, 1)
const approach = (distance: number, scale: number) => 1 / (1 + (distance / scale) ** 2)
const sigmoid = (x: number) => limit(x) ** 2 * (3 - 2 * limit(x))
const root = (x: number) => Math.sqrt(limit(x))
const color = { tanker: 0.86, freight: 0.94, survey: 1.03 }

// Main industrial emitters in chart metres. Give the machinery a fixed
// position and shaft speed independent of the player's vehicle or lane.
const launch = { x: -819, z: 399, altitude: 238, pitch: 1.04 }
const driver = { x: -1150, z: -145, altitude: 262, pitch: 0.78 }
const smelter = { x: 374, z: -85, altitude: 243, pitch: 1.21 }

// The last integrated interval can include the short pulse that emptied
// a tank. Keep that duty for flight telemetry, close the sound at cutoff.
export function audibleJets(t: Tick): Triple {
  if (stopped(t) || t.pose.rcs_kg <= 0 || t.systems?.switches.rcs === false ||
      t.hardware?.rcs_fraction === 0) return zero
  const levels = t.actuators?.outlets?.jets
  return levels && !levels.some(v => v > 0) ? zero : t.pose.jets
}

export function audibleThrust(t: Tick) {
  return stopped(t) || t.craft.state.fuel_kg <= 0 ? 0 : t.craft.thrust_n
}

// A chart vector and an inertial vector must never meet in a dot product.
// The weather report gives *wind* in east / up / south, but the spacecraft's
// velocity through that air is inertial. Positive pan is the pilot's right.
export function listen(t: Tick, cockpit: boolean, bay?: BayAudio) {
  const { setup, craft, pose, hardware } = t
  const air = airAt(t)
  const env = air?.environment
  const world = worldFor(setup)
  const time = limit(craft.state.time_s, 0, 1e12)
  const altitude = limit(craft.altitude_m, 0, 1e14)
  const height = Math.max(0, altitude - (air?.ground_m ?? 0))
  const thrust = limit(audibleThrust(t) / 200000)
  const { right, nose } = body(pose)
  const { project } = local(craft.state.position_m)
  const lateral = project(right)
  const velocity = surfaceVelocity(craft.state)
  const relative = env?.relative_air_m_s ?? velocity
  const slip = signed(dot(right, relative) / Math.max(5, mag(relative)))
  const face = signed(dot(nose, unit(relative)))
  const wind = env?.wind_m_s ?? zero
  const speed = mag(wind)
  const windward = signed(-dot(lateral, wind) / Math.max(3, speed))
  const weather =
    world && env
      ? hydrometeors(world.theme, env.temperature_k, limit(env.precipitation), wind, world.globe ? { dust_kg_m3: env.dust_kg_m3 ?? 0, lying: 0 } : undefined)
      : { rain: 0, snow: 0, drift: 0 }
  const mixingLayer = sigmoid((5500 - altitude) / 1950)
  const capital = !!bay?.bay?.capital
  // A chain of motors along a kilometre of moving door is an extended
  // industrial source. Do not attenuate it like one nearby point motor.
  const near = bay && air ? approach(limit(bay.distance, 0, 1e6), capital ? 632 : 145) : 0
  const inside = !!(air && bay?.inside)
  const open = limit(bay?.open ?? 0)
  const exposure = mixingLayer * (inside ? 0.04 + 0.23 * open : 1)
  const { falling, blown, suspended } = falloutAt(altitude, height, env?.cloud_base_m, env?.cloud_top_m)
  const lifted = Math.max(0, weather.snow + weather.rain - (env?.precipitation ?? 0))
  const rain = limit(weather.rain * exposure * falling)
  const snow = limit(((weather.snow - lifted) * falling + lifted * blown) * exposure)
  const grit = limit(weather.drift * exposure * (world?.globe ? suspended : blown))

  // Heating peaks before maximum dynamic pressure. Plasma noise fades as
  // heating falls, while the pressure load and thermal contraction persist.
  // The basic range & entry missions omit a thermometer. Use their ISA
  // troposphere approximation only for the width of the transonic band.
  const kelvin = env?.temperature_k ?? Math.max(216.65, 288.15 - 0.0065 * altitude)
  const mach = limit((air?.airspeed_m_s ?? 0) / Math.sqrt(401.87 * kelvin), 0, 50)
  const q = limit(air?.dynamic_pressure_pa ?? 0, 0, 1e7)
  const flow = 1 - Math.exp(-Math.sqrt(q) / 96)
  const pressure = root(q / 62000)
  const transonic = flow * Math.exp(-(((mach - 1.02) / 0.175) ** 2))
  const heat = root(((air?.heat_w ?? 0) - 125000) / 24e6)
  const hot = limit(((air?.thermal.skin_k ?? 295) - 400) / 540)
  const incidence = Math.sqrt(1 - face * face)
  const buffeting = limit(pressure * (0.74 + 0.46 * incidence) + 0.81 * transonic)
  const jets = limit(mag(audibleJets(t)))
  const torque = limit(mag(pose.omega_rad_s) * flow * 0.8 + jets * 0.082)
  const damage = hardware ? 1 - limit(Math.min(hardware.cabin.integrity, hardware.drive.integrity)) : 0
  const strain = limit(0.54 * thrust + 0.88 * buffeting + torque + damage * (thrust + flow) * 0.4)
  const wash = air ? root(thrust) * approach(height, 46) : 0

  // Wide industrial sound field, with a closer mechanical source at the
  // selected bay. Doppler is for stationary ground emitters only.
  const [east, south] = env?.offset_m ?? [0, 0]
  const toPort: Triple = [-east, 180 - altitude, -south]
  const distance = mag(toPort)
  const port = world?.port && env ? approach(distance, 1850) : 0
  const bearing = unit(toPort)
  const portPan = signed(dot(bearing, lateral))
  const track = project(velocity)
  const shift = (direction: Triple) =>
    1 / (1 - limit(dot(track, direction) / Math.sqrt(401.87 * kelvin), -0.28, 0.21))
  const doppler = shift(bearing)
  const plant = world?.theme === 'ice' ? driver : world?.theme === 'badlands' ? smelter : launch
  const source: Triple = [plant.x - east, plant.altitude - altitude, plant.z - south]
  const direction = unit(source)
  const machinery = port ? approach(mag(source), 620) * (inside ? 0.08 : 1) : 0
  const machinePan = signed(dot(direction, lateral))
  const machineRate = plant.pitch * (inside ? 1 : shift(direction))

  const landed = !!air?.landed
  const crash = !!(air?.crashed || craft.impact)
  const failed = !!(air?.failed || hardware?.failed)
  const water = !!env?.water
  const hard = !!(air?.on_pad || env?.obstruction || inside)
  const impact = limit(env?.speed_m_s ?? mag(velocity), 0, 1e5)
  const slide = limit(air?.horizontal_m_s ?? 0, 0, 1e5)
  const wave = limit(Math.abs(env?.wave_speed_m_s ?? 0) / 3)
  const sea = water ? approach(height, 86) : 0
  return {
    time,
    seed: world?.seed ?? 0,
    mission: setup.mission,
    pod: setup.pod,
    cockpit,
    pitch: color[setup.pod],
    air: !!air,
    height,
    thrust,
    jets,
    slip,
    flow,
    buffeting,
    pressure,
    heat,
    hot,
    strain,
    transonic,
    wind: limit(speed / 24) * exposure,
    windward,
    rain,
    snow,
    grit,
    sea,
    wave,
    wash,
    port,
    portPan,
    doppler,
    machinery,
    machinePan,
    machineRate,
    near,
    capital,
    berth:bay?.bay?.id,
    warning:limit(bay?.warning??0),
    doorRate:signed(bay?.openRate??0),
    doorTime:limit(bay?.seconds??time,0,1e13),
    inside,
    open,
    lift: limit(bay?.lift ?? 0),
    pan: signed(bay?.pan ?? portPan),
    landed,
    crash,
    failed,
    ended: landed || crash || failed,
    water,
    hard,
    impact,
    slide,
  }
}

export type Listening = ReturnType<typeof listen>
export type Layer = { gain: number; rate: number; tone: number; pan: number }
function layer(gain: number, rate: number, tone: number, pan: number): Layer {
  return {
    gain: limit(gain),
    rate: limit(rate, 0.5, 1.6),
    tone: limit(tone, 80, 18000),
    pan: signed(pan),
  }
}

/** Continuous tracks. Canopy transmission and the low frequency structural
 * path change independently. Normalized gain assumes -19 dBFS RMS beds. */
export function layers(f: Listening, moving: boolean) {
  const {
    cockpit,
    time,
    seed,
    pitch,
    wind,
    windward,
    slip,
    flow,
    buffeting,
    heat,
    pressure,
    wash,
    strain,
  } = f
  const phase = (seed % 721) * 0.347
  const gust =
    Math.sin(1.91 * time + phase) * Math.sin(0.86 * time + 0.7) + 0.35 * Math.sin(4.31 * time)
  const flutter = Math.sin(time * 19.41 + phase) * Math.sin(time * 5.21)
  const outside = cockpit ? 0.57 : 1
  const chassis = cockpit ? 1 : 0.44
  const weather = outside * (0.89 + 0.09 * gust)
  const wet = f.water ? wash : 0
  const turbulence = limit(flow * (0.9 + 0.07 * gust) + wash * 0.61)
  const intake = limit(turbulence + buffeting * 0.12)
  const wreck = f.ended ? 0 : 1
  const port = f.port * (f.inside ? 0.19 : 1)
  const proximity = Math.max(f.near, f.inside ? 0.9 : 0)
  const works = f.machinery * (1 - proximity)
  const direction = (f.machinePan * works + f.pan * proximity) / Math.max(0.03, works + proximity)
  const load = strain * (0.85 + 0.13 * flutter)
  return {
    air: layer(
      wreck * 0.63 * intake * outside,
      0.73 + 0.52 * intake,
      cockpit ? 1200 + 2400 * intake : 5500 + 8700 * intake,
      slip * 0.48,
    ),
    buffet: layer(
      wreck * (0.62 * buffeting + 0.24 * wash) * (0.69 + 0.31 * chassis),
      0.76 + 0.52 * buffeting + 0.04 * flutter,
      cockpit ? 750 + 1500 * pressure : 4000,
      -slip * 0.28 + 0.13 * gust,
    ),
    reentry: layer(
      wreck * heat * (cockpit ? 0.67 : 0.83),
      0.79 + 0.39 * heat + 0.08 * pressure,
      cockpit ? 1450 + 3200 * heat : 7000 + 7900 * heat,
      0.34 * slip - 0.06 * gust,
    ),
    rattle: layer(
      wreck * load * chassis * 0.54,
      pitch * (0.85 + 0.27 * strain + 0.03 * gust),
      cockpit ? 12200 : 2800,
      0.18 * gust + 0.26 * slip,
    ),
    wind: layer(
      weather * 0.43 * root(wind),
      0.78 + 0.42 * wind + 0.04 * gust,
      cockpit ? 1350 + 910 * wind : 6100 + 4200 * wind,
      windward * 0.67,
    ),
    rain: layer(
      weather * root(f.rain) * (0.48 + 0.24 * flow),
      0.93 + 0.21 * flow,
      cockpit ? 4700 : 14500,
      0.32 * windward + 0.23 * slip,
    ),
    sleet: layer(
      weather * root(f.snow) * (0.39 + 0.31 * flow),
      0.87 + 0.25 * flow,
      cockpit ? 3500 : 12400,
      0.29 * windward + 0.28 * slip,
    ),
    grit: layer(
      weather * root(f.grit) * (0.44 + 0.25 * flow + 0.15 * wash),
      0.81 + 0.34 * wind,
      cockpit ? 4100 : 11700,
      0.51 * windward + 0.15 * gust,
    ),
    water: layer(
      outside * (f.sea * (0.33 + 0.17 * f.wave) + 0.36 * wet),
      0.87 + 0.13 * f.wave + 0.21 * wet,
      cockpit ? 1370 + 2250 * wet : 4100 + 9300 * wet,
      -0.15 * windward + 0.16 * gust,
    ),
    port: layer(
      outside * 0.37 * port,
      0.98 * f.doppler,
      (cockpit ? 480 : 1200) + port * (cockpit ? 1600 : 5500),
      f.portPan * 0.59,
    ),
    machinery: layer(
      outside * (0.38 * proximity + 0.29 * works),
      f.machineRate,
      (cockpit ? 880 : 2600) + (proximity + works) * (cockpit ? 1950 : 5800),
      direction * 0.53,
    ),
    hydraulics: layer(
      moving ? 0.57 * proximity * outside : 0,
      (f.lift > 0 && f.lift < 1 ? 0.81 : 1.03) * (f.capital?.73:1),
      cockpit ? 3300 : 11000,
      f.pan * 0.57,
    ),
  }
}
export type Loop = keyof ReturnType<typeof layers>
