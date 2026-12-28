// Named outline families are shared across the district. Their unit
// frame is stretched to the measured piece only for a distant instance.
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { streetProfile, type StreetProfile } from '../../citykit/finishing/profiles'
import type { Piece } from '../fittings'
import { stock } from '../terminal/profiles'
import { caseProfile, type Case } from './cases'

function plant(id: string): StreetProfile {
  if (/chimney|cyclone|flue|smokestack|furnace/.test(id)) return 'exhaust'
  if (/beacon|obstruction/.test(id)) return 'beacon'
  if (/repeater|wind-station|interceptor|aerial|antenna|mast|transmitter/.test(id)) return 'relay'
  if (/cistern|vessel|reservoir|tank|reclaimer/.test(id)) return 'cistern'
  if (/heliostat|smoke-hatch|catchment|debris|collector|solar/.test(id)) return 'collector'
  if (/ladder|lifeline|guard|rail/.test(id)) return 'rail'
  if (/pressure|fire-riser|disconnect|drive|booster|pump/.test(id)) return 'pump'
  return 'vent'
}

export function profile(p: Piece): StreetProfile | Case {
  const id = p.id
  if (/^(rooftop-|roof-)/.test(id)) return plant(id)
  if (/^litter bin|glass-hoppers|ash-trap/.test(id)) return 'bin'
  if (/^return bin/.test(id)) return 'return'
  if (id === 'transformer pair') return 'supply'
  if (id.startsWith('suspended-utility-')) return 'link'
  if (/^cafe /.test(id)) return 'table'
  if (/^counter /.test(id)) return 'counter'
  if (/^shade bench/.test(id)) return id === 'shade bench 1' ? 'shade-fork' : 'shade'
  if (id.startsWith('garden-')) {
    if (/tree|orchard|rootball/.test(id)) return 'tree'
    if (/nursery|seed-exchange|pruning|orchid-walk/.test(id)) return 'nursery'
    if (/trellis|wall|espalier|vine-gate|harp/.test(id)) return 'trellis'
    return 'garden'
  }
  if (/shift-clock/.test(id)) return 'clock'
  if (id.endsWith('tactile-crossing')) return 'call-button'
  if (id.endsWith('medical-beacon')) return 'first-aid'
  if (id.endsWith('rail-schedule')) return 'railboard'
  if (id.endsWith('tactile-district-map')) return 'locator'
  if (/letters-box|ledger-return|night-post/.test(id)) return 'mail-slot'
  if (/take-number|archive-reader|shift-call|key-depot|district-line/.test(id)) return 'queue'
  if (/mast|beacon|microphone|street-lamp|call-post|lookout-viewer/.test(id)) return 'post'
  if (/concourse-bench|reading-bar|finch-perch|reclaim-counter|drawing-bench/.test(id)) return 'bench'
  if (/foldbike-exchange/.test(id)) return 'cycle'
  if (/outrigger-monowheel/.test(id)) return 'wheel'
  if (/plover-trike/.test(id)) return 'trike'
  if (/platform-tug|drift-inspection/.test(id)) return 'tug'
  if (/kneeling-pod|rail-cabin/.test(id)) return 'pod'
  if (/truing-stand|cycle-staples|foldcycle-lift|fare-wings|facade-stillage/.test(id)) return 'rack'
  if (/trolley|cart|tyre-patch/.test(id)) return 'cart'
  if (/keyboard|mixing-desk|amplifier|monitor-pair|spotlight|speaker-tower/.test(id))
    return 'instrument'
  if (/performance-forum|switch-court|astronomical-court/.test(id)) return 'forum'
  if (id.startsWith('public-')) return p.width >= 4 ? 'court' : 'service'
  if (p.shop || id.includes('canteen')) {
    if (p.depth <= 2.6) return p.height > 2 ? 'stall' : 'shelf'
    return /repair|service|works|chute|exchange|kiln|mill|wire|chain/.test(id) ? 'repair' : 'shop'
  }
  if (/drum|cell-carousel|dew-still|spindle|scrubber-swap|metered-oil/.test(id)) return 'drum'
  if (id.startsWith('kiosk-') || /locker/.test(id)) return 'machine'
  if (/skip|trench-shield|grout-mill/.test(id)) return 'skip'
  if (/cradle|hoist|davit|panel-setter/.test(id)) return 'cradle'
  if (/sling|crate|sack|pannier|quiver|lockout|basket/.test(id)) return 'case'
  return 'service'
}

export function silhouette(g: Works, theme: PortTheme, type: ReturnType<typeof profile>) {
  switch (type) {
    case 'railboard':
    case 'first-aid':
    case 'call-button':
    case 'locator':
    case 'mail-slot':
    case 'queue':
      return caseProfile(g, theme, type)
    default:
      streetProfile(g, theme, type, stock[theme])
  }
}
