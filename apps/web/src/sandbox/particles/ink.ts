import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { response } from '../light/glsl'

// Light and smoke over the shaded frame. That frame holds light to the power
// 1/2.2, so plain adding would make a flame far too bright in front of a
// bright sky. `ink` finds the share of the background to keep that gives the
// right sum for dark and for ordinary backgrounds, and is close in between.

export const inkGLSL =
  response +
  String.raw`
// light: scene light the body sends to the eye. cover: share of the
// background it hides.
vec4 ink(vec3 light,float cover){
  vec3 seen=pack(light);
  float l=luminance(light),d=.55;
  float keep=(pow(d*(1.-cover)+l,1./2.2)-pow(l,1./2.2))/pow(d,1./2.2);
  return vec4(seen,1.-clamp(keep,0.,1.));
}
`
export function blend(m: ShaderMaterial) {
  m.alphaMode = Constants.ALPHA_PREMULTIPLIED
  m.disableDepthWrite = true
  m.backFaceCulling = false
}
