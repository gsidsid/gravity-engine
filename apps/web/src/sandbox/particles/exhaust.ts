import { Constants } from '@babylonjs/core/Engines/constants'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { overlay } from '../renderer/overlay'
import { pipelineOf } from '../light/pipeline'
import { registerReveal, visibility } from '../vessel/reveal'
import type { V } from '../vessel/geometry'
import { prepareIgnition } from './ignition'
import { plume } from './exhaust.wgsl'
import { turbulenceOf } from './noise'
import { expand, type Engine } from './nozzle'

// Burning gas behind a nozzle, integrated along each view ray. In air it is a
// thin bright skin of mixing gas around a nearly clear stream, with a glowing
// diamond where each shock closes. In vacuum it is a wide, faint bell. Both
// come from the same numbers (nozzle.ts) and fade into each other.

export type Nozzle = {
  at: V
  /** Unit direction of the gas in the parent's axes, or zero for
   * ports whose common direction is supplied with each command. */
  direction: V
  radius: number
  /** Signed command that opens this jet. Engines leave it out. */
  command?: V
}

const corners: [number, number, number][] = []
for (const x of [0, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push([x, y, z])
const faces: [V, number[]][] = [
  [[-1, 0, 0], [0, 1, 3, 2]],
  [[1, 0, 0], [4, 6, 7, 5]],
  [[0, -1, 0], [0, 4, 5, 1]],
  [[0, 1, 0], [2, 3, 7, 6]],
  [[0, 0, -1], [0, 2, 6, 4]],
  [[0, 0, 1], [1, 5, 7, 3]],
]

export type Weathered = { pressure_pa: number; density_kg_m3: number }

export function createExhaust(
  scene: Scene,
  parent: TransformNode,
  name: string,
  engine: Engine,
  nozzles: readonly Nozzle[],
  { recess = 0.35, small = false } = {},
) {
  const material = overlay(name, scene, plume, {
    attributes: ['position', 'normal', 'color', 'tangent', 'heading'],
    uniforms: [
      'world', 'viewProjection', 'eyePosition', 'command', 'box', 'recess', 'gas', 'air',
      'sunward', 'sunLight', 'hullReveal', 'small', 'outletPower',
    ],
    samplers: ['eddies', 'surfaceGuide'],
  }, Constants.ALPHA_PREMULTIPLIED)
  material.setTexture('eddies', turbulenceOf(scene))
  material.setFloat('recess', recess).setFloat('small', small ? 1 : 0)
  const pipeline = pipelineOf(scene)
  const release = pipeline?.soften(material)
  registerReveal(parent, material)
  const position: number[] = [], normal: number[] = [], center: number[] = [],
    order: number[] = [], heading: number[] = [], index: number[] = []
  nozzles.forEach((n, id) => {
    for (const [axis, quad] of faces) {
      const at = position.length / 3
      for (const c of quad) {
        position.push(...corners[c])
        normal.push(...axis)
        center.push(...n.at, n.radius)
        order.push(...(n.command ?? [0, 0, 0]), (id * 0.618034) % 1)
        heading.push(...n.direction)
      }
      index.push(at, at + 1, at + 2, at, at + 2, at + 3)
    }
  })
  const mesh = new Mesh(name, scene)
  mesh.setVerticesData('position', new Float32Array(position))
  mesh.setVerticesData('normal', new Float32Array(normal))
  mesh.setVerticesData('color', new Float32Array(center), false, 4)
  mesh.setVerticesData('tangent', new Float32Array(order), false, 4)
  mesh.setVerticesData('heading', new Float32Array(heading), false, 3)
  mesh.setIndices(index)
  mesh.parent = parent
  mesh.material = material
  mesh.isPickable = false
  // After every shadow, halo and pane that lies in it.
  mesh.alphaIndex = Infinity
  // The vertices are placed by the shader.
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  prepareIgnition(mesh, material)
  const box = new Vector4(), gas = new Vector4(), air = new Vector4(), command = new Vector3()
  const exits = new Array<number>(20).fill(0)
  let frame = 0
  return {
    mesh,
    /** Throttle 0 to 1 for engines, or signed commands for jets. */
    update(seconds: number, power: number | readonly number[], weather: Weathered, levels?: readonly number[]) {
      const jets = typeof power !== 'number'
      let level = jets ? Math.min(1, Math.max(...power.map(Math.abs))) : Math.min(1, Math.max(0, power))
      if (levels) {
        level = 0
        let changed = false
        for (let i=0; i<nozzles.length; i++) {
          const value = Number.isFinite(levels[i]) ? Math.min(1, Math.max(0, levels[i])) : 0
          if (exits[i] !== value) { exits[i] = value; changed = true }
          level = Math.max(level, value)
        }
        if (changed) material.setArray4('outletPower', exits)
        material.setFloat('hullReveal', visibility(parent)*Math.sqrt(level))
      }
      mesh.setEnabled(level > 0.001)
      if (level <= 0.001) return
      const g = expand(engine, level, weather.pressure_pa)
      const held = small ? 11 + 7 * level : Math.min(38, 15 + 20 * level + 2 * (g.settled - 0.6))
      const length = held * (1 - g.free) + (small ? 15 : 25) * g.free
      const width = (Math.max(1.3, g.settled * 1.4) + 0.06 * held + 1.2) * (1 - g.free) + length * 0.82 * g.free
      box.set(length, width, level, (jets ? 1 : 0) + (levels ? 2 : 0))
      gas.set(g.settled, g.cell, g.turn, g.free)
      air.set(Number.isFinite(seconds) ? seconds % 600 : 0, frame++ % 4096, g.ratio, weather.density_kg_m3)
      if (jets) command.set(power[0], power[1], power[2])
      material.setVector4('box', box).setVector4('gas', gas).setVector4('air', air).setVector3('command', command)
      material.setVector3('eyePosition', scene.activeCamera?.globalPosition ?? Vector3.ZeroReadOnly)
      if (pipeline) material.setVector3('sunward', pipeline.frame.sunward).setColor3('sunLight', pipeline.frame.sun)
    },
    dispose() {
      release?.()
      mesh.dispose()
      material.dispose()
    },
  }
}
