import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { overlay } from '../renderer/overlay'
import { connectDeck } from './spill'
import { shellSkin } from './shell.wgsl.ts'
import { canopy } from './window.wgsl.ts'
import type { Lamp } from './fabrication'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import type { Coating } from '../vessel/geometry'
import { pipelineOf } from '../light/pipeline'
import type { Tick } from '../simulation/schema'
import { pressureGlass } from './pressure'
export { bakeUnits } from './shell.wgsl.ts'

// RGB, perceptual roughness, metal fraction. Larger third values select
// emitters, optical glass, the upholstery and instrument faces.
export const finish = {
  oxide: [0x674b32, 0.49, 0.44],
  retainer: [0x404844, 0.57, 0.35],
  ridge: [0x70716a, 0.48, 0.61],
  witness: [0xb3793b, 0.66, 0.2],
  keeper: [0x565855, 0.55, 0.48],
  shell: [0x2b3435, 0.55, 0.41],
  graphite: [0x222623, 0.63, 0.23],
  clamp: [0x59615f, 0.52, 0.55],
  gasket: [0x101514, 0.68, 0.06],
  steelBlue: [0x424e54, 0.58, 0.46],
  recess: [0x050a12, 0.91, 0.02],
  seal: [0x171c20, 0.76, 0],
  carbon: [0x161e29, 0.64, 6],
  glaze: [0x163b46, 0.142, 5.5],
  fabric: [0x253038, 0.68, 6.4],
  stitch: [0x4c4b42, 0.54, 0.23],
  lamp: [0xd6e8d6, 0.34, 2],
  attitude: [0x121d25, 0.28, 7.1],
  propulsion: [0x151e22, 0.29, 7.2],
  matte: [0x101923, 0.72, 7],
  black: [0x1f272e, 0.49, 0.21],
  alloy: [0x81817c, 0.49, 0.65],
  gunmetal: [0x404646, 0.51, 0.58],
  nickel: [0xa7a39c, 0.39, 0.85],
} as const satisfies Record<string, Coating>

export function coatings(scene: Scene, camera: Camera, root: TransformNode) {
  const pipeline = pipelineOf(scene)
  if (!pipeline) throw Error('The flight deck requires the scene lighting pipeline.')
  const frame = ['worldViewProjection', 'world', 'sun', 'sunLight', 'eye', 'stretch', 'reveal']
  const screens = ['instrumentsLight', 'maneuverLight']
  const shell = new ShaderMaterial('Flight deck · anodized alloys', scene, shellSkin, {
    shaderLanguage: ShaderLanguage.WGSL,
    attributes: ['position', 'normal', 'color', 'uv', 'uv2', 'bent', 'transfer'],
    samplers: screens,
    uniforms: [...frame, 'entry', 'power', 'lights', 'tones'],
  })
  surfaceMaterial(shell, 'solid')
  const pane = overlay('Flight deck · laminated glass', scene, canopy, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: [...frame, 'flux', 'surfaceState', 'chips', 'chipCount'],
    samplers: [...screens, 'outside', 'surfaceGuide', 'canopyFilm', 'thickness', 'rime'],
  }, Constants.ALPHA_PREMULTIPLIED)
  const surfaces = [shell, pane]
  const harden = pipeline.soften(pane)
  const disconnect = connectDeck(root, scene, surfaces)
  const key = new Vector3(), eye = new Vector3(), beam = new Vector3()
  const inverse = new Quaternion()
  const film = pressureGlass(scene, pane, pipeline)
  const overcast = new RawCubeTexture(
    scene,
    Array.from({ length: 6 }, () => new Uint8Array([112, 128, 142, 255])),
    1,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    false,
  )
  function illuminate(lamps: Lamp[]) {
    const xyz = new Array<number>(8).fill(0),
      tones = new Array<number>(8).fill(0)
    lamps.slice(0, 2).forEach(({ at, size, coat: [rgb, , kind] }, i) => {
      xyz.splice(4 * i, 4, ...at, size)
      tones.splice(4 * i, 4, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, kind)
    })
    shell.setArray4('lights', xyz).setArray4('tones', tones)
  }
  const update = (throttle: number, sun: Vector3, stretch: Vector3, reveal: number, entry: number,
    solar: Vector3, sample?: Tick, shelter = 0, panel = 0) => {
    // Only the weathered pane needs the external probe. The shell shares
    // the frame's material lighting even while the cube is warming.
    const cube = pipeline.frame.sky
    pane.setTexture('outside', cube?.isReady() ? cube : overcast)
    film.update(sample, shelter, panel)
    shell.setFloat('entry', entry).setFloat('power', throttle)
    beam.copyFrom(solar).scaleInPlace(5.6 / 2.65)
    Vector3.TransformNormalToRef(sun, camera.getViewMatrix(), key)
    // Keep the light in world space and the observer at the physical eye
    // while the host pitches and translates the deck during a camera move.
    if (root.rotationQuaternion) inverse.copyFrom(root.rotationQuaternion)
    else Quaternion.FromEulerAnglesToRef(root.rotation.x, root.rotation.y, root.rotation.z, inverse)
    inverse.conjugateInPlace()
    root.position.negateToRef(eye)
    eye.rotateByQuaternionToRef(inverse, eye)
    key.rotateByQuaternionToRef(inverse, key).normalize()
    for (const m of surfaces) {
      m.setVector3('sunLight', beam)
        .setVector3('sun', key)
        .setVector3('stretch', stretch)
        .setVector3('eye', eye)
        .setFloat('reveal', m === pane ? reveal * (1 - panel) : reveal)
    }
  }
  return {
    shell,
    pane,
    update,
    illuminate,
    dispose() {
      disconnect()
      harden()
      film.dispose()
      overcast.dispose()
      for (const m of surfaces) m.dispose()
    },
  }
}
