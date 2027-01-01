import { zero } from '../simulation/frames.ts'
import { trimPorts } from '../simulation/installation.ts'
import { mount } from '../vessel/fittings'
import { installPropulsion, removePropulsion } from '../optics/propulsion'
import { visibility } from '../vessel/reveal'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Shell, add, mul, along } from '../vessel/geometry'
import { uploadPlate, uploadShell } from '../vessel/upload'
import { stock } from '../vessel/stock.ts'
import { vesselCoating } from '../vessel/environment'
import { flightPaint as p } from '../vessel/finish'
import { airflowOf } from '../particles/airflow'
import { createExhaust } from '../particles/exhaust'
import { attitudeJet } from '../particles/nozzle'
import { pipelineOf } from '../light/pipeline'

import { layout, exitPoint, type Port } from './layout'
export { layout, exitPoint } from './layout'

function hardware(g: Shell, port: Port) {
  const direction = port.direction
  const at = exitPoint(port)
  const seat = add(at, mul(direction, -0.482))
  const axis = along([0, 0, 0], direction)
  // Socket is below the ceramic skin. A stepped flange seals the
  // pressure boundary and keeps the bell clear of the curved shoulder.
  g.turn(
    p.graphite,
    seat,
    [
      [-0.226, 0.313],
      [-0.068, 0.367],
      [0.141, 0.317],
      [0.196, 0.253],
      [0.202, 0.099],
      [-0.226, 0.099],
    ],
    16,
    axis,
  )
  g.band(p.tungsten, seat, 0.177, 0.248, 0.26, 0.181, 0.013, 16, axis)
  g.band(p.nickel, seat, 0.233, 0.256, 0.243, 0.199, 0.005, 16, axis)
  g.band(p.carbon, seat, 0.219, 0.336, 0.209, 0, 0.017, 16, axis)
  g.band(p.bronze, seat, 0.268, 0.288, 0.213, 0.194, 0.004, 16, axis)
  g.turn(
    p.steel,
    seat,
    [
      [0.314, 0.157],
      [0.359, 0.147],
      [0.465, 0.211],
      [0.484, 0.207],
      [0.484, 0.184],
      [0.333, 0.097],
    ],
    20,
    axis,
  )
  g.turn(
    p.shadow,
    seat,
    [
      [0.462, 0.176],
      [0.37, 0.12],
      [0.344, 0],
    ],
    20,
    axis,
  )
  g.band(p.nickel, seat, 0.445, 0.474, 0.221, 0.201, 0.005, 20, axis)
  return at
}

export function jetShell(ports = layout()) {
  const shell = new Shell(true)
  for (const port of ports) hardware(shell, port)
  return shell
}

function value(x: number) {
  return Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0
}

/** Render delivered, signed body torque. The actuator model owns valve timing. */
export function createThrusters(scene: Scene, root: TransformNode) {
  const shared = vesselCoating(root)
  const casing = shared ?? new StandardMaterial('Kestrel • reaction clusters', scene)
  if (casing instanceof StandardMaterial) {
    casing.specularColor = new Color3(0.25, 0.32, 0.39)
    casing.specularPower = 48
  }
  const valves = layout()
  const nozzles = valves.map(port => {
    return { at: exitPoint(port), direction: port.direction, radius: .19, command: port.command }
  })
  const ports = shared
    ? uploadPlate(stock.part('attitude jets') ?? jetShell(valves), 'attitude jets', root, scene, casing)
    : uploadShell(jetShell(valves), 'Kestrel • attitude jets', root, scene, casing)
  mount(root, ports, 'position', nozzles.map(n => n.at))
  // The four translation manifolds share the signed valves' draw.
  // The extra boxes are indexed only while translation is active.
  const pods = trimPorts.map(m => ({ at:m.at_m, direction:zero, radius:.19 }))
  const puffs = createExhaust(scene, root, 'Kestrel • attitude jets, gas', attitudeJet, [...nozzles,...pods], { recess: .2, small: true })
  mount(root, puffs.mesh, 'color')
  const output = [0, 0, 0]
  const opened = new Array<number>(valves.length+pods.length).fill(0)
  const noTrim = nozzles.length * 36
  puffs.mesh.subMeshes[0].indexCount = noTrim
  const lights = installPropulsion(scene, root, pipelineOf(scene)?.lamps, (t, jets, exits, translation) => {
    for (let i = 0; i < 3; i++) output[i] = value(jets[i])
    const part = puffs.mesh.subMeshes[0]
    if (translation) {
      for (let i=0; i<valves.length; i++) {
        const [x,y,z] = valves[i].command
        opened[i] = exits?.[i] ?? Math.max(0,x*output[0]+y*output[1]+z*output[2])
      }
      for (let i=0; i<pods.length; i++) opened[valves.length+i] = translation.levels[i] ?? 0
      part.indexCount = puffs.mesh.getTotalIndices()
      puffs.update(t, translation.direction, airflowOf(scene), opened)
      return
    }
    if (part.indexCount !== noTrim) part.indexCount = noTrim
    puffs.update(t, output, airflowOf(scene), exits)
    // A valve pulse covers only a fraction of the shutter interval.
    const peak = exits ? Math.max(0, ...exits) : Math.max(Math.abs(output[0]), Math.abs(output[1]), Math.abs(output[2]))
    if (peak > .001 && puffs.mesh.material instanceof ShaderMaterial)
      puffs.mesh.material.setFloat('hullReveal', visibility(root) * Math.sqrt(peak))
  })
  const frame = scene.onBeforeRenderObservable.add(lights.flush)
  return {
    update: lights.stage,
    dispose() {
      frame.remove()
      removePropulsion(scene, lights)
      puffs.dispose()
      ports.dispose()
      if (!shared) casing.dispose()
    },
  }
}
