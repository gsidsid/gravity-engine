import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { WorldKey } from '../simulation/worlds'
import type { Block } from './skyline'

/** Milliseconds until its thread may end. Keeping the shapes takes a while. */
const linger = 5000

/** A simple version of a port, which stands until the real one does. It is
 * made on another thread and appears below `root` when it is there. */
export function distantPort(scene: Scene, world: WorldKey) {
  const root = new TransformNode('Port • skyline', scene)
  const paint = new StandardMaterial('Port • skyline', scene)
  paint.specularColor.setAll(0.04)
  const worker = new Worker(new URL('./skyline.worker.ts', import.meta.url), { type: 'module' })
  let gone = false,
    stands = false
  worker.onmessage = ({ data }: MessageEvent<Block[]>) => {
    if (gone) return
    data.forEach(({ position, normal, color, index, matrix }, i) => {
      const mesh = new Mesh('Port • skyline ' + i, scene)
      mesh.parent = root
      mesh.material = paint
      mesh.isPickable = false
      mesh.metadata = { skipRadiance: true }
      mesh.setVerticesData('position', position)
      mesh.setVerticesData('normal', normal)
      mesh.setVerticesData('color', color)
      mesh.setIndices(index)
      mesh.thinInstanceSetBuffer('matrix', matrix, 16, true)
    })
    stands = true
    setTimeout(() => worker.terminate(), linger)
  }
  // The port comes anyway, only later.
  worker.onerror = () => worker.terminate()
  worker.postMessage(world)
  return {
    root,
    /** Whether it is there. */
    get stands() {
      return stands
    },
    dispose() {
      if (gone) return
      gone = true
      setTimeout(() => worker.terminate(), linger)
      root.dispose(false, true)
    },
  }
}
