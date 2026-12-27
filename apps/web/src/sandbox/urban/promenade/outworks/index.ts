import type { PortTheme } from '../../../berths/reserve'
import { foundry } from '../../../citykit/infrastructure/stock'
import { finishedWorks } from '../../../citykit/surface'
import type { Works } from '../../../port/kit'
import type { Piece } from '../../fittings'
import type { Court } from './court'
import { electrical } from './electrical'
import { water } from './water'

export function outworks(theme: PortTheme): Piece[] {
  function site(
    id: string,
    width: number,
    depth: number,
    height: number,
    draw: (q: Court) => void,
  ): Piece {
    const build = (works: Works, lod: 0 | 1 | 2) => {
      const view = finishedWorks(works, theme, id)
      draw({ ...foundry(view, theme, lod === 2), lod, theme })
    }
    return {
      id,
      width,
      depth,
      height,
      clear: [1, 1, 2.3],
      floor: true,
      inspect: true,
      radius: 305,
      far: (g) => build(g, 0),
      build: (g, close) => build(g, close ? 2 : 1),
    }
  }
  return [
    site('outworks water', 15.6, 11.2, 5.75, water),
    site('outworks electrical', 24, 14, 12.4, electrical),
  ]
}
