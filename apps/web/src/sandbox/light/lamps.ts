import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

/** Light from a moving source: a flame, a flare or a burning part.
 * A source of some length, such as an exhaust, runs from `from` to `to`. */
export type Lamp = {
  from: Vector3
  to: Vector3
  /** Linear light of the whole source, in the units of the sun: this much
   * reaches a surface one metre away. */
  color: [number, number, number]
  /** Thickness of the source, and the distance where its light ends, metres. */
  radius: number
  reach: number
}
export const lampLimit = 8

const from = new Float32Array(lampLimit * 4),
  to = new Float32Array(lampLimit * 4),
  color = new Float32Array(lampLimit * 3)
/** Hand the brightest lamps near the eye to the shading stage. */
export function light(effect: Effect, lamps: Iterable<Lamp>, eye: Vector3) {
  const near: { lamp: Lamp; worth: number }[] = []
  for (const lamp of lamps) {
    const power = Math.max(...lamp.color)
    if (!(power > 1e-3) || !(lamp.reach > 0)) continue
    const dx = lamp.from.x - eye.x,
      dy = lamp.from.y - eye.y,
      dz = lamp.from.z - eye.z
    near.push({ lamp, worth: power / (100 + dx * dx + dy * dy + dz * dz) })
  }
  if (near.length > lampLimit) near.sort((a, b) => b.worth - a.worth).length = lampLimit
  near.forEach(({ lamp }, i) => {
    from.set([lamp.from.x, lamp.from.y, lamp.from.z, lamp.reach], i * 4)
    to.set([lamp.to.x, lamp.to.y, lamp.to.z, lamp.radius], i * 4)
    color.set(lamp.color, i * 3)
  })
  effect.setFloat('lamps', near.length)
  if (!near.length) return
  effect.setFloatArray4('lampFrom', from).setFloatArray4('lampTo', to).setFloatArray3('lampColor', color)
}

/** Depth behind a blended particle along the camera axis. Pipeline.soften
 * supplies the half-resolution surface guide, with zero for open sky. */
export const surfaceDepth = /* wgsl */ `
var surfaceGuide: texture_2d<f32>;
fn surfaceDepth(screen: vec2f) -> f32 {
  let last = vec2i(textureDimensions(surfaceGuide)) - 1;
  return abs(textureLoad(surfaceGuide,min(vec2i(screen*.5),last),0).z);
}
`
