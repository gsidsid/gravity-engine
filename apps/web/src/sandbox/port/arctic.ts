import type { Slices } from '../view/slices'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { mountPort } from './mount'
import { frostFinish, iceSheet } from './arcticIce'
import { planningArctic } from './arcticPlanning'

/** The central complex is local to the common pressure datum. Its outer
 * district generator and physical support remain owned by the world. */
export function createArctic(scene: Scene, parent?: TransformNode, survey?: Slices<void>) {
  return mountPort(scene, 'Frost • polar terminal', frostFinish, 1, planningArctic, iceSheet, parent, survey)
}
