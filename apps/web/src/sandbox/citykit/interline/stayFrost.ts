import type { Yard } from '../../urban/admiralty/works'
import { pad, recess, cast, weld } from '../fabric/armour'
import { rim, hands, steel } from './section'
import { basalt, saddle } from './stayStock.ts'
import type { StayForm } from './staySurvey.ts'
import { transoms } from './stayFloor'

// The A1 gallery is the windbreak between two heated vehicle shafts.
// In section the columns go through the deck and meet the crossheads
// below. The crown carries slotted exhausts, not the weight of the road.
function portal(d:Yard,x:number,y:number,cap:number,gate:boolean){
  const {t,box,mid,fine}=d,w=gate?4.263:2.013
  pad(d,x,0,w+.525,38.718,cap+1.327,cap+4.172,1.016,d.lip,.237)
  for(const s of hands){
    const z=s*19.322
    pad(d,x,z,w+1.218,5.277,y-12.575,cap+2.517,.745,gate?d.service:d.spine,.23)
    pad(d,x,z,w+1.355,6.011,y-3.752,y+5.495,.961,basalt,.467)
    // Seat the change of direction on the outer face of the portal.
    t.beam(d.alum,[x,cap-1.648,z],[x,cap+2.881,s*14.793],w,2.531,mid?.243:.09)
    const h=cap-y
    box(cast,x,y+4.781+h*.341,s*21.887,w*.622,h*.686,.745,.127)
    box(d.hull,x,cap+2.632,s*19.088,w+.867,4.481,6.026,.43)
    if(gate){
      pad(d,x,s*19.783,4.931,5.377,y-15.002,y-6.185,.73,d.service,.364)
      box(recess,x,cap+2.433,s*21.79,3.272,1.848,1.37,.157)
      for(const v of hands)
        box(d.light,x+v*.754,cap+2.469,s*22.46,1.127,.762,.218,.065)
    }
    if(!mid)continue
    for(const v of hands){
      const p=x+v*w*.214
      t.pipe(steel,[p,y+5.013,s*22.211],[p,cap-1.02,s*22.211],.161,fine?10:6)
      box(weld,p,y+5.539,s*22.202,.627,1.541,.818,.071)
    }
    for(let j=0;j<3;j++){
      const p=y+7.461+(h-11.75)*j/2
      box(d.lip,x,p,s*22.252,w*.876,.349,.684,.063)
      if(fine)for(const v of hands)t.pipe(rim,[x+v*w*.302,p,s*22.542],
        [x+v*w*.302,p,s*22.689],.098,6)
    }
    if(gate)for(const v of hands){
      const p=x+v*(w*.5+.149)
      box(cast,p,cap+2.491,s*7.397,.662,1.583,12.13,.124)
      for(const k of hands)box(d.light,p+v*.331,cap+2.534,s*(7.397+2.723*k),.159,.286,4.764,.042)
    }
    box(saddle,x,cap+1.312,s*9.77,w*.744,.597,13.952,.126)
    for(const j of hands)box(d.fire,x,cap+.999,s*(9.77+3.151*j),w*.317,.12,5.72)
  }
}

