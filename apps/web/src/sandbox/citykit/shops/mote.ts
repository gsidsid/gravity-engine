import type { Shop } from './joinery.ts'
import { service } from './mote/service.ts'
import { exchange } from './mote/exchange.ts'
import { orbit } from './mote/orbit.ts'
import { drive } from './mote/drive.ts'
import { catchment } from './mote/catchment.ts'
import { vault } from './mote/vault.ts'
import { collector } from './mote/collector.ts'

export { seedling } from './mote/botany.ts'

export function mote(s: Shop) {
  service(s)
  exchange(s)
  orbit(s)
  drive(s)
  if (s.theme === 'alpine') catchment(s)
  else if (s.theme === 'ice') vault(s)
  else collector(s)
}
