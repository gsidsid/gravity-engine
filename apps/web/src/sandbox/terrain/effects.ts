import { Matrix, Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Lamp } from './site'
import { noise } from './height'
import { pipelineOf } from '../light/pipeline'
import { tau, type V } from '../vessel/geometry'

const vertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv,uv2;
  uniform mat4 worldView,projection;
  uniform float phase,blast;
  uniform vec2 contact;
  varying vec4 particle;
  varying vec2 q;
  void main(){
    vec3 p=position;
    float size,alpha=1.,kind=uv2.x,id=uv2.y;
    if(kind>2.5){
      float age=fract(id*11.33+phase*(1.+floor(id*3.))/6.2831853);
      float angle=id*6.2831853+age*.27;
      p.xz=contact+vec2(cos(angle),sin(angle))*(1.6+age*(14.+29.*blast));
      p.y=.71+age*(.74+7.8*fract(id*77.99));
      size=(2.+age*10.)*(.71+.69*fract(id*38.37));
      alpha=blast*(1.-age)*smoothstep(0.,.19,age);
    }else{
      size=kind<.5?1.94:kind<1.5?4.82:3.28;
      if(kind>1.5)alpha=.24+.76*pow(max(0.,cos(phase*6.+id*17.)),6.);
      else if(kind>.5)alpha=.25+.75*pow(max(0.,cos(phase*5.)),10.);
    }
    vec4 point=worldView*vec4(p,1.);
    size*=smoothstep(11.,30.,-point.z);
    point.xy+=uv*size;
    q=uv;
    particle=vec4(kind,id,alpha,phase);
    gl_Position=projection*point;
  }`

const fragmentSource = `
  precision highp float;
  varying vec4 particle;
  varying vec2 q;
  void main(){
    float r=dot(q,q);
    if(r>1.)discard;
    float k=particle.x;
    if(k>2.5){
      float wind=particle.y*29.+particle.w*3.;
      float grain=.73+.19*sin(q.x*8.+wind)*cos(q.y*7.-wind)+.08*cos(q.y*19.+q.x*17.);
      gl_FragColor=vec4(.93,.658,.409,.237*grain*particle.z*(1.-r)*(1.-r));
    }else{
      vec3 tint=k<.5?vec3(1.,.645,.144):k<1.5?vec3(1.,.13,.037):vec3(.36,1.,.938);
      float halo=.32*exp(-r*5.)+.79*exp(-r*38.);
      gl_FragColor=vec4(tint+vec3(.97*exp(-r*110.)),min(1.,halo*particle.z));
    }
  }`

export function effects(scene: Scene, root: TransformNode, lamps: Lamp[]) {
  const m = new ShaderMaterial(
    'Range • lighting and dust',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv', 'uv2'],
      uniforms: ['worldView', 'projection', 'phase', 'blast', 'contact'],
      needAlphaBlending: true,
    },
  )
  m.backFaceCulling = false
  m.disableDepthWrite = true
  m.alphaMode = Constants.ALPHA_COMBINE
  const pos: number[] = [],
    uv: number[] = [],
    uv2: number[] = [],
    idx: number[] = []
  function card(at: V, kind: number, id: number) {
    const i = pos.length / 3
    for (let j = 0; j < 4; j++) {
      pos.push(...at)
      uv2.push(kind, id)
    }
    uv.push(-1, -1, 1, -1, 1, 1, -1, 1)
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  for (const [at, kind, id] of lamps) card(at, kind, id)
  // With the light pipeline, particles/ raises the dust.
  if (!pipelineOf(scene)) for (let i = 0; i < 86; i++) card([0, 0, 0], 3, noise(i, 602))
  const mesh = new Mesh('Range • approach cues', scene)
  mesh.setVerticesData('position', new Float32Array(pos))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setVerticesData('uv2', new Float32Array(uv2))
  mesh.setIndices(idx)
  mesh.parent = root
  mesh.isPickable = false
  mesh.material = m
  const contact = new Vector2(),
    local = new Vector3(),
    inverse = new Matrix()
  function update(t: number, height: number, throttle: number, craft = Vector3.ZeroReadOnly) {
    // The dust is drawn in the root's frame, however the scene has turned it.
    root.computeWorldMatrix(true).invertToRef(inverse)
    const { x, z } = Vector3.TransformCoordinatesToRef(craft, inverse, local)
    const blast = Math.max(0, Math.min(1, (64 - height) / 56)) * Math.max(0, Math.min(1, throttle))
    mesh.setEnabled(idx.length > 0 && height < 1700)
    m.setFloat('phase', t % tau)
      .setFloat('blast', Math.hypot(x, z) < 210 ? blast : 0)
      .setVector2('contact', contact.set(x, z))
  }
  return { material: m, update }
}
