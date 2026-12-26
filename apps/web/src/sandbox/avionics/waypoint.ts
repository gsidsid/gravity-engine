import { RADIUS, type Triple, type State, type Pose } from '../simulation/schema.ts'
import { add, body, clamp, cross, deg, dot, local, mag, scale, spin, unit } from '../simulation/frames.ts'

// A map mark belongs to the rotating planet. It is deliberately independent
// of a time-tagged course point and never issues a pilot command.
export type SurfaceMark = { fixed: Triple, name?: string }

function rotate([x,y,z]: Triple, angle: number): Triple {
  const c = Math.cos(angle), s = Math.sin(angle)
  return [x*c - y*s, x*s + y*c, z]
}

export function landmark(name: string, lat: number, lon: number): SurfaceMark {
  const a = lat*Math.PI/180
  return {name, fixed: rotate([Math.cos(a), 0, Math.sin(a)], lon*Math.PI/180)}
}

export function groundPoint(mark: SurfaceMark, time: number): Triple {
  return scale(rotate(mark.fixed, spin*time), RADIUS)
}

// Babylon's scene axes are east, up, south. Take only the first
// intersection of the forward sight ray with the reference sphere.
export function markAt(state: State, eye: Triple, ray: Triple): SurfaceMark | undefined {
  const { east, up, north } = local(state.position_m)
  const sight = unit(add(add(scale(east,ray[0]), scale(up,ray[1])), scale(north,-ray[2])))
  const along = -dot(eye, sight)
  if (!(along > 0)) return
  const across = mag(cross(eye, sight))
  if (!(across <= RADIUS)) return
  const distance = along - Math.sqrt((RADIUS - across)*(RADIUS + across))
  if (!(distance > 0)) return
  const radial = unit(add(eye, scale(sight, distance)))
  return { fixed: rotate(radial, -spin*state.time_s) }
}

function route(from: Triple, to: Triple) {
  const start = unit(from), end = unit(to), normal = cross(start, end)
  const sine = mag(normal), angle = Math.atan2(sine, clamp(dot(start,end), -1, 1))
  // Coincident and exactly opposite points have no unique initial course.
  const tangent = sine > 1e-10 ? cross(scale(normal, 1/sine), start) : undefined
  return { start, tangent, angle }
}

// A dotted geodesic for orientation on the globe. No fuel, time or
// terrain-clearance claim is implied by the line.
export function groundArc(from: Triple, to: Triple): Triple[] {
  const {start, tangent, angle} = route(from, to)
  if (!tangent) return []
  const count = Math.ceil(angle * 90)
  return Array.from({length: count+1}, (_,i) => {
    const a = angle*i/count
    return add(scale(start,RADIUS*Math.cos(a)), scale(tangent,RADIUS*Math.sin(a)))
  })
}

export function bearingTo(state: State, pose: Pose, mark: SurfaceMark) {
  const {tangent, angle} = route(state.position_m, groundPoint(mark, state.time_s))
  const distance = angle * RADIUS
  const {east, north} = local(state.position_m)
  const heading = (v: Triple) => (deg(Math.atan2(dot(v,east), dot(v,north))) + 360) % 360
  const bearing = tangent && distance >= 1 ? heading(tangent) : undefined
  const {nose} = body(pose)
  // Straight up or down, the nose has no reliable compass heading.
  const turn = bearing !== undefined && Math.hypot(dot(nose,east), dot(nose,north)) > .01 ?
    (bearing - heading(nose) + 540) % 360 - 180 : undefined
  return { distance, bearing, turn }
}
