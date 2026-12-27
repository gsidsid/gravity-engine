import { signal, navigation, type Lens } from '../vessel/navigation'
import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Material } from '@babylonjs/core/Materials/material'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { surfaces } from './surfaces'
import { prepareStation } from './arrival'
import { buildHulls, type Hulls } from './hulls'
import { tau } from './geometry'

export { prepareStation }

function install(mesh: Mesh, { bent, transfer, ...solid }: Hulls['dock']) {
  Object.assign(new VertexData(), solid).applyToMesh(mesh)
  mesh.setVerticesData('bent', bent, false, 3)
  mesh.setVerticesData('transfer', transfer, false, 3)
}

/** Metres, right handed, Y up. The fixed forward collar faces local +Z. */
export function createStation(scene: Scene, order?: ReturnType<typeof prepareStation>) {
  const root = new TransformNode('station', scene)
  const rotor = new TransformNode('station.habitat', scene)
  rotor.parent = root
  const finish = surfaces(scene)
  function caster(parent: TransformNode) {
    const mesh = new Mesh(parent.name + '.hull', scene)
    mesh.parent = parent
    mesh.material = finish.material
    mesh.sideOrientation = Material.CounterClockWiseSideOrientation
    mesh.isPickable = false
    mesh.receiveShadows = true
    return mesh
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
  // Shadow passes retain these exact two meshes from scene construction.
  const dock = caster(root), wheelHull = caster(rotor)
  let ready = false
  function prepare() {
    if (ready) return true
    const hulls = order ? order.take() : buildHulls()
    if (!hulls) return false
    install(dock, hulls.dock)
    install(wheelHull, hulls.wheel)
    ready = true
    return true
  }
  if (!order) prepare()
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
    prepare,
    dispose() {
      order?.dispose()
      root.dispose()
      houseLights.dispose()
      guides.dispose()
      finish.dispose()
    },
  }
}
