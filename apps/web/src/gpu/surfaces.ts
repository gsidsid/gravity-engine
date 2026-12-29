import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { Material } from '@babylonjs/core/Materials/material.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'

// Occluders first. Ground and water cover most of the chart, so give
// nearer objects a chance to reject their fragments before shading.
const order = { solid: 0, cutout: 1, ground: 2, water: 3, colour: 4, sky: 5 }
type Surface = Exclude<keyof typeof order, 'colour' | 'sky'>
const writers = new WeakMap<Effect, Surface>()

/** Declare the extra normal, base and metadata outputs before the first
 * readiness check. Babylon reports each variant here, including cached
 * effects and replacements that are still compiling behind a live one. */
export function surfaceMaterial(material: Material, phase: Surface | ((part: SubMesh | null) => Surface)) {
  material.onEffectCreatedObservable.add(({ effect, subMesh }) => {
    writers.set(effect, typeof phase === 'function' ? phase(subMesh) : phase)
  })
}

export function surfaceOrder(part: SubMesh) {
  const material = part.getMaterial(), effect = part.effect
  if (!material || !effect) return order.colour
  if (material.disableDepthWrite) return order.sky
  return order[writers.get(effect) ?? 'colour']
}

type Masks = { all: number[]; colour: number[]; materials: number[] }
const targets = new WeakMap<RenderTargetWrapper, Masks>()

/** Only the primary geometry target has this contract. Other views can
 * draw the same effects into a cube, depth map or display target. */
export function surfaceTarget(engine: WebGPUEngine, target: RenderTargetWrapper) {
  let masks = targets.get(target)
  if (!masks) {
    masks = {
      all: engine.buildTextureLayout([true, true, true, true]),
      colour: engine.buildTextureLayout([true, false, false, false]),
      materials: engine.buildTextureLayout([false, true, true, true]),
    }
    targets.set(target, masks)
  }
  return masks
}

/** Select the pipeline write mask just before an admitted draw. A clear
 * or an intervening pass can change it without changing the effect. */
export function selectSurfaceOutputs(engine: WebGPUEngine, effect: Effect | null) {
  const target = engine._currentRenderTarget
  const masks = target && targets.get(target)
  if (!masks) return
  const layout = effect && writers.has(effect) ? masks.all : masks.colour
  if (engine._mrtAttachments !== layout) engine.bindAttachments(layout)
}
