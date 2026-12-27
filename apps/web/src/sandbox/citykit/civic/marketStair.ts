// West abutment. Positive Z faces the queue. The upper deck is a butt
// joint, including the last 300 mm of its exposed east face.
import { X, Z } from '../../vessel/geometry'
import { type Job, socket, space } from './fabrication.ts'
import { flights, landings } from './marketStairFlights.ts'
import { piers, shelter } from './marketStairFrame.ts'
import { frontage } from './marketStairPlant.ts'
import { base, high, lane } from './marketStairStock.ts'

function build(job:Job) {
  landings(job)
  flights(job)
  piers(job)
  shelter(job)
  frontage(job)
}

export const marketStair = space('market-stair',[5.4,8.4,8.62],
  'West stair to the market viaduct. Enter from the street, turn on the rear landing and join the upper walk to the east.',
  [0,.42,1.37,.46],build,
  socket('base',[0,0,0]),socket('lower-entrance',[-lane,base,4.2],Z),
  socket('east-landing',[2.7,high,2.82],X))
