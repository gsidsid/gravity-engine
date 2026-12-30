import { contactAttributes, contactStride } from './contactStreams.ts'
import { cameraDrawsComplete } from '../../gpu/warmup.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector4 } from '@babylonjs/core/Maths/math.vector.js'

// WebGPU needs a native pipeline for the first draw against
// each attachment layout. A translated shader module alone does not cover the
// four surface outputs and a single reflected face. A high launch may not
// have *any* landing geometry until several minutes into play.
type Trial = { mesh: Mesh; main: boolean; reflected: boolean }
const trials = new WeakMap<TransformNode, Trial>()
const seedHeads = new WeakMap<TransformNode, { mesh?: Mesh; finished: boolean }>()
const rockFaces = new WeakSet<TransformNode>()

// The trial's submeshes may be the last owners of this effect. Acquire the
// same variant on the material before retiring them. A custom plant stream
// sets forcedInstanceCount, which selects INSTANCES even without a matrix.
function retire(mesh: Mesh) {
  if (mesh.subMeshes[0]?.effect) mesh.material?.isReady(mesh, mesh.hasThinInstances)
  mesh.dispose()
}

export function prepareLanding(root: TransformNode, material: ShaderMaterial) {
  const scene = root.getScene(), engine = scene.getEngine(), canvas = engine.getRenderingCanvas()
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
  mesh.setVerticesData('position', new Float32Array(9), true, 3)
  const values = new Float32Array(3 * contactStride)
  for (let i = 0; i < 3; i++) values[i * contactStride + 1] = 1
  contactAttributes(mesh, values, 3)
  mesh.setIndices(new Uint32Array([0,1,2]))
  let litViewSubmitted = false
  let primary = -1
  const trial = { mesh, main: false, reflected: false }
  trials.set(root, trial)
  mesh.onBeforeDrawObservable.add(() => {
    if (scene.metadata?.portCapture) trial.reflected = true
    else if (engine.currentRenderPassId === scene.activeCamera?.renderPassId) primary = engine.frameId
  })
  const end = scene.onAfterRenderObservable.add(() => {
    // Only one-shot captures are guaranteed to draw synchronously. Never
    // start the reflected layout until the camera triangle was encoded.
    if (primary === engine.frameId && cameraDrawsComplete(engine)) trial.main = true
    if (trial.main && trial.reflected) return retire(mesh)
    if (canvas.dataset.launch !== 'preparing') return mesh.dispose()
    // The first ready sun map can trigger new pipelines (especially
    // settling snow) on the *next* view. Let that view clear the launch
    // fence before asking Metal for the four-output contact pipeline.
    if (!root.isEnabled() || canvas.dataset.scenery !== 'whole' || canvas.dataset.shadows !== 'ready') {
      litViewSubmitted = false
      return
    }
    if (!litViewSubmitted) {
      litViewSubmitted = true
      return
    }
    if (!mesh.isEnabled(false)) mesh.setEnabled(true)
    if (trial.main) mesh.metadata.skipRadiance = false
  })
  mesh.onDisposeObservable.addOnce(() => {
    // Removing the current observer immediately skips the next launch
    // stage in Babylon's live observer list.
    end.remove(true)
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

// Distant seed heads can make their first real draw only after takeoff.
// Exercise the same instanced pipeline behind the launch panel. The stock
// never participates in a reflection, and may already have drawn naturally.
export type LaunchPlant = { material: ShaderMaterial; triangle: (mesh: Mesh) => void }
export function prepareSeedHeads(root: TransformNode, source: Mesh, triangle: (mesh: Mesh) => void, approach?: LaunchPlant[]) {
  const scene = root.getScene(), engine = scene.getEngine(), canvas = engine.getRenderingCanvas()
  if (canvas?.dataset.launch !== 'preparing' || seedHeads.has(root) || !source.material) return
  const state: { mesh?: Mesh; finished: boolean } = { finished: false }
  seedHeads.set(root, state)
  let primary = -1, natural = -1, stage = 0
  const steps = approach?.length ?? 0
  const main = () => !scene.metadata?.portCapture && engine.currentRenderPassId === scene.activeCamera?.renderPassId
  function finish() {
    if (state.finished) return
    state.finished = true
    real.remove(true)
    disposed.remove(true)
    end.remove(true)
    const mesh = state.mesh
    state.mesh = undefined
    if (mesh && !mesh.isDisposed()) {
      if (primary === engine.frameId && cameraDrawsComplete(engine)) retire(mesh)
      else mesh.dispose()
    }
  }
  const real = source.onBeforeDrawObservable.add(() => { if (main()) natural = engine.frameId })
  const disposed = source.onDisposeObservable.addOnce(finish)
  const end = scene.onAfterRenderObservable.add(() => {
    if (canvas.dataset.launch !== 'preparing' || !source.material) return finish()
    if (primary === engine.frameId && cameraDrawsComplete(engine)) {
      if (stage === steps) return finish()
      const previous = state.mesh
      state.mesh = undefined
      if (previous) retire(previous)
      stage++
      primary = -1
    }
    if (stage === steps && natural === engine.frameId && cameraDrawsComplete(engine)) return finish()
    if (state.mesh || !root.isEnabled() || canvas.dataset.scenery !== 'whole' || canvas.dataset.shadows !== 'ready') return
    const landing = trials.get(root)
    if (landing && (!landing.main || (!landing.reflected && scene.metadata?.gravityRadianceTarget === 'vessel'))) return
    const plant = approach?.[stage]
    const mesh = state.mesh = new Mesh(plant ? plant.material.name + ' shader trial' : 'Seed head shader trial', scene)
    mesh.parent = root
    mesh.material = plant?.material ?? source.material
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.metadata = { skipRadiance: true }
    const build = plant?.triangle ?? triangle
    build(mesh)
    // An async draw callback can precede a suppressed WebGPU draw.
    // Advance only on a complete primary submission, never on a cube.
    mesh.onBeforeDrawObservable.add(() => { if (main()) primary = engine.frameId })
    mesh.onDisposeObservable.addOnce(() => {
      if (state.mesh !== mesh) return
      state.mesh = undefined
      finish()
    })
  })
}

/** A rock face uses its own atlas pipeline. Give the last geometry
 * trial an entire launch submission before checking pipeline readiness. */
export function prepareRockFace(root: TransformNode, bake: () => boolean) {
  const scene = root.getScene(), flags = scene.getEngine().getRenderingCanvas()?.dataset
  if (flags?.launch !== 'preparing' || rockFaces.has(root)) return
  rockFaces.add(root)
  let staged = false
  const finish = () => {
    rockFaces.delete(root)
    disposed.remove(true)
    end.remove(true)
  }
  const disposed = root.onDisposeObservable.addOnce(finish)
  const end = scene.onAfterRenderObservable.add(() => {
    if (flags.launch !== 'preparing') return finish()
    if (!root.isEnabled() || flags.scenery !== 'whole' || flags.shadows !== 'ready') return
    const landing = trials.get(root), seed = seedHeads.get(root)
    if (landing && (!landing.main || (!landing.reflected && scene.metadata?.gravityRadianceTarget === 'vessel'))) return
    if (seed && !seed.finished) return
    if (staged && bake()) return finish()
    staged = true
  })
}

// A launch starts its final fence only after the active observation has
// exercised the relevant layouts. Inactive charts and views without a
// vessel do not need a reflected draw and must never block departure.
export function landingPending(root: TransformNode | undefined) {
  const seed = root && seedHeads.get(root)
  const trial = root && trials.get(root)
  if (root && root.isEnabled() && ((trial && !trial.main) || (seed && !seed.finished) || rockFaces.has(root))) {
    // A disabled trial can still be waiting for the first lit view or
    // the previous geometry stage. Keep the final fence behind it.
    const flags = root.getScene().getEngine().getRenderingCanvas()?.dataset
    if (flags?.launch === 'preparing' && flags.scenery === 'whole' && flags.shadows === 'ready') return true
  }
  if (!trial?.mesh.isEnabled()) return false
  return !trial.main || (!trial.reflected && trial.mesh.getScene().metadata?.gravityRadianceTarget === 'vessel')
}
