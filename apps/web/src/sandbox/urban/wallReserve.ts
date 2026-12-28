import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StreetModel } from '../view/streetModels'

export const wallRange = (height: number) => Math.min(954, 396 + 2.4 * height)
const guard = 820, beyond = 4096

/** The first 640 m of flight, plus the tracking camera and a pan in
 * any direction. Reserve the whole horizontal disc, at every altitude.
 * This only schedules uploads. A request outside it still wins at once. */
export class WallReserve {
  private readonly gap = new Float64Array(76).fill(beyond)
  private readonly x: number
  private readonly z: number
  constructor(x: number, z: number) {
    this.x = x
    this.z = z
  }

  /** The 1,640 m ward test runs before the individual lot test in
   * capital.ts. Beyond this ring all families can stay in reserve. */
  ward(x: number, z: number) {
    const gap = Math.hypot(x - this.x, z - this.z) - 1640
    if (gap < beyond) return gap
  }

  record(ward: number, family: number, rows: Float32Array, p: number, u: number, v: number, h: number) {
    if (family >= this.gap.length || this.gap[family] <= guard) return
    // Match the same Float32 yaw and origin used to select the wall.
    // The divided distance is a lower bound on how far the observer
    // must move before the horizontal distance could qualify.
    const x = this.x - rows[p], z = this.z - rows[p+2], c = rows[p+3], s = rows[p+4]
    const dx = Math.max(0, Math.abs(c*x - s*z) - u), dz = Math.max(0, Math.abs(s*x + c*z) - v)
    const lot = (Math.hypot(dx, dz) - wallRange(h)) / Math.hypot(c, s)
    this.gap[family] = Math.min(this.gap[family], Math.max(ward, lot))
  }

  later(model: StreetModel) {
    const { family, variant, level } = model
    // Keep the first complete wall to exercise its material under the
    // launch cover. All other details and landmark designs load normally.
    if (level !== 1 || variant !== 0 || family <= 16 || family >= 76 ||
        (family >= 46 && family < 52)) return
    const distance = this.gap[family]
    if (distance > guard) return distance
  }

  /** As the eye moves, promote the nearest possible new demand first. */
  ahead(eye: { x: number, z: number }) {
    return Math.hypot(eye.x - this.x, eye.z - this.z) + guard * .75
  }
}

export function launchWalls(root: TransformNode) {
  const scene = root.getScene(), camera = scene.activeCamera
  if (scene.getEngine().getRenderingCanvas()?.dataset.launch !== 'preparing' ||
      !camera || camera.cameraRigMode || scene.activeCameras?.length) return
  // The ship is fixed at the world origin. Only accept a translated or
  // yawed settlement under the active terrain. Use the true inverse yaw,
  // including the rounding of Babylon's Float32 matrix.
  const m = root.computeWorldMatrix(true).m
  const d = m[0]*m[10] - m[8]*m[2]
  if (m[1] || m[4] || m[6] || m[9] || m[5] !== 1 || m[0] !== m[10] || m[8] !== -m[2] ||
      !(Math.abs(d - 1) < .00001)) return
  const x = (m[8]*m[14] - m[10]*m[12]) / d, z = (m[2]*m[12] - m[0]*m[14]) / d
  if (Number.isFinite(x + z)) return new WallReserve(x, z)
}
