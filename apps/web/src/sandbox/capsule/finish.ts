import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { inkTextures, Marking } from '../light/marks'
import { pipelineOf } from '../light/pipeline'
import { thermalSkin } from './skin.wgsl.ts'

export function finish(scene: Scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 80
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [0, 0, 384, 80],
    ['#121d29'],
    4,
    true,
  )
  const c = marking.ctx
  c.fillStyle = '#121d29'
  c.font = '900 74px Arial, sans-serif'
  c.fillText('RV 04', 3, 66)
  for (let j = 0; j < 15; j++) c.fillRect(240 + j * 9, 15, j % 3 === 0 ? 6 : 3, 52)
  const decal = inkTextures(scene, marking)
  const m = new ShaderMaterial('Return article • thermal skin', scene, thermalSkin, {
    shaderLanguage: ShaderLanguage.WGSL,
    attributes: ['position', 'normal', 'color', 'uv', 'uv2'],
    uniforms: ['world', 'worldViewProjection', 'heat', 'shield', 'failed', 'hullReveal',
      'stream', 'skinK', 'entryFilm', 'inkGrid', 'inkPlace'],
    samplers: ['inkMap', 'inkFar'],
  })
  surfaceMaterial(m, 'cutout')
  m.setTexture('inkMap', decal.map)
    .setTexture('inkFar', decal.small)
    .setVector4('inkGrid', Vector4.FromArray(decal.grid))
    .setVector4('inkPlace', Vector4.FromArray(decal.place))
    .setFloat('hullReveal', 1)
  const ahead = new Vector4(1, 0, 0, 0), parts = new Vector4(), film = Vector3.Zero()
  function update(heat: number, k: number, shield: number, failed: boolean) {
    const frame = pipelineOf(scene)?.frame
    if (frame) {
      ahead.set(...frame.flow.ahead, 0)
      parts.set(...frame.skin)
      film.set(...frame.flow.film)
    } else parts.setAll(k)
    m.setVector4('stream', ahead)
      .setVector4('skinK', parts)
      .setVector3('entryFilm', film)
      .setFloat('heat', heat)
      .setFloat('shield', shield)
      .setFloat('failed', Number(failed))
  }
  return {
    material: m,
    update,
    dispose() {
      m.dispose()
      decal.map.dispose()
      decal.small.dispose()
    },
  }
}
