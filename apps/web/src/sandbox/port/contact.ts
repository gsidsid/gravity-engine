import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { thicknessOf } from '../light/haze'

/** Grade-local contact under systems smaller than a texel of the
 * long-range depth map. This supplements sun and structural occlusion.
 * A single static buffer serves the field, with no per-tick allocations. */
export type Imprint = [
  x: number,
  y: number,
  z: number,
  turn: number,
  width: number,
  length: number,
  strength?: number,
]
export function earthContact(parent: TransformNode, marks: Imprint[]) {
  if (!marks.length) return
  const positions = [],
    uv = [],
    idx = [],
    density = []
  for (const [x, y, z, turn, w, h, k = 0.42] of marks) {
    const a = turn * Math.PI * 0.5,
      c = Math.cos(a),
      s = Math.sin(a)
    const i = positions.length / 3
    for (const v of [-1, 1])
      for (const u of [-1, 1]) {
        positions.push(x + c * u * w + s * v * h, y + 0.013, z - s * u * w + c * v * h)
        uv.push(u, v)
        density.push(k)
      }
    idx.push(i, i + 1, i + 3, i, i + 3, i + 2)
  }
  const scene = parent.getScene()
  const shader = new ShaderMaterial(
    'Terminal • contact occlusion',
    scene,
    {
      vertexSource: String.raw`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      attribute float strength;
      uniform mat4 worldViewProjection;
      varying vec3 field;
      varying float away;
      void main(){gl_Position=worldViewProjection*vec4(position,1.);field=vec3(uv,strength);away=gl_Position.w;}
    `,
      fragmentSource: String.raw`
      precision highp float;
      uniform float air;
      varying vec3 field;
      varying float away;
      void main(){
        vec2 a=max(abs(field.xy)-.19,vec2(0.));
        float mask=(1.-smoothstep(.014,.771,length(a)));
        float fade=1.-smoothstep(.12,.46,length(fwidth(field.xy)));
        gl_FragColor=vec4(.033,.044,.051,mask*mask*field.z*fade*exp(-air*away));
      }
    `,
    },
    {
      attributes: ['position', 'uv', 'strength'],
      uniforms: ['worldViewProjection', 'air'],
      needAlphaBlending: true,
    },
  )
  const haze = thicknessOf(scene)
  shader.onBindObservable.add(() => shader.getEffect()?.setFloat('air', haze.value))
  shader.backFaceCulling = false
  shader.disableDepthWrite = true
  shader.zOffset = -1.717
  shader.zOffsetUnits = -3.17
  const mesh = new Mesh('Terminal • equipment contact', scene)
  mesh.setVerticesData('position', positions)
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('strength', density, false, 1)
  mesh.setIndices(idx)
  mesh.parent = parent
  mesh.material = shader
  mesh.isPickable = false
  mesh.onDisposeObservable.addOnce(() => shader.dispose())
}
