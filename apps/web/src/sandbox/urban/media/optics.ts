import { curveWGSL, fall } from '../../land/curve.ts'
import { overlay } from '../../renderer/overlay.ts'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'

// Emitters share the same east / ASL / south survey and atmospheric response.
// Bend every luminous sheet with its shaded glass on a curved planet.
const atmosphere = /* wgsl */ `
uniform air: vec4f;
`
const survey = /* wgsl */ `
${atmosphere}
${curveWGSL}
attribute position: vec3f;
attribute axis: vec3f;
attribute uv: vec3f;
attribute spec: vec4f;
uniform worldView: mat4x4f;
uniform world: mat4x4f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
uniform eye: vec3f;

fn visibilityAt(p: vec3f) -> f32 {
  let d = distance(uniforms.eye,p);
  return exp(-uniforms.air.z*d)*(1.-smoothstep(5400.,10700.,d));
}
fn inView(p: vec3f) -> vec4f {
  var w = uniforms.world * vec4f(p,1.);
  w.y -= fall(w.xz);
  return uniforms.view*w;
}
`

export function optics(
  scene: Scene, name: string, vertex: string, fragment: string, maps: string[] = [],
) {
  const material = overlay(name, scene, {
    vertexSource: survey + vertex, fragmentSource: atmosphere + fragment,
  }, {
    attributes: ['position','axis','uv','spec'],
    uniforms: ['worldView','world','view','projection','eye','air','pixel','curvature'],
    samplers: maps,
  })
  return material.setFloat('curvature',fall(1))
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
