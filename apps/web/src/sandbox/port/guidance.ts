import type { Pose } from './fabrication'
import { vent, type Outlet } from './vapour'
import { masts } from './layout'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { effects } from '../terrain/effects'
import { type Works, tau, steel, carbon, tile, concrete, safety } from './kit'

export function beacons(works: Works) {
  for (let j = 0; j < 32; j++) {
    const a = ((j + 0.5) * tau) / 32
    works.lamp(
      [43.721 * Math.cos(a), 0.097, 43.721 * Math.sin(a)],
      j % 4 === 0 ? 0xffedb3 : 0xff902d,
      2.546,
      2,
    )
  }
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      for (let j = 0; j < 34; j++) {
        const z = s * (77 + 20.69 * j)
        works.lamp([d * 38.879, 0.097, z], j % 4 === 0 ? 0xffad36 : 0xffe7ac, 2.658, 3 + j / 34)
        if (j % 2 === 0) works.lamp([d * (z * s < 248 ? 65.31 : 49.79), 0.093, z], 0x83bbff, 1.843)
      }
      for (let i = 1; i < 9; i++) works.lamp([d * (3.92 * i), 0.079, s * 766.6], 0x5fefa5, 2.964)
      for (let i = 0; i < 3; i++)
        works.lamp([d * 3.2, 0.079, s * (777 + 8.3 * i)], 0xff762f, 3.428, 3.92 + i * 0.03)
      for (let j = 0; j < 5; j++) works.lamp([s * (49 + j * 5.712), 0.096, d * 14.2], 0x96c4ff, 1.42)
    }
  // High mast floodlights flank each taxi lane. No pole crosses |x|=80.
  for (const [x, z, , , top] of masts) {
    const s = Math.sign(x),
      h = top - 1
    works.box(concrete, [x, 0.536, z], [2.088, 1.141, 2.019])
    works.pipe(steel, [x, 0, z], [x, h, z], 0.258, 9, 0.142)
    works.pipe(safety, [x, 0.868, z], [x, 3.512, z], 0.26, 8)
    works.box(carbon, [x, h, z], [1.016, 0.973, 3.334])
    works.face(tile.light, x - 0.524 * s, h, z, 2.967, 0.631, -s)
    works.lamp([x - 0.606 * s, h, z], 0xffd09a, 4.873)
  }
}

export function lighting(
  scene: Scene,
  root: TransformNode,
  works: Works,
  sites: readonly Pose[],
  moving: Works,
  outlets?: readonly Outlet[],
) {
  const glowing = new ShaderMaterial(
    'Apron • approach optics',
    scene,
    {
      vertexSource: String.raw`
      precision highp float;
      attribute vec3 position,color;
      attribute vec4 uv;
      uniform mat4 worldView,projection;
      uniform float t;
      varying vec2 q;
      varying vec3 flux;
      void main(){
        vec4 p=worldView*vec4(position,1.);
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
      uniforms: ['worldView', 'projection', 't'],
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
  const refresh = group(moving, true)
  const vapor = vent(scene, root, sites, outlets)
  const dust = effects(scene, root, [])
  let time = Number.NaN
  return {
    update(...args: Parameters<typeof dust.update>) {
      if (time !== args[0]) {
        time = args[0]
        glowing.setFloat('t', time % tau)
        vapor.update(time)
      }
      refresh()
      dust.update(...args)
    },
    dispose() {
      glowing.dispose()
      dust.material.dispose()
      vapor.dispose()
    },
  }
}
