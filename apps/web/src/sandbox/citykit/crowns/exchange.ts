import type { District } from '../../urban/citadels/shop'
import { zinc, charcoal, copper, folded, iron, tray } from '../crown/shop'
import { fan } from '../crown/machine'
import { hatch } from '../crown/service'
import { bench, type Yard, seat, slot, lock, traverse, guard } from './bench'
import { cap } from './cap'

// Exchange. The open portion of the east shoulder is 108 m tall.
// Keep the heat rejectors on it, beside the existing pressure wall.
// Their foundations stop outside the high gallery and leeward glazing.
function scrubber(a:Yard,x:number,z:number,y:number,h:number,d:number){
  const {site:b,block,lod,near}=a
  const f=z+d*.5
  seat(a,b.frame,x,y,z,31.84,d,h)
  block(b.rib,x,y+h*.54,z,32.77,h*.804,d-8.46)
  block(b.dark,x,y+h-.69,z,33.34,3.43,d+.97)
  slot(a,x,y+h*.52,f,23.67,h*.647)
  for(const s of [-1,1]){
    block(b.trim,x+s*14.52,y+h*.494,f,2.573,h*.894,2.39)
    if(lod){
      const u=x+s*16.38
      block(charcoal,u,y+h*.49,z,1.751,h*.625,d*.484)
      for(let j=-2;j<=2;j++)block(b.flank,u+s*.89,y+h*(.49+j*.112),z,.493,.795,d*.46)
    }
  }
  // Existing impeller drive in a much deeper wet-tower diffuser.
  const top=y+h+1.025
  fan(a,x,top-.051,z-2,12.34,6.811,10,false)
  if(!lod)return
  for(const s of [-1,1]){
    const v=z+s*(d*.5-1.987)
    block(zinc,x,top+.223,v,26.438,.59,.541)
  }
  hatch(a,x+9.12,f-5.31,top-.013,4.61,2.71,b.trim,.41)
  if(near)guard(a,x-14.771,top,z,d-3.847,true)
}

function wash(a:Yard,y:number){
  const {site:b,block,lod}=a
  scrubber(a,110,-29,y,52.716,51)
  scrubber(a,149,-10,y,33.76,44)
  seat(a,b.trim,150,y,-50,25.31,23.4,12.144)
  if(!lod)return
  // Wet feed enters the two acceleration chambers below the exposed
  // impellers. The low header rests on two compression saddles.
  for(const q of [-1,1]){
    const z=-49+q*4.781
    a.tube(q===1?zinc:copper,[[150,y+9,z],[150,y+24.38,z],[125,y+24.38,z]],1.893,4.42,a.near?16:10)
    block(iron,140.241,y+18.046,z,1.619,12.77,2.961)
    block(b.line,140.241,y+22.861,z,2.146,1.663,4.848)
  }
  block(iron,110,y+6.6,-2.331,19.12,4.31,4.162)
  for(const x of [103,117]){
    a.tube(b.flank,[[x,y+6.78,-2.157],[x,y+6.78,11.62],[x,y-.111,11.62]],1.397,3.18)
  }
}

// A pressure-sealed heat wheel is protected by two deflector cheeks.
// Their blunt noses take the ice load. The warm exhaust escapes below
// a solid overhanging lid, with the controls in a separate east leg.
function thermal(a:Yard,y:number){
  const {site:b,block,lod,near}=a
  seat(a,b.frame,120,y,-30,31.039,55.8,46.7)
  block(b.shell,120,y+45.662,-30,52.852,8.976,58.617)
  block(b.line,120,y+51.023,-30,50.827,3.236,56.11)
  for(const x of [99.21,140.79]){
    const t=x<120?63.7:59.21
    seat(a,b.rib,x,y,-23,10.541,73.686,t-4.28)
    folded(a,x-5.72,x+5.72,[
      [-60,y+t-5.14,b.rib],[-60,y+t,b.shell],[9.71,y+t,b.flank],
      [14.21,y+t-4.5,b.line],[14.21,y+t-5.14,b.frame],
    ],b.flank)
    if(lod){
      block(b.frame,x,y+t*.469,13.957,4.883,.813*t,1.064)
      block(b.trim,x,y+t*.498,14.511,.966,.644*t,.297)
      for(let i=0;i<4;i++)block(zinc,x,y+7.88+i*13.2,14.599,5.39,.701,.329)
    }
  }
  slot(a,120,y+29,-2.1,27.18,20.34)
  seat(a,b.frame,158,y,-16.91,17.264,44.89,28.541)
  block(b.rib,151,y+24.33,-25.4,27.79,7.77,20.384)
  slot(a,158,y+14,5.535,12.92,18.661)
  if(!lod)return
  // Removable acoustic shutters. The service deck and gear cover
  // connect both solid jambs, clear of the blower slot.
  block(b.flank,120,y+16.72,1.73,35.69,1.477,8.91)
  guard(a,120,y+17.4585,5.34,29.31)
  lock(a,120,y,-2.1)
  for(const q of [-1,1]){
    block(iron,120+q*9.411,y+52.849,-30,8.176,1.927,41.941)
    for(let j=-2;j<=2;j++)
      block(b.shell,120+q*9.411,y+53.882,-30+j*7.994,7.741,.912,7.314)
    if(near)a.tube(zinc,[[120+q*12,y+6,-3.241],[120+q*12,y+6,3.766],[120+q*12,y-.12,3.766]],.812,1.791)
  }
}

