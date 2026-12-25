// A cyclic permutation is a proper rotation. The same permutation applied
// to a quaternion's vector part is its basis conjugation. These are body
// axes. A camera points down -Z in a right-handed Babylon scene.
export type Vec3 = readonly [number, number, number]
export type Quat = readonly [number, number, number, number]
export const toAsset = ([x, y, z]: Vec3): Vec3 => [y, z, x]
export const fromAsset = ([x, y, z]: Vec3): Vec3 => [z, x, y]
export const toAssetRotation = ([x, y, z, w]: Quat): Quat => [y, z, x, w]
export const fromAssetRotation = ([x, y, z, w]: Quat): Quat => [z, x, y, w]
export const delta = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const distance = (a: Vec3, b: Vec3) => Math.hypot(...delta(a, b))
