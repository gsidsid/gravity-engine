import { type Yard, ink } from '../../urban/admiralty/works'
import { beacon, cast, lamp, legend, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { hands, rim, steel } from './section'
import type { StayForm } from './staySurvey.ts'
import { anchor, basalt, enamel, saddle } from './stayStock.ts'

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

// The box is hung from four external tie columns. The horizontal frames
// connect both sides at the same levels as the shaft's bearing guides.
export function cradle(d:Yard,form:StayForm){
  const {depth}=form,{box,t,mid,fine}=d,y=-depth
  pan(d,y)
  for(const s of hands){
    const z=19.687*s
    for(const x of [-19.32,15]){
      pad(d,x,z,5.252,4.194,y+.837,4.776,.744,d.spine,.294)
      pad(d,x,z,6.763,5.31,y+.587,y+5.63,.882,d.service,.271)
      pad(d,x,z,7.387,5.607,-4.382,6.28,1.113,basalt,.372)
      box(ink,x,(y+1.31)*.5,21.83*s,2.572,depth-5.241,.421)
      if(!mid)continue
      box(d.feature,x,(y+1.14)*.5,s*22.101,1.747,depth-8.273,.257)
      for(const j of hands){
        const p=x+j*1.784
        t.pipe(steel,[p,y+3.171,z+s*2.071],[p,1.775,z+s*2.071],.268,fine?10:6)
      }
    }
    // Long continuous tendon lines are interrupted by replaceable
    // shackles. Every third access beam has a recessed service light.
    const n=Math.max(1,Math.floor((depth-6.279)/44))
    for(let i=0;i<n;i++){
      const h=y+(depth-6.279)*(i+.5)/n
      box(i%4===0?d.hull:d.lip,-2.175,h+.037,z,39.17,1.829,3.378,mid?.228:0)
      if(i%3===0){
        box(cast,-2.331,h+.118,s*21.387,13.931,1.19,.688)
        box(d.light,-2.331,h+.127,s*21.711,11.337,.286,.247)
      }
      if(!mid)continue
      for(const x of [-19.32,15]){
        box(d.service,x,h+.089,s*21.456,5.981,2.947,2.045,.267)
        box(i%2?enamel:d.feature,x,h+.119,s*22.419,2.795,1.033,.372)
        if(fine)for(const j of hands){
          const q=x+j*2.191
          t.pipe(anchor,[q,h+.127,s*22.02],[q,h+.127,s*22.811],.412,8)
        }
      }
    }
    box(saddle,-2.16,1.978,z,41.219,3.141,4.147)
    const face=s>0?d:inland(d,-4.32,0)
    slab(face,[-2.16,2.546,22.968,5.647,.727],21.36,21.954,d.service,.115)
    legend(face,'LIFT',-2.16,2.587,21.976,9.11,3.773,enamel)
    for(const x of [-10.79,6.47])face.box(lamp,x,2.482,21.969,1.912,.608,.237)
    const end=returnWall(d,-23.0135,z,-1)
    end.box(d.feature,0,.383,.091,2.671,4.177,.376)
    beacon(d,-20.91,6.232,z+s*1.477,.426,2+s)
  }
}
