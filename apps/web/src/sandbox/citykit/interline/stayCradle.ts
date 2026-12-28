import { type Yard, ink } from '../../urban/admiralty/works'
import { beacon, cast, pad } from '../fabric/armour'
import { hands, rim, steel } from './section'
import type { StayForm } from './staySurvey.ts'
import { basalt, saddle } from './stayStock.ts'
import { hangers, jackets, lattice } from './stayCradleTies'

// The transfer box projects to the grade-level bearing at X=-34. The
// open pocket above the central flange accepts the moving 280 mm tray.
// No part of this section depends on a terrain pad under the bay.
function pan(d:Yard,y:number) {
  const {box,mid,fine,t}=d
  pad(d,-7.53,0,52.94,37.42,y-3.182,y-.397,2.44,basalt,.281)
  pad(d,-6.877,0,50.86,34.57,y-5.583,y-2.962,2.49,d.spine,.372)
  pad(d,-4.233,0,43.71,29.66,y-6.897,y-5.314,1.862,saddle,.212)
  pad(d,-26.56,0,14.87,30.252,y-1.413,y-.058,.511,d.lip)
  pad(d,4.697,0,23.99,23.76,y-1.392,y+.666,1.27,basalt,.191)
  for(const s of hands){
    const z=s*17.29
    // Continuous upstands catch the tunnel walls right back to the
    // apron. They stop outside the pavement and inside the crash rail.
    pad(d,-26.716,s*14.588,14.15,1.501,y-1.241,y+.616,.321,basalt,.148)
    box(steel,-26.641,y+.021,s*15.312,13.862,.452,.318)
    pad(d,-1.733,z,41.48,9.582,y-2.753,y+1.663,1.362,d.hull,.33)
    pad(d,-1.816,z,38.21,8.755,y-4.732,y-2.133,1.123,saddle,.463)
    box(d.feature,-1.811,y-1.826,s*22.196,32.729,.688,.646)
    box(steel,-4.833,y-6.914,s*9.615,36.69,.559,1.046)
    box(d.fire,-4.731,y-7.162,s*9.616,31.02,.21,.582)
    if(!mid)continue
    for(let i=0;i<8;i++){
      const x=-16.912+i*4.267
      box(cast,x,y-.426,s*21.881,1.73,2.141,.778,.183)
      t.pipe(rim,[x,y-.372,s*22.092],[x,y-.372,s*22.584],.551,10)
      if(fine)t.pipe(ink,[x,y-.372,s*22.449],[x,y-.372,s*22.742],.296,6)
    }
  }
}

// The seat, four upper bearing sockets and pick-up points remain shared
// interfaces with the adjacent bridges. Everything *between* those
// terminals follows the way that city's road construction handles load.
export function cradle(d:Yard,form:StayForm){
  const y=-form.depth
  pan(d,y)
  for(const s of hands){
    const z=19.687*s
    for(const x of [-19.32,15]){
      pad(d,x,z,6.763,5.31,y+.587,y+5.63,.882,d.service,.271)
      pad(d,x,z,7.387,5.607,-4.382,6.28,1.113,basalt,.372)
    }
    if(d.ice)jackets(d,s,y)
    else if(d.dry)lattice(d,s,y)
    else hangers(d,s,y)
    beacon(d,-20.91,6.232,z+s*1.477,.426,2+s)
  }
}
