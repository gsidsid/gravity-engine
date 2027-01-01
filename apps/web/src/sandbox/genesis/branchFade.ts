import { Vector2 } from '@babylonjs/core/Maths/math.vector.js'
import type { Scene } from '@babylonjs/core/scene.js'
import type { DetailTier } from '../renderer/motionDetail.ts'
import { branchLimits } from './branchSurvey.ts'

// Incoming surveys share the outgoing forest's dissolve. Blend coverage at
// a fixed distance, never a moving cutoff that crosses a whole tree in a frame.
const scenes = new WeakMap<Scene, ReturnType<typeof dissolve>>()
export function branchFade(scene: Scene) {
  let current = scenes.get(scene)
  if (!current) scenes.set(scene, current = dissolve(scene))
  return current
}

function dissolve(scene: Scene) {
  const weights = new Vector2()
  let tier: DetailTier | undefined, frame = -1, elapsed = 0
  let cruise = 0, fast = 0, reach: number = branchLimits[0]
  const duration = 600
  return {
    weights,
    advance(next: DetailTier) {
      if (tier !== next) {
        elapsed = tier === undefined ? duration : 0
        tier = next
        cruise = weights.x
        fast = weights.y
        reach = Math.max(reach, branchLimits[next])
      } else if (elapsed === duration || frame === scene.getFrameId()) return reach
      frame = scene.getFrameId()
      elapsed = Math.min(duration, elapsed + Math.max(0, Math.min(100, scene.getEngine().getDeltaTime())))
      const u = elapsed / duration, t = u * u * (3 - 2 * u)
      weights.set(cruise * (1 - t) + (next === 1 ? t : 0), fast * (1 - t) + (next === 2 ? t : 0))
      if (elapsed === duration) reach = branchLimits[next]
      return reach
    },
  }
}
