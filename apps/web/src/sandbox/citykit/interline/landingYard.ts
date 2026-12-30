import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { lamp, legend, pad, slab, weld } from '../fabric/armour'
import { stationFrame } from '../harbours/expressway'
import { returnWall } from '../harbours/reveal'
import { gridRoof } from '../infrastructure/roofs/grid'
import { frost, jade, shade } from '../transfers/finishes'
import { deice } from './landingDeck'
import { traction } from './landingPlant'
import { hands, ochre, steel } from './section'

// Bring the unscaled induction unit from the roof catalogue to a dry
// socket. Leave its 1.816 m overhead clearance free below the weather
// head. The removable cover faces the live aisle on the positive Z side.
function auxiliary(d:Yard){
  const {box,mid}=d
  pad(d,56.944,-9.926,7.612,9.716,74,74.392,.673,d.spine,.119)
  const unit=gridRoof[0]
  unit.draw(stationFrame(d.g,56.953,74.392,-8.161),d.theme,d.fine)
  pad(d,56.873,-13.341,6.778,2.279,74.283,79.373,.422,d.service,.197)
  for(const k of hands){
    const x=56.823+2.737*k
    box(d.lip,x,76.896,-6.138,.447,5.148,.561,.083)
    box(rib,x,74.847,-6.138,.913,1.036,.872,.127)
    if(mid)box(lamp,x,77.552,-5.862,.188,1.394,.136)
  }
  pad(d,56.94,-9.864,7.781,10.023,79.256,d.ice?80.812:79.881,.822,d.hull,.148)
  slab(d,[56.931,79.398,5.46,1.098,.154],-5.136,-4.712,shade,.095)
  legend(d,'STANDBY',56.938,79.422,-4.698,4.647,.597,frost)
  for(let i=0;i<3;i++){
    const x=54.846+i*2.036
    box(i===1?steel:rib,x,76.779,-12.17,1.788,3.717,.222)
    if(mid)box(i===2?lamp:jade,x,77.415,-12.046,1.377,.234,.144)
  }
}

// A short travelling hoist holds the spare link over its pallet.
// The lifting tackle is at rest above the centre of the load.
function rig(d:Yard){
  const {box,t,mid,fine}=d
  for(const k of hands){
    const x=56.731+k*3.417
    for(const q of hands){
      const z=9.999+4.421*q
      pad(d,x,z,.638,.772,74,80.139,.137,d.hull)
      box(d.service,x,74.842,z,1.116,1.463,1.118,.153)
      if(mid)box(ochre,x,75.611,z,.679,.271,.807)
    }
    box(rib,x,80.108,10.004,1.096,.689,10.371,.089)
    box(steel,x,80.475,10.112,.397,.24,10.03)
  }
  box(d.feature,56.748,80.953,9.743,8.275,1.087,1.392,.117)
  box(d.dry?shade:d.lip,56.982,80.327,9.715,2.079,1.234,2.041,.193)
  for(const k of hands){
    const u=56.978+.587*k
    t.pipe(steel,[u,79.833,9.772],[u,77.051,9.772],.053,mid?10:6)
    if(fine)t.pipe(zinc,[u,79.751,9.959],[u,77.112,9.959],.046,8)
  }
  box(shade,56.942,77.207,9.801,1.887,.585,.638,.109)
  box(ochre,56.972,76.831,9.85,3.946,.438,.563)
  pad(d,56.999,9.837,5.028,6.479,74,74.373,.613,d.service,.093)
  box(d.lip,56.933,75.451,9.841,4.573,2.439,4.346,.317)
  if(!mid)return
  for(const s of hands){
    const u=56.927+s*1.575
    box(weld,u,75.536,9.841,.284,2.477,4.513)
    t.pipe(steel,[u,76.656,9.851],[u,76.94,9.851],.121,8)
  }
  for(let i=-3;i<=3;i++)box(i===-3?ochre:rib,56.95+.372*i,75.439,7.632,.16,1.657,.364)
}

// A gated, straight cart aisle can be reached from the upper lifts
// by following the outer walk. The cables never cross that route.
function gate(d:Yard){
  const {box,t,mid}=d
  for(const k of hands){
    const z=3.423*k
    pad(d,27.779,z,.89,1.16,74,78.487,.161,d.service)
    box(steel,27.779,74.732,z,1.241,1.426,1.433,.134)
    box(k>0?jade:lamp,27.389,76.676,z,.224,1.327,.264)
    deice(d,()=>box(ochre,42.847,74.016,2.576*k,34.883,.032,.188))
    box(d.spine,27.691,74.435,k*9.447,.793,.87,10.204,.126)
    for(const u of [4.864,9.306,13.838]){
      box(rib,27.73,75.338,k*u,.253,1.706,.263)
      if(mid)box(u===4.864?d.feature:weld,27.674,75.875,k*u,.277,.456,.225)
    }
    for(const y of [75.138,76.087])
      t.pipe(steel,[27.74,y,3.615*k],[27.74,y,14.444*k],.071,mid?9:6)
  }
  box(d.hull,27.738,78.511,0,1.317,1.175,9.712,.111)
  const west=returnWall(d,27.081,0,-1)
  slab(west,[0,78.517,8.982,1.242,.213],-.172,.198,ink,.077)
  legend(west,'TRACTION',0,78.518,.219,6.279,.771,frost)
}

export function switchyard(d:Yard){
  gate(d)
  for(const s of hands)traction(d,s)
  auxiliary(d)
  rig(d)
}
