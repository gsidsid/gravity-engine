import type { PortTheme } from '../../../berths/reserve'
import type { Works } from '../../../port/kit'
import type { Piece } from '../../fittings'
import { plans } from './plans'
import { bank, plot } from './bank'
import { settle } from './seats'
import { pollard } from './pollards'
import { planting } from './planting'
import { services } from './services'

export function orchard(theme: PortTheme): Piece[] {
  return plans.map((p) => {
    function draw(w: Works, lod: number) {
      const s = plot(w, theme, p, lod)
      bank(s)
      for (const seat of p.seats) settle(s, seat)
      for (const tree of p.trees) pollard(s, tree)
      planting(s)
      services(s)
    }
    return {
      id: 'orchard ' + p.id,
      width: p.width,
      depth: p.depth,
      height: p.height,
      floor: true,
      inspect: true,
      clear: [0, 0, 0],
      radius: 280,
      far: (g) => draw(g, 0),
      build: (g, near) => draw(g, near ? 2 : 1),
    }
  })
}
