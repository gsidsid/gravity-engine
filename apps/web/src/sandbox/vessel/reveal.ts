import type { Node } from '@babylonjs/core/node'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

// The pilot lens clears the bow before the exterior enters the frustum.
// Keep all opaque pieces intact, including at the tip of the nose. The
// exhaust, lamps and wash still use the fractional level for intensity.
export const coverage = /* wgsl */ `
uniform hullReveal: f32;
fn testHullCoverage() {
  if (uniforms.hullReveal<=0.) { discard; }
}
`

// Detached parts keep their own temporal owner even while the pilot
// hides the intact hull, and no longer draw from its electrical bus.
export const looseFrames = new WeakMap<Node, number>()
/** Actual flow at the three drive exits in thrusters/layout order. */
export const driveLevels = new WeakMap<Node, readonly number[]>()
/** Separate flaps can overlap their parent foils in body coordinates. */
export const hinges = new WeakMap<Node, number>()

type State = { level: number; materials: Set<ShaderMaterial> }
const state = new WeakMap<TransformNode, State>()
function forRoot(root: TransformNode) {
  let active = state.get(root)
  if (!active) {
    active = { level: 1, materials: new Set() }
    state.set(root, active)
  }
  return active
}
export function registerReveal(root: TransformNode, m: ShaderMaterial) {
  const live = forRoot(root)
  m.setFloat('hullReveal', live.level)
  live.materials.add(m)
  m.onDisposeObservable.addOnce(() => live.materials.delete(m))
}
export function setReveal(root: TransformNode, value: number) {
  const live = forRoot(root)
  const level = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1
  if (level === live.level) return
  live.level = level
  for (const m of live.materials) m.setFloat('hullReveal', level)
}
export function visibility(root: TransformNode) {
  return state.get(root)?.level ?? 1
}
