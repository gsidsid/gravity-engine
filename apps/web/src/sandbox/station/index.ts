import { signal, navigation, type Lens } from '../vessel/navigation'
import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Material } from '@babylonjs/core/Materials/material'
import { DetailMesh } from '../../raysynapse/detailMesh.ts'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { surfaces } from './surfaces'
import { prepareStation } from './arrival'
import { buildHulls, type Hulls } from './hulls'
import { tau } from './geometry'

export const stationRange = 22_000

function install(mesh: DetailMesh, solid: Hulls['dock']) {
  Object.assign(new VertexData(), solid).applyToMesh(mesh)
  mesh.prepareDetail(true)
}

/** Metres, right handed, Y up. The fixed forward collar faces local +Z. */
export function createStation(scene: Scene) {
  const root = new TransformNode('station', scene)
  const rotor = new TransformNode('station.habitat', scene)
  rotor.parent = root
  function caster(parent: TransformNode) {
    const mesh = new DetailMesh(parent.name + '.hull', scene)
    mesh.parent = parent
    mesh.sideOrientation = Material.CounterClockWiseSideOrientation
    mesh.isPickable = false
    mesh.receiveShadows = true
    return mesh
  }
  // Keep the transform and shadow identities across the entire flight.
  // The hulls, signage and lamps belong to a rendezvous, not every launch.
  const dock = caster(root), wheelHull = caster(rotor)
  let order: ReturnType<typeof prepareStation>
  let station: ReturnType<typeof outfit> | undefined
  return {
    root,
    prepare(range: number, relativeSpeed: number) {
      // Allow four seconds of relative travel, including the two-second
      // worker deadline. A saved approach inside the visible range waits
      // for both casters before its first shadow map and reflection.
      if (station || range >= stationRange + Math.max(1000, 4 * relativeSpeed)) return true
      order ??= prepareStation()
      const hulls = order ? order.take() : buildHulls()
      if (!hulls) return range >= stationRange
      install(dock, hulls.dock)
      install(wheelHull, hulls.wheel)
      station = outfit(root, rotor)
      dock.material = wheelHull.material = station.material
      return true
    },
    update(seconds: number) {
      station?.update(seconds)
    },
    dispose() {
      order?.dispose()
      root.dispose()
      station?.dispose()
    },
  }
}

function outfit(root: TransformNode, rotor: TransformNode) {
  const finish = surfaces(root.getScene())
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
  return {
    material: finish.material,
    update(seconds: number) {
      rotor.rotation.z = 0.18 + (seconds * tau) / 52
      finish.update(seconds, 0, signal(seconds))
      houseLights.update(seconds)
      guides.update(seconds)
    },
    dispose() {
      houseLights.dispose()
      guides.dispose()
      finish.dispose()
    },
  }
}
