import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Observer } from '@babylonjs/core/Misc/observable'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'

const low = new Vector3(), high = new Vector3()
const axis = ['x', 'y', 'z'] as const
type Tier = { after: Observer<TransformNode> | null; idle: boolean }
const tiers = new WeakMap<Mesh, Tier>()

// A clone, a replacement or a mesh with any other transform observer
// remains with Babylon. Only the owner can identify this bounds callback.
export function deferEmptyTier(mesh: Mesh) {
  const tier = tiers.get(mesh)
  if (!tier) return false
  const observers = mesh.onAfterWorldMatrixUpdateObservable.observers
  if (tier.after ? observers.length !== 1 || observers[0] !== tier.after : observers.length) return false
  tier.idle = true
  return true
}

// Pitch and window fittings write affine transforms. For each output
// component, select the two opposite corners that produce the extrema.
// Keep Babylon's product and sum order, including the final translation.
function fit(mesh: Mesh, count: number) {
  const data = mesh._thinInstanceDataStorage.matrixData, source = mesh.rawBoundingInfo
  if (count < 8 || !data || !source) return mesh.thinInstanceRefreshBoundingInfo(false)
  const { minimum: a, maximum: b } = source
  for (let k = 0; k < 3; k++) {
    let min = Infinity, max = -Infinity
    for (let i = k; i < 16 * count; i += 16) {
      if (!k && (data[i + 3] !== 0 || data[i + 7] !== 0 || data[i + 11] !== 0 || data[i + 15] !== 1))
        return mesh.thinInstanceRefreshBoundingInfo(false)
      const x = data[i], y = data[i + 4], z = data[i + 8], t = data[i + 12]
      min = Math.min(min, Math.min(x * a.x, x * b.x) + Math.min(y * a.y, y * b.y) + Math.min(z * a.z, z * b.z) + t)
      max = Math.max(max, Math.max(x * a.x, x * b.x) + Math.max(y * a.y, y * b.y) + Math.max(z * a.z, z * b.z) + t)
    }
    low[axis[k]] = min
    high[axis[k]] = max
  }
  const box = mesh.getBoundingInfo()
  if (!box.minimum.equals(low) || !box.maximum.equals(high)) box.reConstruct(low, high)
  mesh._updateBoundingInfo()
}

/** Owned, variable-length instance arrays. Only a change to the visible
 * prefix can change its local box. Babylon still transforms that box on
 * every world-matrix update, including survey turns and shadow views. */
export function instanceBounds(mesh: Mesh) {
  const tier: Tier = { after: null, idle: false }
  tiers.set(mesh, tier)
  let count = mesh.thinInstanceCount
  return (written: boolean) => {
    // Wait for the first visible update. The yard can clone the source
    // before then to give a shadow-only outline its own static placements.
    if (!tier.after) {
      mesh.doNotSyncBoundingInfo = true
      tier.after = mesh.onAfterWorldMatrixUpdateObservable.add(() => {
        if (mesh.thinInstanceCount) mesh._updateBoundingInfo()
        // Empty detail tiers draw nothing. Update the world box when the
        // tier returns, even if every old matrix is still in its buffer.
        else count = 0
      })
    }
    // A chart can rebase while an empty tier is absent from the main camera.
    // Refresh before any other pass reads the box, even for a byte-identical
    // prefix whose upload is deliberately skipped.
    if (tier.idle && mesh.thinInstanceCount) {
      tier.idle = false
      mesh.computeWorldMatrix()
    }
    if (written || count !== mesh.thinInstanceCount) {
      count = mesh.thinInstanceCount
      if (count) fit(mesh, count)
    }
  }
}
