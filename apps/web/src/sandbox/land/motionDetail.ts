import { plotBounds } from './shorePlants.ts'
import type { LandData } from './field.ts'

type Course = { x: number; y: number; z: number }

/** The closest layer follows an 8 m planting grid. At cruise an entire
 * ring can pass under the camera between requesting and drawing it. Keep
 * the ring warm when slow or descending, or if any of it can be seen. */
export function passingGround(data: LandData, radius: number) {
  let lastX = NaN, lastZ = NaN, lastY = NaN
  let speed = 0, descending = 0
  return {
    course(velocity?: Course) {
      speed = velocity ? Math.hypot(velocity.x, velocity.z) : 0
      descending = velocity ? Math.max(0, -velocity.y) : 0
    },
    outside(x: number, y: number, z: number, edges?: Float64Array) {
      const step = Math.hypot(x - lastX, z - lastZ), drop = lastY - y
      lastX = x
      lastY = y
      lastZ = z
      if (!edges || !(speed > 120 && step > 2 && step < 176)) return false
      // Give a turn or a descent a head start. The highest point anywhere
      // under the snapped field must clear both the largest close stock
      // (53 m plus gather margin) and the last tree foot (55 m, 4 m snap).
      const a = Math.round(x / 8) * 8, b = Math.round(z / 8) * 8
      const square = plotBounds(data, a - 72, b - 72, 144)
      if (!square) return false
      const descent = Math.max(0, 2 * drop, descending / 10)
      const clearance = y - square.high - descent
      if (!(clearance > 59)) return false
      // Support of a vertical cylinder against the four clip planes. The
      // 2 m rim absorbs motion of geometry relative to its sampled roots.
      // Never shorten the visible radius, including when fully at speed.
      const reserve = 2 + 12 * Math.max(0, (360 - speed) / 240)
      for (let k = 0; k < 12; k += 3) {
        const u = edges[k], v = edges[k + 1], w = edges[k + 2]
        if (v > 0 && v * clearance > u * (a - x) + w * (b - z) + radius * Math.hypot(u, w) + reserve)
          return true
      }
      return false
    },
  }
}
