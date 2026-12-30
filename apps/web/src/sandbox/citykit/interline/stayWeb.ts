import { type Yard, ink, rib } from '../../urban/admiralty/works'
import { pad, cast } from '../fabric/armour'
import { hands, rim, steel } from './section'
import type { StayForm } from './staySurvey.ts'
import { basalt, saddle } from './stayStock.ts'

// Twin Warren girders. Neither chord enters the clearance gauge above
// the deck. Floor beams pick up the two 7.584 m rebates from beneath.
function through(d:Yard,f:StayForm){
  const {t,box,mid,fine}=d,{span,rise,station,level,count}=f
  for(const s of hands){
    const z=19.115*s
    for(const [h,w,v,m] of [[2.752,1.716,2.217,d.service],[-11.514,2.429,3.136,basalt]] as const){
      t.beam(m,[15,h,z],[span,h+rise,z],w,v,mid?.197:0)
    }
    for(let j=0;j<count;j++){
      const a=station(j),b=station(j+1),k=j%2
      const l=level(a),r=level(b)
      t.beam(j%3?d.lip:d.hull,[a+.848,l+(k?2.46:-11.136),z],
        [b-.848,r+(k?-11.136:2.46),z],1.367,1.578,mid?.167:0)
      if(!mid)continue
      const q=z+s*.814
      t.beam(steel,[a+1.216,l+(k?2.078:-10.754),q],
        [b-1.216,r+(k?-10.754:2.078),q],.617,.241)
      if(!fine)continue
      box(cast,(a+b)*.5,(l+r)*.5-11.694,z+s*1.563,7.181,.816,.226)
      box(j%4?d.light:d.fire,(a+b)*.5,(l+r)*.5-11.686,z+s*1.672,5.886,.173,.089)
    }
  }
  for(let i=1;i<count;i++){
    const x=station(i),h=level(x)
    pad(d,x,0,3.182,40.246,h-11.972,h-8.637,1.176,d.spine,.347)
    for(const s of hands){
      const z=19.115*s
      pad(d,x,z,2.172,2.823,h-12.531,h+3.274,.341,d.lip,.257)
      pad(d,x,z,3.916,3.621,h+1.439,h+3.926,.537,d.hull,.295)
      pad(d,x,7.618*s,2.633,3.367,h-9.251,h-7.366,.318,saddle,.127)
      t.beam(rib,[x,h-9.826,s*12.116],[x,h-3.633,z],1.834,1.51,mid?.136:0)
      if(!mid)continue
      box(i%4===1?d.feature:d.service,x,h-9.96,s*20.133,2.659,1.612,.764,.121)
      box(steel,x,h+2.56,s*20.986,2.373,.866,.427)
      if(fine)for(const j of hands){
        const p=x+j*.761
        t.pipe(rim,[p,h-9.913,s*20.353],[p,h-9.913,s*20.893],.314,8)
        t.pipe(ink,[p,h-9.913,s*20.73],[p,h-9.913,s*21.064],.172,6)
      }
    }
  }
}

// A lateral shoe grips the outside of the road beam. Its long vertical
// slot accommodates a grade change of 26 mm per metre in either sense.
// The closing cross-tie passes below even the lowest permitted soffit.
function counterweight(d:Yard,f:StayForm) {
  const {t,box,mid,fine}=d,{span,rise:y,tail,back}=f
  for(const s of hands){
    const z=s*19.164
    t.beam(saddle,[span,y-13.75,z],[tail,y-13.75,z],2.476,2.897,mid?.358:0)
    const n=Math.max(2,Math.round(back/16.7))
    for(let j=1;j<n;j++){
      const x=span+j*back/n
      box(d.lip,x,y-13.561,z+s*1.169,1.637,2.829,.968)
      if(mid)box(d.feature,x,y-13.64,z+s*1.683,.766,1.932,.218)
    }
  }
  for(const x of [span+back*.581,tail]){
    pad(d,x,0,7.719,42.49,y-16.137,y-12.111,2.293,basalt,.347)
    for(const s of hands){
      const z=19.261*s
      pad(d,x,z,8.832,6.405,y-15.28,y+5.81,1.328,d.hull,.683)
      pad(d,x,z,8.338,6.741,y+5.244,y+8.096,.99,d.service,.316)
      box(steel,x,y-.267,15.993*s,5.593,10.671,2.667)
      box(ink,x,y-4.076,s*22.168,4.91,11.237,.824)
      box(d.feature,x,y-2.134,s*22.613,2.791,5.903,.271)
      if(!mid)continue
      for(const j of hands){
        const h=y-4.019+j*4.614
        box(cast,x,h,s*22.471,5.519,.883,.706)
        if(fine)for(const a of hands)t.pipe(rim,[x+a*2.112,h,s*22.573],[x+a*2.112,h,s*22.988],.276,8)
      }
    }
  }
}

export function web(d:Yard,f:StayForm){
  through(d,f)
  counterweight(d,f)
}
