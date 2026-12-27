import { RADIUS, spin } from '../simulation/body.ts'
import { dot, mag, scale, sub, surfaceVelocity } from '../simulation/frames.ts'
import type { State, Triple } from '../simulation/schema.ts'
import { seating, type Spot } from '../simulation/survey.ts'
import { seatOf } from '../simulation/stations.ts'
import type { Place } from '../simulation/worlds.ts'

type Point = { x: number; y: number; z: number }
type Square = { x: number; z: number; size: number }
type Bounds = Square & { low: number; high: number }

/** Differentiate offsetOn in the chart being streamed. Ground speed excludes
 * both planetary rotation and the wind. Charts near a pole can have very
 * different bearings even while their ground overlaps. */
export function chartVelocity(place: Place | undefined, state: State): Triple {
  const { up, east, north } = seatOf(place)
  const angle = spin * state.time_s,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const fixed = ([x, y, z]: Triple): Triple => [c * x + s * y, c * y - s * x, z]
  const p = fixed(state.position_m),
    v = fixed(surfaceVelocity(state))
  const height = dot(p, up)
  if (!(height > 0)) return [0, 0, 0]
  // A chart coordinate has the form R * (p · east) / (p · up).
  const planar = sub(v, scale(p, dot(v, up) / height))
  return [
    (dot(planar, east) * RADIUS) / height,
    dot(v, p) / mag(p),
    (-dot(planar, north) * RADIUS) / height,
  ]
}

/** A family behind the eye can wait for one of similar size in front. Use
 * the most forward corner, so the family under the camera never waits. */
export function priority(tile: Square, eye: Point, range: number, gaze?: Point) {
  if (!gaze) return range
  const x = tile.x + .5 - eye.x / tile.size
  const z = tile.z + .5 - eye.z / tile.size
  const extent = .5 * (Math.abs(gaze.x) + Math.abs(gaze.z))
  const forward = x * gaze.x + z * gaze.z + extent
  const side = Math.abs(x * gaze.z - z * gaze.x) - extent
  // A wide forward cone precedes lateral scenery by one refinement
  // radius. This only changes queue order. Never hide a tile on a turn.
  const lateral = Math.abs(gaze.y) < .8 && side > .8 * forward
  return range + Math.max(0, -forward) + (lateral ? 2 : 0)
}

/** Seconds and metres of the flight worth considering at most. */
const lead = 18,
  // A 4× dive crosses the entire 48 km warm-up region in 22 seconds.
  descent = 22,
  reach = 12_000

/** First time a moving eye could enter the refinement radius of a block.
 * At each step, the tangent plane at its nearest point bounds how soon
 * that can be. This sweeps the whole corridor, including ground crossed
 * between frames. A grazing miss may be requested slightly early. */
export function approach(eye: Point, velocity?: Point, ground = 0) {
  if (!velocity) return
  const { x, y, z } = velocity
  const speed = Math.hypot(x, y, z)
  if (!(speed > 1) || !Number.isFinite(speed)) return
  // Allow a small margin for incomplete heights on a descent. Stop predicting
  // past touchdown, especially on a long, steep final approach.
  const landing = y < 0 ? (Math.max(0, eye.y - ground) + 30) / -y : Infinity
  // The horizon limits horizontal travel. Spending it on vertical speed
  // left a 4× re-entry blind until only five seconds from touchdown.
  const horizontal = Math.hypot(x, z)
  const seconds = Math.min(-y > horizontal ? descent : lead, reach / horizontal, landing)
  const gap = (v: number, low: number, high: number) => v - Math.max(low, Math.min(high, v))
  return (tile: Bounds, radius: number) => {
    const west = tile.x * tile.size,
      north = tile.z * tile.size
    let time = 0
    for (let step = 0; step < 4; step++) {
      const dx = gap(eye.x + time * x, west, west + tile.size)
      const dy = gap(eye.y + time * y, tile.low, tile.high)
      const dz = gap(eye.z + time * z, north, north + tile.size)
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (distance <= radius + 0.25) return time
      const closing = -(dx * x + dy * y + dz * z)
      if (!(closing > 0)) return Infinity
      time += ((distance - radius) * distance) / closing
      if (time > seconds) return Infinity
    }
    return time
  }
}

type Coverage = { shown: number; covered: boolean; focused: boolean; settled: boolean }

/** An equally detailed footprint elsewhere is of no use under the camera.
 * A fully resolved chart may legitimately have fewer tiles than its neighbour. */
export function canReplace(fresh?: Coverage, current?: Coverage) {
  return (
    !!fresh?.covered && fresh.focused && (fresh.settled || fresh.shown >= 0.9 * (current?.shown ?? 0))
  )
}

/** A launch stand can already be kilometres from the port's origin. Replaying
 * the same instant (even with a nonzero velocity) needs no replacement while
 * the pilot has a full tile of landing data on every side. Actual displacement
 * also counts for externally supplied paths that hold the simulation clock. */
export function surveyMotion() {
  let time: number | undefined, x = 0, z = 0
  const safe = seating.half * seating.step - 512
  return (middle: Spot, east: number, south: number, velocity: Triple, seconds: number) => {
    const moving = time !== undefined && (
      Math.abs(east - x) > 0.001 || Math.abs(south - z) > 0.001 ||
      (seconds !== time && Math.hypot(...velocity) > 0.1)
    )
    time = seconds
    x = east
    z = south
    return moving || Math.max(Math.abs(east - middle[0]), Math.abs(south - middle[1])) >= safe
  }
}

/** Choose a new survey on its own chart. The landing patch around the ship
 * reaches 4.6 km in each direction. Limit the lead to 3 km, even in a dive.
 * If the ship is still catching up to the last lead, keep that survey. */
export function nextSurvey(
  middle: Spot,
  east: number,
  south: number,
  [x, y, z]: Triple,
  changing: boolean,
  clearance?: number,
  reach = 20_480,
): Spot | undefined {
  const away = (e: number, s: number) => Math.hypot(e - middle[0], s - middle[1])
  // A fast pass can outrun a cold survey before the usual 1.5 km
  // threshold. Give it a head start without projecting past touchdown.
  const speed = Math.hypot(x, z)
  const landing = y < -1 && clearance !== undefined ? (Math.max(0, clearance) + 30) / -y : Infinity
  const seconds = Math.min(8, 3000 / Math.max(1, speed), landing)
  if (!changing && away(east, south) < 1500 && speed * seconds < 2400) return
  // A steep climb out of the local view can leave a survey obsolete
  // before it arrives. A real chart transition must still go through.
  if (!changing && y > 0 && clearance !== undefined && clearance + y * seconds > 18000) return
  const place = (v: number, rate: number) =>
    128 * Math.round(Math.max(-reach, Math.min(reach, v + rate * seconds)) / 128)
  const at: Spot = [place(east, x), place(south, z)]
  // While approaching the current centre the next projected swath can
  // still lie entirely within this landing grid. Avoid starting another
  // 577-row survey just to catch it. A turn back out of the grid and a
  // chart change must still be acted on immediately.
  if (!changing && (east-middle[0])*x+(south-middle[1])*z<0 &&
      away(...at)<speed*seconds && away(east,south)<seating.half*seating.step-512) return
  if (changing || away(...at) >= 1500) return at
}