// The two rock traps face across the wind. Continuous capture troughs
// below the coarse and fine stages feed the transport trunk at the heel.
function grit(a:Yard,y:number){
  const {site:b,block,lod,near}=a
  for(const [x,z,l,h,n] of [[128,-44,67,48,5],[135,-5,57,24.1,4]]){
    const d=22,r=x+l*.5,m=x-l*.5
    folded(a,m,r,[
      [z-d*.5,y-.18,b.frame],[z-d*.5,y+h-5.1,b.rib],[z-d*.5+5.1,y+h,b.shell],
      [z+d*.5,y+h,b.frame],[z+d*.5,y-.18,b.frame],
    ],b.flank)
    slot(a,x,y+h*.513,z+d*.5,l-4.55,h*.621)
    block(b.trim,x,y+h-.97,z+d*.5,l+1.11,2.616,4.181)
    for(let j=0;j<n;j++){
      const u=x+(l-7.54)*(j/(n-1)-.5)
      block(b.rib,u,y+h*.401,z+13.387,2.892,h*.826,6.13)
      if(lod)block(copper,u,y+h*.426,z+16.33,1.148,h*.744,1.06)
    }
    if(!lod)continue
    block(iron,x,y+.84,z+15.98,l-4.428,2.312,3.339)
    block(b.line,x,y+2.4,z+17.391,l-3.634,1.431,1.287)
    hatch(a,m+8,z+.661,y+h-.031,7.04,5.234,b.trim,.368)
    if(near)guard(a,x,y+h,z+6.944,l-3.612)
  }
  seat(a,b.flank,99.3,y,-9,8.74,39,9.186)
}

function upper(a:Yard){
  const {site:b,lod,near,block}=a
  const y=504
  // Operable rain shutters, a buried heat main, or a standing-seam sun
  // screen. Leave the longitudinal route and front measuring road open.
  const n=a.hot?3:a.cold?2:4
  const reach=177.8,pitch=reach/n
  for(let i=0;i<n;i++){
    const x=-47+pitch*(i+.5-.5*n),d=a.hot?38:a.cold?26:31
    if(a.cold){
      seat(a,b.frame,x,y,51,pitch-3,d,11.266)
      block(b.shell,x,y+11.63,51,pitch-1.234,3.433,d+2.843)
      slot(a,x,y+5.729,51+d*.5,pitch-8.671,7.437)
      if(lod){
        for(const z of [43,57])block(b.line,x,y+13.368,z,pitch-5.731,1.46,3.424)
        hatch(a,x-23.713,49.76,y+13.302,9.13,4.39,b.trim,.714)
      }
    }else{
      seat(a,b.dark,x,y,51,pitch-5.632,d-5.092,5.497)
      block(a.hot?b.shell:iron,x,y+5.801,51,pitch-1.342,1.773,d)
      const n=a.hot?6:4,width=(pitch-4.96)/n
      for(let j=0;j<(lod?n:1);j++){
        const l=lod?width:pitch-4.96
        const u=x+l*(j+.5-(lod?n:1)*.5)
        block(a.hot?b.rib:b.trim,u,y+6.713,51,l-.967,.811,d-3.491)
        if(lod)block(zinc,u-l*.41,y+7.249,51,.568,1.036,d-1.458)
      }
      if(near)slot(a,x,y+2.416,51+(d-5.092)*.5,pitch-9.13,3.384)
    }
  }
  traverse(a,-36,y,83,207.3)
  seat(a,b.frame,56.18,y,53,19.814,45.067,12.917)
  lock(a,56.18,y,75.5335)
  if(!lod)return
  guard(a,-40,y,104,197.58)
  for(const q of [-1,1]){
    const z=91.413+q*1.472
    tray(a,q===1?zinc:charcoal,y-.088,[[-131,z],[-53,z],[33.11,z]],.915,1.06)
    if(near)for(let j=0;j<8;j++)block(b.flank,-117.473+j*20.123,y+.977,z,.588,.381,1.34)
  }
}

export function exchangeRoof(b:District){
  const a=bench(b),{block,site:{line}}=a
  cap(a,-31,-63,83,44,12,64)
  upper(a)
  const y=476.436
  seat(a,b.frame,130,474,-20,82.41,99.89,y-474)
  if(a.hot)grit(a,y)
  else if(a.cold)thermal(a,y)
  else wash(a,y)
  // East turbine door and passage over the live terrace. Both clear
  // the shaded gallery to the west and the safety barrier to the east.
  traverse(a,131,474,36.62,83.5)
  seat(a,b.frame,141,474,67,38.174,43.75,16.918)
  block(line,141,489.677,67,39.12,4.075,45.671)
  lock(a,141,474,45.125,-1)
  if(!a.lod)return
  guard(a,125,474,110.82,78.13)
  // Access stairs from the measuring road onto the machine base.
  const steps=()=>{
    const pitch=(34.22-29.945)/14
    for(let i=0;i<14;i++){
      const h=2.436*(14-i)/14
      seat(a,i===0?b.trim:zinc,134.36,474,29.945+(i+.5)*pitch,3.71,pitch,h)
    }
  }
  if(b.cold)b.g.heatedFloor(steps)
  else steps()
  if(a.near)hatch(a,138.657,68.331,491.675,7.327,4.814,b.rib,.411)
}
