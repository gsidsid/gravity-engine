import { type Yard, ink, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { beacon, cast, jamb, lamp, legend, pad, rooms, slab, weld, intake } from '../fabric/armour'
import { type Book, interval } from './plan'

const arm=metal.enamel(0x86482e)
const ribbed=metal.grit(0x514941)
const magnesium=metal.satin(0x978a7a)
const yellow=metal.amber(0x97642b)
const ferrite=metal.carbon(0x272829)

// A pair of railway hoists links the works to the ends of the existing
// passenger concourses. Each side has its own sill level. The submerged
// key lives on the hall side of the seam and is part of its foundation.
export function bedKeys(d:Yard) {
  // On both northern returns the weather course steps in beneath
  // its pavement. Seat the tunnel on the actual neck of that course.
  if(d.ice){
    d.box(d.service,-712,-32,-197,87,11.5,30)
    for(const e of sides){
      d.box(d.lip,-712+e*32,-46,-193,18,27,38,1.13)
    }
    return
  }
  if(!d.dry){
    d.box(cast,0,-32,-190,317,57.4,56)
    for(const s of sides){
      d.box(d.service,s*156,-41,-191,48,57.1,54,3.24)
      d.box(d.lip,s*153,-6.41,-207,43.1,8.47,22,1.61)
    }
    return
  }
  for(const s of sides) {
    const east=s>0
    const shoulder=east?986:-978,z=east?-14:-28,y=east?-42:-24
    // Cross the weather joint on three bearings instead of extending the
    // whole mass of the airport. Preserve the open channels between them.
    for(let j=-1;j<=1;j++){
      const u=z+j*(east?52:77)
      d.box(ferrite,shoulder-s*18,y-34.1,u,36,62,37)
      d.box(d.lip,shoulder-s*4,y-34.05,u,7.99,51.68,42,2.16)
      if(d.mid)for(const p of sides)
        d.box(cast,shoulder-s*11,y-51,u+15*p,17.92,42,7.51,.74)
    }
  }
}

export function coupling(book:Book) {
  book('freight transom',[
    interval(-1038,-978,-131,75,-95,-24),
    interval(-1037,-982,-106,46,-25,39),
  ],d=>freight(d,false))
  book('ash transom',[
    interval(986,1050,-94,66,-113,-42),
    interval(992,1050,-89,61,-43,21),
  ],d=>freight(d,true))
}

function freight(d:Yard,east:boolean){
  const {mid,fine,box,t}=d
  const s=east?1:-1,heel=east?986:-978,z=east?-14:-28
  const low=east?-42:-24,high=east?-17:12
  const x=heel+31*s
  box(ribbed,heel+s*33,low-34,z,50.3,67,east?152:201,3.11)
  // The two outer heads have service ladders behind a removable plate.
  // The centre carries the lower pressure passage and its twin conduits.
  for(let j=-1;j<=1;j++){
    const u=z+j*(east?52:77)
    box(arm,heel+5.5*s,low-34.1,u,11,61,36,1.6)
    box(cast,heel+9.61*s,low-4,u,17.8,8,43.55,1.87)
    if(mid)for(let i=-2;i<=2;i++){
      box(i===0?magnesium:ferrite,heel+9*s,low-.53,u+i*6.71,13.6,.89,4.61)
    }
    if(fine)for(const e of sides)
      t.pipe(zinc,[heel+s*11,low-4,u+e*18],[heel+s*11,low-.21,u+e*18],1.1,8)
  }
  const length=east?141:143, cut=east?6:9
  pad(d,x,z,48,length,low-.73,high+1.67,cut,d.spine,1.21)
  pad(d,x,z,43,length-5,high+.82,high+17.82,6,arm,1.38)
  for(const p of sides){
    const a=z+p*37.1
    pad(d,x,a,32,51,high+17.11,high+21.06,4,ferrite,.82)
    if(mid)for(let i=-3;i<=3;i++)
      box(weld,x,high+21.19,a+i*6.23,26.92,1.44,3.81,.31)
  }
  const v=z+(length-5)*.5
  const y=high+9.35
  slab(d,[x,y,30.26,13.12,2.17],v-.51,v+1.29,ferrite,.49)
  jamb(d,[x,y,29.61,12.82,2.11],v+.83,2.32,1.75,magnesium)
  rooms(d,x,y+.8,v+1.65,21.6,5.14,18)
  box(lamp,x,y-2.67,v+1.42,19.72,.66,1.03)
  const dz=z+length*.5
  intake(d,x,(low+high)*.5,dz+.043,25.8,14.7,8)
  if(mid)for(const e of sides){
    const q=x+e*15
    box(yellow,q,(low+high)*.5,dz-.33,2.57,high-low-5.6,1.71)
  }
  pad(d,x,z,36,14,high+17.47,high+22.81,2.84,cast,.48)
  beacon(d,x+s*12,high+22.59,z,.94,1.17)
  box(ink,x-s*7,high+23.02,z,14.89,3.34,8.16,.31)
  if(mid)legend(d,east?'ASH':'DOCK',x-s*7,high+23.41,z+4.105,8.97,1.46,d.fire)
}
