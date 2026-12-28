import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { slab, up, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import { hands, pearl } from './airType'
import { alloy, boot, fore, hot, ivory, navigation, pane, pipe, register, seal } from './tenderStock'
import type { LocalPad } from './locations'
import { turbine } from './turbine'

// A knuckle mounted on the top of a round, replaceable landing shoe.
// The two links fold against opposite sides of the keel for take-off.
function gear(d:Yard,x:number,y:number,z:number,s:1|-1){
  const {t,box,mid,fine}=d,n=mid?16:8
  const u=x+s*4.65
  t.pipe(boot,[u,y,z],[u,y+.254,z],1.291,n)
  t.pipe(pipe,[u,y+.209,z],[u,y+.447,z],1.225,n,.913)
  t.pipe(alloy,[u,y+.426,z],[u,y+1.193,z],.481,n)
  t.pipe(seal,[u,y+.967,z-.818],[u,y+.967,z+.818],.578,n)
  t.beam(d.service,[u,y+.974,z],[x+s*2.173,y+3.451,z],.674,.827)
  box(seal,x+s*2.234,y+3.378,z,1.916,1.732,2.926,.327)
  for(const k of hands){
    const b=z+k*.569
    t.pipe(alloy,[u,y+.968,b],[x+s*6.494,y+3.941,b],.201,mid?10:6)
    t.pipe(pipe,[u+s*.829,y+2.304,b],[x+s*6.619,y+4.157,b],.316,mid?12:6)
    if(mid)t.pipe(hot,[u,y+.967,z+k*.719],[u,y+.967,z+k*.938],.307,8)
    if(fine)t.pipe(zinc,[u,y+.967,z+k*.892],[u,y+.967,z+k*1.054],.166,6)
  }
}

// The thin duct hangs low on a wishbone. The nacelle itself is a
// machined ring with a visible lower seam and soft sacrificial lip.
function fan(d:Yard,p:LocalPad,s:1|-1,q:1|-1){
  const {x,y,z}=p,{box,t,mid,fine}=d
  const u=x+s*12.519,v=z+q*9.747,h=y-.891,n=fine?40:mid?24:14
  t.turn(d.service,[u,h,v],[
    [3.389,3.357],[3.361,3.971],[3.917,4.527],[5.033,4.527],
    [6.627,4.316],[7.731,4.158],[7.731,3.771],[3.389,3.357],
  ],n,up)
  t.turn(ivory,[u,h,v],[[5.213,4.287],[5.296,4.581],[6.234,4.581],[6.441,4.263]],n,up)
  t.turn(alloy,[u,h,v],[[7.169,4.141],[7.316,4.337],[7.663,4.337],[7.779,4.023]],n,up)
  box(seal,u,h+5.154,v-q*4.298,4.981,2.719,1.374)
  turbine(d,u,h,v,s,q,4.947)
  for(const k of hands){
    const a=x+s*4.911,b=z+q*9.315+k*4.613
    t.beam(d.hull,[a,y+4.416,b],[u-s*1.932,h+5.873,v+k*1.233],.973,1.434)
    t.pipe(pipe,[x+s*5.171,y+8.954,b],[u-s*3.611,h+5.906,v+k*1.633],.218,mid?10:6)
    box(d.service,x+s*5.731,y+5.965,b,1.982,4.291,1.146,.223)
    if(mid)t.pipe(zinc,[a,y+4.041,b],[u-s*3.667,h+5.137,v+k*1.736],.117,8)
  }
  navigation(d,u+s*4.491,h+5.852,v,s)
  if(mid)for(const k of hands){
    box(d.feature,u+k*1.363,h+5.856,v+q*4.318,.672,.667,.344)
    if(fine)box(ink,u+k*1.36,h+6.034,v+q*4.493,.443,.125,.062)
  }
}

function observation(d:Yard,p:LocalPad){
  const {x,y,z,id}=p,{box,t,mid,fine}=d
  const tail=inland(d,x,z-15.126)
  slab(tail,[0,y+7.133,9.794,5.569,1.108],-1.716,.803,d.hull,.235)
  slab(tail,[0,y+7.467,8.894,3.474,.837],.652,1.041,d.service,.1)
  // The rear lookout is below the navigators' windscreen and framed
  // by two fin spars. Its centre post carries the de-icing loom.
  for(const s of hands){
    pane(tail,s*1.974,y+7.44,1.032,3.913,2.782,.574)
    tail.box(ink,s*3.476,y+5.276,.831,1.466,.849,.521)
    tail.box(pearl,s*3.476,y+5.412,1.102,1.178,.132,.138)
    const u=x+s*4.887
    t.loft(d.service,[
      [-17.313,.549,1.531,.244,0,11.292],[-16.479,.848,2.347,.493,0,11.292],
      [-13.261,.84,3.529,.588,0,10.114],[-9.331,.571,1.109,.276,0,9.417],
    ],[u,y,z],fore)
    box(d.feature,u,y+12.647,z-15.246,1.787,.691,2.529)
    box(pearl,u,y+11.672,z-17.318,.21,1.379,.154)
    if(mid){
      const side=returnWall(d,u+s*.748,z-14.913,s)
      side.box(ink,0,y+10.772,.116,2.771,1.374,.296)
      side.box(ivory,0,y+10.734,.276,2.225,.367,.098)
      if(fine)for(const k of hands)side.box(alloy,k*.926,y+10.278,.263,.117,.249,.079)
    }
  }
  register(tail,id,0,y+5.013,.812,1.023)
  tail.box(seal,0,y+9.268,.753,9.042,.523,1.197)
  tail.box(d.feature,0,y+9.341,1.317,6.916,.125,.167)
}

export function rangeTender(d:Yard,p:LocalPad){
  const {x,y,z}=p,{t,box,mid}=d
  t.loft(d.hull,[
    [-15.268,4.529,2.938,1.273,0,6.838],[-9.375,6.42,3.933,1.376,0,6.553],
    [9.97,6.42,3.933,1.376,0,6.553],[16.472,4.278,2.809,1.236,0,6.841],
  ],[x,y,z],fore)
  t.loft(d.service,[
    [-14.462,2.315,.836,.361,0,3.773],[-8.953,4.377,1.263,.734,0,3.442],
    [10.867,4.377,1.263,.734,0,3.442],[16.819,1.872,.493,.319,0,4.36],
  ],[x,y,z],fore)
  observation(d,p)
  const nose=z+16.477
  slab(d,[x,y+7.596,9.91,4.688,1.079],nose-2.976,nose+.577,d.service,.349)
  box(ink,x,y+6.014,nose+.302,8.539,.693,1.015)
  slab(d,[x,y+5.242,6.639,1.952,.633],nose-1.157,nose+1.018,d.hull,.274)
  register(d,p.id,x,y+5.136,nose+1.042,.738)
  for(const s of hands){
    const side=returnWall(d,x+6.42*s,z,s)
    for(const k of hands){
      pane(side,k*5.949,y+7.171,.036,7.042,2.896,.614)
      side.box(d.service,k*5.931,y+5.464,.094,7.215,.713,.497)
      side.box(ivory,k*5.872,y+5.346,.389,6.125,.099,.148)
      gear(d,x,y,z+k*8.56,s)
      fan(d,p,s,k)
    }
    pane(d,x+s*2.136,y+7.796,nose+.605,4.242,3.173,.815)
    box(pearl,x+s*2.913,y+6.038,nose+.809,1.694,.179,.17)
    if(mid)t.beam(weld,[x+s*.418,y+6.523,nose+.983],[x+s*2.366,y+7.621,nose+.816],.074,.109)
  }
}
