import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Constants } from '@babylonjs/core/Engines/constants'
import { frameEdges } from './order'

/** Babylon composes its cached view and projection. Use the current pose and
 * lens even on a turn or zoom before scene.render. Other projections keep
 * the conservative list. */
export function cameraEdges(camera: Camera | null, out: Float64Array<ArrayBuffer>) {
  if (camera?.mode !== Constants.PERSPECTIVE_CAMERA) return undefined
  camera.getViewMatrix()
  camera.getProjectionMatrix()
  return frameEdges(camera.getTransformationMatrix().m, out)
}
