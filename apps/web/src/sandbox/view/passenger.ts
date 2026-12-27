// Only the skyline worker imports these builders. The first approach uses
// exactly the same marked flight deck as the permanent street catalogue.
import type { PortTheme } from '../berths/reserve'
import { Works } from '../port/kit'
import type { Block } from '../port/skyline'
import { admiralty } from '../urban/admiralty'
import { royalApron } from '../urban/admiralty/apron'
import { foundation, supports } from '../urban/admiralty/foundry'
import { wing } from '../urban/admiralty/wing'
import { yard } from '../urban/admiralty/works'
import foundations from '../urban/admiralty/foundations.json' with { type: 'json' }

export function passenger(theme: PortTheme): Block {
  const { axis, wings, feet } = foundations[theme]
  const parts: { works: Works; x: number; y: number; z: number }[] = []
  const core = new Works()
  royalApron(core, theme, 0)
  const deck = core.g.pos.length / 3
  admiralty(core, theme, 0)
  const d = yard(core, theme, 0)
  foundation(d, wings)
  supports(d, feet, axis[2])
  parts.push({ works: core, x: 0, y: 0, z: 0 })
  for (const [x, z, , , y] of wings) {
    const works = new Works()
    wing(works, theme, x > 0 ? 1 : -1, 0)
    parts.push({ works, x, y, z })
  }

  // Keep every taxiway marking and the open approach volumes. Flatten the
  // assemblies into one draw in local gate coordinates, independent of the
  // planet's orientation and the surveyed elevation of its terminal.
  const size = parts.reduce((n, p) => n + p.works.g.pos.length / 3, 0)
  const position = new Float32Array(size * 3)
  const normal = new Float32Array(size * 3)
  const color = new Float32Array(size * 4)
  const index = new Uint32Array(parts.reduce((n, p) => n + p.works.g.idx.length, 0))
  let first = 0, cursor = 0
  for (const { works: { g }, x, y, z } of parts) {
    for (const i of g.idx) index[cursor++] = first + i
    normal.set(g.norm, first * 3)
    color.set(g.shades, first * 4)
    for (let i = 0; i < g.pos.length; i += 3) {
      position[first * 3] = g.pos[i] + x
      position[first * 3 + 1] = g.pos[i + 1] + y
      position[first * 3 + 2] = g.pos[i + 2] + z
      // The inlaid touchdown plane stays readable through snow. Other
      // faces, including the surrounding roofs, retain normal deposition.
      color[first * 4 + 3] = first < deck && g.pos[i + 1] === 0 && g.norm[i + 1] > .99 ? 0 : 1
      first++
    }
  }
  return { position, normal, color, index, matrix: Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1) }
}
