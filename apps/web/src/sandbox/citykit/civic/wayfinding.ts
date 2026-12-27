import { Z } from '../../vessel/geometry'
import { socket,street } from './fabrication.ts'
import { shiftClock } from './shift.ts'
import { medBeacon } from './clinic.ts'
import { postBox } from './postal.ts'
import { chime } from './tactile.ts'
import { viewer } from './sights.ts'
import { noticeDrum } from './notices.ts'

export { viewer }

export const directions = [
  street('shift-clock',[1.67,.85,3.78],'Dual-sided shift clock. Face the 05:52 reading toward arrivals and the 06:00 changeover toward the works exit. Times are fixed.',
    [.92,.81,.81,.44],shiftClock,socket('clock-feed',[0,0,0])),
  street('lookout-viewer',[.73,.95,1.76],'Survey instrument on a fixed bearing. Put the paired eyecups toward +Z. Keep the view along −Z open from 1.40 to 1.65 m above grade.',
    [.74,1.12,1.31,.74],viewer,socket('bearing',[0,0,0])),
  street('tactile-crossing',[.47,.54,1.51],'Audible crossing request with button at 1.123 m. Aim −Z across the crossing and keep the +Z approach clear. PUSH is embossed in Braille on the plate below the button at close range.',
    [.56,.17,1.42,1.08],chime,socket('controller',[0,0,-.039]),socket('button',[0,1.123,.247],Z)),
  street('notice-drum',[1.53,1.53,2.36],'Shift notices on a papered cistern, protected route board or shuttered auction stand. Leave a continuous reading path around the spindle.',
    [1.52,1.52,1.52,.52],noticeDrum,socket('spindle',[0,0,0])),
  street('letters-box',[.91,.96,1.445],'Stamped letters up to C4. Keep +Z clear for collection and at least 253 mm of the feed throat open.',
    [.41,.22,1.31,.6],postBox,socket('floor-latch',[0,0,0])),
  street('medical-beacon',[.892,.91,2.67],'Illuminated emergency cabinet for a plaza. Preserve access to the pull bar and sightlines to the beacon.',
    [.61,.24,1.69,.33],medBeacon,socket('backup-power',[0,0,-.083]),socket('pull-bar',[0,.877,.295],Z)),
]
