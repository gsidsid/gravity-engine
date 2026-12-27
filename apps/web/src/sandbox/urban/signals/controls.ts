import { worksMesh } from '../../port/upload'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import { EMBER } from '../../light/embers'
import { pipelineOf } from '../../light/pipeline'
import type { Facilities } from '../../metropolis/intercity'
import { Works } from '../../port/kit'
import { place } from '../batches'
import type { Ward } from '../chart'
import { amber, green, red, walk, walkPhase } from './cycle'
import { lenses, line, mast, signalLight, signalPost } from './post'

const limit = 52
const lamp = [
  [4.24, 0.119, 0.042],
  [1.973, 0.813, 0.046],
  [0.066, 1.292, 0.711],
]

// A small static stock and four replaceable lens plates. Neither a fresh
// material nor a mesh is allocated as a light changes. Both corner posts
// are always issued together, even at the edge of the visibility budget.
export function* controls(
  root: TransformNode,
  garage: TransformNode,
  theme: PortTheme,
  kit: Facilities,
) {
  function* make(index: number) {
    const g = new Works()
    if (index < 0) signalPost(g, theme, index === -2)
    else signalLight(g, index)
    const mesh = yield* worksMesh(g, kit.material, garage, 'Urban • crossing ' + index)
    mesh.metadata = { skipRadiance: true, city: true }
    mesh.isVisible = false
    mesh.parent = root
    mesh.alwaysSelectAsActiveMesh = true
    mesh.doNotSyncBoundingInfo = true
    mesh.isPickable = false
    const matrix = new Float32Array(limit * 16)
    mesh.thinInstanceSetBuffer('matrix', matrix, 16, false)
    let count = 0
    return {
      add(x: number, y: number, z: number, c: number, s: number) {
        place(matrix, 16 * count++, x, y, z, c, s)
      },
      finish() {
        mesh.isVisible = count > 0
        mesh.thinInstanceCount = count
        if (count) mesh.thinInstanceBufferUpdated('matrix')
        count = 0
      },
      dispose: () => mesh.dispose(false, false),
    }
  }
  const post = yield* make(-1)
  const close = yield* make(-2)
  const lights: (typeof post)[] = []
  for (let i = 0; i < 4; i++) lights.push(yield* make(i))
  const all = [post, close, ...lights]
  const pipeline = pipelineOf(root.getScene())
  const haze = { root, count: 0, data: new Float32Array(limit * EMBER) }
  pipeline?.haze.local.add(haze)
  let time = 0,
    count = 0
  return {
    begin(seconds: number) {
      count = 0
      haze.count = 0
      time = seconds
    },
    visit(w: Ward, d2: number) {
      if (count >= limit) return
      const t = walkPhase(w, time)
      const state = t < walk ? 3 : t < green || t >= red ? 0 : t >= amber ? 1 : 2
      const index = state === 3 ? 0 : state
      const stock = d2 < 54 ** 2 ? close : post
      const color = lamp[index]
      for (let k = -1; k <= 1; k += 2) {
        const c = k * w[6],
          s = k * w[7]
        const x = w[0] + c * mast[0] + s * mast[1]
        const z = w[1] - s * mast[0] + c * mast[1]
        stock.add(x, w[4], z, c, s)
        lights[state].add(x, w[4], z, c, s)
        count++
        if (!pipeline) continue
        const { data } = haze
        let j = EMBER * haze.count++
        data[j++] = x + s * lenses[index] - c * 0.245
        data[j++] = w[4] + line
        data[j++] = z + c * lenses[index] + s * 0.245
        data[j++] = [176, 235, 253][index]
        data[j++] = color[0]
        data[j++] = color[1]
        data[j++] = color[2]
        data[j++] = 0.154
        data[j++] = -0.968 * c
        data[j++] = -0.167
        data[j++] = 0.968 * s
        data[j] = 0
      }
    },
    finish() {
      for (const batch of all) batch.finish()
    },
    dispose() {
      pipeline?.haze.local.delete(haze)
      for (const batch of all) batch.dispose()
    },
  }
}
