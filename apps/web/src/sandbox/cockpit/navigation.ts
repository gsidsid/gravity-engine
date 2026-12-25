import { airAt, type Tick } from '../simulation/schema.ts'
import { body, dot, local, mag, surfaceVelocity } from '../simulation/frames.ts'

// The pilot may have a saved thermal state well after atmospheric exit.
// Both the needle and the speed strip must use the current reference.
export function deckReference(t: Tick) {
  return airAt(t) ? 'surface' : 'orbit'
}

export function navigation(t: Tick) {
  const state = t.craft.state
  const mode = deckReference(t)
  const { up, east, north } = local(state.position_m)
  const { nose } = body(t.pose)
  const e = dot(nose, east),
    n = dot(nose, north)
  // True nose bearing, independent of velocity or roll. Suppress it in
  // the last quarter degree of vertical and on the geographic poles.
  const azimuth = Math.round((180 * Math.atan2(e, n)) / Math.PI)
  const heading =
    Math.hypot(e, n) < Math.sin(Math.PI / 720) || Math.hypot(up[0], up[1]) < 1e-9
      ? '—'
      : String((360 + azimuth) % 360).padStart(3, '0') + '°'
  const speed = mode === 'surface' ? mag(surfaceVelocity(state)) : t.craft.speed_m_s
  const vertical = airAt(t)?.vertical_m_s ?? dot(up, state.velocity_m_s)
  return { mode, heading, speed, vertical }
}
