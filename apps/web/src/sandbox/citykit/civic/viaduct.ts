// The three spans share the 3.24 m pavement datum and expansion joints.
// Lower crossheads stay outside the delivery lane. Each frame carries its
// own guard, bearings and weather protection, including at distance.
import { type Job,signs } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise,stepWear } from './wear.ts'
import { yard } from '../mobility/coachwork.ts'
import { cast,charcoal,clock,gun,nickel,rivet,sole,steel,top } from '../mobility/machining.ts'
import { fretting } from '../mobility/yardwear.ts'
import { blue,caution,fir,fired,green,iron,pitch,salt,sand,silver,stripLight } from './viaductWorks.ts'
import { truss } from './viaductTruss.ts'
import { tube } from './viaductTube.ts'
import { hoist } from './viaductHoist.ts'

export function footbridge(job:Job) {
  const {g,fine,dry,ice}=job
  const a=yard(job.w,job.theme,fine)
  const beam=ice?blue:dry?iron:green
  g.box(gun,[0,3.112,0],[2.174,.146,7.532],.018)
  for(const d of signs){
    // The opposing edge faces run to the actual socket. Deck rivets
    // remain below the walking plane's eight-millimetre tolerance.
    g.box(steel,[0,3.196,d*3.7555],[2.162,.088,.06])
    g.box(beam,[d*.978,2.969,0],[.193,.251,7.492],.011)
    g.box(cast,[d*.978,2.863,0],[.239,.071,7.497],.013)
    g.box(charcoal,[d*1.026,3.197,0],[.104,.071,7.469])
    g.box(ice?silver:dry?caution:pitch,[d*.965,3.219,0],[.047,.047,7.451],.006)
    if(fine)for(let i=0;i<42;i++){
      const z=(i-20.5)*.176
      g.box(steel,[d*1.029,3.229,z],[.091,.017,.047])
    }
  }
  for(let j=-4;j<=4;j++){
    const z=.79*j
    g.box(beam,[0,2.98,z],[2.359,.153,.157],.012)
    if(!ice&&Math.abs(j)%2===1)g.beam(steel,[-.964,2.961,z],[.964,2.963,z+.794],.064,.091,.009)
    if(Math.abs(j)===3)stripLight(job,[0,2.881,z],sole,1.203)
  }
  const n=ice?12:dry?14:31,depth=7.451/n
  for(let j=0;j<n;j++){
    const z=depth*(j+.5-n/2)
    const patch=ice?j===8:dry?j===3||j===11:j===19||j===7
    const finish=ice?patch?silver:salt:dry?patch?sand:fired:patch?pitch:fir
    g.box(tint(finish,.84+.263*noise(j*1.619)),[0,3.204,z],[1.896,.072,depth-.004],.004)
    for(const s of signs){
      const x=s*.872
      if(fine)rivet(job,[x,3.24,z],top,.013,patch?cast:steel)
      if(ice)g.box(charcoal,[s*.621,3.24,z],[.032,.003,depth-.047])
      if(dry||ice)g.box(dry?nickel:cast,[0,3.24,z+s*.186],[1.622,.005,.015])
    }
    if(!fine)continue
    if(dry)for(let k=-4;k<=4;k++){
      g.box(steel,[k*.172,3.24,z],[.005,.078,.016],0,clock(top,.63))
      g.box(steel,[k*.172+.083,3.24,z],[.005,.078,.016],0,clock(top,-.63))
    }
    if(j%4===2)stepWear(job,[.217,3.24,z-.089],.467,.137,j*.521)
    if(!dry&&!ice)fretting(a,[-.166,3.24,z+.073],top,1.136,.044,8,612+j)
  }
  if(ice)tube(job)
  else if(dry)hoist(job)
  else truss(job)
}
