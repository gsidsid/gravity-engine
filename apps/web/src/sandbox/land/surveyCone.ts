import { detail, quads } from './tile.ts'

type Point = { x: number; y: number; z: number }
type Cell = { x: number; z: number; low: number; high: number; size: number; error?: number }

/** Enclose the entire viewport, including portrait and rolled views.
 * Keep a margin for turning into a new district before the children arrive. */
export function surveyCone(fov: number, aspect: number) {
  if (!(fov > 0 && fov < Math.PI && aspect > 0 && Number.isFinite(aspect))) return -1
  const half = Math.atan(Math.tan(fov * .5) * Math.hypot(1, aspect))
  return Math.cos(Math.min(Math.PI / 2, half + .27))
}

/** Split radius in tile widths. A smaller radius changes what the workers
 * build. It never hides a tile, moves a seam or alters the landing surface.
 * The current shape error is an estimate of the need for more samples, not
 * a bound on fine terrain that has not been generated yet. */
export function splitReach(tile: Cell, eye: Point, gaze: Point, cone: number, grain: number) {
  if (!(grain > 0 && cone >= 0 && tile.size > 0)) return detail
  const w = tile.size
  const x = (tile.x + .5) * w - eye.x, z = (tile.z + .5) * w - eye.z
  // The camera's entire column, even during a vertical cut.
  if (Math.max(Math.abs(x), Math.abs(z)) <= .5 * w) return detail
  const y = (tile.low + tile.high) * .5 - eye.y
  const toward = x * gaze.x + y * gaze.y + z * gaze.z
  // Distance to the side of the view cone, dilated by the whole survey
  // radius. Leave the nearest ring detailed even directly behind the eye.
  const side = Math.sqrt(Math.max(0, x*x + y*y + z*z - toward*toward))
  const edge = side * cone - toward * Math.sqrt(1 - cone*cone)
  const radius = Math.hypot(Math.SQRT1_2 * w, .5 * (tile.high - tile.low))
  const margin = Math.min(1, Math.max(0, (edge - radius) / w))
  const visible = tile.error === undefined ? detail : Math.min(detail, Math.max(
    1, 1 / (quads * 9 * grain), tile.error / (1.1 * grain * w)))
  return visible + (.86 - visible) * margin
}
