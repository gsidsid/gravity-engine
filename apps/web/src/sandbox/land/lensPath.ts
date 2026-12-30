import { supported } from './nearby.ts'
import { detail, quads, spacing, surveyLevel } from './tile.ts'

type Point = { x: number; y: number; z: number }
export type LensPath = readonly { eye: Point; seconds: number }[]
type Family = (level: number, x: number, z: number, rank: number) => void

/** The zoom lens can cross kilometres while the ship barely moves. Predict
 * only the family under each future eye. The real eye chooses what to draw
 * and retains first claim on every slot in the shared terrain queue. */
export function anticipate(
  path: LensPath, origin: Point, velocity: Point, port: boolean,
  near: { four: number; two: number }, ground: (x: number, z: number) => number,
  request: Family, detached = false,
) {
  const column = (eye: Point, seconds: number, rank: number) => {
    // The ground root translates the ship to the origin of the scene.
    // Its value changes when a survey is rebased, even during one zoom.
    const x = eye.x - origin.x + seconds * velocity.x
    const z = eye.z - origin.z + seconds * velocity.z
    const y = eye.y - origin.y + seconds * velocity.y
    if (!Number.isFinite(x+y+z) || Math.max(Math.abs(x), Math.abs(z)) >= quads * spacing(surveyLevel(port))) return
    const height = y - ground(x, z)
    // A 32 m grid is sufficient above this corridor. The ordinary
    // survey planner already covers the distant view in every direction.
    for (let level = 2; level >= -1; --level) {
      const size = spacing(level) * quads
      const reach = level > 0 ? detail * size : level === 0 ? near.four : near.two
      if (height >= reach) break
      const i = Math.floor(x / size), j = Math.floor(z / size)
      if (level <= 0 && !supported(level, i, j, port)) break
      request(level, i, j, rank)
    }
  }
  for (const {eye,seconds} of path) column(eye, seconds, -.47 + .1 * seconds)
  if (detached) {
    // While looking away, keep a narrow landing corridor under the moving ship.
    // It is the one place every optical path can return to in under a second.
    column(ship, .35, -.355)
    column(ship, 1, -.35)
  }
}
const ship = {x:0, y:0, z:0}
