import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { EMBER } from '../../../light/embers'
import type { Lamp } from '../../../light/lamps'
import { pipelineOf } from '../../../light/pipeline'
import type { Shuttle } from './run'

const limit = 6
const white = [0.823, 1.048, 1.084]
const red = [3.953, 0.213, 0.047]

/** Both lamps carry a directional halo. Only the closest pair of skids
 * spill light onto the rails and shutter leaves. */
export function lighting(root: TransformNode) {
  const pipe = pipelineOf(root.getScene())
  if (!pipe) return
  const data = new Float32Array(limit * 4 * EMBER)
  const haze = { root, data, count: 0 }
  const beams: Lamp[] = Array.from({ length: 4 }, () => ({
    from: new Vector3(),
    to: new Vector3(),
    color: [0, 0, 0],
    radius: 0.34,
    reach: 0,
  }))
  pipe.haze.local.add(haze)
  for (const lamp of beams) pipe.lamps.add(lamp)
  const dispose = () => {
    pipe.haze.local.delete(haze)
    for (const lamp of beams) pipe.lamps.delete(lamp)
  }
  root.onDisposeObservable.addOnce(dispose)

  function update(visible: Shuttle[]) {
    const world = root.getWorldMatrix().m
    haze.count = 0
    for (const lamp of beams) lamp.reach = 0
    for (let i = 0; i < Math.min(visible.length, limit); i++) {
      const p = visible[i]
      if (p.range >= 144 ** 2) break
      for (let end = 0; end < 2; end++) {
        const d = end ? -p.direction : p.direction
        const dx = d * p.c,
          dz = -d * p.s
        const x = p.x + 6.461 * dx,
          y = p.y + 0.394,
          z = p.z + 6.461 * dz
        const color = end ? red : white
        const power = end ? 16 + 64 * p.brake : 460 - 150 * p.brake
        const focus = end ? 0.764 : 0.942
        for (let hand = -1; hand <= 1; hand += 2) {
          let j = haze.count++ * EMBER
          data[j++] = x + hand * 0.74 * p.s
          data[j++] = y
          data[j++] = z + hand * 0.74 * p.c
          data[j++] = power
          data[j++] = color[0]
          data[j++] = color[1]
          data[j++] = color[2]
          data[j++] = end ? 0.102 : 0.137
          data[j++] = focus * dx
          data[j++] = -0.099
          data[j++] = focus * dz
          data[j] = 0
        }
        if (i > 1 || p.range > 68 ** 2) continue
        const light = beams[2 * i + end]
        // Keep the filament on this side of the lift at the stops.
        const length = end ? 0.41 : Math.min(2.86, p.clearance - 0.084)
        light.from.set(x + world[12], y + world[13], z + world[14])
        light.to.set(
          light.from.x + dx * length,
          light.from.y - 0.08 * length,
          light.from.z + dz * length,
        )
        light.reach = end ? 2.8 : 3.94 + length * 0.74
        for (let k = 0; k < 3; k++) light.color[k] = color[k] * power * 0.000058
      }
    }
  }
  return { update, dispose }
}
