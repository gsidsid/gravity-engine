import { type Yard, ink } from '../../urban/admiralty/works'
import { cast, pad } from '../fabric/armour'
import { brass, rope, rust, sand } from './headworksStock'
import { hands, rim, steel, tie } from './section'

const x=5.736,z=7.286

// Two fabricated box girders in each direction, leaving the middle
// open for inspection. Short bearing flanges wrap the pin pockets.
function girder(d:Yard,y:number,h:number){
  const {box,t,mid,fine}=d
  for(const s of hands){
    box(d.service,0,y,s*z,15.289,h,3.583)
    box(cast,s*x,y-.093,0,3.176,h*.877,18.672)
    if(!mid)continue
    for(const k of hands){
      box(rust,0,y+k*h*.471,s*z,15.782,h*.115,3.836)
      box(steel,s*x,y-.093+k*h*.411,0,3.367,h*.104,19.262)
      const u=k*x
      box(d.lip,u,y,s*9.309,2.781,h*.631,.483)
      if(!fine)continue
      const r=Math.min(.827,h*.2)
      t.pipe(tie,[u,y,s*9.422],[u,y,s*9.899],r,10)
      t.pipe(brass,[u,y,s*9.816],[u,y,s*10.077],r*.651,8)
    }
  }
}

// One open maintenance cradle runs down the service leg. The two
// ropes leave opposite tangents of a single grooved hoisting drum.
function cradle(d:Yard,lo:number,hi:number){
  const {box,t,mid,fine}=d
  const y=lo+(hi-lo)*.351,axle=hi-3.971,u=-9.168
  pad(d,-8.263,7.135,6.384,6.11,hi-2.852,hi-.961,.738,rust)
  t.pipe(d.lip,[u,axle,5.349],[u,axle,9.538],1.635,mid?14:8)
  pad(d,-9.052,7.196,5.352,6.311,y-.692,y+.229,.713,d.service)
  box(sand,-9.067,y+.666,10.067,4.285,1.054,.351)
  for(const s of hands){
    const a=u+s*1.548
    box(rope,a,(axle+y)*.5,7.342,.167,axle-y+.144,.261)
    if(!mid)continue
    box(steel,a,y+.476,7.342,.461,1.04,.738)
    box(d.lip,-9.041,y+.633,7.166+s*2.294,4.884,1.043,.181)
    const v=7.444+s*2.083
    t.pipe(sand,[u,axle,v-.179],[u,axle,v+.292],1.792,14)
    t.pipe(cast,[u,axle,v],[u,axle,v+s*.534],.921,10)
    if(fine)t.pipe(rim,[u,axle,v+s*.486],[u,axle,v+s*.696],.486,8)
  }
  if(!mid)return
  box(rust,-11.445,y+.677,7.16,.203,1.063,4.758)
  box(ink,-9.057,y+.188,7.131,3.461,.137,3.984)
  box(d.light,-9.071,y-.233,10.352,2.569,.191,.128)
}

// A load path on every face of the tower. Each web changes flange
// at its pinned end, so the reverse stroke lands beside the first.
function lattice(d:Yard,low:number,high:number){
  const {t,box,mid,fine}=d
  const n=Math.max(1,Math.round((high-low)/19.4))
  const pitch=(high-low)/n
  for(let i=0;i<n;i++){
    const a=low+i*pitch,b=a+pitch,k=i%2?1:-1
    for(const s of hands){
      const u=s*(x+k*.184),v=s*(z-k*.186)
      t.beam(rust,[x*k,a,v],[-x*k,b,v],1.547,1.146)
      t.beam(d.lip,[u,a,-z*k],[u,b,z*k],1.658,1.195)
      if(!mid||!i)continue
      box(d.service,x*k,a,s*z,2.952,2.873,3.452)
      box(d.spine,s*x,a+.131,-z*k,3.177,2.26,3.062)
      if(!fine||i%4===0)continue
      box(steel,x*k,a,s*8.971,1.831,1.28,.318)
      box(brass,s*7.322,a+.124,-z*k,.317,1.154,1.871)
    }
    if(i>1&&i<n-1&&i%4===0)girder(d,a,2.898)
  }
}

export function millPier(d:Yard,lo:number,hi:number){
  const {box,mid,fine}=d,h=hi-lo
  const shoe=Math.min(h*.233,4.136),head=Math.min(h*.276,7.825)
  // Independent grouted feet. Deep cap beams suspend the service
  // winch off the outer flange without closing the central shaft.
  for(const s of hands)for(const k of hands){
    const u=s*x,v=k*z
    pad(d,u,v,3.718,4.924,lo,lo+shoe,.695,d.spine,.448)
    box(rust,u,(lo+hi)*.5-.127,v,2.273,h-1.431,2.506)
    if(!mid)continue
    box(cast,u,(lo+hi)*.5,v+k*1.261,2.593,h-2.145,.338)
    box(d.service,u+s*1.123,(lo+hi)*.5,v,.393,h-1.865,2.791)
    if(fine){
      box(steel,u-s*.762,lo+shoe*.375,v+k*2.431,.637,shoe*.463,.251)
      box(sand,u+s*1.321,(lo+hi)*.5,v-k*.891,.176,h-3.123,.227)
    }
  }
  girder(d,hi-head*.5,head)
  lattice(d,lo+shoe-.672,hi-head+1.361)
  if(h>=36)cradle(d,lo,hi)
}
