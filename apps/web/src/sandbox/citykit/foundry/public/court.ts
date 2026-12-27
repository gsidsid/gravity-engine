import { asset } from '../../asset.ts'
import { sail } from './courtRoof.ts'
import { pad } from './courtSurface.ts'
import { table, rebound } from './rally.ts'
import { site } from './commons.ts'
import { hire } from './sideline.ts'

export const court = asset(
  'public-space',
  'public-foundry-switch-court',
  [7.78, 9.48, 4.82],
  {
    use: 'Face the paddle table toward the promenade. Keep room beyond the front service line and leave the locker and shoe aisles open.',
    clearance: [1.14, 0.61, 1.69, 0.91],
    sockets: [
      { name: 'court-centre', at: [0, 0.038, 0], normal: [0, 1, 0] },
      { name: 'score-feed', at: [0, 0, -4.099], normal: [0, -1, 0] },
      { name: 'lane', at: [0, 0.029, 4.71], normal: [0, 0, 1] },
    ],
  },
  (w, theme, fine) => {
    const s = site(w, theme, fine)
    pad(s)
    table(s)
    rebound(s)
    sail(s)
    hire(s)
  },
)
