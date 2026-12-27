import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector4 } from '@babylonjs/core/Maths/math.vector.js'

// ANGLE can defer compiling native pipelines until the first draw against
// each attachment layout. A ready WebGL program alone does not cover the
// four surface outputs and a single reflected face. A high launch may not
// have *any* landing geometry until several minutes into play.
type Trial = { mesh: Mesh; main: boolean; reflected: boolean }
const trials = new WeakMap<TransformNode, Trial>()

export function prepareLanding(root: TransformNode, material: ShaderMaterial) {
  const scene = root.getScene(), canvas = scene.getEngine().getRenderingCanvas()
  if (canvas?.dataset.launch !== 'preparing' || trials.has(root)) return

  // Draw one zero-area triangle using the actual program and exact contact
  // layout. Identical vertices cannot write a colour, stencil or depth.
  // The trial owns no survey data and never changes the landing mesh.
  const mesh = new Mesh('Landing shader trial', scene)
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.parent = root
  mesh.material = material
  // Give the first terrain draws a chance to drain. Compiling both layouts
  // with the initial landscape can exceed the Metal watchdog on a cold run.
  mesh.setEnabled(false)
  mesh.metadata = { skipRadiance: true }
  material.setVector4('contactBounds', new Vector4(-1, -1, 1, 1))
  material.setFloat('contactShare', 0)
  const zeros = new Float32Array(12)
  for (const name of ['position','normal','climate','pasture','arid','earth','state','burnt','uv']) {
    const width = name === 'uv' ? 2 : name === 'position' || name === 'normal' ? 3 : 4
    const array = zeros.slice(0, width*3)
    if (name === 'normal') array[1] = array[4] = array[7] = 1
    mesh.setVerticesData(name, array, true, width)
  }
  mesh.setIndices(new Uint32Array([0,1,2]))
  const trial = { mesh, main: false, reflected: false }
  trials.set(root, trial)
  mesh.onBeforeDrawObservable.add(() => {
    if (scene.metadata?.portCapture) trial.reflected = true
    else if (scene.getEngine().currentRenderPassId === scene.activeCamera?.renderPassId) trial.main = true
  })
  let frames = 0
  const end = scene.onAfterRenderObservable.add(() => {
    if (++frames === 3) mesh.setEnabled(true)
    if (trial.main) mesh.metadata.skipRadiance = false
    if (canvas.dataset.launch !== 'preparing' || (trial.main && trial.reflected)) mesh.dispose()
  })
  mesh.onDisposeObservable.addOnce(() => {
    end.remove()
    trials.delete(root)
  })
}

// Ask once the shader and its textures are ready. The material is drawn in
// the normal capture list. Do not queue extra cubes while linking, force a
// camera change, or create an observation when reflections are inactive.
export function needsLandingCapture(root: TransformNode | undefined) {
  const trial = root && trials.get(root)
  return !!trial && trial.main && !trial.reflected && trial.mesh.isEnabled() && trial.mesh.isReady(true)
}
