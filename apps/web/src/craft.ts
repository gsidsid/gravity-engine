import type { Scene } from '@babylonjs/core/scene'
import { fetchPinned, openContainer } from './presentation/library.ts'
import assets from './assets.json'

export async function loadCraft(scene: Scene) {
  const url = new URL('/' + assets.model.file + '?v=' + assets.model.sha256, location.href)
  const container = await openContainer(scene, await fetchPinned(url, assets.model, 1048576))
  const socket = container.transformNodes.find((n) => n.name === 'socket.' + assets.instance.connector)
  if (!socket) {
    container.dispose()
    throw Error('Model missing ' + assets.instance.connector)
  }
  container.addAllToScene()
  for (const m of container.meshes) m.metadata = { stableId: assets.instance.id }
  return { container, root: container.rootNodes[0], socket }
}
