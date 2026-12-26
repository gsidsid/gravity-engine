import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { tau } from '../vessel/geometry'
import { pipelineOf } from '../light/pipeline'

// No particle history is carried across a seek. Per-fragment ballistic
// paths are parameterized by source position, phase and incoming flow.
const vertexSource = `
  precision highp float;
  attribute vec3 position,normal;
  attribute vec2 uv,uv2;
  uniform float t;
  uniform vec3 incoming;
  uniform mat4 worldView,projection;
  varying vec4 detail;
  varying vec2 q;
  void main(){
    float id=uv2.x;
    float age=fract(11.37*id+t*(3.+floor(8.*id))/6.2831853);
    float spin=t*(11.+floor(13.*id))+24.*id;
    vec3 drift=normal*(3.+12.*fract(id*31.));
    vec3 v=drift-incoming*(18.+22.*id);
    vec3 p=position+age*(drift*(1.2-age*.35)-incoming*((18.+22.*id)*age));
    vec3 center=(worldView*vec4(p,1.)).xyz;
    float scale=length(worldView[0].xyz);
    float size=scale*(.042+.203*id)*(1.-.43*age);
    if(uv2.y<.5){
      vec2 turn=vec2(cos(spin),sin(spin));
      center.xy+=size*(turn*uv.x+vec2(-turn.y,turn.x)*uv.y*(.63+.3*cos(spin)));
    }else{
      vec3 travel=mat3(worldView)*v;
      vec2 across=vec2(-travel.y,travel.x);
      center.xy+=size*uv.y*across/max(length(across),.001);
      center-=travel*(uv.x*.5+.5)*(.025+.195*id);
    }
    detail=vec4(age,id,uv2.y,.73+.27*sin(spin));
    q=uv;
    gl_Position=projection*vec4(center,1.);
  }`
const fragmentSource = `
  precision highp float;
  varying vec4 detail;
  varying vec2 q;
  void main(){
    float age=detail.x;
    float fade=smoothstep(0.,.046,age)*(1.-age);
    vec3 color;
    if(detail.z<.5){
      float glow=(1.-smoothstep(.28,1.,dot(q,q)))*detail.w;
      color=vec3(1.6,.68,.15)*glow+vec3(1.,.81,.55)*glow*glow;
    }else{
      float tail=(1.-q.x)*.5;
      color=vec3(1.,.28,.042)*exp(-q.y*q.y*4.)*tail*tail;
    }
    gl_FragColor=vec4(color*fade,1.);
  }`

type Debris = { update(t: number, failed: boolean, v: Vector3): void; dispose(): void }
export function debris(scene: Scene, parent: TransformNode): Debris {
  // With the light pipeline, particles/ sheds the fragments.
  if (pipelineOf(scene)) return { update() {}, dispose() {} }
  const mesh = new Mesh('Kestrel • entry fragments', scene)
  const m = new ShaderMaterial(
    'Kestrel • ablation trails',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'uv', 'uv2'],
      uniforms: ['worldView', 'projection', 't', 'incoming'],
      needAlphaBlending: true,
    },
  )
  m.backFaceCulling = false
  m.disableDepthWrite = true
  m.alphaMode = Constants.ALPHA_ONEONE
  const pos: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    param: number[] = [],
    tri: number[] = []
  for (let i = 0; i < 104; i++) {
    const id = (i * 0.754877666) % 1,
      angle = ((i * 0.618033988) % 1) * tau
    const x = 22 * ((i * 0.3817741) % 1) - 10.46
    const c = Math.cos(angle),
      s = Math.sin(angle)
    for (let j = 0; j < 2; j++) {
      const b = pos.length / 3
      for (let k = 0; k < 4; k++) {
        pos.push(x, c * 2.21, s * (x < -3.7 ? 6.13 : 2.98))
        normal.push(id - 0.5, c, s)
        param.push(id, j)
      }
      uv.push(-1, -1, 1, -1, 1, 1, -1, 1)
      tri.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
  }
  mesh.setVerticesData('position', new Float32Array(pos))
  mesh.setVerticesData('normal', new Float32Array(normal))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('uv2', new Float32Array(param))
  mesh.setIndices(tri)
  mesh.parent = parent
  mesh.material = m
  mesh.isPickable = false
  return {
    update(t: number, failed: boolean, v: Vector3) {
      mesh.setEnabled(failed)
      if (failed) m.setFloat('t', t).setVector3('incoming', v)
    },
    dispose() {
      mesh.dispose()
      m.dispose()
    },
  }
}
