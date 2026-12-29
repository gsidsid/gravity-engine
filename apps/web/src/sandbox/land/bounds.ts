import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Geometry } from '@babylonjs/core/Meshes/geometry'
import type { Scene } from '@babylonjs/core/scene'
import { fall } from './curve.ts'

type Footprint = { x: number; z: number; size: number }

// A rock's packed coordinates include its table index, and the shared
// ground grid is local to every tile. Neither can supply world-space bounds
// by scanning CPU positions. Provide the same survey bounds before binding
// positions, as for shared hull pieces, to avoid expanding every vertex.
export function surveyBounds<T extends BoundingInfo>(shape: Geometry | null, bounds: T) {
  if (shape) {
    shape.useBoundingInfoFromGeometry = true
    shape._boundingInfo = bounds
  }
  return bounds
}

/** The shader bends a translated grid towards the planet and lowers at
 * most another 40 m inside the contact patch. A chart-wide worst drop
 * makes a near tile appear kilometres deep. Cull against the actual
 * farthest corner, retaining the original bounds for non-frustum users. */
export class GroundBounds extends BoundingInfo {
  private floor: number
  private scene: Scene

  constructor(mesh: Mesh, n: Footprint, low: number, high: number) {
    super(
      new Vector3(n.x * n.size, low - fall(128_000), n.z * n.size),
      new Vector3((n.x + 1) * n.size, high, (n.z + 1) * n.size),
      // A paused parent may keep its cached world matrix across a height
      // change. Babylon will not automatically transform a new box then.
      mesh.getWorldMatrix(),
    )
    this.scene = mesh.getScene()
    this.floor = low
  }

  /** Lowest possible world y, shared by whole-tile and diagonal clipping. */
  get terrainFloor() {
    const { minimumWorld: a, maximumWorld: b } = this.boundingBox
    const x = Math.max(-a.x, b.x), z = Math.max(-a.z, b.z)
    return this.floor + this.boundingBox.getWorldMatrix().m[13] - 40 - fall(1) * (x * x + z * z)
  }

  override isInFrustum(planes: Parameters<BoundingInfo['isInFrustum']>[0], strategy?: number) {
    const box = this.boundingBox, m = box.getWorldMatrix().m
    const eye = this.scene.activeCamera?.globalPosition
    // Terrain uses translation only. Keep Babylon's general path for
    // unusual transforms, detached meshes or alternate culling tests.
    if (!eye || m[0] !== 1 || m[5] !== 1 || m[10] !== 1 ||
        m[1] || m[2] || m[4] || m[6] || m[8] || m[9]) return super.isInFrustum(planes, strategy)
    const a = box.minimumWorld, b = box.maximumWorld
    const low = this.terrainFloor
    for (let i = 0; i < planes.length; i++) {
      const { normal: p, d } = planes[i]
      const upper = d + p.x * (p.x > 0 ? b.x : a.x) +
        p.y * (p.y > 0 ? b.y : low) + p.z * (p.z > 0 ? b.z : a.z)
      // The shore pass can push a vertex along the ray away from the
      // eye. Reject only if this cannot move it back inside the plane.
      // Retain half a metre for shader and matrix roundoff.
      if (upper < -0.5 && upper <= d + p.x * eye.x + p.y * eye.y + p.z * eye.z) return false
    }
    return true
  }
}
