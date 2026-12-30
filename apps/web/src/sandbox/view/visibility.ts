import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import type { ViewAir } from '../visibility/weather.ts'
import { installVisibility } from '../visibility/index.ts'
import { installIllumination } from '../illumination/index.ts'
import { fixedPlacements } from '../optics/placements'

// The lighting stage owns order and ground batches. Share its conservative
// bounds and restore every shortened draw before a different camera uses it.
export function sceneVisibility(scene: Scene, camera: Camera, air?: ViewAir) {
  const release = fixedPlacements(scene)
  const visibility = installVisibility(scene, camera, { order: false, ground: false, air })
  const illumination = installIllumination(scene, camera)
  return () => {
    illumination.dispose()
    visibility.dispose()
    release()
  }
}
