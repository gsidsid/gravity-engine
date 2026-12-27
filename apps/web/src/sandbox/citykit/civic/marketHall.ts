import { X, Y } from '../../vessel/geometry'
import { yard } from '../mobility/coachwork.ts'
import { type Job, socket, space } from './fabrication.ts'
import { platform, soffit, street, upper, shoes } from './marketHallBed.ts'
import { dustHall } from './marketHallDust.ts'
import { iceHall } from './marketHallCold.ts'
import { rainHall } from './marketHallRain.ts'

// All of the services fasten to this one structure. No nested drawings of
// stock from the registry. Keep the two walking levels independent and let
// hosts select a different tenant for either side of the drainage spine.
function arcade(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  platform(a)
  if(a.ice)iceHall(a)
  else if(a.dust)dustHall(a)
  else rainHall(a)
}

export const marketHall=space('market-viaduct',[10.8,8.4,11.36],
  'Two-level produce hall with a hanging goods route. Match the end faces to the stair and freight landing at 5.248 m. Keep both transverse paths open between Z 1.97 and 3.67 m. Bring waste and heat through the footings.',
  [0,.42,1.37,.91],arcade,
  socket('footing',[-5.06,0,-3.683]),
  socket('west-landing',[-5.4,upper,2.82],[-1,0,0]),
  socket('east-landing',[5.4,upper,2.82],X),
  socket('malt',[-2.19,street,-1.549],Y),
  socket('brine',[2.16,street,-1.232],Y),
  ...shoes.map(([id,x,z])=>socket(id,[x,soffit,z])),
  socket('feed',[-3.908,upper,-2.207],Y),
  socket('drain',[-1.668,upper,-2.207],Y),
  socket('still',[.526,upper,-1.759],Y),
  socket('exchange',[3.498,upper,-2.449],Y),
  socket('bar-left',[2.777,upper,.341],Y),
  socket('bar-right',[3.832,upper,.341],Y))
