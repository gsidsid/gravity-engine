import { type Yard, ink } from '../../urban/admiralty/works'
import { cast, intake, pad, slab, up } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { basalt, fluorine, icebox } from './headworksStock'
import { hands, steel } from './section'

// Pressure hatch at the heel of the sealed return. The overhang
// shields both the threshold and the warm air ports above it.
function hatch(d:Yard,y:number){
  slab(d,[0,y+2.692,5.24,5.179,.774],-.441,.508,basalt,.177)
  slab(d,[0,y+2.497,3.726,4.231,.524],.438,.793,d.service,.131)
  d.box(steel,0,y+5.121,.718,6.264,.536,1.802)
  d.box(d.light,0,y+4.922,1.564,3.419,.213,.247)
  if(!d.fine)return
  d.box(cast,0,y+2.51,.807,.153,3.761,.151)
  for(const s of hands){
    d.box(d.glass,s*.783,y+3.146,.833,1.034,.827,.19)
    d.box(steel,s*.331,y+2.12,.898,.167,.742,.235)
    d.box(d.feature,s*2.192,y+2.729,.527,.294,2.843,.165)
  }
}

// A single bank of finned extraction cells hangs off the head, fed
// from the heated core. The windward side has no unprotected landing.
function returnBank(d:Yard,y:number){
  const {box,t,mid,fine}=d
  t.loft(d.service,[
    [y-11.861,2.041,2.891,1.046],
    [y-9.316,4.586,5.436,2.133],
    [y,4.586,5.436,2.133],
  ],[.156,0,9.852],up)
  pad(d,.163,11.823,11.987,6.193,y-1.279,y+.634,1.161,icebox,.37)
  box(icebox,.173,y-8.531,14.238,7.63,1.123,.786)
  if(!mid)return
  intake(d,.171,y-4.762,14.438,6.194,5.782,8,steel)
  for(const s of hands){
    const x=.158+s*4.46
    box(d.lip,x,y-4.819,12.914,1.45,7.887,1.987)
    box(d.feature,x,y-7.629,13.937,.689,1.361,.328)
    box(fluorine,x,y-2.236,13.921,.38,.282,.21)
    if(fine)for(const i of [-1,0,1])
      box(steel,x+i*.316,y-4.736,13.972,.133,3.874,.176)
  }
}

export function icePier(d:Yard,lo:number,hi:number){
  const {box,t,mid,fine}=d,h=hi-lo,m=(lo+hi)*.5
  const a=Math.min(3.124,h*.134),heel=Math.min(16.176,h*.201),head=Math.min(9.116,h*.179)
  // A broad insulated base, narrow pressure vessel and snow shoulder.
  // No open web, joints or exposed stair in the ice accretion zone.
  t.loft(icebox,[
    [lo,10.468,8.453,3.518],
    [lo+heel,10.468,8.453,3.518],
    [lo+heel+a,7.862,6.039,2.342],
    [hi-head-2*a,7.862,6.039,2.342],
    [hi-head-a,11.761,9.938,4.024],
    [hi-a,11.761,9.938,4.024],
    [hi,8.706,6.883,2.378],
  ],[0,0,0],up)
  pad(d,-7.438,0,5.637,8.461,lo+.208,hi-a-.268,1.182,basalt,.483)
  box(d.spine,-9.836,m-a*.528,.061,1.613,h-a-2.967,5.626)
  // Heat rises on one side of the core and flows back down the
  // other. The jacket penetrates the two splayed insulated ends.
  if(h>=29){
    for(const s of hands){
      const z=s*8.698
      pad(d,.167,z,5.849,3.627,lo+.624*heel,hi-head-a+.273,.967,d.lip)
      if(!mid)continue
      for(const k of hands){
        const x=.167+k*1.217
        t.pipe(k===s?steel:d.service,[x,lo+.691*heel,z+s*1.755],
          [x,hi-head-a+.116,z+s*1.755],.596,fine?10:6)
      }
    }
  }
  if(h>=43){
    const top=hi-head-a+.421
    returnBank(d,top)
    if(h>=89)returnBank(inland(d,0,0),lo+heel+9.564)
  }
  if(!mid||h<13)return
  const lee=returnWall(d,-10.6425,0,-1)
  hatch(lee,lo+.793)
  if(h<28)return
  const wind=returnWall(d,9.938,0)
  intake(wind,0,hi-a-head*.494,0,9.12,head*.711,7,d.spine)
  const bottom=returnWall(d,8.453,0)
  box(basalt,6.024,m,.22,.978,h-3.838,6.223)
  for(const s of hands){
    const z=s*2.313
    box(d.service,6.516,m,z,.462,h-4.277,.977)
    if(fine)box(steel,6.752,m,z,.143,h-4.652,.354)
    bottom.box(d.lip,s*4.311,lo+heel*.511,.178,1.146,heel*.718,.596)
  }
  if(fine)intake(bottom,0,lo+heel*.49,0,6.471,Math.min(5.535,heel*.646),6)
}
