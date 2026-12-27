import { type Yard, sides, zinc, ink, rib } from '../../urban/admiralty/works'
import { pad, slab, jamb, weld, lamp, safety, beacon, cast, intake } from '../fabric/armour'
import { arcade } from '../fabric/transom'
import { clamp, paint } from './sill'
import { tug, fireCabinet } from './slipwayFleet'
import { range, antique, fennel, amber, placard } from './carrierStop'

const floor=135.423

// Corner castings carry each load past the pressed door panels, so
// stacked containers and suspended ones have the same pickup spacing.
function parcel(d:Yard,x:number,y:number,z:number,key:number) {
  const {t,box,mid,fine}=d
  const skin=key===2?antique:key===1?d.alum:fennel
  const q=z+12.819
  // Beyond the 4750 m switch the complete corner fitting occupies
  // less than a pixel. Carry its bearing datum on the shell instead.
  if(mid)slab(d,[x,y+4.526,12.814,8.881,[.846,.846,1.683,1.683]],z-12.772,q,skin,.392,d.lip)
  else slab(d,[x,y+4.545,13.325,9.09,[.846,.846,1.683,1.683]],z-12.772,q,skin)
  if(mid)for(const e of sides) {
    const p=x+5.733*e
    for(const s of sides){
      const a=z+s*11.933
      box(weld,p,y+4.545,a,1.64,9.09,1.954)
      box(safety,p,y+8.049,a,1.761,1.139,2.161)
      if(fine)t.pipe(zinc,[p-e*.61,y+7.99,a],[p+e*1.083,y+7.99,a],.366,8)
    }
    box(ink,x+e*6.373,y+4.831,z,.397,5.123,20.781)
    box(skin,x+e*6.582,y+4.802,z,.373,4.44,20.171)
    for(let j=-3;j<=3;j++){
      const a=z+j*2.81
      box(j===2?d.lip:skin,x+e*6.88,y+4.741,a,.571,4.791,1.02)
    }
  }
  box(ink,x,y+4.168,q,9.682,6.273,.333)
  for(const e of sides) {
    const p=x+2.378*e
    box(skin,p,y+4.213,q+.19,4.552,5.916,.447)
    if(mid){
      box(zinc,p-1.729*e,y+4.102,q+.429,.332,5.638,.371)
      box(cast,p-1.213*e,y+3.277,q+.643,1.849,.427,.387)
      if(fine)box(e===1?d.alum:safety,p,y+5.91,q+.387,2.616,1.112,.137)
    }
  }
}

function pallets(d:Yard,x:number,z:number) {
  const {box,mid}=d
  pad(d,x,z,32.383,59.219,floor-.071,floor+1.173,4.155,weld,.288)
  for(const s of sides)for(const e of sides){
    const a=x+7.773*s,q=z+e*13.94
    parcel(d,a,floor+1.162,q,s===e?1:0)
    if(e===-1||s===1)parcel(d,a,floor+10.252,q,s===1?2:0)
    if(!mid)continue
    box(ink,x+s*15.103,floor+1.406,q,1.147,1.292,10.717)
    box(amber,x+s*15.669,floor+1.66,q,.321,.453,7.186)
  }
}

// Four guide lines pick up the sockets on the spreader. Support comes
// from the overhead carriage; a different carrier waits on the bed.
function spreader(d:Yard) {
  const {t,box,mid,fine}=d
  const x=range-201.344,z=-841.541
  const h=165.203
  parcel(d,x,h-9.043,z,2)
  slab(d,[x,h+1.734,18.548,4.086,1.115],z-14.611,z+14.731,fennel,.471,weld)
  for(const e of sides)for(const s of sides){
    const p=x+e*6.61,q=z+s*11.921
    t.pipe(cast,[p,h+2.972,q],[p,188.386,q],.46,8)
    t.pipe(zinc,[p,h+2.219,q],[p,h+6.722,q],1.314,8)
    box(rib,p,h+1.41,q,4.23,5.922,4.171,mid?.581:0)
    box(safety,p,h-.67,q,4.378,1.095,4.671)
    if(mid)t.pipe(zinc,[p,182.537,q],[p,188.162,q],1.173,fine?12:8)
  }
  box(lamp,x,h+1.393,z+14.773,9.173,.814,.629)
}

// Ground power is stowed under the arrivals bridge. Both spools are
// fed from a louvred transformer behind the outboard bearing.
function groundPower(d:Yard,x:number,z:number) {
  const {t,box,mid,fine}=d
  const y=floor+10.418,n=fine?18:mid?12:8
  pad(d,x,z,31.192,53.811,floor-.083,floor+1.473,3.368,cast,.32)
  const a=x+8.641
  slab(d,[a,y,11.744,18.748,[1.249,1.249,3.413,3.413]],
    z-21.414,z+23.677,d.service,.639,d.lip)
  intake(d,a,y+1.146,z+23.684,8.149,9.881,9)
  box(lamp,a,y-6.171,z+23.613,6.981,1.493,.748)
  beacon(d,a,y+9.341,z-13.367,.518)
  for (const e of sides) {
    const q=z+e*11.837
    slab(d,[x-12.987,y-1.473,3.776,15.911,1.313],q-6.722,q+6.898,fennel,.674,weld)
    t.pipe(zinc,[x-15.374,y,q],[x+4.67,y,q],2.527,n)
    t.pipe(ink,[x-10.181,y,q],[x+2.431,y,q],6.092,n)
    for(const k of [-10.266,2.051])
      t.pipe(e===1?antique:d.lip,[x+k-.924,y,q],[x+k+.832,y,q],8.32,n)
    if(!mid)continue
    for(let j=0;j<6;j++){
      const p=x-9.067+j*1.819
      t.pipe(j===0?safety:weld,[p,y,q],[p+1.17,y,q],6.737,n)
    }
    box(amber,x-14.879,y-4.239,q,.654,.823,6.714)
  }
}

