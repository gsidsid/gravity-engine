import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Shell, tau } from '../vessel/geometry'
import { uploadShell } from '../vessel/upload'
import { article } from './body'
import { finish } from './finish'
import { flow } from './flow'

function normalized(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
}

/** A presentation-only, right-handed, metre-scale descent article. +X is
 * the heat shield. State is supplied by the enclosing simulation on every
 * frame, so seeking or replaying a run restores all effects immediately.
 */
export function createCapsule(scene: Scene) {
  const root = new TransformNode('Return article', scene)
  const coating = finish(scene)
  const shape = new Shell()
  article(shape)
  uploadShell(shape, 'Return article • capsule', root, scene, coating.material)
  const plasma = flow(scene, root)
  function update(t: number, heat: number, skinK: number, shield: number, failed: boolean) {
    const power = normalized(heat)
    coating.update(
      power,
      Number.isFinite(skinK) ? Math.max(0, Math.min(10000, skinK)) : 0,
      normalized(shield),
      failed,
    )
    plasma.update(Number.isFinite(t) ? t % tau : 0, power, failed)
  }
  update(0, 0, 290, 1, false)
  return {
    root,
    update,
    dispose() {
      root.dispose()
      plasma.dispose()
      coating.dispose()
    },
  }
}
