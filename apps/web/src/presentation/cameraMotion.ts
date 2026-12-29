import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'

/** A pointer delta has one destination, even across a long submission.
 * Decay the distance left to travel, not the velocity times the next
 * frame's duration. The two agree at a steady refresh rate. */
export function cameraMotion(camera: ArcRotateCamera) {
  const { movement, inertia } = camera
  const rotation = movement.rotationAccumulatedPixels
  // Keep camera.inertia for Babylon's wheel limit. Consume the glide here
  // once, then let Babylon apply its usual handedness and lens bounds.
  movement.rotationInertia = movement.zoomInertia = 0
  movement.speed = 1 / (1 - inertia)
  let x = 0, y = 0, zoom = 0
  function reset() {
    x = y = zoom = 0
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0
  }
  function step(reduced: boolean) {
    if (reduced) {
      x = y = zoom = 0
      return
    }
    if (!(x || y || zoom || rotation.x || rotation.y || movement.zoomAccumulatedPixels)) return
    // Discard the blocked part before adding a reversal. Radius decreases
    // on a positive wheel delta, while elevation follows the drag sign.
    const { radius, lowerRadiusLimit, upperRadiusLimit, beta, lowerBetaLimit, upperBetaLimit } = camera
    if (lowerRadiusLimit != null && radius <= lowerRadiusLimit && zoom > 0 ||
        upperRadiusLimit != null && radius >= upperRadiusLimit && zoom < 0) zoom = 0
    const rise = camera.invertRotation ? -y : y
    if (lowerBetaLimit != null && beta <= lowerBetaLimit && rise < 0 ||
        upperBetaLimit != null && beta >= upperBetaLimit && rise > 0) y = 0
    x += rotation.x
    y += rotation.y
    zoom += movement.zoomAccumulatedPixels
    const decay = movement.getFrameIndependentDecay(inertia)
    const left = Math.max(Math.abs(x), Math.abs(y), Math.abs(zoom)) < 1e-7 ? 0 : decay
    rotation.x = x * (1 - left)
    rotation.y = y * (1 - left)
    movement.zoomAccumulatedPixels = zoom * (1 - left)
    x *= left
    y *= left
    zoom *= left
  }
  return { step, reset }
}
