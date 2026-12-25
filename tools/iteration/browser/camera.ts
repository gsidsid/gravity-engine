import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'

export const sourceRevision = '__METERED_REVISION__'
const radius = 15
export function configure(camera: ArcRotateCamera) {
  camera.radius = radius
}
