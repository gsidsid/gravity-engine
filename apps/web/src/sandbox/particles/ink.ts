import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { response } from '../light/glsl'

// Light and smoke over the shaded frame. That frame holds light to the power
// 1/2.2, so plain adding would make a flame far too bright in front of a
// bright sky. `ink` adds what the light adds to a dim background, so it starts
// from nothing without an edge. `body` is for matter that hides what is behind.

export const inkGLSL =
  response +
  String.raw`
// light: scene light the body sends to the eye. cover: share of the
// background it hides.
vec4 ink(vec3 light,float cover){
  vec3 dim=vec3(.045*(1.-cover)+1e-5);
  return vec4(pack(dim+light)-pack(dim),cover);
}
// color: light from the matter where it is solid.
vec4 body(vec3 color,float cover){return vec4(pack(color)*cover,cover);}
`
export function blend(m: ShaderMaterial) {
  m.alphaMode = Constants.ALPHA_PREMULTIPLIED
  m.disableDepthWrite = true
  m.backFaceCulling = false
}
