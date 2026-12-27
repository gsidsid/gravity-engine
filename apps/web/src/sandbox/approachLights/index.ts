import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Tick } from '../simulation/schema'
import type { PortTheme } from '../berths/reserve'
import { selectedStand, rise, apronDatum, type receiving } from '../berths/operations'
import { survey, atmosphere, guidanceColor, smooth, daylight } from './survey'
import { vertexSource, fragmentSource, optics } from './light'

export function approachLights(
  scene: Scene,
  root: TransformNode,
  theme: PortTheme,
  dispatch?: ReturnType<typeof receiving>,
) {
  // Daytime regions never allocate a shader, buffers or any uniforms.
  // Hide the current batch temporarily during instrument transitions.
  let lamps: ReturnType<typeof batch> | undefined
  function update(t: Tick, seconds: number, sunY: number, panel: number, share = 1) {
    if (sunY >= daylight || panel >= 0.98 || !t.air?.environment) {
      lamps?.hide()
      return
    }
    lamps ??= batch(scene, root, theme, dispatch)
    lamps.update(t, seconds, sunY, panel, share)
  }
  return {
    update,
    dispose() {
      lamps?.dispose()
      lamps = undefined
    },
  }
}

function batch(
  scene: Scene,
  root: TransformNode,
  theme: PortTheme,
  dispatch?: ReturnType<typeof receiving>,
) {
  let current: string | undefined
  let selected: ReturnType<typeof selectedStand>
  const shader = new ShaderMaterial(
    'Approach • optical transfer',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'color', 'axis', 'corner', 'pulse'],
      uniforms: ['worldView', 'projection', 'air', 'control', 'guide'],
      needAlphaBlending: true,
    },
  )
  shader.disableDepthWrite = true
  shader.backFaceCulling = false
  shader.alphaMode = Constants.ALPHA_ONEONE
  const air = new Vector4(),
    control = new Vector4(),
    guide = new Vector4()
  let mesh: Mesh | undefined
  function update(t: Tick, seconds: number, sunY: number, panel: number, share = 1) {
    const env = t.air?.environment
    if (!env) return
    const night = atmosphere(sunY, env.visibility_m, env.cloud, env.precipitation)
    const id = t.setup.stand
    if (!mesh || current !== id) {
      selected = selectedStand(t.setup)
      current = id
      mesh?.dispose()
      mesh = new Mesh('Approach • threshold and shafts', scene)
      mesh.parent = root
      mesh.material = shader
      mesh.metadata = { skipRadiance: true }
      mesh.isPickable = false
      mesh.alwaysSelectAsActiveMesh = true
      const { pos, color, axis, corner, pulse, indices } = optics(survey(theme, selected))
      mesh.setVerticesData('position', pos)
      mesh.setVerticesData('color', color, false, 4)
      mesh.setVerticesData('axis', axis, false, 4)
      mesh.setVerticesData('corner', corner, false, 4)
      mesh.setVerticesData('pulse', pulse, false, 3)
      mesh.setIndices(indices)
    }
    mesh.setEnabled(true)
    const b = selected
    const [x, z] = env.offset_m
    const y = t.craft.altitude_m - apronDatum
    const bay = b?.type === 'bay' ? dispatch?.at(b.ordinal - 1) : undefined
    const lift = bay ? bay.lift * (bay.bay.capital?.hoist ?? rise) : 0
    const rgb = b ? guidanceColor(b, x, y, z, bay?.open ?? 0) : 0xffffff
    const h = y - (b?.deck ?? 0)
    const clearance = b?.capital?.roof ?? 100
    const active = t.air?.crashed || t.air?.landed ? 0 : 1
    const shield = bay ? smooth(clearance - 9, clearance + 49, y) : 1
    const response = active * smooth(2, 16, h)
    air.set(night.dark, night.extinction, night.scatter, share * (1 - smooth(0.33, 0.98, panel)))
    control.set(seconds % (((Math.PI * 2) / 4.5) * 4096), response, lift, b ? 1 : 0)
    guide.set((rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, shield)
    shader.setVector4('air', air)
    shader.setVector4('control', control)
    shader.setVector4('guide', guide)
  }
  return {
    update,
    hide() {
      mesh?.setEnabled(false)
    },
    dispose() {
      mesh?.dispose()
      shader.dispose()
    },
  }
}
