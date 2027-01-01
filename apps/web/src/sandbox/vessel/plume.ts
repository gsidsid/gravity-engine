import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { airflowOf } from '../particles/airflow'
import { createExhaust } from '../particles/exhaust'
import { mainEngine } from '../particles/nozzle'
import { drives } from './drives'
import { navigation, runningLights } from './navigation'
import { visibility } from './reveal'
import type { HullShape } from './shape'

export function exhaust(scene: Scene, parent: TransformNode, shape: HullShape) {
  const lamps = navigation(parent, runningLights(shape), true)
  const gas = createExhaust(
    scene,
    parent,
    'Kestrel • engine exhaust',
    mainEngine,
    drives.map(([at, radius]) => ({ at, radius: radius * .92, direction: [-1, 0, 0] })),
  )
  const material = gas.mesh.material
  return {
    light: lamps.place,
    update(seconds: number, power: number, beaconTime = seconds, exits?: readonly number[]) {
      lamps.update(beaconTime)
      // Skip idle weather and expansion. A falling edge still disables
      // the volume, including the frame the stern breaks away.
      if (exits) power = Math.max(0, ...exits)
      if (power <= .001 && !gas.mesh.isEnabled(false)) return
      gas.update(seconds, power, airflowOf(scene), exits)
      // Only attenuate the emission. Keep the measured pressure for the
      // physical expansion and shock spacing.
      if (power > .001 && material instanceof ShaderMaterial)
        material.setFloat('hullReveal', visibility(parent) * Math.sqrt(power))
    },
    dispose() {
      gas.dispose()
      lamps.dispose()
    },
  }
}
