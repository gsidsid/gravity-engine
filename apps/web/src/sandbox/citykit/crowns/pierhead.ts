import { core } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { type District, pane } from '../../urban/citadels/shop'
import { folded, zinc, iron, steel, copper } from '../crown/shop'
import { type Yard, bench, traverse, guard, lock, slot } from './bench'
import { lightwell } from './headworks'

const bed=416.68, soffit=449.32

// Return face of the lift corridor. Its glazing is recessed between
// the charcoal jambs. Both ledges project towards the rear service road.
function returnLight(a:Yard,x:number,y:number,z:number,w:number,h:number){
  const {site:b,block,lod,near}=a
  pane(b,x,y,z-.154,w,h,tile.offices,-1)
  for(const s of [-1,1]){
    block(b.frame,x+w*.5*s,y,z-.356,.888,h+.644,1.498)
    block(s<0?iron:b.rib,x,y+h*.5*s,z-.51,w+1.437,.718,2.069)
  }
  if(lod){
    const n=Math.ceil(w/9.447)
    for(let i=1;i<n;i++)
      block(steel,x+w*(i/n-.5),y,z-.354,near?.317:.47,h+.196,.965)
    if(near)block(zinc,x,y-h*.5+.453,z-.551,w-.477,.231,1.823)
  }
}

// The loading desk can see down through the opening to the slings and
// travelling crane. Three bays hang from the roof beams. Loads return
// through two portal frames and the deep lift bank behind the recess.
function loading(a:Yard){
  const {site:b,lod,block,near}=a
  block(b.rib,0,432.991,-64,295.76,33.45,27.936)
  block(b.frame,0,432.377,-82.31,162.433,32.611,12.736)
  returnLight(a,0,437.965,-88.678,143.13,10.733)
  for(const x of [-111,111]){
    // The outer flood gates flank the lift bank. Open landings sit
    // between the deep jambs, protected from the rain at both ends.
    block(b.flank,x,433.117,-69.444,13.114,33.448,43.996)
    block(b.frame,x,432.823,-36.881,11.677,33.479,8.346)
    block(b.frame,x,446.335,-41.261,10.471,6.322,18.411)
    if(lod){
      for(const s of [-1,1])block(zinc,x+s*14.144,432.114,-78.411,.912,29.246,1.377)
      block(b.line,x,431.73,-32.681,5.114,28.677,1.112)
      block(iron,x,432.113,-31.893,2.818,25.227,.644)
      if(near){
        for(let i=0;i<5;i++)block(zinc,x,423.113+i*4.677,-31.557,3.182,.394,.281)
        a.bar(b.rib,[x,435.229,-49.417],[x,445.921,-38.725],2.632,5.737)
      }
    }
  }
  for(const [x,w,y] of [[-72,56,427.117],[15,108,423.383],[87,27,430.293]]){
    block(b.dark,x,y+.888,-43.774,w+1.637,2.482,19.322)
    block(b.shell,x,(y+soffit)*.5+.822,-43.243,w,soffit-y-.586,15.212)
    lightwell(a,x,(y+soffit)*.5+1.825,-35.637,w-6.771,soffit-y-9.887,4.143)
    if(!lod)continue
    block(b.trim,x,y+.893,-34.231,w+.142,1.073,.724)
    if(!near)continue
    const n=Math.ceil(w/9.75)
    for(let j=0;j<n;j++)
      block(steel,x+(w-2.733)*((j+.5)/n-.5),y-.469,-42.711,.812,.732,15.354)
  }
  for(const x of [-133,135]){
    lock(a,x,bed+.14,-50.032)
    slot(a,x,435.77,-50.032,17.673,15.338)
    traverse(a,x,bed,-40.86575,6.101,18.3325)
  }
  if(lod){
    for(const x of [-52,38])slot(a,x,422.352,-88.678,59.472,7.257,-1)
    for(const x of [-89,78])slot(a,x,421.077,-50.032,21.963,5.986)
  }
  traverse(a,0,bed,-29.513,276.436,4.373)
  guard(a,0,bed+.14,-27.372,276.333)
  // Let the toe rail enter the bank by 147 mm beyond the tread joint.
  for(const x of [-138,138])guard(a,x,bed,-38.8625,22.633,true)
}

