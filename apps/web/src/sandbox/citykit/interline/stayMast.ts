import type { Yard } from '../../urban/admiralty/works'
import { add, mul, sub, unit, type V } from '../../vessel/geometry'
import { beacon, cast, lamp, legend, pad, slab } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { hands, rim, steel } from './section'
import type { StayForm } from './staySurvey.ts'
import { alert, anchor, basalt, cable, enamel, saddle } from './stayStock.ts'

// The driver sees the narrow return of each pylon. Lettering, recessed
// lamps and the black heel sit entirely outside the shoulder. No tie
// above the carriageway limits the headroom of the arterial.
function pylon(d:Yard,f:StayForm,s:1|-1){
  const {t,box,mid,fine}=d,{span:x,rise:y,top,height}=f,z=18.72*s
  pad(d,x,z,12.937,8.348,y-12.787,y+2.739,1.338,basalt,.51)
  pad(d,x,z,10.283,7.166,y+1.238,top-2.131,1.227,d.spine,.647)
  pad(d,x,z,11.491,8.183,y+2.237,y+5.763,1.17,d.service,.374)
  pad(d,x,z,11.82,8.03,top-4.133,top-.781,1.172,saddle,.537)
  pad(d,x,z,8.063,6.17,top-1.372,top,.914,d.feature,.462)
  beacon(d,x,top-.067,z,.59,s+1)
  t.beam(basalt,[x,y-17.371,7.887*s],[x,y-5.673,z],3.438,7.734,mid?.241:0)
  // Stainless cap rails enclose the hydraulic jack column. The jack
  // shoes remain legible from outside even on a long cable run.
  const n=Math.max(3,Math.floor((height-12.4)/9.68))
  const pitch=(height-11.03)/n
  box(saddle,x,y+height*.5+.44,22.321*s,6.762,height-7.963,.413)
  box(d.service,x,y+height*.5+.33,22.519*s,4.106,height-9.191,.324)
  if(!mid)return
  for(const hand of hands){
    const front=returnWall(d,x+hand*5.142,z,hand)
    slab(front,[0,y+10.461,4.346,7.394,.57],-.14,.428,d.service,.127)
    legend(front,'A',-.758,y+10.564,.449,1.991,3.169,enamel)
    front.box(enamel,.928,y+10.564,.436,.393,2.307,.205)
    front.box(enamel,.724,y+11.589,.469,.726,.34,.193)
    front.box(lamp,0,y+7.58,.418,3.538,.279,.163)
    const a=x+hand*2.738
    t.pipe(steel,[a,y+4.773,s*22.488],[a,top-3.926,s*22.488],.253,fine?10:6)
  }
  for(let i=0;i<n;i++){
    const h=top-4.933-(i+.5)*pitch
    box(i%3?d.lip:d.feature,x,h,22.648*s,6.931,.916,.421,.14)
    box(i%3?d.light:alert,x,h+.023,22.842*s,3.038,.269,.131)
    if(fine)for(const k of hands){
      const p=x+k*2.731
      t.pipe(anchor,[p,h,22.773*s],[p,h,22.986*s],.267,6)
    }
  }
}

// Fit the concentric collar and the drain boot on the actual axis of
// tension. Each wire runs continuously between its two anchor blocks.
function tendons(d:Yard,f:StayForm,s:1|-1){
  const {t,box,mid,fine}=d
  for(const {start,end,main} of f.lines){
    const a:V=[start[0],start[1],s*start[2]],b:V=[end[0],end[1],s*end[2]]
    const [x,y,z]=a,r=main?.536:.343
    const n=fine?12:mid?8:6
    if(x>15&&x<f.span){
      pad(d,x,z,3.463,3.153,y-1.226,y+1.37,.579,saddle,.228)
      if(mid){
        t.pipe(steel,[x,y,z+s*1.32],[x,y,z+s*1.914],.846,10)
        t.pipe(anchor,[x,y,z+s*1.82],[x,y,z+s*2.28],.52,8)
      }
    }
    t.pipe(cable,a,b,r,n)
    if(!mid)continue
    for(const [p,q] of [[a,b],[b,a]]){
      const v=unit(sub(q,p))
      const point=(u:number)=>add(p,mul(v,u))
      const h=p===a&&main?5.186:3.821
      t.pipe(cast,point(.741),point(h+.67),2.068*r,n,1.451*r)
      t.pipe(d.feature,point(h-.92),point(h+.327),2.164*r,n)
      if(!fine)continue
      t.pipe(rim,point(h+.496),point(h+2.033),1.669*r,n,1.208*r)
      t.pipe(anchor,point(h+.931),point(h+1.157),1.88*r,n)
    }
    const v=b[1]
    box(d.service,b[0],v,18.92*s,2.891,2.924,4.331,.326)
    if(fine)for(const e of hands){
      const h=v+e*.759
      t.pipe(rim,[b[0],h,20.861*s],[b[0],h,21.47*s],.341,8)
    }
  }
}

export function mast(d:Yard,f:StayForm){
  pad(d,f.span,0,11.87,42.73,f.rise-13.963,f.rise-9.789,3.14,basalt,.5)
  for(const s of hands){
    pylon(d,f,s)
    tendons(d,f,s)
  }
}
