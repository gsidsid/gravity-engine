import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { bleed } from './industry'
import { type Pose, elevation } from './fabrication'
import { districts } from './layout'

export type Outlet = [x: number, y: number, z: number, scale: number]

// Cold boil-off, carried east from the active vent. The shape is evaluated
// from elapsed time. Seeking a replay needs no particle buffer or catch-up.
export function vent(
  scene: Scene,
  root: TransformNode,
  sites: readonly Pose[],
  sources?: readonly Outlet[],
) {
  const material = new ShaderMaterial(
    'Service • cryogenic vapour',
    scene,
    {
      vertexSource: String.raw`
      precision highp float;
      attribute vec3 position,uv;
      attribute vec2 uv2;
      uniform mat4 worldView,projection;
      uniform float phase;
      varying vec2 q;
      varying vec4 parcel;
      void main(){
        float age=fract(phase+uv.z+uv2.y),theta=uv.z*329.867;
        float spread=1.73+age*21.2*age+age*9.9;
        vec3 drift=vec3(17.*age*age,30.*age-10.*age*age,-11.*age*age);
        drift+=spread*.29*vec3(cos(theta),sin(theta*3.),sin(theta));
        vec4 p=worldView*vec4(position+drift*uv2.x,1.);
        float rot=theta+age*1.83;
        q=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*uv.xy;
        parcel=vec4(age,uv.z,-p.z,uv.y);
        p.xy+=uv.xy*spread*uv2.x;
        gl_Position=projection*p;
      }`,
      fragmentSource: String.raw`
      precision highp float;
      varying vec2 q;
      varying vec4 parcel;
      float hash(vec2 x){
        vec3 v=fract(vec3(x.xyx)*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p){
        vec2 k=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),
          mix(hash(k+vec2(0.,1.)),hash(k+vec2(1.)),f.x),f.y);
      }
      void main(){
        float r2=dot(q,q),age=parcel.x;
        if(r2>1.)discard;
        vec2 x=3.13*q+vec2(parcel.y*113.7,age*1.2);
        float fog=.56*noise(x)+.32*noise(2.44*x+age)+.12*noise(x*6.4);
        float alpha=smoothstep(.09,.65,fog-r2*.48)*(1.-smoothstep(.42,1.,r2));
        alpha*=.211*(1.-age)*smoothstep(0.,.026,age)*smoothstep(0.,.12,1.-age);
        alpha*=smoothstep(3.,31.,parcel.z)*(1.-smoothstep(1270.,2870.,parcel.z));
        vec3 vapor=mix(vec3(.48,.54,.57),vec3(.97,.94,.88),.62+.47*parcel.w);
        gl_FragColor=vec4(vapor,alpha);
      }`,
    },
    {
      attributes: ['position', 'uv', 'uv2'],
      uniforms: ['worldView', 'projection', 'phase'],
      needAlphaBlending: true,
    },
  )
  material.alphaMode = Constants.ALPHA_COMBINE
  material.disableDepthWrite = true
  material.backFaceCulling = false
  const n = 24
  const vertices: number[] = [],
    uv: number[] = [],
    uv2: number[] = [],
    indices: number[] = []
  const outlets: Outlet[] = sources ? [...sources] : [[...bleed, 1.43]]
  if (!sources) {
    for (const [x, h, z, turn, sx, sy] of sites) {
      for (const t of [-1, 1])
        outlets.push([
          x - (turn ? -1 : 1) * 6.16 * (sx ?? 1),
          h + (sy ?? 1) * 39.5,
          z + t * 24.41,
          1.51 + t * 0.24,
        ])
    }
    for (const [i, [x, z]] of districts.launch.entries()) {
      const y = elevation(x, z),
        k = i ? 1.081 : 0.93
      for (const [h, u, v, d] of [
        [48, -19, -27, 2.27],
        [186, -24, 5, 1.46],
        [34, -46, 42, 1.417],
        [10, 73, -161, 1.617],
        [8, -63, 110, 1.416],
      ])
        outlets.push([x + (i ? -1 : 1) * u * k, y + k * (14.367 + h), z + (i ? -1 : 1) * v * k, d])
    }
  }
  if (!outlets.length) return { update: (_t: number) => {}, dispose: () => material.dispose() }
  for (const [id, at] of outlets.entries())
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        vertices.push(at[0], at[1], at[2])
        uv2.push(at[3], id * 0.473)
        uv.push(j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, i / n)
      }
      const k = (id * n + i) * 4
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  const airy = new Mesh('Service • boil-off', scene)
  airy.setVerticesData('position', vertices)
  airy.setVerticesData('uv', uv, false, 3)
  airy.setVerticesData('uv2', uv2)
  airy.setIndices(indices)
  airy.parent = root
  airy.isPickable = false
  airy.material = material
  // The vertices travel downstream in the shader.
  const bounds = airy.getBoundingInfo()
  bounds.reConstruct(
    bounds.minimum.add(new Vector3(-34, -39, -71)),
    bounds.maximum.add(new Vector3(150, 95, 63)),
  )
  return {
    update: (t: number) => material.setFloat('phase', (t % 7.2) / 7.2),
    dispose: () => material.dispose(),
  }
}
