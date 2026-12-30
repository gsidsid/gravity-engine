import { inFrame } from '../genesis/order.ts'
import { plotBounds } from './shorePlants.ts'
import type { LandData } from './field.ts'

type Course = { x: number; y: number; z: number }
/** 2 for this frame, 1 for a later frame, 0 outside both. */
export type PlotPriority = (i: number, j: number, side: number, over: number, slack: number, reach?: number) => 0 | 1 | 2

/** A moving camera and a course must agree. A camera cut, a world rebase
 * and a pause are all poor evidence about where to spend the next frame. */
export function passingGround(data: LandData, radius: number) {
  let lastX = NaN, lastZ = NaN, lastY = NaN
  let speed = 0, east = 0, south = 0, vertical = 0
  const prior: { edges?: Float64Array } = {}
  const sweep = new Float64Array(4)
  let field: Float64Array | undefined
  let reserve = 0, descent = 0

  // No scheduled tree can contribute while its entire crown lies
  // outside one clip plane at both ends of the forecast. A turn gets
  // the full reserve. This test never removes an existing shape.
  function needed(x: number, y: number, z: number, height: number) {
    if (!field) return true
    const a = x - lastX, b = y + height * 0.5 - lastY, c = z - lastZ
    const pad = 2.5 * height + 24 + 0.12 * Math.sqrt(a * a + b * b + c * c) + reserve
    for (let k = 0; k < 12; k += 3)
      if (a * field[k] + b * field[k + 1] + c * field[k + 2] + sweep[k / 3] < -pad) return false
    return true
  }

  // A plot's roots can lie anywhere over its survey cells. Test the
  // highest supporting corner of that volume against each plane at
  // both ends of the flight. Only used before generating new foliage.
  const priority: PlotPriority = (i, j, side, over, slack, reach) => {
    if (!field) return 2
    const bounds = plotBounds(data, i * side, j * side, side, over)
    if (!bounds) return 2
    const x = (i + .5) * side - lastX, z = (j + .5) * side - lastZ
    const pad = reserve + .035 * Math.sqrt(x * x + z * z)
    let rank: 1 | 2 = 2
    if (reach !== undefined) {
      // Even inside the lens a plot beyond the shader's final fade
      // belongs to the forecast. Test the nearest point on the box.
      const dx = Math.max(0, Math.abs(x) - side / 2 - over)
      const dz = Math.max(0, Math.abs(z) - side / 2 - over)
      const dy = Math.max(0, lastY - bounds.high - slack, bounds.low - slack - lastY)
      if (dx * dx + dy * dy + dz * dz > reach * reach) rank = 1
    }
    for (let k = 0; k < 12; k += 3) {
      const u = field[k], v = field[k + 1], w = field[k + 2]
      const y = v > 0 ? bounds.high + slack : bounds.low - slack
      const edge = u * x + v * (y - lastY) + w * z + (side / 2 + over) * (Math.abs(u) + Math.abs(w))
      if (edge < 0) {
        if (edge + sweep[k / 3] < -pad) return 0
        rank = 1
      }
    }
    return rank
  }

  return {
    priority,
    course(velocity?: Course) {
      east = velocity?.x ?? 0
      south = velocity?.z ?? 0
      vertical = velocity?.y ?? 0
      speed = Math.hypot(east, south)
    },
    move(x: number, y: number, z: number, edges?: Float64Array) {
      const dx = x - lastX, dy = y - lastY, dz = z - lastZ
      const step = Math.hypot(dx, dz)
      const straight = !!edges && !!prior.edges && inFrame(prior, { edges }, 0.035)
      if (edges) (prior.edges ??= new Float64Array(12)).set(edges)
      else prior.edges = undefined
      lastX = x
      lastY = y
      lastZ = z
      field = undefined
      if (!straight || !(speed > 120 && step > 2 && step < 176 &&
        dx * east + dz * south > 0.94 * step * speed)) return
      field = edges
      reserve = 2 + 24 * Math.max(0, (360 - speed) / 240)
      // Keep two steps of descent, even before a dive reaches the camera.
      descent = Math.max(0, -2 * dy, -0.15 * vertical)
      // At least the full lead of the branch worker, plus room for a
      // reply and the six-frame handover under a slower display cadence.
      const lead = Math.max(136, 0.3 * speed, 8 * step) / step
      for (let k = 0; k < 12; k += 3)
        sweep[k / 3] = Math.max(0, -lead * (edges[k] * dx + edges[k + 1] * dy + edges[k + 2] * dz))
      return needed
    },
    /** An undefined radius requests the full contact map and its plants.
     * If the entire map misses, retain only roots inside the stock sphere.
     * A zero radius skips both. Trees have their own selection. */
    stockRadius(stockReach: number) {
      if (!field) return
      const a = Math.round(lastX / 8) * 8, b = Math.round(lastZ / 8) * 8
      const square = plotBounds(data, a - 72, b - 72, 144)
      if (!square) return
      const clearance = lastY - square.high - descent
      if (clearance <= 0) return
      // The receiver fades at max(abs(x),abs(z)) in relief.wgsl.ts.
      // Project its square, including the corners on a diagonal heading.
      for (let k = 0; k < 12; k += 3) {
        const u = field[k], v = field[k + 1], w = field[k + 2]
        const edge = u * (a - lastX) + w * (b - lastZ) + radius * (Math.abs(u) + Math.abs(w))
        if (v <= 0 || v * clearance <= edge + reserve) continue
        if (clearance > stockReach) return 0
        // A high point on the outer edge cannot put a stem at the eye.
        const r = Math.sqrt(stockReach * stockReach - clearance * clearance) + data.seat!.step
        const near = plotBounds(data, lastX - r, lastZ - r, 2 * r)
        return near && lastY - near.high - descent > stockReach ? 0 : r
      }
    },
  }
}
