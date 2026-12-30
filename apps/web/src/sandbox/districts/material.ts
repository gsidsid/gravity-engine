import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { bend } from '../land/curve'
import { RADIUS } from '../simulation/schema.ts'
import { vertex, fragment } from './cladding'
import { industrialSurface } from './materials/surface.wgsl.ts'
import { radius } from './works'

/** A flight camera consumes physical surfaces. The standalone inspector
 * instead lights and reflects the surroundings into one colour target. */
export function industrialMaterial(
  scene: Scene,
  light: { portShare: number } | undefined,
  streets: boolean,
) {
  const defines = streets ? ['#define STREETS'] : []
  const attributes = ['position', 'normal', 'color', 'uv', 'uv2', 'stamp']
  const uniforms = [
    'world',
    'viewProjection',
    'projection',
    'cameraPosition',
    'mist',
    'sun',
    'clockSeconds',
    'signalPaint',
    'season',
  ]
  const samplers = ['contact', 'alloy', 'enamel', ...(streets ? ['guideways'] : [])]
  if (!light)
    return new ShaderMaterial(
      'Industrial finishes',
      scene,
      {
        vertexSource: vertex,
        fragmentSource: fragment,
      },
      {
        defines: [...defines, bend(), '#define PROTOTYPE_RADIUS ' + radius.toFixed(4)],
        attributes,
        uniforms: [...uniforms, 'visibility'],
        samplers,
      },
    )

  const material = new ShaderMaterial('Industrial finishes', scene, industrialSurface, {
    shaderLanguage: ShaderLanguage.WGSL,
    defines,
    attributes: [...attributes, 'wallSpan', 'wallAt'],
    uniforms: [...uniforms, 'portShare', 'radius', 'curvature'],
    samplers,
  })
  material.setFloat('radius', radius).setFloat('curvature', 0.5 / RADIUS)
  surfaceMaterial(material, 'cutout')
  material.onBindObservable.add(() => material.getEffect()?.setFloat('portShare', light.portShare))
  return material
}
