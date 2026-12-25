import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { V } from './geometry'

/** Paired anti-collision flashes, independent of framerate. */
export function signal(seconds: number) {
  const t = Number.isFinite(seconds) ? ((seconds % 2.4) + 2.4) % 2.4 : 0
  const pulse = (at: number) => Math.exp(-(((t - at) / 0.06) ** 4))
  return pulse(0.08) + pulse(0.342)
}

// Metre positions at the centres of the physical lenses. Small additive
// carriers respond to depth like the attached lamp and never show through
// a foreground panel. Opaque glass and indirect light live in the hull pass.
export type Lens = [at: V, tint: number, radius: number, flash?: boolean]
export const lensVertex = `
  uniform mat4 worldView,projection;
  uniform float flash;
  vec4 projectLamp(vec3 origin,vec3 tint,vec4 settings,out vec3 light){
    vec4 p=worldView*vec4(origin,1.);
    float ratio=max(1.,abs(p.z)*.009/settings.z);
    p.xy+=settings.xy*settings.z*min(3.,ratio);
    p.z+=.18*settings.z;
    light=tint*mix(1.,.57+1.53*flash,settings.w)/ratio;
    return projection*p;
  }`
export const lensFragment = `
  vec4 lampHalo(vec2 offset,vec3 tint){
    float d=dot(offset,offset);
    float halo=.216*exp(-5.7*d)+.41*exp(-33.*d)+1.18*exp(-206.*d);
    return vec4(tint*halo,1.);
  }`
export function navigation(parent: TransformNode, lenses: Lens[]) {
  const scene = parent.getScene()
  const mesh = new Mesh(parent.name + '.navigation', scene)
  const positions: number[] = [],
    params: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  for (const [at, color, radius, flash] of lenses) {
    const start = positions.length / 3
    for (let j = 0; j < 4; j++) {
      positions.push(...at)
      params.push(j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, radius, flash ? 1 : 0)
      colors.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255)
    }
    indices.push(start, start + 1, start + 2, start + 2, start + 3, start)
  }
  mesh.setVerticesData('position', new Float32Array(positions))
  mesh.setVerticesData('uv', new Float32Array(params), false, 4)
  mesh.setVerticesData('color', new Float32Array(colors), false, 3)
  mesh.setIndices(indices)
  mesh.isPickable = false
  mesh.parent = parent
  const m = new ShaderMaterial(
    'Navigation lamps',
    scene,
    {
      vertexSource: `
    precision highp float;
    attribute vec3 position,color;
    attribute vec4 uv;
    ${lensVertex}
    varying vec2 offset;
    varying vec3 tint;
    void main(){
      offset=uv.xy;
      gl_Position=projectLamp(position,color,uv,tint);
    }`,
      fragmentSource: `
    precision highp float;
    varying vec2 offset;
    varying vec3 tint;
    ${lensFragment}
    void main(){
      gl_FragColor=lampHalo(offset,tint);
    }`,
    },
    {
      attributes: ['position', 'uv', 'color'],
      uniforms: ['worldView', 'projection', 'flash'],
      needAlphaBlending: true,
    },
  )
  m.disableDepthWrite = true
  m.backFaceCulling = false
  m.alphaMode = Constants.ALPHA_ONEONE
  mesh.material = m
  return { update: (t: number) => m.setFloat('flash', signal(t)), dispose: () => m.dispose() }
}

import { fin, wing } from './outfit'
import type { HullShape } from './shape'
export function runningLights(shape: HullShape) {
  const lights: Lens[] = []
  for (const s of [-1, 1]) {
    const tint = s > 0 ? 0x41deb8 : 0xf24320
    lights.push(
      [wing(s, 1, shape)(0.142, 1, 0.034), tint, 0.934, true],
      [fin(s, 1)(0.077, 1, 0.061), tint, 0.711, true],
      [fin(s, 1)(0.227, 0.481, 0.158), 0xffb46a, 0.549],
    )
  }
  return lights
}
