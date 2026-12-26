import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { observedAt } from '../transmission/observation.ts'
import { bathymetry } from './bathymetry'
import { vertexSource, fragmentSource } from './material'
import {
  createSpectrum,
  packWaves,
  swellCount,
  packBands,
  rippleCurrent,
  bands as scales,
  tileSize,
  type OceanFrame,
} from './waves'
import { createSpray } from './spray'
import { createSpindrift } from './spindrift'

export type { OceanFrame } from './waves'

// A single index buffer grows from centimetres at the contact point to
// kilometre-scale rings beyond the haze. No clipmap cracks or moving seams.
function sheet(scene: Scene, parent: TransformNode) {
  const rings = 274,
    segments = 224
  const positions = new Float32Array((1 + rings * segments) * 3)
  const indices = new Uint16Array((rings * 2 - 1) * segments * 3)
  let head = 0
  for (let r = 0; r < rings; r++) {
    const radius = 8 * Math.expm1((Math.log1p(25600 / 8) * (r + 1)) / rings)
    const row = r * segments + 1
    for (let i = 0; i < segments; i++) {
      const theta = (Math.PI * 2 * i) / segments
      const a = row + i,
        b = row + ((i + 1) % segments)
      positions[a * 3] = radius * Math.sin(theta)
      positions[a * 3 + 2] = radius * Math.cos(theta)
      indices[head++] = r ? a - segments : 0
      indices[head++] = a
      indices[head++] = b
      if (r) {
        indices[head++] = a - segments
        indices[head++] = b
        indices[head++] = b - segments
      }
    }
  }
  const ocean = new Mesh('Open water', scene)
  ocean.setVerticesData('position', positions)
  ocean.setIndices(indices)
  ocean.parent = parent
  ocean.isPickable = false
  ocean.alwaysSelectAsActiveMesh = true
  return ocean
}

function spectrumPair(scene: Scene, water: ShaderMaterial) {
  const advance = createSpectrum()
  function band() {
    const buffer = new Uint8Array(tileSize * tileSize * 4)
    const texture = new RawTexture(
      buffer,
      tileSize,
      tileSize,
      Constants.TEXTUREFORMAT_RGBA,
      scene,
      true,
      false,
      Texture.TRILINEAR_SAMPLINGMODE,
    )
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE
    texture.anisotropicFilteringLevel = 2
    return { texture, buffer }
  }
  let early = band(),
    late = band()
  // Blend neighboring spectra between simulation samples, including pauses.
  const hz = 16
  let frame = NaN
  function sample(
    { texture, buffer }: ReturnType<typeof band>,
    tick: number,
    wind: OceanFrame['wind'],
  ) {
    advance(buffer, tick / hz, wind[0], wind[2])
    texture.update(buffer)
  }
  return {
    update(time: number, wind: OceanFrame['wind']) {
      const tick = Math.floor(time * hz)
      if (frame !== tick) {
        if (tick === frame + 1) {
          const previous = early
          early = late
          late = previous
        } else sample(early, tick, wind)
        sample(late, tick + 1, wind)
        water.setTexture('early', early.texture).setTexture('late', late.texture)
        frame = tick
      }
      return time * hz - tick
    },
    dispose() {
      early.texture.dispose()
      late.texture.dispose()
    },
  }
}

