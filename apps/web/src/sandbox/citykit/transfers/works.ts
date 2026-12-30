import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { beacon, cast, lamp, pad } from '../fabric/armour'
import { bronze, copper, frost, shade } from './finishes'
import { plant, suite } from './terminal'

// A winding house over the secure tunnel. Each rope travels from the
// working deck, across a separate sheave, back into the weight shaft.
function winding(d:Yard) {
  const {t,box,mid,fine}=d
  const x=24,z=2
  for(const s of sides){
    const p=x+6.877*s
    pad(d,p,z,4.223,17.841,9.897,34.84,1.173,d.spine,.197)
    box(copper,p,22.534,z+8.936,2.784,22.981,.792)
    box(rib,p,22.544,z+9.294,1.253,21.941,.684)
    if(mid)for(let j=0;j<9;j++){
      box(d.lip,p,12.922+2.405*j,z+9.668,2.571,.321,.319)
      if(fine)for(const q of sides)t.pipe(zinc,[p+.953*q,12.922+2.405*j,z+9.789],[p+.953*q,12.922+2.405*j,z+9.898],.117,6)
    }
  }
  pad(d,x,z,20.215,20.618,34.54,36.476,1.664,shade,.205)
  pad(d,x,z,18.822,17.637,36.21,39.421,1.731,copper,.153)
  t.pipe(d.lip,[x-6,30.8,z],[x+6,30.8,z],.671,mid?20:8)
  for(const s of sides){
    const p=x+2.628*s
    t.pipe(cast,[p-.919,30.8,z],[p+.919,30.8,z],3.301,mid?32:12)
    for(const j of sides){
      t.pipe(bronze,[p+.801*j,30.8,z],[p+1.132*j,30.8,z],3.624,mid?32:12)
      t.pipe(d.lip,[p,10.048,z+3.294*j],[p,31.563,z+3.294*j],.161,mid?12:6)
    }
  }
  pad(d,x,z,8.398,9.291,15.337,21.514,.73,d.hull,.182)
  box(ink,x,18.327,z+4.607,7.161,4.651,.443)
  for(let i=-2;i<=2;i++)box(i===0?lamp:d.lip,x+i*1.217,18.286,z+4.831,.447,4.792,.269)
  for(const s of sides)beacon(d,x+s*6.461,39.383,z+6.461,.398,1.07)
}

export function mine(d:Yard) {
  const {box,mid}=d
  suite(d,-17.748,-7.361,39.391,18.417,9.973,20.164,d.spine)
  suite(d,-27.32,8.991,17.631,12.592,9.974,16.458,d.service)
  plant(d,-27.32,8.991,13.863,8.26,16.458,3)
  pad(d,-6.931,10.257,19.778,12.113,9.993,13.772,2.451,shade,.341)
  pad(d,-19.934,-7.361,27.145,14.297,19.953,22.119,1.671,copper,.237)
  for(let i=-3;i<=3;i++){
    const x=-19.934+i*3.608
    box(d.lip,x,22.369,-7.361,2.616,1.883,12.37,mid?.382:0)
    if(mid)for(let j=-3;j<=3;j++)box(ink,x,23.318,-7.361+1.647*j,1.832,.138,.926)
  }
  for(const s of sides){
    const x=-6.931+s*4.579
    d.t.pipe(d.lip,[x,13.713,10.257],[x,17.516,10.257],3.672,mid?24:10)
    d.t.pipe(copper,[x,17.441,10.257],[x,18.837,10.257],3.684,mid?24:10,3.148)
    d.t.pipe(rib,[x,18.743,10.257],[x,19.196,10.257],2.921,mid?24:10)
  }
  winding(d)
}

// Parallel heat recovery stacks stand behind the departure gallery.
// The orange colour is confined to the replaceable refractory sleeves.
function recovery(d:Yard,x:number,z:number,top:number){
  const {box,mid}=d
  pad(d,x,z,9.638,11.453,9.931,top-2.527,1.816,d.spine,.483)
  pad(d,x,z,10.781,12.346,top-3.488,top-1.122,2.019,copper,.21)
  pad(d,x,z,9.931,11.761,top-1.471,top,1.838,shade,.201)
  for(const s of sides){
    const a=x+s*2.48
    box(rib,a,(top+7)*.5,z+5.52,1.481,top-14,.943)
    box(d.feature,a,(top+7.169)*.5,z+5.971,.73,top-15.019,.346)
    if(mid)for(let j=0;j<6;j++)box(d.lip,a,12+j*(top-18)*.199,z+6.132,1.774,.423,.313)
  }
  for(let i=-2;i<=2;i++)box(d.lip,x+i*1.384,top+.127,z,.714,.414,8.629)
}

export function foundry(d:Yard){
  const {box,mid}=d
  suite(d,-1.417,8.637,69.473,13.235,9.959,19.93,d.service,'through')
  suite(d,25.401,-7.642,18.346,17.351,9.993,27.351,d.hull)
  plant(d,25.401,-7.642,14.39,13.422,27.351,4)
  recovery(d,-29.05,-9.142,40.985)
  recovery(d,-16.839,-9.142,35.913)
  recovery(d,-4.628,-9.142,32.113)
  // Pressed weather baffles protect the warm roof lights. Each bank
  // ends in a separate cool inlet, visible from the street and above.
  for(let i=0;i<6;i++){
    const x=-29.42+i*10.83
    pad(d,x,8.747,9.879,10.392,19.741,21.859,.887,d.spine,.127)
    box(ink,x,22.972,8.747,8.739,2.768,8.671)
    box(lamp,x,23.044,13.099,6.718,1.233,.177)
    pad(d,x,8.747,9.543,10.119,24.219,24.989,.648,frost,.101)
    if(mid)for(let j=-3;j<=3;j++)box(cast,x+j*1.044,23.182,13.16,.231,2.166,.491)
  }
}
