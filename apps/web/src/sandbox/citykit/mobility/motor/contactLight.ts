import { type Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { fall } from '../../../land/curve'
import type { Air } from '../../../light/haze'

// Keep a low conspicuity strip in daylight. Full dipped beams come on
// below the horizon, earlier in driving snow or short-range visibility.
function rise(x: number) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

export function lowBeam(sun: number, air: Air) {
  const sky = rise((sun + .044) / .187)
  const visibility = rise((air.sight_m - 430) / 1720)
  const clear = 1 - .88 * rise((air.precipitation - .05) / .55)
  return 1 - .831 * sky * visibility * clear
}

// Keep full stop-lamp output at every time of day. The running marker
// uses the lower filament and changes continuously as the sun sets.
export function rearLamp(brake: number, beam: number) {
  const pilot = 4 + 8 * beam
  return pilot + (96 - pilot) * brake
}

// Lamp positions in the lighting pass are already in world space. Use
// the same planet curvature as the PortMetal shader and contact field.
export function surfaceLamp(out: Vector3, m: Matrix, x: number, y: number, z: number) {
  Vector3.TransformCoordinatesFromFloatsToRef(x, y, z, m, out)
  out.y -= fall(Math.hypot(out.x, out.z))
}

// The halo pass takes local coordinates and applies the root in Haze.
// Map world-down back through the rigid site frame before that upload.
export function halo(data: Float32Array, i: number, world: Matrix, x: number, y: number, z: number) {
  const m = world.m
  const u = x * m[0] + y * m[4] + z * m[8] + m[12]
  const v = x * m[2] + y * m[6] + z * m[10] + m[14]
  const drop = fall(Math.hypot(u, v))
  data[i] = x - m[1] * drop
  data[i + 1] = y - m[5] * drop
  data[i + 2] = z - m[9] * drop
}
