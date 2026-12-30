import type { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { RADIUS } from '../simulation/body.ts'
import type { SunPlane } from './sunmap.ts'
import type { Web } from './web.ts'

export const rayFloats = 48
export type RayFields = {
  toSite: Matrix
  roots: readonly [number, number, number, number]
  terminalBounds: ArrayLike<number>
  streetRise: number
  chartBend: number
  plan: readonly [number, number, number, number]
  portShare: number
  sun?: SunPlane
}

/** The physical map and the moving solids can have separate origins.
 * In flight use the transform of the packed solids, not the weather map. */
export function sceneRays(
  web: Pick<Web, 'hasStatic' | 'root' | 'moving' | 'usable' | 'streetRise' | 'terminalBounds'>,
  toSite: Matrix, plan: RayFields['plan'], portShare: number, sun?: SunPlane,
): RayFields {
  return {
    toSite, plan, portShare, sun,
    roots: [web.hasStatic ? web.root : -1, 0, web.moving, Number(web.usable)],
    terminalBounds: web.terminalBounds,
    streetRise: web.streetRise,
    chartBend: .5 / RADIUS,
  }
}

/** Float offsets in the view's uniform buffer, matching rayFields in
 * rays.wgsl.ts. Clear disabled ranges so a reused slot cannot retain them. */
export function writeRayFields(data: Float32Array, offset: number, fields: RayFields) {
  const end = offset + rayFloats
  if (!Number.isInteger(offset) || offset < 0 || offset % 4 || end > data.length)
    throw RangeError('Ray uniforms require 48 floats at a 16-byte boundary')
  const { toSite, roots, terminalBounds: b, streetRise, chartBend, plan, portShare, sun } = fields
  data.set(toSite.m, offset)
  data.set(roots, offset + 16)
  data.fill(0, offset + 20, end)
  if (streetRise) {
    data[offset + 20] = b[0]
    data[offset + 21] = b[1]
    data[offset + 22] = b[2]
    data[offset + 23] = streetRise
    data[offset + 24] = b[3]
    data[offset + 25] = b[4]
    data[offset + 26] = b[5]
  }
  data[offset + 27] = chartBend
  data.set(plan, offset + 28)
  data[offset + 35] = portShare
  if (sun) {
    data.set(sun.across, offset + 32)
    data.set(sun.up, offset + 36)
    data[offset + 39] = 1
    data.set(sun.toward, offset + 40)
    data.set(sun.box, offset + 44)
  }
  return end
}
