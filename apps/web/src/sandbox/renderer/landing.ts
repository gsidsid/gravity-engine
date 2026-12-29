import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import { Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { openingTurn, terrainBusy } from './tileWarm.ts'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { drawContactDepth } from './contactDepth.ts'

// ANGLE can defer compiling native pipelines until the first draw against
// each attachment layout. A ready WebGL program alone does not cover the
// four surface outputs and a single reflected face. A high launch may not
// have *any* landing geometry until several minutes into play.
type Trial = { mesh: Mesh; main: boolean; reflected: boolean }
const trials = new WeakMap<TransformNode, Trial>()
const seedHeads = new WeakMap<TransformNode, { mesh?: Mesh; finished: boolean }>()
const rockFaces = new WeakSet<TransformNode>()
const ready = new WeakSet<ShaderMaterial>()

/** Optional contact variants may replace the default only after both
 * target layouts actually drew in this graphics context. */
export function landingReady(material: ShaderMaterial) {
  return ready.has(material)
}

/** The survey being replaced may be the last owner of an already drawn
 * tile or general contact shader, even when the patch uses a local variant.
 * Ask Babylon for the incoming material's own effect before retiring the
 * old one. No submesh is required. The terrain can be out of view during
 * the swap. Babylon matches every define, and releases this reference on
 * material disposal. A cold or pending material keeps its normal checks. */
export function inheritLanding(material: ShaderMaterial, patch: Mesh) {
  material.isReady(patch, false)
}

type LandingRequest = { needed(): boolean; reset(): void }
export function prepareLanding(root: TransformNode, material: ShaderMaterial, alternate?: ShaderMaterial, request?: LandingRequest) {
  const scene = root.getScene(), canvas = scene.getEngine().getRenderingCanvas()
  if (canvas?.dataset.launch !== 'preparing' || trials.has(root)) return
  if (alternate === material) alternate = undefined
  let valid = true
  // A draw with the old effect during a material change must not count
  // towards the requested program. Check both targets and the retained copy.
  const matches = (effect: Effect | null | undefined) => {
    if (!request) return true
    if (!alternate || !effect?.isReady() || !effect.defines) return false
    const active = effect.defines.split('\n')
    return alternate.options.defines.every(line => active.includes(line))
  }
  if (alternate) {
    const extra = alternate
    ready.delete(extra)
    const invalidate = () => {
      if (!valid) return
      valid = false
      ready.delete(extra)
      request?.reset()
    }
    const error = extra.onError
    if (request) extra.onError = (effect, message) => {
      invalidate()
      error?.(effect, message)
    }
    const engine = scene.getEngine()
    const lost = engine.onContextLostObservable.add(invalidate)
    const restored = engine.onContextRestoredObservable.add(invalidate)
    const disposed = extra.onDisposeObservable.addOnce(invalidate)
    root.onDisposeObservable.addOnce(() => {
      invalidate()
      lost.remove()
      restored.remove()
      disposed.remove()
      if (request) extra.onError = error
    })
  }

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
  // Both materials can receive the first live patch's bounds before the
  // second trial. Never overwrite those uniforms when switching stages.
  for (const m of alternate ? [material, alternate] : [material]) {
    m.setVector4('contactBounds', new Vector4(-1, -1, 1, 1))
    m.setFloat('contactShare', 0)
  }
  const zeros = new Float32Array(12)
  for (const name of ['position','normal','climate','pasture','arid','earth','state','burnt','uv']) {
    const width = name === 'uv' ? 2 : name === 'position' || name === 'normal' ? 3 : 4
    const array = zeros.slice(0, width*3)
    if (name === 'normal') array[1] = array[4] = array[7] = 1
    mesh.setVerticesData(name, array, true, width)
  }
  mesh.setIndices(new Uint32Array([0,1,2]))
  let litViewSubmitted = false
  const trial = { mesh, main: false, reflected: false }
  trials.set(root, trial)
  // With colour writes masked, ANGLE Metal needs a third native pipeline.
  // Its first use otherwise occurs on the first new forest survey. Reuse
  // this zero-area triangle and the existing launch fence between the
  // colour and reflected draws. Never prepare a new shader for this.
  const engine = scene.getEngine() as Engine
  const depth = material.options.defines.includes('#define PRIME_CONTACT') &&
    engine.version === 2 && /ANGLE Metal Renderer/i.test(engine.getGlInfo().renderer)
  let pendingDepth = depth
  const prime = depth && scene.onBeforeRenderingGroupObservable.add(info => {
    if (!pendingDepth || !trial.main || trial.reflected || canvas.dataset.launch !== 'preparing' ||
        scene.metadata?.portCapture || scene._viewHistoryIsReadOnly || !mesh.isEnabled() ||
        info.camera !== scene.activeCamera || info.renderingManager !== scene.renderingManager ||
        engine.currentRenderPassId !== scene.activeCamera?.renderPassId) return
    const part = mesh.subMeshes[0], current = mesh.material as ShaderMaterial
    if (!engine.getColorWrite() || !part || part.indexCount !== 3 || !part.effect?.isReady() ||
        !current.options.defines.includes('#define PRIME_CONTACT') || current.disableDepthWrite) {
      pendingDepth = false
      return
    }
    if (!openingTurn(scene)) return
    pendingDepth = false
    drawContactDepth(scene, engine, part, current)
  }, 1)
  mesh.onBeforeDrawObservable.add(() => {
    if (terrainBusy(scene)) return
    if (mesh.material === alternate && !matches(mesh.subMeshes[0]?.effect)) valid = false
    if (scene.metadata?.portCapture) trial.reflected = true
    else if (scene.getEngine().currentRenderPassId === scene.activeCamera?.renderPassId) {
      // An optional warm-up cannot hold the launch if the group callback
      // is unavailable. A second ordinary main draw releases the latch.
      if (trial.main) pendingDepth = false
      trial.main = true
    }
  })
  const end = scene.onAfterRenderObservable.add(() => {
    if (!valid && mesh.material === alternate) {
      mesh.dispose()
      return
    }
    if (canvas.dataset.launch !== 'preparing' || (trial.main && trial.reflected)) {
      // Babylon normally holds this program on the submesh. Disposing
      // its last draw wrapper evicts the warmed program before the pilot
      // descends. Ask for the same non-instanced effect on the material
      // itself once, after an actual draw. Its lifetime is now the chart's.
      const current = mesh.material as ShaderMaterial
      const kept = trial.main && mesh.subMeshes[0]?.effect?.isReady() && current.isReady(mesh, false)
      if (alternate && valid && trial.main && trial.reflected && canvas.dataset.launch === 'preparing') {
        if (current === material && kept && (!request || request.needed())) {
          // The launch fence retires the general program before the next
          // main pass. Keep one zero-area mesh and retry the actual cube.
          trial.main = trial.reflected = false
          pendingDepth = depth
          mesh.metadata.skipRadiance = true
          mesh.material = alternate
          return
        }
        if (current === alternate && kept && matches(current.getEffect())) ready.add(alternate)
      }
      mesh.dispose()
      return
    }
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
    if (trial.main && !pendingDepth) mesh.metadata.skipRadiance = false
  })
  mesh.onDisposeObservable.addOnce(() => {
    // Removing the current observer immediately skips the next launch
    // stage in Babylon's live observer list.
    end.remove(true)
    if (prime) prime.remove()
    trials.delete(root)
  })
}

// Ask once the shader and its textures are ready. The material is drawn in
// the normal capture list. Do not queue extra cubes while linking, force a
// camera change, or create an observation when reflections are inactive.
export function needsLandingCapture(root: TransformNode | undefined) {
  const trial = root && trials.get(root)
  return !!trial && trial.main && !trial.reflected && !trial.mesh.metadata.skipRadiance &&
    trial.mesh.isEnabled() && trial.mesh.isReady(true)
}

// Distant seed heads can make their first real draw only after takeoff.
// Exercise the same instanced pipeline behind the launch panel. The stock
// never participates in a reflection, and may already have drawn naturally.
export function prepareSeedHeads(root: TransformNode, source: Mesh, triangle: (mesh: Mesh) => void) {
  const scene = root.getScene(), engine = scene.getEngine(), canvas = engine.getRenderingCanvas()
  if (canvas?.dataset.launch !== 'preparing' || seedHeads.has(root) || !source.material) return
  const state: { mesh?: Mesh; finished: boolean } = { finished: false }
  seedHeads.set(root, state)
  let drawn = false
  function observe() {
    if (!scene.metadata?.portCapture && engine.currentRenderPassId === scene.activeCamera?.renderPassId) drawn = true
  }
  function finish() {
    if (state.finished) return
    state.finished = true
    real.remove(true)
    disposed.remove(true)
    end.remove(true)
    const mesh = state.mesh
    state.mesh = undefined
    if (mesh && !mesh.isDisposed()) mesh.dispose()
  }
  const real = source.onBeforeDrawObservable.add(observe)
  const disposed = source.onDisposeObservable.addOnce(finish)
  const end = scene.onAfterRenderObservable.add(() => {
    if (drawn || canvas.dataset.launch !== 'preparing' || !source.material) return finish()
    if (state.mesh || !root.isEnabled() || canvas.dataset.scenery !== 'whole' || canvas.dataset.shadows !== 'ready') return
    const landing = trials.get(root)
    if (landing && (!landing.main || (!landing.reflected && scene.metadata?.gravityRadianceTarget === 'vessel'))) return
    const mesh = state.mesh = new Mesh('Seed head shader trial', scene)
    mesh.parent = root
    mesh.material = source.material
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    mesh.metadata = { skipRadiance: true }
    triangle(mesh)
    mesh.onBeforeDrawObservable.add(observe)
    mesh.onDisposeObservable.addOnce(() => {
      state.mesh = undefined
      finish()
    })
  })
}

/** A rock face has its own framebuffer pipeline. Give the last geometry
 * trial an entire launch submission before issuing these raw GL draws. */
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
