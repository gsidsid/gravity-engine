import { asset, type CityAsset } from '../asset.ts'
import { bench } from './kiosk/fixtures.ts'
import { stitch } from './kiosk/stitch.ts'
import { fusion } from './kiosk/fusion.ts'
import { rainwash } from './kiosk/rainwash.ts'
import { leeward } from './kiosk/leeward.ts'
import { dustgate } from './kiosk/dustgate.ts'
import { enlarger } from './kiosk/enlarger.ts'
import { periscope } from './kiosk/periscope.ts'
import { sunprint } from './kiosk/sunprint.ts'
import { rivet } from './kiosk/rivet.ts'

/** Each installation keeps its utility interfaces across climates. */
export const kiosks: CityAsset[] = [
  asset(
    'kiosk', 'kiosk-foundry-selvedge', [2.44, 1.96, 2.71],
    {
      use: 'Street repair of damaged cargo webbing. Keep the left feed and rear hood clear.',
      clearance: [.84, .71, 1.42, .36],
      sockets: [
        { name: 'earth-bond', at: [-.714, 0, -.469], normal: [0, -1, 0] },
        { name: 'freight-tag', at: [.338, .921, .554], normal: [0, 1, 0] },
      ],
    },
    (w, theme, fine) => {
      const b = bench(w, theme, fine)
      if (theme === 'alpine') stitch(b)
      else if (theme === 'ice') fusion(b)
      else rivet(b)
    },
  ),
  asset(
    'kiosk', 'kiosk-foundry-scrubgate', [3.92, 3.16, 3.83],
    {
      use: 'Decontamination before the clean deck. Enter at +Z, leave at -Z. Keep the 1.02 m centre lane free, with 2.12 m overhead from the high tread.',
      clearance: [.77, 1.66, 1.84, .48],
      sockets: [
        { name: 'recovery-sump', at: [-.641, 0, -.29], normal: [0, -1, 0] },
        { name: 'service-sleeve', at: [.641, 0, -.29], normal: [0, -1, 0] },
        { name: 'entry-plate', at: [0, .007, 1.511], normal: [0, 0, 1] },
        { name: 'exit-plate', at: [0, .007, -1.511], normal: [0, 0, -1] },
      ],
    },
    (w, theme, fine) => {
      const b = bench(w, theme, fine)
      if (theme === 'alpine') rainwash(b)
      else if (theme === 'ice') leeward(b)
      else dustgate(b)
    },
  ),
  asset(
    'kiosk', 'kiosk-foundry-longprint', [2.34, 1.88, 2.82],
    {
      use: 'Print views of the district on a 210 mm card. Keep -X clear of the Ice sightline. Allow a 0.9 m rear aisle for paper and servicing.',
      clearance: [.64, .9, 1.38, .52],
      sockets: [
        { name: 'floor-feed', at: [-.385, 0, -.188], normal: [0, -1, 0] },
        { name: 'print-tray', at: [.375, .839, .742], normal: [0, 1, 0] },
      ],
    },
    (w, theme, fine) => {
      const b = bench(w, theme, fine)
      if (theme === 'alpine') enlarger(b)
      else if (theme === 'ice') periscope(b)
      else sunprint(b)
    },
  ),
]
