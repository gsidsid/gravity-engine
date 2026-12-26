import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'

/** Sensor framing is independent of flight and collision geometry.
 * extentM encloses the hull about its vessel origin. markerM sets the
 * nominal chart radius before the on-screen minimum and maximum.
 * Return zero samples to omit an attachment or a temporary effect.
 */
export type HullScan = Readonly<{
  extentM: number
  markerM: number
  samples: (mesh: AbstractMesh) => number
}>

export const kestrelScan: HullScan = {
  extentM: 15,
  markerM: 12,
  samples: ({ name }) =>
    name.includes('chassis') ? 12_500 : /• (freight|tanker|survey)/.test(name) ? 4_000 : 0,
}
