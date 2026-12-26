import { coarsen, gather } from '../light/coarse'
import type { Theme } from '../simulation/worlds'
import { planTerminal } from '../copper/index'
import { planArctic } from './arctic'
import { planPort } from './index'
import { stand } from './fabrication'

/** A whole port as one simple mesh, in metres around its middle. */
export type Skyline = { position: Float32Array; normal: Float32Array; color: Float32Array; index: Uint32Array }

/** Things with a smaller radius than this are left out. */
const least = 5
/** Vertices closer than this become one, or a share of the radius on small
 * things. */
const cell = 4

/** What a port looks like before it is built, and from far away. Needs no
 * graphics card, so any thread can make it. */
export function skyline(theme: Theme): Skyline {
  const { works, yard } = theme === 'ice' ? planArctic() : theme === 'badlands' ? planTerminal() : planPort()
  const pieces: Skyline[] = []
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
    const position = gather(g.pos, 3, source),
      normal = gather(g.norm, 3, source),
      color = gather(g.shades, 4, source)
    for (let k = 0; k < matrix.length; k += 16) {
      const m = matrix.subarray(k, k + 16),
        p = new Float32Array(position.length),
        n = new Float32Array(position.length)
      for (let i = 0; i < p.length; i += 3) {
        const [x, y, z] = position.subarray(i, i + 3),
          [u, v, w] = normal.subarray(i, i + 3)
        const turned = [0, 1, 2].map((a) => m[a] * u + m[4 + a] * v + m[8 + a] * w),
          long = Math.hypot(...turned) || 1
        for (let a = 0; a < 3; a++) {
          p[i + a] = m[a] * x + m[4 + a] * y + m[8 + a] * z + m[12 + a]
          n[i + a] = turned[a] / long
        }
      }
      pieces.push({ position: p, normal: n, color, index })
    }
  }
  add(works.g, stand([[0, 0, 0]]))
  // What moves is not where it was planned.
  for (const { g, poses, tracks } of yard.parts()) if (!tracks) add(g.g, stand(poses))

  const count = (key: keyof Skyline) => pieces.reduce((n, p) => n + p[key].length, 0)
  const out: Skyline = {
    position: new Float32Array(count('position')),
    normal: new Float32Array(count('normal')),
    color: new Float32Array(count('color')),
    index: new Uint32Array(count('index')),
  }
  let vertex = 0,
    corner = 0
  for (const { position, normal, color, index } of pieces) {
    out.position.set(position, 3 * vertex)
    out.normal.set(normal, 3 * vertex)
    out.color.set(color, 4 * vertex)
    out.index.set(index.map((i) => i + vertex), corner)
    vertex += position.length / 3
    corner += index.length
  }
  return out
}
