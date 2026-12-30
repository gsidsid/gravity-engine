import { type Yard, ink, rib, zinc, sides } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { intake, jamb, legend, pad, slab, weld } from '../../fabric/armour'
import { basalt, chalk, cold, marine, rescue, sodium, trench } from '../../summits/section'
import { access, stationNumber } from '../rangespan/joinery'
import { returnWall } from '../reveal'
import { gallery, shutter, walk } from './works'

const grate=metal.grate(0x37484b), lane=metal.stripe(0xbaa167)

// Open-faced flood barriers. Posts are independently bolted through the
// folded edge and each long stretch has one thermally sliding shoe.
function parapet(d:Yard,x:number,y:number,z:number,w:number,n:number){
  const {box,mid,fine}=d
  box(marine,x,y+.736,z,w,2.122,3.17,.36)
  const k=w/n
  for(let i=0;i<n;i++){
    const u=x+k*((i+.5)-n*.5)
    box(i%3?d.lip:d.hull,u,y+1.889,z,k-1.397,1.337,3.451)
    if(i%2)box(cold,u,y+1.962,z+1.647,k*.462,.463,.542)
    if(!mid)continue
    for(const a of sides){
      const p=u+a*k*.429
      box(rib,p,y+2.281,z-.821,.649,3.183,.837)
      if(fine)box(zinc,p,y+2.063,z-.336,.942,.506,.316)
    }
  }
  if(mid)box(zinc,x,y+3.763,z-.814,w-.946,.319,.469)
}

// A protected strip of thawed floor beneath a multi-tonne handling rail.
// The ends carry stop blocks and battery lamps, not another launch pad.
function rail(d:Yard,x:number,v:number) {
  const {box,mid,fine}=d
  box(trench,x,279.76,v,13.52,2.783,167.929,.983)
  box(weld,x,281.518,v,4.392,1.988,164.683)
  for(const s of sides){
    const z=v+s*78.317
    box(marine,x,283.231,z,10.438,6.241,8.345,.911)
    box(rescue,x,286.102,z,10.773,1.477,7.441)
    box(sodium,x,285.583,z+4.19,4.791,.756,.412)
  }
  if(!mid)return
  for(let i=-5;i<=5;i++){
    const z=v+i*13.603
    box(d.lip,x,281.731,z,10.464,1.438,3.114)
    if(fine)for(const s of sides)d.t.pipe(zinc,[x+s*4,282.13,z],[x+s*4,282.935,z],.573,6)
  }
}

// A pressure vessel on a broad transfer cradle. The two half-collars
// are keyed by skid bars to the covered rails under each bogie.
function receiver(d:Yard,x:number,z:number){
  const {t,box,mid,fine}=d
  pad(d,x,z,83.241,40.316,281.614,284.218,5.633,marine,.926)
  for(const s of sides){
    box(rib,x+s*27.217,285.213,z,5.196,4.632,26.744,.986)
    for(const k of sides)box(weld,x+s*27.223,286.29,z+k*9.219,7.823,6.113,4.27,.784)
  }
  // A shared profile keeps the end bevels inside the 295 m roof datum.
  t.turn(d.alum,[x,289.24,z],[[-36,0],[-36,3.601],[-34.164,5.374],[34.164,5.374],[36,3.601],[36,0]],mid?20:12)
  for(const q of [-22,12,21]){
    t.pipe(d.service,[x+q-1.228,289.24,z],[x+q+1.228,289.24,z],5.733,mid?20:12)
    if(fine)box(rescue,x+q,289.201,z+5.602,1.366,4.364,.813)
  }
}

