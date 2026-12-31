import type { Eye } from '../metropolis/intercity'
import { stride } from './addressBook.ts'

// These repeated commissions use a single middle drawing per design.
// Everything else retains its existing on-demand wall and interior orders.
export const sharedWall = (family: number, variant: number) =>
  variant === 0 && family >= 16 && family < 76 && (family < 46 || family >= 52)

export const wallReach = (height: number) => Math.min(954, 396 + 2.4 * height)

// Use the same immutable address phase at both ends of a profile. The
// larger ring in streetLens always leaves room for this inner threshold.
export const wallPhase = (address: number) => (Math.imul(address, 0x9e3779b1) >>> 0) / 4294967296

/** Select the desired wall, independently of when a worker finishes it.
 * The previous *drawn* level provides enough slack for a shallow reversal.
 * Identical homes in a row no longer change together at one exact radius. */
export function wallLevel(i:number, distance:number, height:number, prior:number, commission:boolean) {
  const phase=wallPhase(i)
  const close=commission ? 260 : Math.max(96,height*.47)
  if(distance<close*(.93+.16*phase+(prior===2 ? .14 : 0)))return 2
  if(!commission && distance<wallReach(height)*(.95+.10*phase+(prior ? .075 : 0)))return 1
  return 0
}

/** Distance to the occupied box, including the closest end of a long wall
 * and the roof under a descending camera. Reuse the rounded GPU pose. */
export function wallDistance(rows: Float32Array, i: number, eye: Eye, u: number, v: number, h: number) {
  const p = i * stride
  const x = eye.x - rows[p], y = eye.y - rows[p + 1], z = eye.z - rows[p + 2]
  const c = rows[p + 3], s = rows[p + 4]
  return Math.hypot(Math.max(0, Math.abs(c * x - s * z) - u),
    Math.max(0, Math.abs(s * x + c * z) - v), Math.max(0, y - h, -y))
}

/** Survey a bounded approach corridor. Sample the course at the projected
 * centre of each occupied lot, including its rise. An endpoint-only query
 * misses a street crossed during a dive or hard turn. This estimate only
 * orders work, never decides visibility, collision or presentation. */
export function wallCourse(start:Eye, end:Eye) {
  const x=end.x-start.x,y=end.y-start.y,z=end.z-start.z
  const length2=x*x+y*y+z*z
  const point={ ...start }
  return {
    centre:{ x:start.x+x*.5,z:start.z+z*.5 },
    halfTravel:Math.sqrt(x*x+z*z)*.5,
    distance(rows:Float32Array,i:number,u:number,v:number,h:number) {
      const p=i*stride
      const along=(rows[p]-start.x)*x+(rows[p+1]+h*.5-start.y)*y+(rows[p+2]-start.z)*z
      const t=length2?Math.min(1,Math.max(0,along/length2)):0
      point.x=start.x+x*t
      point.y=start.y+y*t
      point.z=start.z+z*t
      return wallDistance(rows,i,point,u,v,h)
    }
  }
}

/** Speculate only about assembly. The current eye and lens alone select
 * the draw. Keep the prediction inside the adjacent streets, even when a
 * pilot cuts to another camera, rewinds time or brakes to a stop. */
export function wallApproach(seconds = .6, limit = 320) {
  const ahead = { x: 0, y: 0, z: 0 }
  let x = 0, y = 0, z = 0, previous = -Infinity
  return (eye: Eye, time: number, cut = false) => {
    const dx = eye.x - x, dy = eye.y - y, dz = eye.z - z, dt = time - previous
    x = eye.x; y = eye.y; z = eye.z; previous = time
    const distance = Math.hypot(dx, dy, dz)
    if (cut || !(dt > 0 && dt < .6 && distance > 0 && distance < 320)) return
    const horizon = Math.min(seconds / dt, limit / distance)
    ahead.x = x + dx * horizon
    ahead.y = y + dy * horizon
    ahead.z = z + dz * horizon
    return ahead
  }
}
