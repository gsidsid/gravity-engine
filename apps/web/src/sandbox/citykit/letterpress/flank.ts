import type { AirLane } from '../../simulation/aviation'
import type { Theme } from '../../simulation/worlds'
import { transfer } from './transfer'

/** The same air traffic duty is printed on the bare-metal flank and
 * the shorter coloured registry plate. Preserve the assigned number and
 * reserve the lower right of the plate for its optical identification. */
export function fleetRegistration(
  c: CanvasRenderingContext2D, theme: Theme, { seed, fleet }: Pick<AirLane, 'seed' | 'fleet'>,
  y: number, support: 'flank' | 'plate', accent = '#cbcbb6',
) {
  const prefix = theme === 'ice' ? 'FR' : theme === 'badlands' ? 'CP' : 'RG'
  const number = String((seed >>> 0) % 8192).padStart(4, '0')
  const role = fleet === 'lighter' ? 'HEAVY LIFT' : fleet === 'ferry' ? 'REGIONAL' : 'SURVEY'
  const code = prefix + '-' + number
  if (support === 'flank') {
    // Metal substrate. The remaining 100 px on the right are the relief
    // for a rolled return on the narrow hulls of the survey tenders.
    transfer(c, code, 12, y + 73, 387, 66)
    transfer(c, role, 12, y + 105, 148, 20)
    transfer(c, 'MAX GROSS ' + (38 + ((seed >>> 5) % 61)) + ' 000 KG', 172, y + 105, 228, 18)
  } else {
    c.fillStyle = '#cbcbb6'
    transfer(c, code, 122, y + 65, 238, 47)
    c.fillStyle = accent
    c.fillRect(37, y + 74, 319, 2)
    transfer(c, role, 37, y + 103, 149, 21)
  }
}
