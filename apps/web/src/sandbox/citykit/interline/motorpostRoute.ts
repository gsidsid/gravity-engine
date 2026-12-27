import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { pad, slab, weld } from '../fabric/armour'
import { inland } from '../harbours/reveal'
import { directions } from './motorpostSigns'
import { hands, ochre, steel } from './section'

// Separate traffic-side parapet shoes. The lamppost never touches
// the median or its reflectors. The shorter diagonal struts are knee
// braces which carry the moment of the suspended heading board.
function post(d:Yard,s:-1|1) {
  const {box,t,mid,fine,dry,ice}=d
  const z=15.126*s
  pad(d,0,z,4.246,1.262,1.146,3.583,.202,d.service,.098)
  const wall=s>0?d:inland(d,0,0)
  if(ice){
    pad(d,0,z,3.437,1.16,3.41,20.94,.341,d.hull,.269)
    slab(wall,[0,12.088,2.895,15.856,.568],15.498,15.841,ink,.111)
    if(mid)for(let i=-1;i<=1;i++)
      wall.box(i===0?d.feature:steel,i*.806,12.19,15.816,.447,14.348,.216)
    pad(d,0,z,3.862,1.377,20.619,21.696,.227,d.service,.141)
  }else{
    for(const k of hands){
      const x=k*(dry?1.373:1.181)
      box(dry?d.hull:d.service,x,11.579,z,dry?1.012:.687,16.361,1.244,mid?.114:0)
      if(mid)wall.box(weld,x,11.627,15.811,.392,14.857,.215)
    }
    if(dry){
      box(ink,0,10.936,z,2.038,15.057,.414)
      for(let j=0;j<5;j++){
        const y=5.283+j*3.154
        box(j===3?ochre:steel,0,y,z,4.043,1.477,1.494,.114)
        if(mid)wall.box(rib,0,y-.063,15.887,2.892,.692,.171)
      }
    }else{
      for(let j=0;j<5;j++){
        const k=j%2===0?1:-1,y=4.382+j*2.749
        t.beam(d.lip,[-1.179*k,y,z],[1.179*k,y+2.358,z],.463,.727)
      }
    }
    box(rib,0,19.134,z,4.246,1.451,1.527,.252)
  }
  for(const k of hands) {
    const x=k*1.164
    t.beam(d.service,[x,9.816,s*14.995],[x,11.915,s*12.896],.814,.727)
    if(mid){
      const h=dry?4.571:3.794
      box(d.lip,k*1.831,h,z,.533,1.311,1.101,.076)
      if(fine)for(const y of [h-.362,h+.362])
        t.pipe(zinc,[2.015*k,y,z],[2.208*k,y,z],.109,6)
    }
  }
}

// A paired carrier under the signboards doubles as inspection access.
// Light cartridges lock to the underside on the centre of each lane.
export function gantry(d:Yard){
  const {box,t,mid,fine,dry,ice}=d
  box(d.service,0,11.24,0,3.594,1.073,30.698,.169)
  box(d.lip,0,16.233,0,4.863,1.031,30.361,.177)
  for(const s of hands){
    post(d,s)
    for(const lane of [4.5,9.9])box(steel,0,10.628,s*lane,.927,.313,1.831)
    if(ice) {
      box(d.hull,0,13.96,7.061*s,3.853,4.601,14.094,.263)
    }else if(dry){
      for(const z of [2.212,7.237,12.261])
        box(d.hull,0,13.717,s*z,4.833,4.468,1.042,.138)
    }else{
      // Leave the two return corners clear between the flanges. The
      // 45-degree web enters both chords and stops before its neighbour.
      for(let i=0;i<3;i++){
        const z=.521+i*4.509,k=i%2===0?1:-1
        t.beam(weld,[0,13.762-2.046*k,s*z],[0,13.762+2.046*k,s*(z+4.092)],.532,2.465)
      }
    }
    directions(d,s)
    if(!mid)continue
    for(let i=0;i<3;i++){
      const z=s*(2.241+4.528*i)
      box(steel,0,15.97,z,6.097,.619,.553,.072)
      if(fine)for(const k of hands)t.pipe(zinc,[2.951*k,15.91,z],[3.217*k,15.91,z],.114,6)
    }
  }
}
