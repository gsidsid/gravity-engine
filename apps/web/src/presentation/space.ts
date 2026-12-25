import { toAsset, delta, distance, type Vec3 } from './basis.ts'
export * from './basis.ts'

export type Policy = { originM: Vec3 } & (
  | { mode: 'physical' }
  | { mode: 'map'; metersPerUnit: number; minimumMarker?: number }
  | { mode: 'backdrop'; eyeM: Vec3; depthM: number }
)
export type Placement = { position: Vec3; scale: number; rangeM: number }

const multiply = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

// One explicit origin owner. Never accumulate float32 offsets across rebases.
// Maps may enlarge a marker. Distant centers and radii contract together
// about the actual eye so their angular size survives the depth transition.
export function locate(centerM: Vec3, policy: Policy, radiusM = 0): Placement {
  const origin = policy.originM
  let offset = delta(centerM, origin)
  let rangeM = Math.hypot(...offset),
    scale = 1
  if (policy.mode === 'map') {
    if (
      !Number.isFinite(policy.metersPerUnit) ||
      policy.metersPerUnit <= 0 ||
      (policy.minimumMarker ?? 0) < 0
    )
      throw Error('Invalid map scale')
    scale = 1 / policy.metersPerUnit
    offset = multiply(offset, scale)
    if (radiusM > 0) scale = Math.max(scale, (policy.minimumMarker ?? 0) / radiusM)
  } else if (policy.mode === 'backdrop') {
    const ray = delta(centerM, policy.eyeM)
    rangeM = Math.hypot(...ray)
    if (!Number.isFinite(policy.depthM) || policy.depthM <= 0) throw Error('Invalid backdrop depth')
    if (rangeM > policy.depthM) {
      scale = policy.depthM / rangeM
      offset = add(delta(policy.eyeM, origin), multiply(ray, scale))
    }
  }
  if (
    ![...offset, rangeM, radiusM, scale].every(Number.isFinite) ||
    radiusM < 0 ||
    scale <= 0 ||
    !offset.every((v) => Number.isFinite(Math.fround(v)))
  )
    throw Error('Invalid scene position')
  return { position: toAsset(offset), scale, rangeM }
}

// Occlusion is computed before symbolic scaling, in the shared observation frame.
export function hiddenBy(eyeM: Vec3, targetM: Vec3, centerM: Vec3, radiusM: number) {
  const ray = delta(targetM, eyeM)
  const offset = delta(centerM, eyeM)
  const length = Math.hypot(...ray)
  if (!length) return false
  const axis = multiply(ray, 1 / length)
  const t = offset[0] * axis[0] + offset[1] * axis[1] + offset[2] * axis[2]
  return distance(multiply(axis, Math.max(0, Math.min(t, length))), offset) < radiusM
}
