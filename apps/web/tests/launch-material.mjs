import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'

// Keep the rehearsal program small while exercising Babylon's actual
// attribute layouts, defines, alpha state and effect sharing.
export function launchMaterial(name, scene, { heads = false, ...options } = {}) {
  return new ShaderMaterial(name, scene, {
    vertexSource: heads ? `
      attribute origin: vec4f;
      attribute detail: vec4f;
      attribute plot: vec4f;
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs {
        vertexOutputs.position = vec4f(input.origin.xyz+input.detail.xyz+input.plot.xyz,1.);
      }` : `
      attribute position: vec3f;
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs { vertexOutputs.position = vec4f(input.position,1.); }`,
    fragmentSource: `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs { fragmentOutputs.color = vec4f(1.); }`,
  }, {
    attributes: heads ? ['origin','detail','plot'] : ['position'],
    uniforms: [], shaderLanguage: ShaderLanguage.WGSL, ...options,
  })
}