// Heated unloading apron. The broad centre strip separates pedestrian
// transfer from the two material routes in front of the insulated doors.
export function apron(d:Yard) {
  const {box,mid,fine}=d
  for(const x of [3069,3521]){
    const left=x<3200
    shutter(d,x,335.64,-2151.48,219,96.4)
    const wall=-2149.87
    for(const s of sides){
      for(let j=0;j<3;j++){
        const u=x+s*(19.261+30.51*j)
        box(d.lip,u,335.237,wall,2.153,77.214,2.705)
        if(mid)box(ink,u+.214,335.841,wall+1.344,.677,73.813,.426)
      }
      box(rescue,x+s*102.528,319.72,-2142.939,5.128,36.172,2.626)
      box(d.light,x+s*102.519,325.739,-2141.784,1.236,16.251,1.118)
      rail(d,x+s*35.358,-2052.11)
    }
    pad(d,x,-2137,212,34.65,278.417,289.47,5.761,d.spine,.883)
    box(grate,x,289.491,-2130.121,183.57,1.184,14.67)
    slab(d,[x,397.71,219,17.14,2.952],-2152.046,-2146.312,trench,1.133,d.lip)
    stationNumber(d,left?1:2,x-87.424,397.766,-2146.312,11.148)
    legend({...d,mid:true},left?'RETURN':'SUPPLY',x+4,397.707,-2146.296,101,10.26,chalk)
    for(const s of sides)box(s<0?cold:sodium,x+81.391+s*8.998,397.779,-2146.549,12.339,4.731,1.187)
    if(!mid)continue
    for(const s of sides){
      const p=x+87*s
      box(lane,p,279.11,-2051.118,1.773,.352,124.584)
      for(let k=0;k<4;k++)box(weld,p+s*7.3,279.153,-2106.349+k*31,7.13,.632,24.8)
    }
    if(fine)for(const s of sides)access(d,x+s*118,279,-2151.07,'IN')
  }
  receiver(d,3069,-2091.48)
  receiver(d,3521,-2017.76)
  slab(d,[3295,350.41,188,58.361,7.972],-2152.615,-2144.831,trench,1.747,d.lip)
  jamb(d,[3295,350.41,189.52,59.12,8.57],-2148.12,5.356,3.469,marine)
  legend({...d,mid:true},'HEAT',3294,357.612,-2144.816,112,24.84,chalk)
  legend(d,'RECOVERY',3296,334.75,-2144.816,96,8.614,cold)
  box(rescue,3294,343.126,-2144.797,142.66,1.76,1.84)
  gallery(d,3295,300,-2151.48,176,24,39)
  if(mid)walk(d,3209,3381,286.317,-2151.297)
  for(const z of [-2099,-2051,-2003]){
    pad(d,3295,z,149.344,43.297,278.57,280.047,4.711,basalt,.467)
    for(const s of sides)box(s>0?grate:d.lip,3295+61.766*s,280.182,z,12.582,.483,36.684)
    if(mid)for(let j=-2;j<=2;j++)box(j===0?lane:grate,3295+j*22.811,280.122,z,.923,.267,39.547)
  }
  parapet(d,3283,279,-1966,757,19)
}

function equipment(d:Yard,x:number,y:number,z:number,w:number,v:number,n:number) {
  const {box,mid,fine}=d
  pad(d,x,z,w,v,y-.329,y+1.759,4.372,trench,.338)
  const pitch=(w-6.652)/n
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*pitch
    const inlet=i===0||i%4===3
    pad(d,u,z,pitch-1.612,v-6.978,y+1.133,y+(inlet?4.632:2.806),2.531,
      inlet?grate:i%2?marine:d.lip,.538)
    if(inlet){
      const count=mid?7:3
      for(let k=0;k<count;k++){
        const b=z+(v-12)*((k+.5)/count-.5)
        box(weld,u,y+4.923,b,pitch-5.672,1.174,(v-16)*.533/count)
      }
    }else{
      box(d.alum,u-pitch*.381,y+2.931,z,1.148,.771,v-13.412)
      if(mid)box(ink,u,y+2.851,z+v*.228,pitch*.384,.496,1.672)
      if(fine)for(const s of sides)box(rescue,u+s*pitch*.29,y+3.012,z-v*.311,2.497,.682,1.429)
    }
  }
}

// Expansion joints and low heat exchange cassettes divide up the long
// roof collar. Each transverse service walk stops at an open exit.
export function heatDeck(d:Yard){
  const {t,box,mid,fine}=d
  for(const z of [-2389,-2483,-2577]){
    // Bright return rings are independent of the dark pressure jacket.
    for(const x of [3148,3158])
      t.pipe(x===3148?rescue:zinc,[x-2.601,557,z],[x+2.601,557,z],12.921,mid?20:12)
    for(const x of [3278,3352,3402]){
      t.pipe(x===3352?rescue:weld,[x-3.03,512,z],[x+3.03,512,z],11.764,mid?20:12)
      if(fine)for(const s of sides)
        t.pipe(zinc,[x+s*4.129-.629,512,z],[x+s*4.129+.629,512,z],11.246,16)
    }
  }
  for(const s of sides){
    const x=s<0?2945:3638
    for(const q of [-2636,-2447,-2258])
      equipment(d,x,413,q,49.28,151.37,2)
    const a=returnWall(d,s<0?2992.5:3581.5,-2470,s<0?-1:1)
    for(const k of [-144,0,144]){
      slab(a,[k,454,127,64,9],-1.237,.692,basalt,.374,d.lip)
      intake(a,k-25.13,454.596,.741,63.147,38.566,9)
      for(let i=0;i<3;i++)a.box(i===2?d.hull:marine,k+18.671+i*14.16,455.941,1.946,11.054,43.177,3.41,.74)
    }
    if(mid)walk(a,-187,187,416.217,-.379)
  }
  for(const x of [3132,3458])
    equipment(d,x,413,-2192.68,257.64,35.34,7)
  parapet(d,3295,413,-2159.37,644,17)
  equipment(d,3287,498,-2260.617,471,34.79,13)
  for(const q of [-2648,-2530,-2436,-2337])
    equipment(d,3288,498,q,209.774,43.36,6)
  parapet(d,3287,498,-2234.659,463,14)
  for(const x of [3042,3536]){
    slab(d,[x,454.382,47.24,63.41,9],-2226.41,-2219.736,marine,1.21,d.lip)
    intake(d,x,445.293,-2219.809,31.931,25.616,6)
    box(rescue,x,473.461,-2219.798,28.12,7.757,2.584)
    if(fine)access(d,x,413,-2225.47,'OPS')
  }
}
