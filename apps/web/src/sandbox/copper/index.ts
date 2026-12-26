import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { mountPort } from '../port/mount'
import { copperFinish, copperSheet } from './paving'
import { planningTerminal } from './planning'

export function createCopper(scene: Scene, parent?: TransformNode) {
  return mountPort(
    scene,
    'Copper • solar works',
    copperFinish,
    2,
    planningTerminal,
    copperSheet,
    parent,
  )
}
