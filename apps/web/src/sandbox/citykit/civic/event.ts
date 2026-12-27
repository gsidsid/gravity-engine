import { monitor } from './events/monitors.ts'
import { array } from './events/tower.ts'
import { audioRack } from './events/amplifiers.ts'
import { lamp } from './events/spot.ts'
import { microphone } from './events/mic.ts'
import { desk } from './events/console.ts'
import { booth } from './events/keyboard.ts'
import { metal } from '../../port/metalwork'
import { type V, add, Y } from '../../vessel/geometry'
import { type Job, signs, socket, space } from './fabrication.ts'
import { blackened, fastener, oxide, zinc } from './joinery.ts'

const lead=metal.satin(0x4e5353)

export function latch(job:Job,p:V) {
  const {g,fine}=job
  g.box(blackened,p,[.111,.149,.031],.012)
  g.box(lead,add(p,[0,-.007,.016]),[.074,.117,.016],.007)
  g.box(zinc,add(p,[0,-.011,.024]),[.043,.071,.019],.009)
  if(!fine)return
  for(const d of signs)fastener(g,add(p,[0,.059*d,.021]),.012)
  g.box(oxide,add(p,[0,-.023,.037]),[.061,.024,.016])
}

export const concert=[
  space('keyboard-rehearsal',[1.86,1.37,1.31],'Set on an open street stage with the stool toward local −Z. Leave room behind for the player.',[.83,1.12,.81,.69],booth,socket('power',[-.686,0,-.117])),
  space('mixing-desk',[1.25,.811,1.39],'Control position for a temporary event. Keep the faders and locking rear panel accessible.',[.61,.82,1.15,.48],desk,socket('front-left-brake',[-.361,0,.235]),socket('rear-right-brake',[.361,0,-.235])),
  space('microphone',[.853,.86,1.78],'Open mic position on an isolated mat. Face the boom toward the performance area on local −Z.',[.77,1.08,.97,.68],microphone,socket('feed',[0,0,.161])),
  space('locking-amplifier',[.799,.76,1.27],'Low stage amplifier on a captive base. Keep service latches clear at the front.',[.36,.32,.69,.23],audioRack,socket('power',[0,0,-.124])),
  space('monitor-pair',[1.31,.62,.39],'Floor monitors ahead of the conductor position. Keep cables behind the footline.',[.42,.74,.3,.24],monitor,socket('loom',[0,0,-.161])),
  space('aimable-spotlight',[.876,.86,2.27],'Folding yoke and dimmer for the side of a public performance deck.',[.73,.58,.88,.69],lamp,socket('dimmer',[0,0,-.094])),
  space('speaker-tower',[1.09,.93,2.52],'Ground supported line array. Reserve the rear strip for the service loom.',[.42,.75,.8,.36],array,socket('feed',[0,0,-.176]),socket('head',[0,2.4385,0],Y)),
]
