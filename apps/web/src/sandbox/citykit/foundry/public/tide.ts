import { bank } from './edge.ts'
import { promenade } from './promenade.ts'
import { flume } from './flume.ts'
import { asset } from '../../asset.ts'
import { gallery, brise } from './cover.ts'
import { recovery } from './cistern.ts'
import { collector } from './collector.ts'
import { site } from './commons.ts'

const center = -0.25,
  axis = -1.814

export const tide = asset(
  'public-space',
  'public-foundry-tide-stairs',
  [10.4, 10.44, 4.39],
  {
    use: 'Face the lower intake toward the street and the rear guard toward the vista. Keep the left ramp, right stairs and return access clear.',
    clearance: [1.32, 0.46, 1.84, 0.57],
    sockets: [
      { name: 'ramp-toe', at: [-4, 0.01, 4.85], normal: [0, 0, 1] },
      { name: 'landing', at: [3.512, 0.54, -3.628], normal: [0, 1, 0] },
      { name: 'feed', at: [center, 0, axis], normal: [0, -1, 0] },
      { name: 'return', at: [center, 0, 3.394], normal: [0, -1, 0] },
    ],
  },
  (w, theme, fine) => {
    const s = site(w, theme, fine)
    promenade(s)
    if (s.dry) recovery(s)
    else {
      flume(s, center)
      collector(s, center)
    }
    bank(s)
    if (s.ice) gallery(s)
    if (s.dry) brise(s)
  },
)
