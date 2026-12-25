import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'

// The same stationary, screen-space threshold tests every opaque layer.
// Revealing a shield, nozzle and panel at a given pixel together avoids
// seeing through an exterior surface to its internal backing structure.
export const coverageGLSL = String.raw`
uniform float hullReveal;
void testHullCoverage(){
  if(hullReveal>=1.)return;
  vec2 pixel=floor(gl_FragCoord.xy);
  float threshold=fract(52.9829189*fract(dot(pixel,vec2(.06711056,.00583715))));
  if(threshold>=hullReveal)discard;
}`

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
