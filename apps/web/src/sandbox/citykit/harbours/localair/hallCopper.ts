import { type Yard, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, pad, slab, weld } from '../../fabric/armour'
import { amber, cyan, hands, pearl, placard } from './airType'
import { bank, lounges } from './gateSeating'
import type { LocalPad } from './locations'

const rust=metal.enamel(0x90432a),brass=metal.turned(0xa37344)
const cord=metal.cord(0x433831),coal=metal.carbon(0x322e2d)

// Small-bag collection. Idle conveyor rollers have skirting all the
// way round, and the two chain drives sit on opposite ends of the belt.
function reclaim(d:Yard,y:number,i:number){
  const {box,t,mid,fine}=d
  slab(d,[0,y+6.416,21.672,13.169,1.013],-.461,1.257,d.hull,.341)
  slab(d,[0,y+3.526,18.237,6.78,.877],1.132,1.776,ink,.25)
  box(cast,0,y+3.284,1.763,11.036,5.131,.473)
  box(rust,0,y+6.678,2.024,20.69,1.615,5.323)
  placard(d,i===1?'CHECK IN':'BAGGAGE',0,y+6.677,4.701,12.86,1.39,amber)
  pad(d,0,3.314,10.762,4.318,y-.213,y+.943,.465,coal,.137)
  box(brass,0,y+.428,5.396,9.814,.201,.287)
  box(cyan,0,y+.842,5.372,8.361,.121,.284)
  for(const s of hands){
    const u=s*7.968
    t.pipe(d.lip,[u,y+6.714,3.352],[u,y+6.714,4.97],1.277,mid?12:8)
    t.pipe(rust,[u,y+6.714,4.87],[u,y+6.714,5.182],.968,10)
    box(d.feature,s*5.327,y+1.083,3.541,.348,.686,4.126)
    box(ink,s*5.737,y+3.266,1.799,.752,5.32,.497)
    box(amber,s*5.729,y+4.716,2.08,.226,1.918,.152)
    bank(d,u,y,3.418,3)
    if(!mid)continue
    box(rib,u,y+4.27,1.883,2.419,2.217,.565)
    for(let j=-2;j<=2;j++)box(weld,u,y+4.239+j*.34,2.164,1.971,.129,.208)
    for(const k of hands)t.pipe(cord,[u+k*.734,y+6.736,3.989],[u+k*.734,y+12.856,.37],.143,8)
    if(fine)t.pipe(zinc,[u,y+6.714,5.134],[u,y+6.714,5.422],.429,8)
  }
  const n=fine?21:mid?13:8
  for(let j=0;j<n;j++){
    const q=10.374*((j+.5)/n-.5)
    t.pipe(j%4?weld:zinc,[q,y+.986,1.827],[q,y+.986,5.277],Math.min(.316,4.695/n),fine?10:6)
    if(mid)box(j%2?d.lip:d.service,q,y+3.316,2.047,9.77/n,4.19,.207)
  }
}

// Pairs of separate steel legs and full-height knee gussets transfer
// the overhead tug rails. There is no enclosed ceiling over this aisle.
function bent(d:Yard,x:number,y:number,z:number){
  const {box,t,mid,fine}=d
  for(const s of hands){
    const a=z+s*9.56
    pad(d,x,a,6.816,4.141,y-.301,y+.849,.58,cast,.159)
    for(const k of hands){
      const u=x+k*2.119
      box(rust,u,y+7.285,a,1.073,14.516,2.66)
      box(coal,u,y+7.33,a-s*1.379,1.541,14.568,.364)
      t.beam(rust,[u,y+8.163,a],[u,y+13.252,a-s*5.089],1.149,1.11)
    }
    box(d.service,x,y+6.667,a,3.926,12.916,.537)
    box(d.feature,x,y+5.719,a-s*.213,2.884,1.226,.417)
    box(amber,x,y+5.738,a-s*.451,2.412,.243,.213)
    if(!mid)continue
    for(const k of hands){
      t.pipe(k>0?brass:weld,[x+k*.792,y+.548,a-s*1.231],[x+k*.792,y+15.617,a-s*1.231],.269,fine?10:7)
      for(const h of [2.736,8.312,11.419])box(rib,x+k*.797,y+h,a-s*.942,.911,.429,1.512)
      if(fine)for(const h of [1.26,2.25,6.724,9.727])
        t.pipe(zinc,[x+k*2.128,y+h,a-s*1.478],[x+k*2.128,y+h,a-s*1.764],.224,6)
    }
  }
  box(cast,x,y+13.257,z,5.962,1.727,35.277)
  box(rust,x,y+15.776,z,5.776,4.018,19.381)
  for(const s of hands)box(rust,x+s*2.641,y+13.179,z,.549,2.159,35.593)
}

