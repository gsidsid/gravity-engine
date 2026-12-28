import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, lamp, legend, pad, slab } from '../fabric/armour'
import { inland } from '../harbours/reveal'
import { hands, steel } from './section'
import { basalt, saddle } from './stayStock.ts'
import { bearing, chalk, fluorine, icebox, rust, sand, seal, tendon, watch } from './headworksStock'

const centre=-2.16
const outside=(d:Yard,s:number)=>s>0?d:inland(d,centre*2,0)

// Range. Pairs of high-tensile hangers hang directly off the bridge's
// stay sockets. The intermediate combs transmit shear between strands,
// keeping a clear opening all the way across the hanging road lift.
export function hangers(d:Yard,s:number,y:number){
  const {box,t,mid,fine}=d,z=19.687*s,face=outside(d,s)
  const h=-y-7.193,n=Math.max(1,Math.round(h/57.31))
  for(const x of [-19.32,15]){
    for(const j of hands){
      const u=x+j*1.567
      tendon(d,[u,y+3.867,z],[u,-2.62,z],.862,seal)
      if(mid)t.pipe(steel,[u,y+4.393,s*20.467],[u,-3.166,s*20.467],.229,8)
    }
    for(let i=0;i<n;i++){
      const a=y+4.277+h*(i+.5)/n
      pad(d,x,z,6.672,4.091,a-2.247,a+2.418,.838,chalk,.414)
      if(mid){
        box(d.lip,x,a,s*21.712,4.818,2.373,.738)
        box(seal,x,a+.029,s*22.026,3.51,1.808,.373)
        if(fine)for(const j of hands)t.pipe(zinc,[x+j*2.038,a,s*21.927],[x+j*2.038,a,s*22.344],.283,6)
      }
    }
  }
  box(chalk,centre,1.404,z,35.316,3.994,4.871,.667)
  for(const q of hands){
    const x=centre+q*9.186
    t.beam(steel,[x+q*7.814,1.102,z],[x-q*6.421,y+3.216,z],.499,.78)
  }
  // The bottom comb carries the two narrow inclined stabilisers, with
  // the first relay bridge accessible from the outer damper housings.
  box(steel,centre,y+3.183,z,35.631,2.656,2.733)
  const u=y+4.277+h*.5/n
  box(d.spine,centre,u+.183,z,34.749,1.742,3.623)
  slab(face,[centre,1.613,20.349,5.939,[1.124,1.124,.527,.527]],21.656,22.274,seal,.252)
  legend(face,'LIFT',centre,1.603,22.297,12.23,3.827,icebox)
  for(const q of hands)face.box(lamp,centre+q*8.467,1.746,22.297,.481,2.132,.25)
}

// Frost. The heated outer skin carries load as a corrugated box, broken
// into independent pressure compartments. Air and coolant passages pass
// through the full height in the deep insulated vertical splines.
export function jackets(d:Yard,s:number,y:number){
  const {box,t,mid,fine}=d,face=outside(d,s)
  const h=-y-3.65,n=Math.max(2,Math.ceil(h/27.42)),pitch=h/n
  pad(d,centre,s*18.679,40.62,3.563,y+1.253,5.041,1.627,basalt,.637)
  for(const j of hands){
    const x=centre+j*11.119
    pad(d,x,s*20.416,4.795,4.296,y+1.427,5.139,.84,d.service,.346)
    if(mid)t.pipe(steel,[x,y+3.146,s*22.341],[x,4.473,s*22.341],.442,fine?12:7)
  }
  for(let i=0;i<n;i++){
    const a=y+1.436+(i+.5)*pitch
    const vent=(i+(s<0?1:0))%4===1
    slab(face,[centre,a,19.037,pitch-.977,[2.914,2.914,.752,.752]],19.439,21.863,icebox,.649)
    if(vent){
      slab(face,[centre,a-.038,14.019,pitch*.72,1.486],21.517,22.188,ink,.239)
      for(let j=-2;j<=2;j++)face.box(j===0?d.feature:d.lip,centre+j*2.563,a+.137,22.189,1.717,pitch*.593,.844)
    }else{
      watch(face,centre,a+pitch*.178,21.863,14.827,1.959,7)
      if(mid)for(const j of hands)face.box(j>0?steel:fluorine,centre,a+pitch*(-.22+j*.034),21.878,12.653,.448,.319)
    }
    for(const j of hands){
      const u=centre+j*17.293
      slab(face,[u,a,6.96,pitch-.39,1.275],19.721,21.217,i%4?d.hull:basalt,.49)
      if(mid)face.box(d.lip,u,a+.123,21.384,3.884,pitch-3.089,.644)
      if(fine)face.box(fluorine,u,a-.426,21.644,1.046,pitch-6.377,.439)
    }
  }
  slab(face,[centre,3.176,29.282,9.337,2.012],18.934,22.116,icebox,.593)
  slab(face,[centre,3.782,21.399,5.349,.688],21.054,22.358,d.service,.197)
  legend(face,'HEAT',centre,3.814,22.379,11.608,3.688,fluorine)
  box(d.feature,centre,.044,s*22.083,18.137,.568,.749)
}

// Copper. The outer ties form a full-depth pinned truss, resolving into
// a counter-rotating pair of diagonals. Side pins follow the load into
// the two foot bearings and are accessible from the orange access ledges.
export function lattice(d:Yard,s:number,y:number){
  const {box,t,mid,fine}=d,face=outside(d,s),z=19.417*s
  const h=-y-4.137,n=Math.max(2,Math.round(h/38.299)),pitch=h/n
  for(const x of [-19.32,15]){
    pad(d,x,z,4.653,4.317,y+1.183,4.938,.739,rust,.257)
    box(steel,x,(y+1.029)*.5,s*21.531,2.899,-y-4.732,1.119)
  }
  for(let i=0;i<n;i++){
    const a=y+2.934+i*pitch,dir=(i%2===0?1:-1)*s
    const x=centre+dir*17.16,u=centre-dir*17.16
    // Both diagonal shoes terminate inside the vertical bearing;
    // adjacent cut faces do not overlap at the same pin.
    t.beam(rust,[x,a+1.152,z],[u,a+pitch-1.127,z],2.331,3.376,mid?.216:0)
    t.beam(saddle,[u,a+.827,s*21.413],[x,a+pitch-.873,s*21.413],1.421,1.563)
    box(steel,centre,a,z,37.671,2.517,4.737)
    box(sand,centre,a-.429,s*21.874,37.136,.727,.763)
    if(mid){
      box(rib,centre,a+.412,s*21.686,29.472,.783,.637)
      for(const j of hands){
        const q=centre+j*17.16
        t.pipe(cast,[q,a,s*19.839],[q,a,s*22.263],2.172,fine?12:7)
        if(fine)t.pipe(zinc,[q,a,s*22.116],[q,a,s*22.681],1.14,8)
      }
    }
  }
  box(rust,centre,1.044,z,39.276,5.816,4.831,.498)
  box(ink,centre,1.527,s*21.686,31.341,3.022,.893)
  for(const j of hands){
    const x=centre+j*11.832
    bearing(face,x,1.496,21.812,1.537,sand)
  }
  legend(face,'LIFT',centre,1.491,22.152,10.799,2.301,sand)
}
