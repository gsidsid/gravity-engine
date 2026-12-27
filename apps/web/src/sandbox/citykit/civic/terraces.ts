import { Z } from '../../vessel/geometry'
import { type Job,place,socket,space } from './fabrication.ts'
import { viewer } from './wayfinding.ts'
import { reliefMap } from './locator.ts'
import { fan } from './balconyFan.ts'
import { frostBay } from './balconyFrost.ts'
import { rig } from './balconyRig.ts'

function overlook(job:Job) {
  if(job.ice)frostBay(job)
  else if(job.dry)rig(job)
  else fan(job)
  // These are the same tactile and optical instruments as the street
  // fittings. Both mounting shoes sink into the platform at y = 3.24.
  viewer(place(job,[.911,3.235,-1.349]))
  reliefMap(place(job,[-1.071,3.233,-1.069]))
}

export const highLine=[
  space('balcony-lookout',[5.948,4.874,5.763],
    'Observation bay on a 3.24 m walk. Join its open end to a footbridge or stair. The undercroft remains open to street traffic.',
    [.517,.782,1.872,.67],overlook,socket('entry',[0,3.24,2.412],Z),socket('lighting',[2.124,0,-1.773])),
]
