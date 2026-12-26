import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Effect } from '@babylonjs/core/Materials/effect'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { size, turbulence } from './turbulence'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { PortTheme } from '../berths/reserve'
import { beaconSites, beamBearing } from '../berths/operations'
import { track, span, displacement } from '../berths/carriage'
import type { Tick } from '../simulation/schema'
import { sceneFormat, sceneOptics } from '../view/lensLight'
import { airFor } from '../view/weather'
import { flow } from './flow'
import { shutterWake } from '../optics/aerosol'
import { volume } from './volume'

export function extraction(scene: Scene, root: TransformNode, theme: PortTheme) {
  const engine = scene.getEngine()
  const camera = scene.activeCamera
  if (!camera || theme === 'alpine' || engine.version < 2) return
  const noise = new RawTexture3D(
    turbulence(),
    size,
    size,
    size,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  noise.name = 'Ventilation • boundary layer turbulence'
  noise.wrapU = noise.wrapV = noise.wrapR = Texture.WRAP_ADDRESSMODE
  Effect.ShadersStore.gravityExtractorFragmentShader = volume
  const view=sceneOptics(scene)
  const pass = new PostProcess(
    'Extractor flow',
    'gravityExtractor', {
    uniforms: [
      'inverseProjection',
      'packedFlow',
      'phaseShift',
      'cameraToLift',
      'eye',
      'jets',
      'foreJets',
      'belly',
      'clearanceM',
      'clipRange',
      'extent',
      'sun',
      'thrust',
      'nozzles',
      'ducts',
      'room',
      'shutter',
      'seams',
      'rails',
      'drift',
      'advection',
      'airflow',
      'settling',
      'warning',
    ],
    samplers: ['sceneDepth', 'turbulence'],
    size: view?.size ?? 1,
    samplingMode: Texture.BILINEAR_SAMPLINGMODE,
    engine,
    textureType: sceneFormat(scene),
  })
  const inverse = Matrix.Identity(),
    eye = Vector3.Zero(),
    cameraToLift = Matrix.Identity()
  const solar = scene.getLightByName('Sun') as DirectionalLight | null
  const sun = new Vector3(0, -1, 0)
  let sample: ReturnType<typeof flow>
  const wake=shutterWake()
  const positions = new Array<number>(16)
  let attached = false
  if(!view)pass.onSizeChangedObservable.add(() => {
    const input = pass.inputTexture
    if (!input.depthStencilTexture)
      input.createDepthStencilTexture(0, false, false, 1, Constants.TEXTUREFORMAT_DEPTH24)
  })
  pass.onApplyObservable.add((effect) => {
    if (!sample) return
    // The exhaust is local to the chamber. Resolve it before integrating
    // the exterior air, sharing the very same hull and cockpit depth.
    effect._bindTexture('sceneDepth',view?view.targets.depth:pass.inputTexture.depthStencilTexture)
    effect.setTexture('turbulence', noise)
    root.getWorldMatrix().invertToRef(inverse)
    camera.getWorldMatrix().multiplyToRef(inverse, cameraToLift)
    const {
      bay,
      deck,
      clearance,
      aperture,
      open,
      roof,
      seconds,
      strength,
      front,
      pull,
      x0,
      z0,
      jetX,
      jetZ,
      current,
      ducts,
    } = sample
    const { capital } = bay
    cameraToLift.getTranslationToRef(eye)
    eye.x -= bay.x
    eye.y -= deck
    eye.z -= bay.z
    if (solar) Vector3.TransformNormalToRef(solar.direction, inverse, sun).normalize().negateInPlace()
    const history=view?.history
    if(aperture>0)history?.trackDeck(root.getWorldMatrix().m[13]+deck)
    const lens=history?.projection??camera.getProjectionMatrix()
    lens.invertToRef(inverse)
    effect.setFloat('packedFlow', view?.transfer?1:0)
    effect.setFloat('phaseShift',history?.phase??0)
    effect.setMatrix('inverseProjection', inverse)
    effect.setMatrix('cameraToLift', cameraToLift)
    effect.setFloat2('clipRange', camera.minZ, camera.maxZ)
    effect.setVector3('eye', eye)
    effect.setVector3('sun', sun)
    effect.setFloat3('extent', capital?.u ?? 64, roof - deck, capital?.v ?? 64)
    effect.setFloat('clearanceM',clearance)
    // The surface pass follows each live nozzle and its lingering trail.
    // Only the landing pressure pulse is local to this room. Keep the
    // original in-flight source available on the direct fallback path.
    const floorWash=history && airFor(scene)?.followsJets ? sample.pressure : strength
    effect.setFloat4('thrust', seconds, floorWash, front, pull)
    effect.setFloat('settling', sample.age)
    effect.setFloat2('nozzles', x0, z0)
    effect.setFloat3('jets', jetX, jetZ, current)
    effect.setFloat2('foreJets', sample.jetForeX, sample.jetForeZ)
    effect.setFloat4('belly',sample.hullX,sample.hullZ,sample.belly?sample.headingX:0,sample.belly?sample.headingZ:0)
    effect.setFloat4('room', deck, aperture, open, theme === 'ice' ? 1 : 0)
    if (capital) {
      const x = displacement(capital, 0, open) - 0.5 * span(capital) + 22
      const y = track(capital, 0) - deck - 3.123
      const pitch = (2 * capital.v - 10) / (capital.leaves === 3 ? 14 : 12)
      effect.setFloat3('shutter', x, y, pitch)
    }
    const { cloud, drift } = sample
    effect.setFloat4('advection',drift.x,drift.z,drift.turbulence,drift.loose)
    effect.setFloat4('airflow',drift.east,drift.south,drift.up,cloud?.speed??0)
    if (cloud) {
      const { edge, spacing, last, outside, sill, step, end, scale, energy } = cloud
      effect.setFloat4('seams', edge, spacing, last, outside)
      effect.setFloat4('rails', sill - deck, step, end, scale)
      const corners = beaconSites(bay)
      effect.setFloat4('drift', drift.east, drift.south, energy, corners[0][1] - sill)
      for (let i = 0; i < corners.length; i++) {
        const angle = beamBearing(seconds, i)
        positions[4 * i] = corners[i][0] - bay.x
        positions[4 * i + 1] = corners[i][2] - bay.z
        positions[4 * i + 2] = Math.cos(angle)
        positions[4 * i + 3] = Math.sin(angle)
      }
      effect.setArray4('warning', positions)
      return
    }
    effect.setFloat4('drift', 0, 0, 0, 0)
    effect.setFloat4('ducts', ducts?.step ?? 0, ducts?.last ?? 0, ducts?.end ?? 0, ducts?.outer ?? 0)
  })
  return {
    update(t: Tick, power: number) {
      sample = root.isEnabled() ? flow(t, power, true, wake) : undefined
      const active = !!sample && pass.isReady()
      if (attached === active) return
      attached = active
      if (view) view.extractor=active?pass:undefined
      if (active) camera.attachPostProcess(pass,0)
      else camera.detachPostProcess(pass)
    },
    dispose() {
      if (view?.extractor===pass) view.extractor=undefined
      if (attached) camera.detachPostProcess(pass)
      pass.dispose()
      noise.dispose()
    },
  }
}
