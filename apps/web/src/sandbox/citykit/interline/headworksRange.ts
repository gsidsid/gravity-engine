import { type Yard, ink, zinc } from '../../urban/admiralty/works'
import { beacon, intake, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { type Bay, liftX } from './bayframe'
import { chalk, seal, slate, watch, bearing, tendon } from './headworksStock'
import { hands, steel } from './section'

// An open, counterweighted cliff lift. Just the two pairs of ways,
// two blade walls and a narrow inspection stair continue to the foot.
// The space between the guide frame and the stair is open to the valley.
function counterweights(d:Yard,b:Bay){
  const {ground:y,post}=b,{box,t,mid,fine}=d
  const lo=y+4.67,hi=-8.42,h=hi-lo
  post(slate,12.924,0,y,-5.864,6.962,6.645,1.287)
  post(d.service,12.911,0,y+.39,-6.178,3.864,10.817,.83)
  pad(d,4.731,0,27.456,21.092,y+.116,y+4.855,2.331,chalk,.643)
  pad(d,5.819,0,28.46,25.617,-10.068,-5.366,1.874,d.spine,.72)
  for(const s of hands){
    const z=s*14.039
    const wall=s===1?d:inland(d,2*liftX,0)
    post(chalk,liftX,z,y,11.766,13.837,2.483,1.061)
    post(d.service,liftX,z+s*.927,y+.873,9.126,8.526,1.217,.551)
    box(ink,liftX,(hi+lo)/2,s*15.303,6.341,h,.783)
    for(const q of hands){
      const x=liftX+q*2.276
      t.pipe(steel,[x,lo-.219,s*15.652],[x,hi+.459,s*15.652],.247,mid?10:6)
    }
    // One relief house on the uphill run, the reciprocal one a third
    // of a span higher. Access is from the ladder inside the hollow rib.
    const k=lo+h*(s<0?.381:.688)
    slab(wall,[liftX,k,7.923,12.846,[2.037,2.037,.576,.576]],14.935,16.042,seal,.236,chalk)
    watch(wall,liftX,k+2.122,16.042,6.519,2.091,4)
    if(mid)for(let i=0;i<4;i++)wall.box(i===3?d.light:steel,liftX,k-3.57+i*.861,15.997,5.34,.52,.426)

    // Pairs of pin-ended outriggers transfer the narrow stair to the
    // broad lift head. There is no infill between inspection landings.
    const n=Math.max(1,Math.floor(h/71.5))
    for(let j=0;j<n;j++){
      const v=lo+h*(j+.5)/n
      const q=s*9.627
      box(d.spine,12.683,v,q*.673,4.536,3.757,10.64)
      box(d.lip,2.712,v,q,22.116,1.429,2.633)
      box(chalk,-7.874,v-.246,s*11.683,2.041,2.527,6.387)
      t.beam(slate,[12.31,v+12.577,s*3.17],[.041,v,q],1.389,1.541)
      if(!mid)continue
      box(steel,2.703,v+.696,q,21.736,.191,2.851)
      box(seal,12.679,v+.672,s*11.39,3.113,2.907,1.51)
      if(fine)box(d.light,12.686,v+.916,s*12.212,2.437,.372,.337)
    }
  }
}

// The catch shelter has a wedge-shaped weather brow and no ceiling
// over the last few metres of pavement. The paired hood suspension
// stays sit above the opening and return to the lift jambs.
function catchShelter(d:Yard,b:Bay){
  const {ground:y}=b,{box,mid,fine}=d
  const end=returnWall(d,-32.775,0,-1)
  pad(d,-26.694,0,12.162,30.672,y+6.228,y+7.386,2.644,chalk,.319)
  for(const s of hands){
    const z=s*13.767
    box(slate,-21.97,y+6.992,z,2.693,12.629,2.887)
    box(seal,-26.926,y+5.914,z,13.848,1.096,1.626)
    tendon(d,[-22.335,y+12.975,z],[-32.982,y+6.28,z],.325)
    box(d.light,-27.086,y+5.358,z,12.838,.148,.683)
    if(mid){
      box(d.service,-25.411,y+6.03,s*6.999,9.836,.633,10.853)
      for(const u of [-2.7,2.7])
        box(d.fire,-25.318,y+5.699,s*6.999+u,9.061,.099,.274)
    }
    if(fine)bearing(end,s*13.783,y+6.139,.613,.651)
  }
}

// Offset operations room on the south shoulder with the shallow motor
// gallery across the other three lanes. The high fin receives a fan of
// stays above the open roll-on deck, leaving the incoming sky visible.
function crown(d:Yard){
  const {box,mid,fine}=d
  pad(d,-14.312,0,14.818,32.546,6.109,9.953,1.687,seal,.48)
  pad(d,-14.421,0,13.487,31.23,9.516,13.276,1.439,chalk,.399)
  const face=returnWall(d,-7.6775,0)
  watch(face,0,11.594,0,25.513,2.013,12)
  pad(d,-14.312,-6.83,11.453,15.677,12.779,22.964,1.741,slate,.547)
  pad(d,-14.616,-6.83,14.242,17.389,18.752,24.073,2.091,chalk,.333)
  pad(d,-14.719,-6.91,12.291,15.907,23.847,25.122,1.632,d.service,.313)
  const control=returnWall(d,-7.495,-6.83)
  watch(control,0,21.644,0,12.597,2.244,6)
  const rear=returnWall(d,-21.737,-6.83,-1)
  watch(rear,0,21.679,0,12.591,2.223,6)
  intake(returnWall(d,-8.5855,-6.83),0,16.475,0,11.188,3.329,6,seal)
  const top=inland(d,-29.232,0)
  watch(top,-14.616,21.665,15.5245,9.834,2.251,5)
  beacon(d,-16.884,25.087,-9.374,.734,1.43)
  for(const s of hands){
    const z=s*14.91,h=s<0?20.673:13.872
    const wall=s>0?d:inland(d,-19,0)
    box(chalk,-9.5,(h+3.842)*.5,z,3.816,h-3.842,2.846,.691)
    box(steel,-9.5,h-.634,z,3.977,2.018,3.154,.381)
    bearing(wall,-9.5,h-.529,16.321,.945,seal)
    box(chalk,4.648,2.679,s*15.323,27.457,2.576,2.109)
    box(seal,16.124,3.501,s*15.596,3.018,8.96,2.157)
    for(const x of [3.944,16.108]){
      const line=z+s*(x<8?-.246:.367)
      tendon(d,[-8.42,h-.75,line],[x,x<8?3.015:7.665,line],.237)
      if(mid)box(steel,x,x<8?3.063:7.63,line,1.437,1.389,x<8?.716:2.079)
    }
    if(!mid)continue
    if(s>0){
      box(ink,-14.214,13.254,7.196,9.464,.586,8.693)
      for(let i=-2;i<=2;i++)box(i===0?seal:d.lip,-14.209,13.703,7.196+i*1.474,8.718,.476,.641)
    }
    if(fine)for(const q of hands)wall.t.pipe(zinc,[-9.5+q*1.352,h-.564,16.394],[-9.5+q*1.352,h-.564,16.781],.183,6)
  }
}

export function cliffLift(d:Yard,b:Bay){
  counterweights(d,b)
  catchShelter(d,b)
  crown(d)
}
