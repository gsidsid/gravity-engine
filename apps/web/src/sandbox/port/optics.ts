import type { Pose } from './fabrication'
import { bend, curve } from '../land/curve'
import { vent, type Outlet } from './vapour'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { effects } from '../terrain/effects'
import { tau, type Works } from './kit'

export function lighting(
  scene: Scene,
  root: TransformNode,
  works: Works,
  sites: readonly Pose[],
  moving: Works,
  outlets?: readonly Outlet[],
) {
  const optics = signals(scene, root, works, moving)
  const vapor = vent(scene, root, sites, outlets)
  const dust = effects(scene, root, [])
  let time = Number.NaN
  return {
    update(...args: Parameters<typeof dust.update>) {
      if (time !== args[0]) {
        time = args[0]
        vapor.update(time)
      }
      optics.update(time)
      dust.update(...args)
    },
    dispose() {
      optics.dispose()
      dust.material.dispose()
      vapor.dispose()
    },
  }
}

// A satellite neighbourhood shares the photometry of the terminal.
// It has no launch exhaust or ground blast simulation of its own.
export function signals(scene:Scene,root:TransformNode,works:Works,moving?:Works,chart=false){
  const glowing = new ShaderMaterial(
    'Apron • approach optics',
    scene,
    {
      vertexSource: String.raw`
      precision highp float;
      attribute vec3 position,color;
      attribute vec4 uv;
      ${chart ? bend() + curve + 'uniform mat4 world,view,projection;' : 'uniform mat4 worldView,projection;'}
      uniform float t;
      varying vec2 q;
      varying vec3 flux;
      void main(){
        ${chart ? String.raw`
          vec4 w=world*vec4(position,1.);
          w.y-=fall(w.xyz);
          vec4 p=view*w;
        ` : 'vec4 p=worldView*vec4(position,1.);'}
        float mode=uv.w;
        float level=mode<0.?.046:1.;
        if(mode>2.5){
          float pulse=max(0.,cos((mode-3.)*18.84956+t*9.));
          level=.72+1.02*pow(pulse,9.);
        }else if(mode>1.5)level=.89+.145*cos(t*3.);
        else if(mode>.5)level=.28+.82*pow(max(.0,cos(t*4.+(mode-1.)*12.56637)),8.);
        float range=-p.z;
        float size=uv.z+min(21.,max(.0,range*.0084-uv.z));
        float fog=exp(-.000000173*range*range);
        q=uv.xy;
        flux=color*(level*fog);
        p.xy+=uv.xy*size;
        p.z+=min(.144,size*.057);
        gl_Position=projection*p;
      }`,
      fragmentSource: String.raw`
      precision highp float;
      varying vec2 q;
      varying vec3 flux;
      void main(){
        float d=dot(q,q);
        float glow=.155*exp(-5.1*d)+.694*exp(-35.*d)+2.73*exp(-132.*d);
        gl_FragColor=vec4(flux*glow,1.);
      }`,
    },
    {
      attributes: ['position', 'color', 'uv'],
      uniforms: chart ? ['world', 'view', 'projection', 't'] : ['worldView', 'projection', 't'],
      needAlphaBlending: true,
    },
  )
  glowing.disableDepthWrite = true
  glowing.backFaceCulling = false
  glowing.alphaMode = Constants.ALPHA_ONEONE
  function group(lights: Works, dynamic = false) {
    const p: number[] = [],
      rgb: number[] = [],
      uv: number[] = [],
      ix: number[] = []
    for (const { at, color, size, mode = 0 } of lights.lamps) {
      const i = p.length / 3
      // Unrelated service beacons use different phases. The runway
      // sequence remains phase locked across both sides of the strip.
      const signal = mode === 1 ? 1 + ((i * 0.077254249) % 0.494) : mode
      for (let j = 0; j < 4; j++) {
        p.push(...at)
        rgb.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255)
        uv.push(j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, size, signal)
      }
      ix.push(i, i + 1, i + 2, i, i + 2, i + 3)
    }
    const lamps = new Mesh(dynamic ? 'Terminal • transit optics' : 'Apron • flush marker lights', scene)
    const positions = new Float32Array(p)
    lamps.setVerticesData('position', positions, dynamic)
    lamps.alwaysSelectAsActiveMesh = dynamic
    lamps.setVerticesData('color', new Float32Array(rgb), false, 3)
    lamps.setVerticesData('uv', new Float32Array(uv), false, 4)
    lamps.setIndices(ix)
    lamps.material = glowing
    // Haze reads the unmodified point buffer. It must apply the same
    // world-space fall after site placement, including moving optics.
    if (chart) lamps.metadata = { ...lamps.metadata, chartLamps: true }
    lamps.parent = root
    lamps.isPickable = false
    return () => {
      let i = 0
      for (const lamp of lights.lamps) {
        for (let j = 0; j < 4; j++) {
          positions[i++] = lamp.at[0]
          positions[i++] = lamp.at[1]
          positions[i++] = lamp.at[2]
        }
      }
      lamps.updateVerticesData('position', positions)
    }
  }
  group(works)
  const refresh = moving?.lamps.length ? group(moving, true) : undefined
  return {
    update(time:number){
      glowing.setFloat('t',time % tau)
      refresh?.()
    },
    dispose(){glowing.dispose()}
  }
}
