import { coarsen, gather } from '../light/coarse'
import type { Theme } from '../simulation/worlds'
import { planTerminal } from '../copper/planning'
import { planArctic } from './arcticPlanning'
import { planPort } from './planning'
import { stand } from './fabrication'

/** One simple shape and all the places where it stands, in metres around the
 * middle of the port. */
export type Block = {
  position: Float32Array
  normal: Float32Array
  color: Float32Array
  index: Uint32Array
  matrix: Float32Array
}

/** Metres. What has a smaller radius is left out. */
const least = 5
/** Metres. Vertices closer than this become one, on small things closer than
 * a third of the radius. */
const cell = 4

/** What a port looks like until it is built. Needs no graphics card, so any
 * thread can make it, and takes about a second. */
export function skyline(theme: Theme): Block[] {
  const { works, yard } =
    theme === 'ice' ? planArctic() : theme === 'badlands' ? planTerminal() : planPort()
  const blocks: Block[] = []
  const add = (g: typeof works.g, matrix: Float32Array) => {
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < g.pos.length; i++) {
      low[i % 3] = Math.min(low[i % 3], g.pos[i])
      high[i % 3] = Math.max(high[i % 3], g.pos[i])
    }
    const radius = Math.hypot(...high.map((v, a) => v - low[a])) / 2
    if (!(radius > least)) return
    const { index, source } = coarsen(g.pos, g.norm, g.idx, Math.min(cell, radius / 3))
    // Many vertices are left without a triangle.
    const used = [...new Set(index)],
      to = new Uint32Array(source.length)
    used.forEach((v, i) => (to[v] = i))
    const from = Uint32Array.from(used, (v) => source[v])
    const color = gather(g.shades, 4, from)
    for (let i = 3; i < color.length; i += 4) color[i] = 1
    blocks.push({
      position: gather(g.pos, 3, from),
      normal: gather(g.norm, 3, from),
      color,
      index: index.map((v) => to[v]),
      matrix,
    })
  }
  add(works.g, stand([[0, 0, 0]]))
  // What moves is not where it was planned.
  for (const { g, poses, tracks } of yard.parts()) if (!tracks) add(g.g, stand(poses))
  return blocks
}
