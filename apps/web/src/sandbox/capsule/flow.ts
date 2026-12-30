import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { plasma } from './flow.wgsl.ts'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { tau } from '../vessel/geometry'

export function flow(scene: Scene, root: TransformNode) {
  const mesh = new Mesh('Return article • shock and ablation', scene)
  const m = new ShaderMaterial(
    'Entry flow',
    scene,
    plasma,
    {
      shaderLanguage: ShaderLanguage.WGSL,
      attributes: ['position', 'normal', 'color'],
      uniforms: ['world', 'worldViewProjection', 'cameraPosition', 't', 'heat', 'failed', 'inside'],
      needAlphaBlending: true,
    },
  )
  m.alphaMode = Constants.ALPHA_ONEONE
  m.disableDepthWrite = true
  const pos: number[] = [],
    norm: number[] = [],
    param: number[] = [],
    idx: number[] = []
  const steps = 64,
    rows = 36
  for (let i = 0; i < 4; i++) {
    const layer = i / 3,
      cap = 0.46 + 0.15 * layer,
      width = 0.939 + 0.257 * layer
    for (let j = 0; j <= rows; j++) {
      const angle = (Math.min(j, 8) * Math.PI) / 16
      const tail = Math.max(0, j - 8) * 0.228
      const x = 1.111 + cap * Math.cos(angle) - tail,
        r = width * Math.sin(angle) + tail * (0.112 + 0.087 * layer)
      for (let k = 0; k <= steps; k++) {
        const a = (k * tau) / steps,
          c = Math.cos(a),
          s = Math.sin(a)
        const base = pos.length / 3
        pos.push(x, r * c, r * s)
        norm.push(Math.cos(angle) / cap, (Math.sin(angle) * c) / width, (Math.sin(angle) * s) / width)
        param.push(layer, a, cap * (1 - Math.cos(angle)) + tail, 0)
        if (j === rows || k === steps) continue
        const next = base + steps + 1
        if (j) idx.push(base, base + 1, next)
        idx.push(next, base + 1, next + 1)
      }
    }
  }
  for (let i = 0; i < 112; i++) {
    const b = pos.length / 3
    for (const [x, y] of [
      [0, -1],
      [0, 1],
      [1, 1],
      [1, -1],
    ]) {
      pos.push(x, y, 0)
      norm.push(1, 0, 0)
      param.push((i * 0.754877666) % 1, ((i * 0.618033988) % 1) * tau, 0, 1)
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 2, b + 1, b, b + 3, b + 2, b)
  }
  mesh.setVerticesData('position', new Float32Array(pos))
  mesh.setVerticesData('normal', new Float32Array(norm))
  mesh.setVerticesData('color', new Float32Array(param))
  mesh.setIndices(idx)
  mesh.parent = root
  mesh.material = m
  mesh.isPickable = false
  return {
    update(t: number, heat: number, failed: boolean, inside = false) {
      m.backFaceCulling = !inside
      m.setFloat('inside', Number(inside))
      mesh.setEnabled(heat > 0.0001)
      m.setFloat('t', t).setFloat('heat', heat).setFloat('failed', Number(failed))
    },
    dispose() {
      m.dispose()
    },
  }
}
