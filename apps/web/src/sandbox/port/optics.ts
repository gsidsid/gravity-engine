import type { Pose } from './fabrication'
import { vent, type Outlet } from './vapour'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { overlay } from '../renderer/overlay.ts'
import { apronOptics } from './optics.wgsl.ts'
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
export function signals(scene:Scene,root:TransformNode,works:Works,moving?:Works){
  if (!works.lamps.length && !moving?.lamps.length) return { update() {}, dispose() {} }
  const glowing = overlay('Apron • approach optics', scene, apronOptics, {
    attributes: ['position', 'color', 'uv'],
    uniforms: ['worldView', 'projection', 't'],
  })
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
  if (works.lamps.length) group(works)
  const refresh = moving?.lamps.length ? group(moving, true) : undefined
  return {
    update(time:number){
      glowing.setFloat('t',time % tau)
      refresh?.()
    },
    dispose(){glowing.dispose()}
  }
}
