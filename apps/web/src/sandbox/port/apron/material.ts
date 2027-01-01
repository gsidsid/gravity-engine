import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { surfaceMaterial } from '../../../gpu/surfaces.ts'
import { routeMapName } from '../../districts/streets.ts'
import { inkTextures, type Marking } from '../../light/marks.ts'
import { pipelineOf } from '../../light/pipeline.ts'
import { substances } from '../../light/substance.ts'
import { RADIUS } from '../../simulation/body.ts'
import { lampGrid, type Flux } from '../irradiance.ts'
import { inspectionSky, inspectionUniforms } from '../inspection.ts'
import { apronSurface } from './surface.wgsl.ts'

type Bed =
  | { kind: 'RANGE' | 'COPPER' | 'PAD'; marking: Marking; shade: number }
  | { kind: 'FROST'; marking: Marking; shade: number; salt: BaseTexture }
  | { kind: 'LANES'; ink: ReturnType<typeof inkTextures>; scale: readonly [number, number] }
  | { kind: 'BASALT' }

/** Deck paint is fixed in site metres. A lane borrows the shell atlas and
 * uses the sheet's UV address instead. Both use the same printed strokes. */
export class Apron extends ShaderMaterial {
  readonly terminalSurface = true
  private fitted = false

  constructor(name: string, scene: Scene, field: Flux, map: BaseTexture, bed: Bed) {
    const view = pipelineOf(scene)
    const defines: string[] = [bed.kind]
    const attributes = ['position', 'normal', 'uv']
    if (bed.kind === 'FROST' || bed.kind === 'COPPER') {
      defines.push('SHOULDER')
      attributes.push('vergeProfile')
    }
    if (bed.kind === 'LANES' && !field.site) defines.push('RANGE')
    const uniforms = [
      'world',
      'viewProjection',
      'projection',
      'cameraPosition',
      'portShare',
      'climate',
      'hasRoads',
    ]
    if (!view) {
      defines.push('INSPECTION')
      uniforms.push('sun', ...inspectionUniforms)
    }
    super(name, scene, apronSurface, {
      shaderLanguage: ShaderLanguage.WGSL,
      attributes,
      uniforms,
      defines,
      samplers: view ? ['portFlux', 'guideways'] : ['portFlux', 'guideways', 'portScene'],
    })
    this.fogEnabled = false
    this.setTexture('surfaceMap', map)
    const { origin, scale } = lampGrid(field.site)
    this.setVector3('fluxOrigin', new Vector3(...origin))
    this.setVector3('fluxScale', new Vector3(...scale))
    this.setFloat('curvature', 0.5 / RADIUS)
    if (view) {
      const { grain, finish } = substances(scene)
      this.setTexture('grainMap', grain).setTexture('finishMap', finish)
      surfaceMaterial(this, 'cutout')
    }
    if (bed.kind === 'FROST') this.setTexture('salt', bed.salt)
    if (bed.kind !== 'BASALT') {
      const ink = bed.kind === 'LANES' ? bed.ink : inkTextures(scene, bed.marking)
      this.setTexture('inkMap', ink.map).setTexture('inkFar', ink.small)
      this.setVector4('inkGrid', new Vector4(...ink.grid))
      this.setVector4('inkPlace', new Vector4(...ink.place))
      this.setVector2(
        'inkScale',
        bed.kind === 'LANES' ? new Vector2(...bed.scale) : new Vector2(bed.shade, 0),
      )
      if (bed.kind !== 'LANES')
        this.onDisposeObservable.addOnce(() => {
          ink.map.dispose()
          ink.small.dispose()
        })
    }
    const engine = scene.getEngine()
    let guide: BaseTexture | undefined
    let version = -1
    this.onBindObservable.add((mesh) => {
      const e = this.getEffect()!
      e.setFloat(
        'portShare',
        Math.min(view?.portShare ?? mesh?.visibility ?? 1, mesh?.metadata?.cityEntry?.share ?? 1),
      )
      e.setFloat('climate', field.climate)
      if (field.texture) e.setTexture('portFlux', field.texture)
      else e._bindTexture('portFlux', engine.emptyTexture3D)
      // The runway may be installed before the terrain's surveyed routes.
      if (!guide?.getInternalTexture() && version !== scene.getRenderId()) {
        version = scene.getRenderId()
        guide = scene.textures.find(
          (texture) => texture.name === routeMapName && Array.isArray(texture.metadata?.districts),
        )
      }
      if (guide) e.setTexture('guideways', guide)
      else e._bindTexture('guideways', engine.emptyTexture)
      e.setFloat('hasRoads', guide ? 1 : 0)
      if (!view) inspectionSky(e, scene)
    })
  }

  // A thin lane can have heated and ordinary faces in the same draw.
  // Keep this optional stream out of unheated draws completely.
  override isReady(mesh?: AbstractMesh, copies?: boolean, part?: SubMesh) {
    const fitted = !!mesh?.isVerticesDataPresent('portFace')
    if (this.fitted !== fitted) {
      this.fitted = fitted
      this.setDefine('HEATED', fitted)
      if (fitted) this.options.attributes.push('portFace')
      else this.options.attributes.pop()
    }
    return super.isReady(mesh, copies, part)
  }
}
