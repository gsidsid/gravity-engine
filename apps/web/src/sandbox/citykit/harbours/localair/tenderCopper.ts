import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, intake, pad, slab, up } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import { amber, hands, pearl } from './airType'
import { alloy, boot, fore, hot, navigation, pane, pipe, register, seal } from './tenderStock'
import type { LocalPad } from './locations'
import { scavenge } from './cowlings'
import { turbine } from './turbine'
import { thrustFork } from './tenderFork'

const rust=metal.enamel(0x813a23),sand=metal.enamel(0xd39a4d)
const brass=metal.turned(0xa07146),scale=metal.carbon(0x453932)

// A two-pad equalising beam can settle on a rough casting apron.
// The axle and all four screw jacks are visible under the freight bed.
function bogie(d:Yard,x:number,y:number,z:number,s:1|-1){
  const {t,box,mid,fine}=d,u=x+s*4.65
  for(const k of hands){
    const b=z+k*1.068
    pad(d,u,b,2.744,1.851,y,y+.392,.337,boot,.068)
    pad(d,u,b,2.413,1.705,y+.338,y+.646,.218,alloy)
    box(scale,u,y+.706,b,1.177,.461,1.496)
    t.pipe(brass,[u-s*.783,y+.756,b],[u+s*.799,y+.756,b],.338,mid?12:7)
    if(mid){
      box(boot,u+s*.83,y+1.229,b,.359,.782,1.178)
      if(fine)t.pipe(zinc,[u+s*.753,y+.756,b],[u+s*1.025,y+.756,b],.169,6)
    }
  }
  box(rust,u,y+1.247,z,1.539,1.014,3.879,.183)
  t.pipe(ink,[u,y+1.423,z],[u,y+3.827,z],.774,mid?14:8)
  t.pipe(pipe,[u,y+1.607,z],[u,y+2.131,z],.691,12)
  box(d.hull,u,y+2.709,z,2.433,1.839,3.928,.218)
  if(mid)for(const s of hands)t.pipe(alloy,[u+s*.61,y+1.626,z-1.38],[u+s*.61,y+2.571,z-1.914],.156,8)
}

// Carry the two high aft engines above the rough apron, clear of
// suspended freight and the shutter. The open trusses sit on paired
// kingpins either side of the axle, leaving the side windows exposed.
function engine(d:Yard,p:LocalPad,s:1|-1){
  const {x,y,z}=p,{box,t,mid,fine}=d
  const u=x+s*12.263,v=z-8.69,h=y+5.186
  const n=fine?28:mid?20:12
  t.pipe(scale,[u,h+3.346,v],[u,h+7.671,v],4.098,n)
  pad(d,u,v,9.376,9.998,h+3.38,h+4.187,1.545,pipe,.18)
  pad(d,u,v,9.696,9.715,h+6.922,h+7.746,1.076,d.hull,.164)
  t.turn(brass,[u,h,v],[[7.602,4.009],[7.738,4.446],[7.951,4.362],[7.951,3.988]],n,up)
  for(const k of hands){
    const b=v+k*3.549,a=x+s*5.917
    box(rust,a,y+6.873,b,1.378,5.733,1.684,.178)
    box(d.hull,x+s*7.718,h+4.06,b,5.602,1.212,1.492)
    t.beam(scale,[a,y+4.68,b],[a+s*4.619,y+9.299,b],.982,1.16)
    t.beam(sand,[a,y+8.988,b],[a+s*2.619,y+11.607,b],.627,.837)
    t.pipe(pipe,[a,y+4.739,b],[a+s*.964,y+4.739,b],.569,mid?12:7)
    t.pipe(coal,[a,y+8.903,b],[a+s*.931,y+8.903,b],.683,mid?12:7)
    if(mid){
      for(const m of hands){
        const c=b+m*.517
        t.pipe(alloy,[a,y+5.323,c],[a+s*3.437,y+8.76,c],.153,8)
        t.pipe(brass,[a,y+5.322,c],[a+s*1.769,y+7.091,c],.221,8)
      }
      t.pipe(brass,[a+s*.799,y+4.739,b],[a+s*1.036,y+4.739,b],.321,10)
      t.pipe(brass,[a+s*.782,y+8.903,b],[a+s*1.094,y+8.903,b],.417,10)
    }
    for(const i of hands){
      const a=u+i*3.94
      box(rust,a,h+5.576,b,.638,4.286,1.329)
      t.pipe(alloy,[a+i*.346,h+3.547,b],[a+i*.346,h+7.116,b],.212,8)
      if(mid){
        box(d.feature,a,h+6.238,b,.986,.496,1.455)
        if(fine)for(const m of hands)
          t.pipe(boot,[a,h+6.24,b+m*.614],[a,h+6.24,b+m*.884],.159,6)
      }
    }
  }
  const cover=inland(d,u,v)
  box(ink,u,h+5.339,v+4.212,4.973,3.78,1.526)
  turbine(d,u,h,v,s,-1,4.903)
  for(const i of hands){
    const r=i*2.431
    slab(cover,[r,h+5.698,2.716,3.829,.393],3.128,4.766,d.hull,.227)
    slab(cover,[r,h+5.788,2.327,3.239,.257],4.496,4.967,seal,.098)
    intake(cover,r,h+6.271,4.971,1.972,1.583,5)
    cover.box(hot,r,h+4.913,4.929,1.735,.866,.312)
    cover.box(i>0?amber:pearl,r,h+5.071,5.148,1.177,.169,.168)
  }
  cover.t.pipe(cast,[0,h+3.913,4.133],[0,h+7.112,4.133],.685,mid?14:8)
  cover.t.pipe(brass,[0,h+4.462,4.769],[0,h+6.769,4.769],.394,10)
  box(d.lip,u+s*4.194,h+5.607,v,1.019,3.496,2.483)
  scavenge(d,u,h,v,s)
  navigation(d,u+s*4.874,h+5.963,v,s)
  if(mid)for(let j=-2;j<=2;j++){
    const r=v+j*.398
    box(coal,u+s*4.468,h+4.637,r,.611,.78,.173)
    box(sand,u+s*4.722,h+4.686,r,.244,.616,.123)
  }
}
const coal=metal.carbon(0x322f2d)

