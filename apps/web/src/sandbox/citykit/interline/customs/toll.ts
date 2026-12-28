import { ink, rib, type Yard } from '../../../urban/admiralty/works'
import { pad, cast, weld, beacon, recess } from '../../fabric/armour'
import { rim, hands, steel } from '../section'
import { booth, gatepost, saddle } from './booths'
import { camera, heading, soffit, splitter } from './signals'

// Range suspends a pair of open reader bridges from the outboard rack.
// The service bridge is narrow enough to preserve a good view of the
// port on approach. The conductor rail is a return to the median bus.
function openFrame(d:Yard,s:-1|1){
  const {mid,fine,box,t}=d,z=18.895*s
  pad(d,0,z,2.321,4.73,6.323,18.092,.527,d.service,.187)
  pad(d,0,z,3.721,4.933,15.837,18.297,.724,d.hull,.311)
  beacon(d,0,18.234,z,.2)
  box(ink,0,12.112,s*21.027,1.726,8.352,.518,.072)
  box(d.feature,0,13.184,s*21.302,.582,4.476,.214,.05)
  for(const a of hands){
    t.beam(rib,[a*.796,16.738,z],[a*6.934,11.143,s*14.357],.776,.824,.11)
    const p=a*6.928
    t.pipe(steel,[a*.714,17.812,s*17.712],[p,11.533,s*2.092],.192,mid?10:6)
    if(!mid)continue
    box(weld,1.017*a,12.236,z,.422,6.498,3.874,.084)
    t.pipe(cast,[p,11.571,s*2.077],[p+a*.659,12.059,s*2.696],.354,fine?12:6)
      if(fine)for(const k of hands)box(rim,a*1.183,14.493,z+k*1.339,.391,.453,.693,.062)
  }
}

// The polar reader uses insulated returning air slots across the full
// width, and a row of recessed skylights between the air circuits.
function frostCover(d:Yard){
  const {box,mid,fine,t}=d
  pad(d,0,0,18.923,42.092,11.127,12.621,1.932,d.spine,.246)
  for(const a of hands){
    pad(d,6.247*a,0,4.889,41.73,12.163,14.823,1.035,d.hull,.366)
    box(d.lip,a*4.14,14.166,0,.783,1.324,37.847,.11)
    box(recess,a*2.806,12.737,0,.783,.691,36.358,.113)
    for(let j=-2;j<=2;j++){
      const v=j*6.76
      pad(d,a*1.213,v,2.321,6.289,12.29,12.94,.299,d.sheen,.127)
    }
    const z=18.484*a
    pad(d,0,z,10.061,6.42,6.596,15.104,.966,d.service,.252)
    box(ink,0,12.016,a*21.627,7.652,4.293,.745,.184)
    for(let j=-2;j<=2;j++)box(steel,0,12.016+j*.633,a*22.012,7.242,.318,.293,.057)
    if(!mid)continue
    t.pipe(weld,[a*2.808,13.04,-18.156],[a*2.808,13.04,18.156],.324,fine?12:8)
    for(let i=-3;i<=3;i++)box(d.lip,a*2.813,13.03,i*5.582,.866,1.183,.469,.071)
    box(d.light,0,9.032,21.618*a,7.281,.272,.293)
  }
}

// Copper has an open centre and two deep banks of inclined dust baffles.
// Duct inlets overhang the operator booth. No part crosses an open lane.
function separators(d:Yard,s:-1|1){
  const {mid,fine,box,t}=d,z=18.435*s
  pad(d,0,z,14.8,7.431,6.918,10.537,1.538,d.service,.277)
  pad(d,0,z,10.676,6.018,10.23,14.297,1.116,d.hull,.357)
  for(const k of hands){
    const p=k*2.521
    t.pipe(ink,[p,13.836,z],[p,15.692,z],2.211,mid?16:8)
    t.pipe(d.lip,[p,15.473,z],[p,16.204,z],1.993,mid?16:8)
    t.pipe(cast,[p,16.014,z],[p,17.377,z],1.587,mid?16:8)
    if(mid)for(let j=-2;j<=2;j++){
      const q=j*.418
      box(steel,p+q,17.397,z,.138,.177,2*Math.sqrt(2.04-q*q),.021)
    }
  }
  box(cast,0,12.243,s*21.423,7.468,2.795,.73,.154)
  for(let j=-1;j<=1;j++)box(weld,0,12.237+j*.714,s*21.866,7.15,.416,.331,.081)
  for(const a of hands){
    box(d.lip,5.741*a,11.823,11.288*s,1.374,4.629,10.171,.194)
    box(ink,5.733*a,13.963,11.236*s,1.753,.997,9.844,.138)
  }
  for(let j=0;j<6;j++){
    const r=7.141+1.424*j
    t.beam(j===0?d.feature:d.spine,[0,13.095,r*s],[0,13.896,(r+.801)*s],
      .377,11.993,fine?.071:0)
  }
}

export function toll(d:Yard){
  const {mid,box,t}=d
  pad(d,0,0,20.224,2.317,1.004,1.757,.48,cast,.113)
  for(const s of hands){
    saddle(d,s,false)
    booth(d,s,0,false)
    splitter(d,s,false)
    if(d.dry)separators(d,s)
    else if(!d.ice)openFrame(d,s)
    heading(d,s,false,7.495)
    const x=6.942*s
    pad(d,x,0,2.693,2.111,1.646,11.832,.37,d.service,.204)
    pad(d,x,0,3.342,31.414,9.351,11.631,.513,d.lip,.228)
    box(cast,x,9.206,0,1.978,.741,26.314,.112)
    for(const a of hands){
      gatepost(d,x,a,false)
      t.beam(weld,[x,7.843,a*14.164],[x,10.114,a*11.893],.856,1.638,.114)
      for(const lane of [4.5,9.9]){
        camera(d,s,a*lane,7.797,5.329)
        soffit(d,s*6.846,8.639,a*lane)
      }
      if(!mid)continue
      box(d.service,x,11.736,a*14.106,2.078,1.526,3.092,.141)
      box(rim,x,8.878,a*2.483,1.984,.378,.472,.071)
    }
  }
  if(d.ice)frostCover(d)
}
