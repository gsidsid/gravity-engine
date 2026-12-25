import { signal, navigation, type Lens } from '../vessel/navigation'
import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { batches, surfaces, type Parts } from './surfaces'
import { habitat } from './habitat'
import { dockyard } from './dockyard'
import { tau } from './geometry'

/** Metres, right handed, Y up. The fixed forward collar faces local +Z. */
export function createStation(scene: Scene) {
  const root = new TransformNode('station', scene)
  const rotor = new TransformNode('station.habitat', scene)
  rotor.parent = root
  const finish = surfaces(scene)
  function assemble(parent: TransformNode, author: (p: Parts) => void) {
    const parts = batches()
    author(parts)
    // One draw for the rotating ring and one for the static dock. Material
    // identity travels with vertices, including windows and beacon glass.
    parts.hull.build(parent.name + '.hull', parent, finish.material)
  }
  const hub: Lens[] = [],
    wheel: Lens[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6 + 1 / 48) * tau
    wheel.push([[100.18 * Math.cos(a), 100.18 * Math.sin(a), 0], 0xff4825, 6.85, true])
  }
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4
    hub.push(
      [[9.18 * Math.cos(a), 9.18 * Math.sin(a), 40.32], 0xff5418, 2.52, true],
      [[8.65 * Math.cos(a), 8.65 * Math.sin(a), 40.24], 0xb6e4ff, 2.12],
    )
  }
  for (const side of [-1, 1]) hub.push([[side * 83.3, 0, -27], 0xff4519, 5.34, true])
  const houseLights = navigation(rotor, wheel)
  const guides = navigation(root, hub)
  assemble(root, dockyard)
  assemble(rotor, habitat)
  function update(seconds: number) {
    rotor.rotation.z = 0.18 + (seconds * tau) / 52
    finish.update(seconds, 0, signal(seconds))
    houseLights.update(seconds)
    guides.update(seconds)
  }
  update(0)
  return {
    root,
    update,
    dispose() {
      root.dispose()
      houseLights.dispose()
      guides.dispose()
      finish.dispose()
    },
  }
}
