import { bend, curve } from '../../land/curve'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'

// Add the radiance of the fixtures to the shaded building, with the pilot's
// depth test, then let the shared bloom, exposure and temporal filter see it.
// eye is the camera in the same east / ASL / south chart as the landmarks.
const atmosphere = String.raw`
precision highp float;
uniform mat4 worldView,world,view,projection;
uniform vec3 eye;
uniform vec4 air; // clock, dark adaptation, extinction per metre, beam gain
float visibilityAt(vec3 p){
  float d=distance(eye,p);
  return exp(-air.z*d)*(1.-smoothstep(5400.,10700.,d));
}
`

// Apply the same fall as the shaded city before resolving a luminous
// sheet. On a small globe two kilometres already separate flat and
// curved glass by two metres, enough to detach a strip from its housing.
const survey = String.raw`
vec4 inView(vec3 p) {
  vec4 w=world*vec4(p,1.);
  w.y-=fall(w.xyz);
  return view*w;
}
`

export function optics(
  scene: Scene,
  name: string,
  vertex: string,
  fragment: string,
  maps: string[] = [],
) {
  const mat = new ShaderMaterial(
    name,
    scene,
    {
      vertexSource: atmosphere + '\n#ifndef BEND\n' + bend() + '\n#endif\n' + curve + survey + vertex,
      fragmentSource: fragment,
    },
    {
      attributes: ['position', 'axis', 'uv', 'spec'],
      uniforms: ['worldView', 'world', 'view', 'projection', 'eye', 'air', 'pixel', 'cool', 'warm'],
      samplers: maps,
      needAlphaBlending: true,
    },
  )
  mat.disableDepthWrite = true
  mat.backFaceCulling = false
  mat.alphaMode = Constants.ALPHA_ONEONE
  return mat
}

/** Groups of fixtures share one immutable vertex buffer. */
export class Batch {
  p: number[] = []
  axis: number[] = []
  uv: number[] = []
  spec: number[] = []
  index: number[] = []
  mount(parent: TransformNode, mat: ShaderMaterial, name: string, sweep=0) {
    if (!this.p.length) return
    const mesh = new Mesh(name, parent.getScene())
    mesh.setVerticesData('position', new Float32Array(this.p))
    mesh.setVerticesData('axis', new Float32Array(this.axis), false, 3)
    mesh.setVerticesData('uv', new Float32Array(this.uv), false, 3)
    mesh.setVerticesData('spec', new Float32Array(this.spec), false, 4)
    mesh.setIndices(this.index)
    if(sweep){
      const bounds=mesh.getBoundingInfo()
      const growth=new Vector3(sweep,64,sweep)
      bounds.reConstruct(bounds.minimum.subtract(growth),bounds.maximum.add(growth))
    }
    mesh.isPickable = false
    mesh.material = mat
    mesh.parent = parent
    return mesh
  }
}
