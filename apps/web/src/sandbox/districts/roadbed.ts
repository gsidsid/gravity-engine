import type { Scene } from '@babylonjs/core/scene'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { LandData } from '../land/field'
import { routeMapName } from './streets'

// Share the immutable CPU survey with consumers of the matching GPU
// road surface. A replacement world must never inherit the old grade.
const surveys = new WeakMap<BaseTexture, LandData>()
export function registerRoadbed(guide: BaseTexture, data: LandData) {
  surveys.set(guide, data)
  return () => {
    if (surveys.get(guide) === data) surveys.delete(guide)
  }
}
export function roadbed(scene: Scene) {
  for (const texture of scene.textures)
    if (texture.name === routeMapName && surveys.has(texture)) return surveys.get(texture)
  return undefined
}
