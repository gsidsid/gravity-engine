import { frame as dryFrame } from './foundry/perch/dry.ts'
import { asset, type CityAsset } from './asset.ts'
import { calyx } from './foundry/fountain.ts'
import { tern } from './foundry/lantern.ts'
import { furnace, warmArm } from './foundry/perch/thermal.ts'
import { induction, tray } from './foundry/perch/arm.ts'
import { back, underframe } from './foundry/perch/chassis.ts'
import { seat } from './foundry/perch/seat.ts'

const finch = asset(
  'street-furniture',
  'street-foundry-finch-perch',
  [1.1, .84, 1.24],
  {
    use: 'Face the aisle. Leave the left flank open for transfers and feed power from below.',
    clearance: [.8, .12, 1.15, .89],
    sockets: [
      { name: 'floor-feed', at: [-.114, 0, .01], normal: [0, -1, 0] },
      { name: 'induction', at: [.398, .738, .111], normal: [0, 1, 0] },
    ],
  },
  (w, theme, fine) => {
    if (theme === 'badlands') {
      dryFrame(w.g, fine)
      seat(w.g, theme, fine)
      induction(w.g, fine, false)
      return
    }
    if (theme === 'ice') {
      furnace(w.g, fine)
      seat(w.g, theme, fine)
      back(w.g, theme, fine)
      warmArm(w.g, fine)
      induction(w.g, fine)
      return
    }
    underframe(w.g, theme, fine)
    seat(w.g, theme, fine)
    back(w.g, theme, fine)
    tray(w.g, theme, fine)
  },
)

export const furniture: CityAsset[] = [finch, calyx, tern]
