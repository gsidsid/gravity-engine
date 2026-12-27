import type { CityExample } from '../manifest.ts'

export const workshopExamples: CityExample[] = [
  {
    name: 'Exchange turnaround and wheel shop',
    host: 'Level deck with an open service aisle. The lift takes a folded return, the truing stand holds a bare replacement rim and the portable cart faces both benches.',
    placements: [
      { id: 'micro-transit-foldcycle-lift', at: [-1.13, 0, 0], yaw: 0 },
      { id: 'micro-transit-truing-stand', at: [1.02, 0, -.12], yaw: 0 },
      { id: 'micro-transit-tyre-patch-cart', at: [.11, 0, 3.47], yaw: Math.PI },
    ],
  },
  {
    name: 'Monowheel brakes and hose shop',
    host: 'Keep the line behind the swager and the belt service area behind the lathe open. Park the incoming monowheel inside the return lane to the east.',
    placements: [
      { id: 'micro-transit-rotor-lathe', at: [-1.38, 0, 0], yaw: 0 },
      { id: 'micro-transit-hose-swager', at: [1.16, 0, -.06], yaw: 0 },
      { id: 'micro-transit-outrigger-monowheel', at: [4.4, 0, .72], yaw: -Math.PI/2 },
    ],
  },
]