function lift(d:Yard,x:number,z:number) {
  const {box,mid,fine,t}=d
  const h=159.439
  pad(d,x,z,30.633,42.949,floor-.107,137.556,3.996,rib,.368)
  slab(d,[x+1.37,h,22.711,47.619,[1.04,1.04,6.39,2.486]],z-17.822,z+18.446,cast,.773,weld)
  const p=x-12.481,v=z+19.451
  arcade(d,[p,142.631,z-14.442],[p,142.631,z+14.448],
    [p,179.91,z+14.448],[p,179.91,z-14.442],[-1,0,0],27,'operations')
  for(const e of sides){
    const b=z+e*15.292
    box(fennel,p,160.779,b,6.007,47.987,3.816)
    box(amber,p-3.147,163.743,b,.517,30.881,1.663)
    box(d.lip,x+e*7.92,h+5.312,v,1.123,35.497,2.195)
    box(lamp,x+e*7.946,h+7.114,v+1.103,.511,23.825,.414)
  }
  box(d.feature,x,h+17.473,v,14.261,6.862,3.742)
  placard(d,'LIFT',x,h+17.288,v+1.871,12.323,3.581)
  for(let j=0;j<3;j++){
    const a=h-16.774+j*11.57
    slab(d,[x,a,12.419,8.719,1.646],v-1.35,v+.691,ink,.36,weld)
    jamb(d,[x,a,12.227,8.613,1.57],v+.618,.991,.674,d.spine)
    for(const e of sides) {
      const q=x+e*2.602
      box(fennel,q,a,v+.774,4.947,6.803,.469)
      if(mid)box(d.glass,q,a+1.542,v+1.047,3.04,1.872,.43)
      if(fine)t.pipe(zinc,[q-e*1.83,a-2.537,v+1.082],[q-e*1.83,a+1.286,v+1.082],.218,6)
    }
    box(lamp,x,a+4.716,v-.816,8.078,.554,1.046)
  }
  if(mid)for(let j=0;j<4;j++){
    const y=146.187+j*10.354
    box(d.lip,p+.082,y,z,1.493,1.149,30.161)
    if(fine)box(ink,p-.486,y-.563,z,.603,.47,28.858)
  }
}

// Locking shoes hold the transfer loads. The two dark running bands
// under the powered units line up with all six tyre contact patches.
function berth(d:Yard,x:number,z:number,truck:boolean) {
  const {box,mid,fine}=d
  const length=truck?42.51:30.682
  paint(d,cast,x,floor+.033,z,truck?17.791:16.98,length)
  for(const s of sides){
    const a=x+s*(truck?5.563:5.733)
    paint(d,ink,a,floor+.064,z,truck?4.172:2.952,length-1.776)
    if(!mid)continue
    for(const e of sides){
      const q=truck?z+e*16.417:z+e*13.743
      const b=truck?a:a+s*1.039
      box(weld,b,floor+.189,q,3.879,.443,1.472)
      box(safety,b,floor+.478,q,3.242,.532,.824,.137)
      if(fine)box(ink,b,floor+.741,q,1.173,.213,.732)
    }
    for(let j=-3;j<=3;j++)
      box(rib,x+s*2.089,floor+.029,z+3.679*j,1.172,.147,2.617)
  }
}

// Retain the full service fleet, tyres, doors, signals and clipped
// body shells in the resident model. Only the small rolled returns on
// its axle covers and bumper boxes need the 60-triangle box section.
function fleet(d:Yard):Yard {
  if(d.mid)return d
  return {...d,box:(stock,x,y,z,w,h,v)=>d.box(stock,x,y,z,w,h,v)}
}

export function cargoFloor(d:Yard,s:number) {
  const x=range+s*198.641
  const {box,mid}=d
  pad(d,x,-838.116,38.665,417.276,134,floor,6.481,d.spine,.379)
  const curb=x-s*18.371
  box(ink,curb,135.442,-839.41,1.337,.78,401.976)
  for(let j=0;j<10;j++){
    const z=-1022.9+j*41.61
    box(j%5===1?d.light:amber,curb-s*.728,135.438,z,.46,.474,13.735)
    if(mid)box(d.lip,curb,135.793,z-15.717,1.661,.512,2.172)
  }
  const vehicles=fleet(d)
  clamp(vehicles,x,135.317,-998.432,s,true)
  if(s<0){
    pallets(d,x,-909.177)
    spreader(d)
    berth(d,x+7.617,-842.966,true)
    tug(vehicles,x+7.617,floor-.077,-842.966,false)
    berth(d,x+1.188,-782.143,false)
    parcel(d,x+1.188,floor-.083,-782.143,1)
    pallets(d,x,-731.618)
    fireCabinet(vehicles,x-3.289,floor-.078,-657.482,s)
  }else{
    groundPower(d,x,-911.711)
    lift(d,x+1.729,-811.893)
    berth(d,x-5.372,-724.787,true)
    tug(vehicles,x-5.372,floor-.088,-724.787,true)
    berth(d,x+6.304,-666.73,false)
    parcel(d,x+6.304,floor-.061,-666.73,0)
  }
}
