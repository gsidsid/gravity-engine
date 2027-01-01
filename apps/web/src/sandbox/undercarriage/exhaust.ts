import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { overlay } from '../renderer/overlay'
import { outflowShader } from './lift.wgsl'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shell, add, along, mul, tau } from '../vessel/geometry'
import { registerReveal } from '../vessel/reveal'
import { floods } from './fittings'
import { landingGeometry, type LiftBalance } from './layout'

export function outflow(scene: Scene, root: TransformNode) {
  const mat = overlay('Kestrel • ventral outflow', scene, outflowShader, {
    attributes: ['position', 'normal', 'color', 'uv'],
    uniforms: [
      'world', 'worldView', 'projection', 'worldViewProjection', 'cameraPosition',
      'power', 'vanes', 'balance', 'time', 'lights', 'hullReveal', 'ground',
    ],
  })
  registerReveal(root, mat)
  const shell = new Shell(),
    emitters: number[] = [],
    uv: number[] = []
  for (const origin of landingGeometry.motors) {
    const start = shell.pos.length
    shell.box([0, 0, 0], add([...origin], [0, -2.883, 0]), [2.32, 6.234, 2.32])
    for (let i = start; i < shell.pos.length; i += 3) {
      emitters.push(...origin, 0)
      uv.push(0, 0)
    }
  }
  for (const { lens, axis, radius } of floods) {
    const [, lateral, up] = along([0, 0, 0], axis)
    for (const glass of [false, true]) {
      const i = shell.pos.length / 3
      for (const [x, y] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ]) {
        const offset = add(mul(axis, 0.021), add(mul(lateral, x * radius), mul(up, y * radius)))
        shell.pos.push(...(glass ? add(lens, offset) : lens))
        shell.norm.push(...axis)
        emitters.push(glass ? -radius : radius, 0, 0, radius)
        uv.push(x, y)
      }
      shell.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
    }
  }
  const mesh = new Mesh('Kestrel • lift and flood optics', scene)
  mesh.parent = root
  mesh.material = mat
  mesh.isPickable = false
  // Drawn with the dust, some of which lies behind the gas and some before it.
  mesh.alphaIndex = Infinity
  mesh.setVerticesData('position', new Float32Array(shell.pos))
  mesh.setVerticesData('normal', new Float32Array(shell.norm))
  mesh.setVerticesData('color', new Float32Array(emitters))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setIndices(shell.idx)
  mesh.setEnabled(false)
  const deflection = Vector2.Zero(), bias = Vector3.Zero()
  return {
    update(seconds: number, lights: boolean, power: number, ground: number,
      vanes?: readonly [number, number], balance?: LiftBalance) {
      const active = power > 0 || lights
      if (mesh.isEnabled(false) !== active) mesh.setEnabled(active)
      if (!active) return
      mat.setVector2('vanes', deflection.copyFromFloats(vanes?.[0] ?? 0, vanes?.[1] ?? 0))
      mat.setVector3('balance', bias.copyFromFloats(balance?.[0] ?? 0, balance?.[1] ?? 0, balance?.[2] ?? 0))
      mat.setFloat('ground', ground > 0 && ground < 64 ? ground : 8192)
      mat
        .setFloat('time', Number.isFinite(seconds) ? seconds % tau : 0)
        .setFloat('power', power)
        .setFloat('lights', lights ? 1 : 0)
    },
    dispose() {
      mesh.dispose()
      mat.dispose()
    },
  }
}
