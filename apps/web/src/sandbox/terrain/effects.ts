import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { overlay } from '../renderer/overlay'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Lamp } from './site'
import { tau } from '../vessel/geometry'

const halo = /* wgsl */ `
varying point: vec2f;
varying light: vec4f;
`
const approach = {
  vertexSource: /* wgsl */ `
${halo}
attribute position: vec3f;
attribute uv: vec2f;
attribute uv2: vec2f;
uniform worldView: mat4x4f;
uniform projection: mat4x4f;
uniform phase: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let kind = input.uv2.x;
  let phase = uniforms.phase;
  let p = uniforms.worldView*vec4f(input.position,1.);
  let radius = select(select(3.28,4.82,kind < 1.5),1.94,kind < .5)*smoothstep(11.,30.,-p.z);
  var tint = vec3f(1.,.645,.144);
  var alpha = 1.;
  if (kind > 1.5) {
    tint = vec3f(.36,1.,.938);
    alpha = .24+.76*pow(max(0.,cos(phase*6.+input.uv2.y*17.)),6.);
  } else if (kind > .5) {
    tint = vec3f(1.,.13,.037);
    alpha = .25+.75*pow(max(0.,cos(phase*5.)),10.);
  }
  vertexOutputs.light = vec4f(tint,alpha);
  vertexOutputs.point = input.uv;
  vertexOutputs.position = uniforms.projection*(p+vec4f(input.uv*radius,0.,0.));
}
`,
  fragmentSource: /* wgsl */ `
${halo}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let r = dot(input.point,input.point);
  if (r > 1.) { discard; }
  let halo = .32*exp(-r*5.)+.79*exp(-r*38.);
  fragmentOutputs.color = vec4f(input.light.rgb+.97*exp(-r*110.),min(1.,halo*input.light.a));
}
`,
}

export function effects(scene: Scene, root: TransformNode, lamps: Lamp[]) {
  const material = overlay('Range • approach lights', scene, approach, {
    attributes: ['position', 'uv', 'uv2'],
    uniforms: ['worldView', 'projection', 'phase'],
  }, Constants.ALPHA_COMBINE)
  const pos: number[] = [],
    uv: number[] = [],
    uv2: number[] = [],
    idx: number[] = []
  for (const [at, kind, id] of lamps) {
    const i = pos.length / 3
    for (let j = 0; j < 4; j++) {
      pos.push(...at)
      uv2.push(kind, id)
    }
    uv.push(-1, -1, 1, -1, 1, 1, -1, 1)
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const mesh = new Mesh('Range • approach cues', scene)
  mesh.setVerticesData('position', new Float32Array(pos))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('uv2', new Float32Array(uv2))
  mesh.setIndices(idx)
  mesh.parent = root
  mesh.isPickable = false
  mesh.material = material
  return {
    material,
    update(t: number, height: number) {
      mesh.setEnabled(idx.length > 0 && height < 1700)
      material.setFloat('phase', t % tau)
    },
  }
}
