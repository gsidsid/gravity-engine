import type { Triple, State, Quat, Tick, Pose } from './schema.ts'

export const zero: Triple = [0, 0, 0]
export const spin = 7.292115e-5
export const mu = 3.986004418e14
export const exhaust = 460 * 9.80665
export const mag = (v: Triple) => Math.hypot(...v)
export const scale = (v: Triple, k: number): Triple => [v[0] * k, v[1] * k, v[2] * k]
export const add = (a: Triple, b: Triple): Triple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Triple, b: Triple): Triple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unit = (v: Triple, alt: Triple = zero) => (mag(v) > 1e-10 ? scale(v, 1 / mag(v)) : alt)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const deg = (x: number) => (x * 180) / Math.PI
export const angle = (v: Triple, w: Triple) => deg(Math.acos(clamp(dot(unit(v), unit(w)), -1, 1)))
export const yawStart: Quat = [Math.SQRT1_2, Math.SQRT1_2, 0, 0]
export function initialPose(s: State, landing = false, entry = false): Pose {
  // At +X on the equator the local axes are east +Y, up +X and south -Z.
  // Leave the ship inertially fixed when the pilot releases the sticks.
  const v = entry ? surfaceVelocity(s) : s.velocity_m_s
  // Pitch toward the track, then rotate the entire body about local up.
  // A non-equatorial approach can carry a substantial northerly velocity.
  const yaw = entry && !landing ? Math.atan2(v[2],v[1])/2 : 0
  const pitch = landing ? 0 : Math.atan2(entry ? Math.hypot(v[1],v[2]) : v[1], v[0])/2
  const a=Math.cos(pitch), b=Math.sin(pitch), c=Math.cos(yaw), d=Math.sin(yaw)
  return {
    attitude_xyzw: [c*a,c*b,d*b||0,-d*a||0],
    omega_rad_s: [0, 0, 0],
    rcs_kg: 100,
    jets: [0, 0, 0],
  }
}
export function rotate(q: Quat, v: Triple): Triple {
  const u: Triple = [q[0], q[1], q[2]]
  const t = scale(cross(u, v), 2)
  return add(v, add(scale(t, q[3]), cross(u, t)))
}
export const body = (p: Pose) => ({
  nose: rotate(p.attitude_xyzw, [1, 0, 0]),
  roof: rotate(p.attitude_xyzw, [0, 1, 0]),
  right: rotate(p.attitude_xyzw, [0, 0, 1]),
})
export const surfaceVelocity = (s: State) => sub(s.velocity_m_s, cross([0, 0, spin], s.position_m))
export function local(r: Triple) {
  const up = unit(r)
  const east = unit(cross([0, 0, 1], up), [0, 1, 0])
  const north = cross(up, east)
  const project = (v: Triple): Triple => [dot(east, v), dot(up, v), -dot(north, v)]
  return { east, up, north, project }
}
export function triad(s: State) {
  const h = local(s.position_m)
  const forward = unit(s.velocity_m_s, h.east)
  const normal = unit(cross(h.up, forward), h.north)
  const radial = unit(cross(forward, normal), h.up)
  return { forward, normal, radial }
}
export function direction(at: State, dv: Triple) {
  const { forward, radial, normal } = triad(at)
  return unit(add(scale(forward, dv[0]), add(scale(radial, dv[1]), scale(normal, dv[2]))), forward)
}
export function rendezvous(t: Tick) {
  const r = sub(t.station.state.position_m, t.craft.state.position_m)
  const v = sub(t.station.state.velocity_m_s, t.craft.state.velocity_m_s)
  const sight = unit(r)
  const closing = -dot(sight, v)
  const slip = add(v, scale(sight, closing))
  return { r, v, sight, closing, slip, drift: mag(slip) }
}
// Time of flight to a picked point of the sampled *elliptic* coast.
// True anomaly is not linear in time on an eccentric trajectory.
export function coastTime(s: State, point: Triple, period: number) {
  const r = s.position_m,
    v = s.velocity_m_s
  const h = cross(r, v),
    normal = unit(h)
  const eccentricity = sub(scale(cross(v, h), 1 / mu), unit(r))
  const e = mag(eccentricity)
  if (e >= 1 || mag(h) < 1e-6) return 0
  const peri = unit(eccentricity, unit(r)),
    side = cross(normal, peri)
  const mean = (p: Triple) => {
    const a = Math.atan2(dot(p, side), dot(p, peri))
    const E = Math.atan2(Math.sqrt(1 - e * e) * Math.sin(a), e + Math.cos(a))
    return E - e * Math.sin(E)
  }
  const fraction = (mean(point) - mean(r)) / (Math.PI * 2)
  return Math.abs(fraction) < 1e-8 ? 0 : ((fraction + 1) % 1) * period
}
// Damped steering command, never an orientation assignment. The same RCS
// actuator and propellant limits apply as for a manual turn.
export function align(pose: Pose, toward: Triple, authority = 1): Triple {
  const { nose, roof, right } = body(pose)
  const q = unit(toward)
  const yaw = dot(right, q),
    pitch = dot(roof, q),
    f = dot(nose, q)
  const transverse = Math.hypot(yaw, pitch)
  const e = Math.atan2(transverse, f)
  if (e < 0.00012) return zero
  // A weakened jet takes longer to stop a rotating load. Reduce the
  // desired turn rate as the square root of available acceleration.
  const response = Math.sqrt(clamp(authority))
  const turn = (displacement: number, rate: number) => {
    const wanted =
      Math.sign(displacement) *
      Math.min(0.98, Math.sqrt(Math.abs(displacement) * 2.7) * response, Math.abs(displacement) * 4 * response)
    return clamp((wanted - rate) * 6 / Math.max(.05, response), -1, 1)
  }
  if (transverse < 1e-8) return [0, 1, 0]
  return [
    0,
    turn((-e * yaw) / transverse, pose.omega_rad_s[1]),
    turn((e * pitch) / transverse, pose.omega_rad_s[2]),
  ]
}
