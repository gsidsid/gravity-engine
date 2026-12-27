import { asset, type CityAsset } from '../asset.ts'
import { bench } from '../market/craft.ts'
import { bunk } from './household/bunk.ts'
import { power, rearFoot } from './household/fabrics.ts'
import { lock } from './household/lock.ts'
import { cradle } from './household/isolation.ts'
import { wash } from './household/wash.ts'
import { nozzle, sewer } from './household/sanitary.ts'

/** Keep all components at distance. Suppress only small bevel runs
 * around narrow plates, fasteners and solid caps. The draw-scoped
 * view borrows the active Works buffers and never modifies the caller. */
function tools(...args: Parameters<typeof bench>) {
  const kit = bench(...args)
  if (kit.fine) return kit
  const source = kit.g
  const detail: typeof source = Object.create(source)
  detail.box = function (material, center, size, cut = 0, axes) {
    source.box.call(this, material, center, size, cut <= 0.006 ? 0 : cut, axes)
  }
  detail.band = function (material, center, from, to, r, inside = 0, cut = 0, steps, axes) {
    source.band.call(
      this,
      material,
      center,
      from,
      to,
      r,
      inside,
      !inside && cut <= 0.0025 ? 0 : cut,
      steps,
      axes,
    )
  }
  return { ...kit, g: detail }
}

/** Service and personal equipment for a shift apartment or shared landing. */
export const household: CityAsset[] = [
  asset(
    'daily-life',
    'life-foundry-washstand',
    [1.09, 0.836, 1.92],
    {
      use: 'Ablutions in a worker flat or lodging court. Connect the floor waste and leave the forward mat free for the treadle, lever and towel.',
      clearance: [0.21, 0.12, 0.91, 0.21],
      sockets: [
        { name: 'waste', at: sewer, normal: [0, -1, 0] },
        { name: 'tap', at: nozzle, normal: [0, -1, 0] },
      ],
    },
    (w, t, d) => wash(tools(w, t, d)),
  ),
  asset(
    'daily-life',
    'life-foundry-lockout-kit',
    [0.746, 0.638, 0.583],
    {
      use: 'Open personal isolation kit on a dry bench or mat. Keep the cable take-up facing the aisle and the right-hand lock station free above.',
      clearance: [0.11, 0.065, 0.37, 0.18],
      sockets: [
        { name: 'bench', at: [0, 0, 0], normal: [0, -1, 0] },
        { name: 'spare-lock', at: cradle, normal: [0, 1, 0] },
      ],
    },
    (w, t, d) => lock(tools(w, t, d)),
  ),
  asset(
    'daily-life',
    'life-foundry-bunk',
    [2.604, 1.254, 1.84],
    {
      use: 'Empty single shift berth in a residential bay. Keep the long front open for access and the bedding clear. Leave space behind for the heater.',
      clearance: [0.24, 0.48, 0.94, 0.21],
      sockets: [
        { name: 'rear-foot', at: rearFoot, normal: [0, -1, 0] },
        { name: 'charge', at: power, normal: [0, 0, 1] },
      ],
    },
    (w, t, d) => bunk(tools(w, t, d)),
  ),
]
