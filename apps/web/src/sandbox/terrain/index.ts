import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { range } from './range'
import { pad } from './pad'
import { site } from './site'
import { effects } from './effects'

/** Scene-local landing landmark. The caller rebases this root to the pad.
 * East, up, south in metres. The simulation owns contact and altitude, and
 * finds the same hills when its input names the pad.
 *
 * update(seconds, height, throttle, craft) centres the dust under the craft.
 * `craft` is a position in the scene. Leave it out if the craft stays at the
 * scene origin. The root may be moved and turned freely.
 */
export function createTerrain(scene: Scene) {
  const root = new TransformNode('Caldera • vertical flight test V3', scene)
  const structures = site(scene, root)
  const ground = range(scene, root, structures.flux)
  const deck = pad(scene, root, structures.flux)
  const cues = effects(scene, root, structures.signals)
  cues.update(0, 0, 0)
  return {
    root,
    update(...args: Parameters<typeof cues.update>) {
      structures.flux.time = args[0] % (2000 * Math.PI)
      cues.update(...args)
    },
    dispose() {
      root.dispose()
      ground.dispose(false, true)
      deck.dispose(false, true)
      structures.dispose()
      cues.material.dispose()
    },
  }
}