// The rear half carries a shutter and twin sealed freight lockers.
// On the platform side one locker continues up to the filter drum.
function cargo(d:Yard,p:LocalPad){
  const {x,y,z}=p,q=inland(d,x,z-14.371)
  const {box,t,mid,fine}=q
  slab(q,[0,y+6.472,12.837,7.763,.828],-2.652,1.252,seal,.341)
  slab(q,[0,y+6.822,5.877,6.351,.479],1.056,1.824,boot,.226)
  for(let i=0;i<9;i++){
    const h=y+4.228+i*.625
    box(i===1?rust:d.lip,0,h,1.859,5.187,.584,.352)
    if(mid)box(scale,0,h-.199,2.047,4.816,.077,.047)
  }
  register(q,p.id,0,y+7.619,2.104,1.127)
  box(ink,0,y+3.577,2.111,6.226,.897,2.017,.171)
  box(sand,0,y+3.552,3.036,4.777,.339,.298)
  for(const s of hands){
    const u=s*4.885,top=s>0?11.908:9.413
    slab(q,[u,y+(top+3.478)*.5,3.431,top-3.478,.441],-3.368,2.028,d.hull,.241)
    slab(q,[u,y+6.611,2.891,5.242,.329],1.872,2.377,scale,.159)
    box(sand,u,y+6.637,2.366,2.73,2.344,.163)
    box(pearl,u,y+8.481,2.394,2.019,.316,.155)
    for(const k of hands){
      const v=u+k*1.177
      box(coal,v,y+6.601,2.399,.386,5.344,.423)
      if(mid)for(const h of [4.629,6.388,8.693]){
        box(rust,v,y+h,2.531,.674,.472,.376)
        if(fine)t.pipe(alloy,[v,y+h,2.692],[v,y+h,2.836],.13,6)
      }
    }
    t.pipe(boot,[u,y+2.949,1.622],[u,y+3.738,1.622],1.199,mid?14:8)
    t.pipe(pipe,[u,y+3.514,1.622],[u,y+3.893,1.622],1.313,12)
  }
  pad(q,4.711,-1.631,3.989,8.627,y+9.591,y+11.818,.709,rust,.146)
  t.pipe(scale,[4.739,y+11.497,-5.376],[4.739,y+11.497,2.614],1.619,mid?16:8)
  t.pipe(brass,[4.739,y+11.497,2.386],[4.739,y+11.497,2.868],1.348,14)
  intake(q,4.739,y+11.497,2.861,2.049,1.664,5,d.lip)
  box(d.service,-4.816,y+9.637,.976,3.751,1.198,2.974)
  box(amber,-4.816,y+9.638,2.438,2.919,.21,.181)
}

export function copperTender(d:Yard,p:LocalPad){
  const {x,y,z}=p
  // The pressure vessel ends directly ahead of the boarding locks.
  // Only the low fork runs on to the forward pair of landing gears.
  d.t.loft(d.service,[
    [-14.611,5.419,3.514,1.142,0,6.342],[-9.711,6.42,3.946,1.154,0,6.409],
    [4.537,6.42,3.946,1.154,0,6.409],[5.423,5.536,3.068,.819,0,6.409],
  ],[x,y,z],fore)
  cargo(d,p)
  thrustFork(d,p)
  for(const s of hands){
    const side=returnWall(d,x+6.42*s,z,s)
    pane(side,s*8.209,y+5.961,.084,3.942,1.997,.239)
    side.box(hot,s*8.174,y+4.619,.099,3.654,.234,.477)
    for(const k of hands)bogie(d,x,y,z+k*8.56,s)
    engine(d,p,s)
  }
}
