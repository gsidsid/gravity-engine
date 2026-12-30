import { Constants } from '@babylonjs/core/Engines/constants'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import type { PortTheme } from '../../berths/reserve'
import type { District } from '../../simulation/sites'
import { frontage, type Position } from './frontage.ts'
import { decalHeight, decalWidth, enamel, makeSwatch, swatchSize } from './plates.ts'

let finishData: Uint8Array | undefined
// Retain one CPU imprint. A district built for a new climate
// replaces it without affecting textures already uploaded in a scene.
let lastPrint: { theme: PortTheme; mask: Uint8Array } | undefined

/** District meshes are excluded from the flight probe. The probe owns
 * the sky and landscape, including their lifetime across scene changes. */
export function districtFinish(
  scene: Scene,
  material: ShaderMaterial,
  plan: District[],
  deferred = false,
  theme: PortTheme = 'alpine',
) {
  const relief = new RawTexture(
    (finishData ??= makeSwatch()),
    swatchSize,
    swatchSize,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  relief.name = 'Alloy relief and runoff'
  relief.wrapU = relief.wrapV = Texture.WRAP_ADDRESSMODE
  relief.anisotropicFilteringLevel = 4
  const inkData = lastPrint?.theme === theme ? lastPrint.mask : enamel(theme)
  if (inkData && lastPrint?.mask !== inkData) lastPrint = { theme, mask: inkData }
  const mask = new RawTexture(
    inkData ?? new Uint8Array(1),
    inkData ? decalWidth : 1,
    inkData ? decalHeight : 1,
    Constants.TEXTUREFORMAT_RED,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  mask.name = 'District enamel masks'
  mask.wrapU = mask.wrapV = Texture.CLAMP_ADDRESSMODE
  mask.anisotropicFilteringLevel = 4
  material.setTexture('alloy', relief).setTexture('enamel', mask)
  const dispose = () => {
    relief.dispose()
    mask.dispose()
  }
  // The flight lighting stage owns reflections for all materials. Only
  // standalone inspections need a private cube and nearby wall survey.
  if (deferred) return { dispose }
  const neighbours = frontage(plan)
  material
    .setArray4('frontMin', neighbours.lower)
    .setArray4('frontMax', neighbours.upper)
    .setFloat('frontCount', 0)
  // WebGPU validates every declared binding, even before a camera has
  // published its first cube. The neutral texture belongs to this scene.
  const nothing = !scene.getEngine().getRenderingCanvas()
    ? undefined
    : new RawCubeTexture(
        scene,
        Array.from({ length: 6 }, () => new Uint8Array(4)),
        1,
      )
  const show = (cube?: BaseTexture) => {
    const seen = cube ?? nothing
    if (seen) material.setTexture('districtRadiance', seen)
    material
      .setFloat('districtMip', cube ? Math.log2(Math.max(1, cube.getSize().width)) : 0)
      .setFloat('districtShare', Number(!!cube))
  }
  show()
  let bound: BaseTexture | undefined
  return {
    update(eye: Position) {
      if (neighbours.update(eye)) {
        material
          .setArray4('frontMin', neighbours.lower)
          .setArray4('frontMax', neighbours.upper)
          .setFloat('frontCount', neighbours.count)
      }
      const state = scene.metadata
      const cube: BaseTexture | undefined =
        state?.gravityRadianceTarget === 'vessel' ? state.gravityRadiance : undefined
      const source = cube?.isCube && cube.isReady() ? cube : undefined
      if (bound !== source) {
        show(source)
        bound = source
      }
    },
    dispose() {
      material.removeTexture('districtRadiance')
      nothing?.dispose()
      dispose()
    },
  }
}
export { markReturns } from './returns.ts'
