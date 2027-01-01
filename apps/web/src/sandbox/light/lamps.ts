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
  /** Fixed overhead street luminaire with an opaque upper housing. */
  shielded?: boolean
  /** Issued six-head motorway span, with a break at the centre post. */
  splitMedian?: boolean
  /** World half-span and beam mount for paired road lights, in metres. */
  opticalPair?: Float32Array
}
export const lampLimit = 8

const from = new Float32Array(lampLimit * 4),
  to = new Float32Array(lampLimit * 4),
  pairs = new Float32Array(lampLimit * 4),
  color = new Float32Array(lampLimit * 3)

// Maintain the eight selected lights and the two closest rejected vehicle
// pairs. Scratch space and sort cost stay bounded even in a full terminal.
const ranked: Lamp[] = [], score = new Float64Array(lampLimit), distance = new Float64Array(lampLimit)
const traffic: Lamp[] = [], gap = new Float64Array(2)

function nominate(lamp: Lamp, d2: number) {
  if (!lamp.opticalPair?.[3] || d2 >= 22 * 22 || d2 >= gap[1]) return
  if (d2 < gap[0]) {
    if (traffic[0]) traffic[1] = traffic[0]
    gap[1] = gap[0]
    gap[0] = d2
    traffic[0] = lamp
  } else {
    gap[1] = d2
    traffic[1] = lamp
  }
}

export function light(effect: Effect, lamps: Iterable<Lamp>, eye: Vector3) {
  let count = 0
  gap.fill(Infinity)
  for (const lamp of lamps) {
    const power = Math.max(lamp.color[0],lamp.color[1],lamp.color[2])
    if (!(power > 1e-3) || !(lamp.reach > 0)) continue
    const dx = lamp.from.x - eye.x, dy = lamp.from.y - eye.y, dz = lamp.from.z - eye.z
    const d2 = dx*dx + dy*dy + dz*dz
    const worth = power / (100 + d2)
    if (count === lampLimit) {
      const last = lampLimit - 1
      if (worth <= score[last]) {
        nominate(lamp, d2)
        continue
      }
      nominate(ranked[last], distance[last])
      count--
    }
    let i = count++
    while (i && score[i-1] < worth) {
      ranked[i] = ranked[i-1]
      score[i] = score[i-1]
      distance[i] = distance[i-1]
      i--
    }
    ranked[i] = lamp
    score[i] = worth
    distance[i] = d2
  }
  effect.setFloat('lamps', count)
  if (!count) return
  // Two nearby headlights can displace more distant overhead hoods.
  // Leave landing lights, flares and exhaust in their original slots.
  let room = 2, next = 0
  for (let i = 0; i < count; i++) if (ranked[i].opticalPair?.[3]) room--
  for (let i = count-1; room > 0 && i >= 0 && next < traffic.length; i--) {
    if (!ranked[i].shielded || gap[next] >= distance[i]) continue
    ranked[i] = traffic[next++]
    room--
  }
  pairs.fill(0)
  let all = 0, rest = 0
  for (let i = 0; i < count; i++) {
    const lamp = ranked[i], j = i * 4
    from[j] = lamp.from.x
    from[j+1] = lamp.from.y
    from[j+2] = lamp.from.z
    from[j+3] = lamp.shielded && lamp.splitMedian ? -lamp.reach : lamp.reach
    to[j] = lamp.to.x
    to[j+1] = lamp.to.y
    to[j+2] = lamp.to.z
    to[j+3] = lamp.shielded ? -lamp.radius : lamp.radius
    // Any lit point lies within reach of this segment. Bound the final
    // ranked f32 endpoints in the same world frame as the shaded surface.
    // A long first source (usually the main flame) can dwarf the other seven.
    const a = from[j]*from[j] + from[j+1]*from[j+1] + from[j+2]*from[j+2]
    const b = to[j]*to[j] + to[j+1]*to[j+1] + to[j+2]*to[j+2]
    const limit = Math.sqrt(Math.max(a, b)) + Math.abs(from[j+3])
    all = Math.max(all, limit)
    if (i) rest = Math.max(rest, limit)
    color.set(lamp.color, i*3)
    if (lamp.opticalPair) pairs.set(lamp.opticalPair, j)
  }
  ranked.length = traffic.length = 0
  // Allow for cancellation at the receiver, including far-off road lights.
  const pad = .125 + all * .000004
  effect.setFloat2('lampBounds', (all + pad) ** 2, (rest + pad) ** 2)
  effect.setFloatArray4('lampPair', pairs)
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