// Each bay has two replaceable folded panels, a protected light slot
// down the spine, a ribbed air intake and a strip of armoured glazing.
// End bays are closed on the windward side with return-air cabinets.
function cassette(d:Yard,x:number,w:number,y:number,cap:number,i:number){
  const {box,mid,fine,t}=d,fan=i%4===1
  box(saddle,x,cap+3.814,0,w-.081,1.886,5.827,.121)
  box(d.sheen,x,cap+4.674,0,w-.349,.527,4.47,.132)
  for(const s of hands){
    const z=s*19.393,hot=fan&&s<0||i%4===3&&s>0
    pad(d,x,10.51*s,w-.061,16.538,cap+2.237,cap+4.169,.627,d.hull,.261)
    pad(d,x,17.889*s,w-.037,4.381,cap+.027,cap+4.862,.601,cast,.143)
    const opening=cap-y-5
    box(hot?d.service:d.sheen,x,y+4.912+opening*.5,z,w-.112,opening+1.056,1.412,.177)
    box(d.hull,x,y+4.007,s*19.52,w-.053,4.262,3.218,.261)
    box(basalt,x,cap-1.328,z,w-.119,4.898,2.725,.184)
    box(d.service,x,cap-2.989,s*20.533,w-.156,1.009,1.128,.123)
    box(saddle,x,y+2.691,s*17.86,w-.047,1.114,.593,.116)
    box(d.light,x,y+2.714,s*17.537,w-2.341,.264,.127)
    if(hot){
      pad(d,x,s*20.935,w-1.391,3.761,y+6.018,cap-2.11,.796,d.lip,.284)
      box(recess,x,(y+cap)*.5+1.733,s*22.684,w-2.41,opening-6.019,.531,.071)
      for(let j=0;j<(mid?8:3);j++)
        box(steel,x,y+8.741+j*(opening-7.491)/(mid?7:2),s*22.751,w-2.703,mid?.394:.773,.473)
    }else{
      box(d.lip,x,(y+cap)*.5+1.281,z,1.026,opening-1.275,2.386,.159)
      if(mid)for(const j of hands)box(steel,x+j*w*.228,(y+cap)*.5+1.197,z,.293,opening-1.18,1.91,.066)
    }
    if(!mid)continue
    for(const k of hands){
      const p=x+k*w*.217
      pad(d,p,s*9.731,w*.412,12.941,cap+4.016,cap+4.629,.721,(i+k)%3?d.alum:d.spine,.172)
      box(recess,p,cap+4.622,s*14.374,w*.331,.167,1.83,.045)
      if(fine)for(let j=-2;j<=2;j++)box(weld,p,cap+4.726,s*(14.374+j*.303),w*.307,.135,.141)
    }
    // Heated gutter and recirculation duct. Keep a joint at every rib.
    t.pipe(steel,[x-w*.454,cap+4.697,s*18.474],[x+w*.454,cap+4.697,s*18.474],.44,fine?12:7)
    for(const k of hands)box(d.feature,x+k*w*.33,cap+4.735,s*18.474,.439,1.058,1.127,.138)
    if(!fine)continue
    for(let j=-2;j<=2;j++){
      const p=x+j*w*.149
      box(recess,p,cap-1.243,s*20.749,w*.125,1.432,.192)
      box(d.spine,p,cap-1.172,s*20.861,w*.104,.649,.151)
      box(steel,p,cap+4.982,s*1.159,.142,.169,2.244)
    }
  }
}

export function snowshed(d:Yard,f:StayForm){
  const {level,span,rise,station,count}=f,cap=Math.max(0,rise)+24.448
  transoms(d,f)
  for(const s of hands){
    const z=19.121*s
    d.t.beam(d.service,[15,-10.893,z],[span,rise-10.893,z],5.38,4.818,.32)
    d.t.beam(d.lip,[15.43,-5.781,z],[span-.43,rise-5.781,z],6.496,3.916,.32)
    d.t.beam(saddle,[15,.631,z],[span,rise+.631,z],8.174,3.529,.31)
    d.t.beam(d.feature,[15.69,-8.574,s*21.418],[span-.69,rise-8.574,s*21.418],.817,.616,.094)
    pad(d,15,z,3.808,5.302,-12.501,3.457,.693,d.lip,.167)
  }
  const first=24.012
  portal(d,first,level(first),cap,true)
  for(let i=1;i<=count;i++){
    const a=i===1?first:station(i-1),b=station(i)
    // The first two posts would be only a few metres apart. Combine
    // them into a single pressure cell without removing the floor beam.
    if(i===1)continue
    const start=i===2?first:a
    portal(d,b,level(b),cap,i===count)
    cassette(d,(start+b)*.5,b-start,level((start+b)*.5),cap,i-1)
  }
}