// Two sealed pressure chambers serve the transfer bridge. Vertical
// hot-water returns occupy the gap between the wind shells, away from
// the inspection windows. Relief doors and headers face away from snow.
function pressure(a:Yard){
  const {site:b,block,near,lod}=a
  block(b.rib,0,433.025,-69.649,291.658,33.399,35.11)
  for(const [x,w] of [[-71,146],[96,94]]){
    const l=x-w*.5,r=x+w*.5
    folded(a,l,r,[
      [-54.692,416.529,b.frame],[-54.692,449.437,b.rib],
      [-32.48,449.437,b.shell],[-26.821,443.778,b.shell],
      [-26.821,422.249,b.frame],[-32.541,416.529,b.rib],
    ],b.frame)
    lightwell(a,x,435.267,-26.821,w-18.493,6.711,1.396,tile.ribbon)
    if(lod){
      for(const s of [-1,1]){
        block(b.flank,x+s*(w*.5-4.919),436.771,-27.124,4.89,16.836,4.062)
        if(near)block(zinc,x+s*(w*.5-4.933),435.86,-25.361,.683,12.447,.668)
      }
      const n=Math.ceil(w/16)
      for(let i=1;i<n;i++){
        const u=l+w*i/n
        block(b.frame,u,441.913,-26.947,.891,5.393,.811)
        if(near)block(steel,u,426.444,-26.887,.722,7.314,.638)
      }
    }
    block(b.frame,x,432.913,-88.772,w-24.914,31.347,5.566)
    for(const u of [x-w*.184,x+w*.184]){
      slot(a,u,431.591,-91.555,w*.313,18.417,-1)
      if(lod)block(b.shell,u,441.477,-91.718,w*.327,1.079,2.492)
    }
  }
  block(b.frame,25.448,433.119,-44.971,42.62,33.213,16.482)
  block(iron,25.481,432.566,-36.087,40.192,28.411,3.313)
  for(const x of [10.876,21.003,31.13,41.257]){
    const y=420.669
    const rad=2.416
    a.g.pipe(copper,[x,y,-32.47],[x,445.688,-32.47],rad,near?16:lod?10:6)
    for(const h of [y,445.688]){
      block(b.flank,x,h,-33.335,7.442,5.524,9.899)
      if(lod)a.g.pipe(iron,[x,h+Math.sign(432-h)*2.437,-32.47],
        [x,h+Math.sign(432-h)*3.844,-32.47],rad+.29,near?14:8)
    }
    if(!lod)continue
    for(const h of [428.714,437.009]){
      block(steel,x,h,-32.978,5.96,.884,6.574)
      if(near)block(zinc,x,h,-29.664,2.382,.57,.514)
    }
  }
  // The roof lift at x=24.71 opens against a small recessed lock on
  // the sheltered side, between the two condenser panels.
  block(b.dark,24.71,426.143,-87.341,29.657,18.681,3.842)
  lock(a,24.71,bed+.14,-89.262,-1)
  traverse(a,24.71,bed,-90.881,38.197,3.238)
  guard(a,24.71,bed+.14,-92.313,38.034)
  for(const s of [-1,1]){
    const x=s*146.461
    block(b.frame,x,433.087,-60.459,7.897,33.262,48.693)
    if(lod)for(const z of [-72.334,-47.223]){
      block(b.rib,x+s*3.947,432.999,z,3.121,29.423,18.971)
      if(near)for(const h of [421.833,428.063,434.293,440.523])
        block(zinc,x+s*5.513,h,z,.45,.774,16.142)
    }
  }
}

// Two abutments collect the loads of a deep solar screen. The air
// intake above the lower instrument lane is visible between its blades.
// A sand separator on the return can be drawn out through the open ends.
function separator(a:Yard){
  const {site:b,block,lod,near}=a
  block(b.frame,0,433.221,-63.439,282.349,33.463,16.288)
  for(const x of [-119,119]){
    block(b.rib,x,432.814,-57.815,57.717,33.408,56.614)
    block(b.frame,x,432.813,-85.365,44.636,31.337,12.113)
    returnLight(a,x,439.114,-91.4215,35.774,8.688)
    block(b.line,x,443.004,-29.711,58.774,10.271,5.762)
    slot(a,x,428.562,-29.508,46.633,15.481)
    if(lod){
      block(iron,x,443.742,-26.872,52.294,4.224,.976)
      for(const s of [-1,1]){
        block(b.trim,x+s*25.98,427.973,-28.471,3.974,19.441,3.118)
        if(near)block(zinc,x+s*25.762,426.339,-26.931,2.365,13.629,.344)
      }
      slot(a,x,424.116,-91.4215,29.481,8.311,-1)
    }
  }
  block(iron,0,432.877,-49.833,169.863,32.919,14.921)
  lightwell(a,0,426.117,-42.3725,159.432,8.868,7.936,tile.offices)
  slot(a,0,441.192,-42.3725,158.194,10.34)
  // Split each weather rail at the welded upright. Upper and lower
  // screen modules have different clear spans and service access.
  for(const y of [418.414,434.188,447.877])
    block(b.frame,0,y,-33.412,183.924,2.471,14.466)
  for(const x of [-89,-42,23,89]){
    block(b.rib,x,433.231,-31.261,5.762,33.422,8.36)
    if(lod)block(b.trim,x,435.093,-26.992,1.971,23.926,.664)
  }
  for(const y of [436.86,440.88,444.9]){
    block(b.shell,0,y,-30.743,178.33,1.826,8.592)
    if(lod){
      block(iron,0,y-.638,-26.439,177.288,.53,.417)
      if(near)for(const x of [-72,-57,-20,1,45,67])
        block(steel,x,y-.966,-33.472,.842,.971,6.831)
    }
  }
  for(const [x,w] of [[-61,49],[0,52],[61,49]]){
    block(b.flank,x,433.031,-75.557,w,33.546,10.489)
    block(b.dark,x,441.438,-82.335,w-2.871,13.793,8.27)
    slot(a,x,441.894,-86.47,w-7.431,9.492,-1)
    if(!lod)continue
    for(const s of [-1,1]){
      const u=x+s*w*.218
      a.g.pipe(steel,[u,417.489,-84.711],[u,436.471,-84.711],3.935,near?16:8)
      block(iron,u,418.467,-84.633,10.673,3.782,10.48)
      if(near){
        a.g.pipe(copper,[u,425.124,-84.711],[u,426.414,-84.711],4.311,12)
        block(zinc,u,434.933,-88.224,6.486,2.375,1.026)
      }
    }
  }
}

export function pierhead(b:District){
  const a=bench(b)
  // The existing pressure seats, lift hatch and the two obstruction
  // beacons define the flat bearing faces. All occupied floors stay level.
  core(b.g,0,-59,[
    [414,153,33,6.71,b.dark],[414.992,154,34,6.71,b.frame],[bed,154,34,6.71,b.rib],
  ])
  if(a.cold)pressure(a)
  else if(a.hot)separator(a)
  else loading(a)
  core(b.g,0,-59,[
    [soffit,154,34,6.71,b.dark],[451.51,154,34,6.71,b.shell],[452,153.29,33.29,6.71,steel],
  ])
}
