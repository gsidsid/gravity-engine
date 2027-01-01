import { Constants } from '@babylonjs/core/Engines/constants.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { halfPrecision } from '../../gpu/device.ts'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { crossed } from '../land/foliage.wgsl.ts'
import { canopyUniforms } from '../light/canopy.ts'
import { airUniforms } from '../particles/airflow.ts'
import { branchFade } from './branchFade.ts'
import { CrownWeather } from './crownWeather.ts'
import { crowns } from './crowns.wgsl.ts'
import { limbs } from './limbs.wgsl.ts'
import { bindPlantKinds } from './species.ts'
import { leaves } from './leaves.wgsl.ts'
import { herbs, stockShader, timber } from './stock.wgsl.ts'

// A city boundary, a new shoreline or the contact chart changing resolution
// must not create another copy of a pipeline with identical inputs.
const plantDefines = (defines: readonly string[]) =>
  defines.filter(flag => /^#define (WOODLAND|BADLANDS|MEADOW|MARSH)$/.test(flag))

// Rehearse the same two pipelines, in the same order, even when launching
// above an empty shoreline. A single unspecialized draw still accepts both.
export const canopyLayers = ['trees', 'understory'] as const
export type CanopyLayer = typeof canopyLayers[number]
export const canopyName = (layer?: CanopyLayer) => layer === 'understory' ? 'Canopy • understory' : 'Canopy'

const stems = { attributes: ['position', 'own', 'profile', 'treeNormal'], textures: ['roots'] }
const branches = { source: limbs, attributes: ['corner', 'plot'], textures: ['roots', 'limbs', 'sprigs'] }
const forms = {
  timber: { source: timber, ...stems },
  herbs: { source: herbs, ...stems },
  leaves: { source: leaves, attributes: ['sheaf'], textures: ['roots', 'leafage', 'sprigs'] },
  crowns: { source: crowns, attributes: ['position', 'pick'], textures: ['atlas', 'bodies', 'habits', 'records', 'plots', 'roots'] },
  crossed: { source: crossed, attributes: ['position', 'origin', 'detail'], textures: ['atlas', 'relief'] },
  stock: { source: stockShader, attributes: ['origin', 'detail', 'plot'], textures: ['stock'] },
  limbs: branches,
  boughs: branches,
}

export function crownMaterial(scene: Scene, flags: readonly string[], name: string, form: keyof typeof forms, layer?: CanopyLayer) {
  const defines = plantDefines(flags)
  if (form === 'boughs') defines.push('#define BOUGHS_ONLY')
  if (form === 'crowns' && layer) defines.push(layer === 'trees' ? '#define CANOPY_TREES' : '#define CANOPY_UNDERSTORY')
  const { source, attributes, textures } = forms[form]
  const Material = form === 'crowns' || source === limbs ? CrownWeather : ShaderMaterial
  if (Material === CrownWeather && halfPrecision(scene.getEngine())) defines.push('#define PACKED_FOLIAGE')
  const mat = new Material(name, scene, source, {
    shaderLanguage: ShaderLanguage.WGSL, defines, attributes: [...attributes],
    uniforms: ['world', 'worldViewProjection', 'cameraPosition', 'sun', 'climateAir',
      'moisture', 'curvature', 'bounds', 'extent', 'nested', 'crownFrame', ...canopyUniforms,
      ...(form === 'crowns' || form === 'crossed' ? ['prevailing', 'direction', 'planting'] : []),
      ...(form === 'stock' ? ['meadowLayer', 'meadowLimit'] : []),
      ...(form === 'crossed' ? ['layer'] : ['tick', 'detailGrain', 'plantFrame', 'treeDensity', 'sprigCover', 'branchWeights', ...airUniforms])],
    samplers: ['exposure', 'heightfield', 'terrain', 'cover', ...textures,
      ...(defines.includes('#define WOODLAND') ? ['crownLight'] : [])],
  })
  surfaceMaterial(mat, 'cutout')
  if (form !== 'crossed') {
    bindPlantKinds(mat)
    mat.setVector2('branchWeights', branchFade(scene).weights)
  }
  mat.backFaceCulling = false
  return mat
}

/** A warm, treeless launch may cross a wooded chart within seconds. Exercise
 * the identical draw with one zero-height record. No atlas, branch worker,
 * compute scan or lighting update is needed for this survey. */
export function emptyCanopy(root: TransformNode, flags: readonly string[], cover: RawTexture, layer?: CanopyLayer) {
  const scene = root.getScene()
  const mat = crownMaterial(scene, flags, canopyName(layer), 'crowns', layer)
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
