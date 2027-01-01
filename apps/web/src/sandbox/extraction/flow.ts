import { liftBalance } from '../undercarriage/layout.ts'
import type { Tick } from '../simulation/schema.ts'
import { clamp, body, local, surfaceVelocity } from '../simulation/frames.ts'
import { access, apronDatum, dockTime, rise, laneAt } from '../berths/operations.ts'
import { opening } from './opening.ts'
import { manifold } from './layout.ts'
import { landingGeometry } from '../undercarriage/layout.ts'
import { liftN, mainN } from '../flightdeck/regulation.ts'
import { driftAt, type shutterWake } from '../optics/aerosol.ts'

function blend(low: number, high: number, value: number) {
  const s = clamp((value - low) / (high - low))
  return s * s * (3 - 2 * s)
}

// All times are reconstructed from the solver and the lift's handling
// clock, never the time a particular camera has spent inside the hangar.
export function flow(t: Tick, power: number, includeSealedRoom = false, wake?: ReturnType<typeof shutterWake>) {
  const air = t.air
  if (!air?.environment || air.crashed || air.failed) return
  const landed = air.landed
  const age = landed ? dockTime(t) : 0
  const lane = access(t, age)
  if (!lane) return
  const { bay, dx, dz, open } = lane
  const { capital } = bay
  const deck = bay.deck + lane.lift * (capital?.hoist ?? rise)
  const roof = capital?.roof ?? 100
  const height = t.craft.altitude_m - apronDatum
  const support=air.support_m??0
  const clearance = Math.max(0, height - bay.deck - support)
  const aperture = lane.inside ? blend(0, 19, roof + 5 - height) : 0
  // The ventilation stops when the roof seals. The same deck frame is
  // still needed by the lights through the last metres of lift travel.
  if (open <= 0 && !(includeSealedRoom && landed && lane.inside)) return
  const frame = local(t.craft.state.position_m)
  let cloud: ReturnType<typeof opening>
  if (!lane.inside && !landed) {
    // Material already airborne takes a few seconds to settle. Estimate
    // the preceding sweep from local velocity rather than retaining old
    // frames that would leave a ghost cloud after a replay seek.
    const dt = capital ? 2.85 : 1.73
    const [u, v, w] = frame.project(surfaceVelocity(t.craft.state))
    const [east, south] = air.environment.offset_m
    const prior = laneAt(bay, east - u * dt, south - w * dt, height - v * dt)
    const rate = 0.64 * lane.openRate + (0.36 * (open - prior.open)) / dt
    const source = lane.openRate >= 0 ? Math.max(0,rate) : 0
    cloud = opening(bay, open, wake?.(bay.id,t.craft.state.time_s,open,source,!!capital)??source)
  }
  if (!cloud && aperture <= 0) return
  const axis = body(t.pose)
  const [x, up, z] = frame.project(axis.nose)
  const [rx, ry, rz] = frame.project(axis.right)
  const [hx,hy,hz] = frame.project(axis.roof)
  // A fitted Kestrel can land level on its four struts. In that case
  // the primary drive runs parallel to the deck and does not entrain
  // dust under the ship. Follow the four vectoring lift jets instead.
  const belly=t.setup.vehicle==='kestrel' && hy>Math.max(.18,up)
  const [a,b]=t.actuators?.vanes??[0,0]
  const nx=belly?hx+a*x+b*rx:x
  const ny=belly?hy+a*up+b*ry:up
  const nz=belly?hz+a*z+b*rz:z
  const plume =
    landed || t.hardware?.failed
      ? 0
      : belly?clamp(t.actuators?.ventral??(air.ventral_n??0)/liftN)
      : clamp(
          Math.max(
            air.thrust_n / mainN,
            t.craft.state.fuel_kg > 0 ? power * (t.hardware?.thrust_fraction ?? 1) : 0,
          ),
        )
  const wash = Math.sqrt(plume) * blend(0.17, 0.83, ny) * (1 - blend(4, 31, clearance))
  // At touchdown the jet breaks away from the surface. Its wall jet
  // rolls up and coasts outwards as the struts absorb the sink rate.
  const impact = landed ? clamp(Math.abs(air.vertical_m_s) / 4) : 0
  const coast = blend(0, 2.44, age)
  // Pressure extraction reaches full flow when the inward leaves have
  // advanced about 9 m at either scale. The seal, not a frame timer,
  // triggers it, so a paused interlock and the cloud stay together.
  const pull = landed ? blend(0, 1, Math.sqrt((1 - open) / (capital ? 0.019 : 0.125))) : 0
  const drive = landed ? (0.737 + 0.21 * impact) * (1 - 0.39 * coast) : wash
  const strength = drive * (1 - blend(0.76, 1, pull))
  // Lift jets leave their own persistent trails. Add just the short,
  // speed-dependent pressure wave as the struts take the landing load.
  const pressure=landed?strength*(.19+.36*impact)*blend(0,.32,age)*Math.exp(-age*.39):0
  const front = landed
    ? 22.1 + 3 * impact + (1 - Math.exp(-age * 1.17)) * (26 + 8 * impact)
    : 10 + 17 * wash
  // Project the nozzles onto the floor using the live attitude. A canted
  // braking burn sweeps the dust in the opposite direction to thrust.
  const slope = Math.max(0.17, ny)
  const foot = air.support_m ?? Math.min(13, 2.25 + Math.abs(up) * 10.75 + Math.abs(ry) * 6.5)
  const [fore,exit,side]=landingGeometry.motors[0]
  const origin=belly?exit:0
  const offset = (clearance + foot + hy*origin) / slope
  const x0 = -dx + hx*origin - nx * offset,
    z0 = -dz + hz*origin - nz * offset
  // Project both pair separations along the gas axis, including the
  // different nozzle heights of a rolling aircraft.
  const jetX = (belly?side:4.55) * (rx - (ry * nx) / slope),
    jetZ = (belly?side:4.55) * (rz - (ry * nz) / slope)
  const jetForeX=belly?fore*(x-up*nx/slope):0
  const jetForeZ=belly?fore*(z-up*nz/slope):0
  const current = open <= 0 ? 0 : landed ? 0.79 * Math.exp(-age * 5.97) : wash
  return {
    bay,
    deck,
    clearance,
    cloud,
    wind: air.environment.wind_m_s,
    drift: driftAt(air.environment, t.craft.state.time_s, aperture*(1-.46*open)),
    aperture,
    open,
    roof,
    age,
    pressure,
    pull,
    front,
    strength,
    x0,
    z0,
    jetX,
    jetZ,
    jetForeX,
    jetForeZ,
    balance: belly && plume > 0 ? liftBalance(t.actuators?.outlets?.lift,t.actuators?.balance) : undefined,
    hullX:-dx,hullZ:-dz,headingX:x,headingZ:z,belly,
    current,
    seconds: t.craft.state.time_s + age,
    ducts: capital ? manifold(capital) : undefined,
  }
}
