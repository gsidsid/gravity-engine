import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Geometry } from '@babylonjs/core/Meshes/geometry'
import type { Scene } from '@babylonjs/core/scene'
import { obscured, type Horizon } from '../visibility/weather.ts'
import { chartBounds } from '../visibility/charts.ts'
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
    chartBounds.set(mesh, this)
  }

  /** Lowest possible world y, shared by whole-tile and diagonal clipping. */
  get terrainFloor() {
    const { minimumWorld: a, maximumWorld: b } = this.boundingBox
    return this.lowest(Math.max(-a.x, b.x), Math.max(-a.z, b.z), this.boundingBox.getWorldMatrix().m[13])
  }

  private lowest(x: number, z: number, y: number) {
    return this.floor + y - 40 - fall(1) * (x * x + z * z)
  }

  override isInFrustum(planes: Parameters<BoundingInfo['isInFrustum']>[0], strategy?: number) {
    const box = this.boundingBox, m = box.getWorldMatrix().m
    const eye = this.scene.activeCamera?.globalPosition
    // Terrain uses translation only. Keep Babylon's general path for
    // unusual transforms, detached meshes or alternate culling tests.
    if (!eye || m[0] !== 1 || m[5] !== 1 || m[10] !== 1 ||
        m[1] || m[2] || m[4] || m[6] || m[8] || m[9]) return super.isInFrustum(planes, strategy)
    return this.inView(planes, eye, m)
  }

  /** Translation-only ground can use the current parent chart before
   * Babylon updates every child and its eight world-space corners. */
  inView(planes: Parameters<BoundingInfo['isInFrustum']>[0], eye: Vector3, m: ArrayLike<number>, air?: Horizon) {
    const west = this.minimum.x + m[12], east = this.maximum.x + m[12]
    const north = this.minimum.z + m[14], south = this.maximum.z + m[14]
    const low = this.lowest(Math.max(-west, east), Math.max(-north, south), m[13])
    const high = this.maximum.y + m[13]
    if (air && obscured(air, (west+east)/2-eye.x, (low+high)/2-eye.y, (north+south)/2-eye.z,
      (east-west)/2, (high-low)/2, (south-north)/2)) return false
    for (let i = 0; i < planes.length; i++) {
      const { normal: p, d } = planes[i]
      const upper = d + p.x * (p.x > 0 ? east : west) +
        p.y * (p.y > 0 ? high : low) + p.z * (p.z > 0 ? south : north)
      // The shore pass can push a vertex along the ray away from the
      // eye. Reject only if this cannot move it back inside the plane.
      // Retain half a metre for shader and matrix roundoff.
      if (upper < -0.5 && upper <= d + p.x * eye.x + p.y * eye.y + p.z * eye.z) return false
    }
    return true
  }
}
