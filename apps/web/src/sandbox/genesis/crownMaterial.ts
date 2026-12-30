import { Constants } from '@babylonjs/core/Engines/constants.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { canopyUniforms } from '../light/canopy.ts'
import { airUniforms } from '../particles/airflow.ts'
import { crowns } from './crowns.wgsl.ts'
import { bindPlantKinds } from './species.ts'

// A city boundary, a new shoreline or the contact chart changing resolution
// must not create another copy of a pipeline with identical inputs.
export const plantDefines = (defines: readonly string[]) =>
  defines.filter(flag => /^#define (WOODLAND|BADLANDS|MEADOW|MARSH)$/.test(flag))

export function crownMaterial(scene: Scene, flags: readonly string[]) {
  const defines = plantDefines(flags)
  const mat = new ShaderMaterial('Canopy', scene, crowns, {
    shaderLanguage: ShaderLanguage.WGSL, defines, attributes: ['position', 'pick'],
    uniforms: ['world', 'worldViewProjection', 'cameraPosition', 'sun', 'climateAir', 'prevailing',
      'direction', 'tick', 'moisture', 'planting', 'bounds', 'extent', 'nested', 'detailGrain',
      'plantFrame', 'treeDensity', 'sprigCover', 'crownFrame', ...canopyUniforms, ...airUniforms],
    samplers: ['exposure', 'atlas', 'heightfield', 'terrain', 'cover', 'bodies', 'habits', 'records', 'plots', 'roots',
      ...(defines.includes('#define WOODLAND') ? ['crownLight'] : [])],
  })
  surfaceMaterial(mat, 'cutout')
  bindPlantKinds(mat)
  mat.backFaceCulling = false
  return mat
}

/** A warm, treeless launch may cross a wooded chart within seconds. Exercise
 * the identical draw with one zero-height record. No atlas, branch worker,
 * compute scan or lighting update is needed for this survey. */
export function emptyCanopy(root: TransformNode, flags: readonly string[], cover: RawTexture) {
  const scene = root.getScene()
  const mat = crownMaterial(scene, flags)
  const records = RawTexture.CreateRGBATexture(new Float32Array(8), 2, 1, scene, false, false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  const plots = new RawTexture(new Uint16Array(2), 1, 1, Constants.TEXTUREFORMAT_RG_INTEGER, scene, false, false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_SHORT)
  for (const name of mat.options.samplers)
    mat.setTexture(name, name === 'plots' ? plots : ['heightfield', 'terrain', 'records', 'roots'].includes(name) ? records : cover)
  root.onDisposeObservable.addOnce(() => {
    mat.dispose()
    records.dispose()
    plots.dispose()
  })
  return mat
}
