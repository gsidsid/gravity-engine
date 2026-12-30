import { discharges } from '../citykit/effluent'
import type { Air } from '../citykit/effluent/ports'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { PortTheme } from '../berths/reserve'
import { fall } from '../land/curve'
import type { Eye } from '../metropolis/intercity'
import { column, release } from '../streetscape/emissions'
import { uploadShell } from '../vessel/upload'
import type { Streets } from './batches'

// There can be hundreds of thousands of vents under the flight. Keep
// only the closest visible outlets. They use the same volumetric column,
// sun, wind and condensate physics as the original industrial districts.
const limit = 27
export function exchangers(root: TransformNode, streets: Streets, theme: PortTheme, entry?: { share: number }) {
  const scene = root.getScene()
  const buildings = discharges(root, streets, theme, entry)
  const vapour = release(scene, { theme })
  const transforms = new Float32Array(limit * 16)
  const cycles = new Float32Array(limit * 4)
  const distances = new Float64Array(limit)
  for (let i = 0; i < transforms.length; i += 16)
    transforms[i] = transforms[i + 5] = transforms[i + 10] = transforms[i + 15] = 1

  let object: Mesh | undefined
  let eye: Eye
  let count = 0, last = 0
  function begin(position: Eye) {
    buildings.begin(position)
    eye = position
    count = last = 0
  }
  function offer(x: number, y: number, z: number, scale: number) {
    const horizontal = (x - eye.x) ** 2 + (z - eye.z) ** 2
    const d = horizontal + (y + 6 - eye.y) ** 2
    if (d > 644 ** 2 || (count === limit && d >= distances[last])) return
    if (d > 49 ** 2 && !streets.visible(x, y + 8, z, 38)) return
    const i = count < limit ? count++ : last
    distances[i] = d
    transforms[i * 16 + 12] = x
    transforms[i * 16 + 13] = y - fall(Math.sqrt(horizontal))
    transforms[i * 16 + 14] = z
    // Clock phase belongs to the valve, not its temporary instance index.
    const a = Math.imul(Math.round(x * 8), 0x1e35a7bd) ^ Math.imul(Math.round(z * 8), 0x549956f3)
    cycles[4 * i] = ((a ^ (a >>> 14)) >>> 0) / 4294967808
    cycles[4 * i + 1] = Math.min(1.76, 1.14 * scale)
    if (count === limit) {
      last = 0
      for (let j = 1; j < count; j++) if (distances[j] > distances[last]) last = j
    }
  }
  function publish() {
    buildings.publish()
    if (!count) {
      object?.setEnabled(false)
      return
    }
    if (!object) {
      object = uploadShell(column(), 'City • district heat', root, scene, vapour.material())
      object.isPickable = false
      object.metadata = { skipRadiance: true }
      // The column is sheared by the wind in the shader. The moving
      // volume is culled above, before allocating its instance.
      object.alwaysSelectAsActiveMesh = true
      object.doNotSyncBoundingInfo = true
      object.thinInstanceSetBuffer('matrix', transforms, 16, false)
      object.thinInstanceSetBuffer('duty', cycles, 4, false)
      object.thinInstanceCount = count
    } else {
      object.thinInstanceCount = count
      object.thinInstanceBufferUpdated('matrix')
      object.thinInstanceBufferUpdated('duty')
    }
    object.setEnabled(true)
  }
  return {
    begin, offer, publish, roofs: buildings.offer,
    update(seconds: number, sun: Vector3, wind: readonly number[], air?: Air) {
      buildings.update(seconds, sun, wind, air)
      if (count) vapour.update(seconds, sun, wind)
    },
    dispose() {
      object?.dispose()
      buildings.dispose()
      vapour.dispose()
    },
  }
}
