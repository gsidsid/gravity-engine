import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import type { Piece } from '../../fittings'
import { yard } from './yard'
import { canopy } from './canopy'
import { garden } from './garden'
import { lodge } from './lodge'
import { arbor } from './arbor'

/** Fronts face +Z. A visitor can walk straight from the public walk to a
 * refill point or the tea counter without crossing the dining furniture. */
export function innYards(theme: PortTheme): Piece[] {
  const site = (large: boolean): Piece => {
    const draw = (g: Works, level: number) => {
      const s = yard(g, theme, level, large)
      garden(s)
      canopy(s)
      if (large) lodge(s)
      else arbor(s)
    }
    return {
      id: large ? 'inn lodge' : 'inn arbor',
      width: large ? 22 : 14.4,
      depth: large ? 14 : 10.6,
      height: large ? 9.81 : 8.04,
      visitor: large ? [-2.12, 0.08] : [4.08, 1.56],
      clear: [1, 1, 2.3],
      floor: true,
      inspect: true,
      radius: 305,
      far: (g) => draw(g, 0),
      build: (g, close) => draw(g, close ? 2 : 1),
    }
  }
  return [site(false), site(true)]
}
