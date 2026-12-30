import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { portCoverage } from '../../light/shelter.wgsl.ts'

export const clipDetail = portCoverage + /* wgsl */ `
uniform streetCut: vec2f;
fn clipStreet() {
  let cut = uniforms.streetCut;
  if (cut.x+cut.y==0.) { return; }
  let at = portThreshold(fragmentInputs.position.xy);
  if (at<cut.x || at>=1.-cut.y) { discard; }
}
`

/** One material per street family. Use the per-mesh bind, including
 * adjacent clones using the same material, for the two coverage limits. */
export function streetMaterial(material: ShaderMaterial) {
  material.onBindObservable.add(mesh => {
    const mask = mesh?.metadata?.street
    material.getEffect()?.setFloat2('streetCut', mask?.low ?? 0, mask?.cut ?? 0)
  })
}

/** A stock mesh can finish while its replacement is in full view. Keep
 * drawing the previous form until the shader is ready, then take at
 * least eight presented frames to exchange the two. */
export function arrival(mesh: Mesh) {
  const state = mesh.metadata.street ??= { low: 0, cut: 0, share: 0 }
  if (state.share < 1 && mesh.isReady(true)) state.share = Math.min(1, state.share + 1/8)
  return state.share as number
}

export function drawStreet(mesh: Mesh, low: number, high: number) {
  const state = mesh.metadata.street
  state.low = low
  state.cut = 1 - high
  mesh.setEnabled(high > low)
}
