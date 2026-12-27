import { asset } from '../../asset.ts'
import { site } from './commons.ts'
import { reader, recorder } from './reading.ts'
import { instrument } from './table.ts'
import { roof } from './canopy.ts'
import { station } from './instruments.ts'
import { deck } from './orbit.ts'
import { library } from './stacks.ts'

export const sky = asset(
  'public-space',
  'public-foundry-sky-archive',
  [10.36, 10.36, 6.91],
  {
    use: 'Face the weather archive toward the plaza and keep the sky above the instruments clear. Retain service access to the rear intakes and both desert side aisles.',
    clearance: [1.61, 1.09, 1.76, 3.75],
    sockets: [
      { name: 'entrance', at: [0, 0.026, 4.94], normal: [0, 0, 1] },
      { name: 'recorder-link', at: [0, 0, -4.121], normal: [0, -1, 0] },
      { name: 'table-feed', at: [0, 0, 0], normal: [0, -1, 0] },
    ],
  },
  (w, theme, fine) => {
    const s = site(w, theme, fine)
    deck(s)
    instrument(s)
    library(s, reader, recorder)
    roof(s)
    station(s)
  },
)