// A suspended container mover in a separate high-level goods lane.
// Deep winches live above the lifting beam. Empty hooks stay parked.
function mover(d:Yard,x:number,y:number,z:number){
  const {box,t,mid,fine}=d
  box(d.feature,x,y+11.424,z,8.653,1.327,10.542)
  box(coal,x,y+10.763,z,8.879,.596,9.441)
  pad(d,x,z,7.142,6.133,y+9.357,y+10.672,.736,d.hull,.199)
  box(ink,x,y+9.409,z,7.492,.58,5.844)
  for(const s of hands){
    const u=x+s*3.648
    t.pipe(cast,[u,y+10.176,z-3.223],[u,y+10.176,z+3.214],1.061,mid?12:8)
    box(pearl,x,y+9.101,z+s*2.356,5.621,.166,.36)
    if(!mid)continue
    for(const k of hands){
      t.pipe(brass,[u,y+10.176,z+k*3.146],[u,y+10.176,z+k*3.56],.746,10)
      box(amber,u,y+9.748,z+k*3.577,.741,.123,.133)
      if(fine)t.pipe(zinc,[u,y+10.176,z+k*3.472],[u,y+10.176,z+k*3.716],.372,8)
    }
  }
}

export function hallCopper(d:Yard,pads:LocalPad[],e:number,w:number){
  const {box,t,mid,fine}=d,{x,y}=pads[1],z=e-31.12
  lounges(d,pads,e,reclaim)
  for(const p of pads)for(const s of hands)bent(d,p.x+s*46.38,y,z)
  for(const s of hands){
    const a=z+s*4.318
    box(d.hull,x,y+12.658,a,w+.148,1.676,1.317)
    for(const h of [11.916,13.386])box(coal,x,y+h,a,w+.591,.472,2.064)
    box(amber,x,y+11.759,a+s*.927,w-.923,.123,.437)
    box(rust,x,y+14.544,z+s*12.543,w,6.312,1.261)
    box(ink,x,y+11.484,z+s*12.513,w+.132,.781,2.366)
    for(let j=0;j<3;j++){
      const b=z+s*(7.013+j*1.517)
      t.pipe(j===0?brass:j===1?d.lip:rust,[x-w*.5,y+13.122,b],[x+w*.5,y+13.122,b],.657,mid?10:7)
    }
    mover(d,x+s*102.316,y,z)
  }
  const n=Math.ceil(w/11.774),pitch=w/n
  for(let i=0;i<n;i++){
    const u=x+(i+.5-n*.5)*pitch
    box(d.lip,u,y+15.548,z,.792,4.437,11.628)
    for(const s of hands){
      box(d.service,u,y+13.377,z+s*8.41,.857,2.881,6.797)
      box(cast,u,y+11.997,z+s*8.513,pitch*.571,.481,1.618)
      box(pearl,u,y+11.797,z+s*8.507,pitch*.489,.19,1.169)
    }
    if(!mid)continue
    const sign=i%2?1:-1
    t.beam(rust,[u-pitch*.471,y+16.821,z-4.248*sign],[u+pitch*.471,y+16.821,z+4.248*sign],1.814,.693)
    if(fine)for(const s of hands)box(zinc,u,y+11.824,z+s*6.239,.636,.723,.772)
  }
}
