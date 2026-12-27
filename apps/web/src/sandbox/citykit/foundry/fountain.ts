import { porous } from './water/porous.ts'
import { polar } from './water/polar.ts'
import { asset } from '../asset.ts'
import { basin, taps } from './water/bowl.ts'
import { frame } from './water/case.ts'
import { treatment } from './water/treatment.ts'

/** A dual-height standpipe. A cantilever supports the bottle basin from
 * behind, leaving knee space. The lower dish is fed by a separate circuit. */
export const calyx = asset('street-furniture', 'street-foundry-calyx-fountain', [1.26, .94, 1.46], {
  use: 'Keep the approach clear to the raised left bowl. Connect both lines from a service trench.',
  clearance: [.2, .52, 1.48, .7],
  sockets: [
    { name: 'potable', at: [.284, 0, -.232], normal: [0, -1, 0] },
    { name: 'waste', at: [-.267, 0, -.245], normal: [0, -1, 0] },
    { name: 'fill-nozzle', at: [-.267, 1.146, .092], normal: [0, -1, 0] },
  ],
}, (w, theme, fine) => {
  if (theme === 'ice') return polar(w.g, fine)
  if (theme === 'badlands') return porous(w.g, fine)
  frame(w.g, fine)
  basin(w.g, fine, [-.267, .681, .116], .337)
  basin(w.g, fine, [.364, .156, .171], .207)
  taps(w.g, fine)
  treatment(w.g, fine)
})