// The mirror sees only the opaque craft. It never sees the sea, exhaust,
// particles, the station or another capture. Unregister it away from the hull.
function reflection(scene: Scene, root: TransformNode, mesh: Mesh, water: ShaderMaterial) {
  const mirror = new MirrorTexture(
    'Hull mirror',
    // WebGL 1 only generates mipmaps for power-of-two textures.
    scene.getEngine().version > 1 ? 384 : 256,
    scene,
    true,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  mirror.mirrorPlane = new Plane(0, -1, 0, 0)
  mirror.clearColor = new Color4(0, 0, 0, 0)
  mirror.renderParticles = false
  mirror.useCameraPostProcesses = false
  mirror.wrapU = mirror.wrapV = Texture.CLAMP_ADDRESSMODE
  mirror.renderList = []
  water.setTexture('mirrorMap', mirror)
  const unregister = () => {
    const at = scene.customRenderTargets.indexOf(mirror)
    if (at >= 0) scene.customRenderTargets.splice(at, 1)
  }
  const observer = root.onEnabledStateChangedObservable.add((enabled) => {
    if (!enabled) unregister()
  })
  let hull = scene.getTransformNodeByName('KESTREL')
  const axis = new Vector3(),
    nose = Vector3.Right()
  let strength = 0
  // A local sky probe can render the ocean. Do not feed a previous
  // image of the spacecraft back into the spacecraft's own reflection.
  mesh.onBeforeRenderObservable.add(() => {
    const engine = scene.getEngine()
    const main =
      engine.getRenderWidth() === engine.getRenderWidth(true) &&
      engine.getRenderHeight() === engine.getRenderHeight(true)
    water.setFloat('mirrorAmount', main ? strength : 0)
  })
  return {
    update(clearance: number) {
      hull ??= scene.getTransformNodeByName('KESTREL')
      if (hull?.isEnabled()) hull.getDirectionToRef(nose, axis)
      else axis.setAll(0)
      water.setVector3('hullAxis', axis)
      if (!hull?.isEnabled() || !root.isEnabled() || clearance > 100) {
        unregister()
        strength = 0
        return
      }
      if (!scene.customRenderTargets.includes(mirror)) {
        mirror.renderList = hull
          .getChildMeshes(false)
          .filter((m) => m.isVisible && !!m.material && !m.material.needAlphaBlendingForMesh(m))
        scene.customRenderTargets.push(mirror)
      }
      mirror.mirrorPlane.d = root.position.y
      strength = Math.min(1, (100 - clearance) / 45)
    },
    dispose() {
      observer.remove()
      unregister()
      mirror.dispose()
    },
  }
}

export function createOcean(scene: Scene) {
  const root = new TransformNode('Sea level', scene)
  const mesh = sheet(scene, root)
  const water = new ShaderMaterial(
    'Swell and whitecaps',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: [
        'world',
        'worldViewProjection',
        'cameraPosition',
        'sun',
        'seaState',
        'washOrigin',
        'washPhase',
        'swells',
        'drift',
        'airflow',
        'impact',
        'contactPoint',
        'viewport',
        'skyFog',
        'mirrorAmount',
        'shelfBox',
        'shallowsBox',
        'shoreOrigin',
        'hullAxis',
      ],
      samplers: ['washMap', 'early', 'late', 'mirrorMap', 'shelf', 'shallows'],
    },
  )
  mesh.material = water
  water.backFaceCulling = false
  const spray = createSpray(scene, root)
  const spindrift = createSpindrift(scene, root, water)
  const coast = bathymetry(scene, water)
  const shoreOrigin = new Vector2()
  const bands = spectrumPair(scene, water)
  const current = rippleCurrent()
  const hull = reflection(scene, root, mesh, water)
  const packed = Array<number>(swellCount * 4).fill(0)
  const params = new Vector4(),
    impact = new Vector4()
  const drift = Array<number>(scales.length * 4 + 4).fill(0),
    viewport = new Vector2(),
    flow = new Vector2()
  const wind = new Vector3(),
    point = new Vector2(),
    contactAt = new Vector2()
  const fog = new Vector3(0.578, 0.711, 0.764)
  let lastImpact: number | undefined
  function update(state: OceanFrame) {
    if (!state.tick) {
      const tick = observedAt(state.wind, state.contact?.time ?? state.time)
      if (tick) state = { ...state, tick }
    }
    const { time, offset, clearance } = state
    const contact = state.contact && time >= state.contact.time ? state.contact : undefined
    const engine = scene.getEngine()
    // Once the descent solver latches contact the rigid body stays at
    // that wave phase. Spray and wind can still decay in visual time.
    const height = packWaves(packed, { time: contact?.time ?? time, offset, waves: state.waves })
    const blend = bands.update(time, state.wind)
    const age = contact ? Math.max(0, time - contact.time) : 0
    if (lastImpact !== contact?.time) {
      contactAt.set(...offset)
      lastImpact = contact?.time
    }
    if (contact) point.set(contactAt.x - offset[0], contactAt.y - offset[1])
    else point.setAll(0)
    const wash = spindrift.update(state, packed)
    wind.set(...state.wind)
    const strength = contact ? Math.min(1.68, 0.43 + Math.abs(contact.speed) * 0.084) : 0
    impact.set(age, strength, height, clearance)
    packBands(drift, state, current(state))
    params.set(time, blend, Math.min(1, Math.hypot(wind.x, wind.z) / 16), wash)
    water
      .setVector2('shoreOrigin', shoreOrigin.set(...offset))
      .setArray4('swells', packed)
      .setVector4('seaState', params)
      .setVector4('impact', impact)
      .setVector2('contactPoint', point)
      .setVector3('sun', state.sun)
      .setVector3('skyFog', fog)
      .setArray4('drift', drift)
      .setVector2('airflow', flow.set(wind.x, wind.z))
      .setVector2('viewport', viewport.set(engine.getRenderWidth(), engine.getRenderHeight()))
    hull.update(clearance)
    spray.update(impact, point, wind)
  }
  return {
    root,
    update,
    setSeabed: coast.set,
    dispose() {
      coast.dispose()
      hull.dispose()
      bands.dispose()
      spray.dispose()
      spindrift.dispose()
      water.dispose()
      root.dispose()
    },
  }
}
