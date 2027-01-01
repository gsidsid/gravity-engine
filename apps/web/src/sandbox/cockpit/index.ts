import type { Tick } from '../simulation/schema'
import type { Scene } from '@babylonjs/core/scene'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Bed } from './fabrication'
import { pressureFrame } from './frame'
import { consoleDeck } from './deck'
import { coatings } from './materials'
import { keyplate } from './keyplate'

// Right-handed eye coordinates. The pilot looks along -Z with a 1.08 radian
// vertical field of view. The host controls visibility and owns the camera.
// Pauses between pieces, so that it can be built during a flight.
export function* createCockpit(scene: Scene, camera: Camera) {
  const root = new TransformNode('Flight deck', scene)
  root.parent = camera
  root.setEnabled(false)
  const materials = coatings(scene, camera, root)
  yield
  // Build once. The render callback retains only uploaded meshes and
  // material handles, leaving the triangulation buffers free for collection.
  const bed = new Bed()
  pressureFrame(bed)
  yield
  consoleDeck(bed)
  yield
  // The casting and its lit faces are the trailing triangles of two
  // existing draws. Resizing between phone and desktop changes counts
  // only. Neither the frame nor its baked lighting needs a rebuild.
  const base = bed.g.idx.length
  keyplate(bed)
  const complete = bed.g.idx.length
  const meshes = yield* bed.upload(scene, root, materials)
  let disposed = false

  // Keep a constant 16:9 virtual eyepoint and the visible footprints
  // of all three displays stable as a desktop window is resized.
  function resize() {
    const aspect = scene.getEngine().getAspectRatio(camera)
    if (Number.isFinite(aspect) && aspect > 0) root.scaling.x = aspect / (16 / 9)
  }
  resize()

  function update(power: number, sun: Vector3, reveal = 1, entry = 0, solar = new Vector3(1,1,1), sample?: Tick, shelter = 0, panel = 0, plate = true) {
    if (disposed) return
    resize()
    meshes[0].subMeshes[0].indexCount = plate ? complete : base
    const coverage = Number.isFinite(reveal) ? Math.min(1, Math.max(0, reveal)) : 1
    for (const mesh of meshes) mesh.isVisible = coverage > 0
    if (coverage > 0)
      materials.update(
        Number.isFinite(power) ? Math.min(1, Math.max(0, power)) : 0,
        sun,
        root.scaling,
        coverage,
        entry, solar, sample, shelter, panel,
      )
  }
  return {
    root,
    update,
    dispose() {
      if (disposed) return
      disposed = true
      root.dispose()
      meshes.length = 0
      materials.dispose()
    },
  }
}

export { createManeuverScreen, centerFace } from './screen'

export { pilotRegions, type PilotControls } from './regions'

export { createShipComputers } from './computers'
