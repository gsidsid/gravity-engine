import type { District } from '../../urban/citadels/shop'
import { metal } from '../../port/metalwork'
import { seal, iron, steel, zinc, folded, copper } from '../crown/shop'
import { hatch } from '../crown/service'
import { type Yard, bench, seat, lock, slot, traverse, guard } from './bench'
import { cap } from './cap'

const y=348
const primer=metal.enamel(0x9c4328)

// The assembly cranes below the diaphragm work on the keel. This
// lighter bridge transfers loose tooling on the roof. Its moving beam,
// trolley, ropes and the load itself all share the two runway axes.
function transporter(a:Yard){
  const {site:b,lod,near,block,bar}=a
  for(const x of [-106,106]){
    for(const z of [-4,35]){
      seat(a,b.frame,x,y,z,17.94,15.083,7.48)
      block(primer,x,y+22.46,z,10.786,41.13,9.436)
      if(lod){
        block(iron,x,y+25.75,z+4.661,6.356,32.493,1.26)
        block(zinc,x,y+26.41,z+5.322,1.107,29.316,.616)
        if(near)for(let k=0;k<5;k++)
          block(b.line,x,y+10.643+k*6.275,z+5.783,7.989,.73,1.066)
      }
    }
    block(iron,x,y+42.68,15.5,14.879,4.66,58.217)
    if(lod)for(const s of [-1,1]){
      const z=15.5+s*19.5
      bar(b.frame,[x,y+31.743,z],[x,y+42.19,z-s*10.447],2.893,4.762)
    }
  }
  for(const q of [-1,1]){
    const z=15.5+q*12.847
    block(primer,0,y+47.188,z,227.42,4.49,5.236)
    block(zinc,0,y+58.472,z,224.241,2.351,4.696)
    // Warren web on one face of each girder. End shoes run all the way
    // through the bottom chord into the pressure seats.
    const pitch=14
    for(let i=0;i<16;i++){
      const x=-112+pitch*i
      const low=y+48.15,hi=y+58.416
      // Crop the inclined webs at a common vertical joint in the
      // chord. An oblique end cap overlaps the adjacent web here.
      a.g.loft(b.frame,[
        [x,1.049,1.6705,0,i%2?hi:low],
        [x+pitch,1.049,1.6705,0,i%2?low:hi],
      ],[0,0,z])
      if(lod)block(iron,x,y+53.566,z,1.131,10.198,3.124)
    }
    if(lod){
      block(steel,0,y+59.686,z,219.11,.817,1.868)
      if(near){
        block(b.frame,0,y+47.124,z+q*3.173,221.364,1.41,2.973)
        guard(a,0,y+47.829,z+q*4.306,216.33)
      }
    }
  }
  const x=-23.82,z=15.5
  block(b.line,x,y+61.94,z,34.371,5.178,32.218)
  block(iron,x,y+64.736,z,24.331,5.133,13.813)
  block(primer,x,y+67.271,z,24.826,1.396,14.616)
  // Four-point sling. The carrier is slung above a separate cradle.
  block(b.trim,x,y+16.241,z,27.375,2.931,14.41)
  for(const u of [-1,1])for(const v of [-1,1]){
    const p=x+u*11.26,d=z+v*5.79
    if(lod)a.g.pipe(iron,[p,y+16.442,d],[p,y+61.832,d],.221,near?10:6)
    else block(iron,p,y+39,d,.47,45.66,.47)
  }
  block(iron,x,y+12.174,z,21.491,8.641,9.418)
  seat(a,b.frame,x,y,z,32.21,15.2,2.6)
  for(const s of [-1,1])block(zinc,x+s*10.1,y+3.28,z,4.115,2.29,13.17)
  if(!lod)return
  slot(a,x,y+65.173,z+6.9065,16.14,2.921)
  for(const u of [-1,1]){
    block(zinc,x+u*6.432,y+12.331,z,1.273,9.11,10.931)
    if(near)for(const v of [-1,1])
      block(steel,x+u*11.26,y+18.427,z+v*5.79,1.976,1.77,1.943)
  }
  guard(a,x,y+64.529,z+14.39,29.846)
}

// Insulated stock passes through two doors and a protected overhead
// transfer instead of being held beneath an open crane. The tall dry
// house bears directly on the heavy end of the assembly diaphragm.
function transfer(a:Yard){
  const {site:b,block,lod,near}=a
  seat(a,b.rib,-93,y,9,75.773,50.86,48)
  seat(a,b.frame,86,y,6,62.341,47,27.496)
  block(b.frame,-99,y+56.412,7,44.169,21.274,37.775)
  block(b.shell,-99,y+67.297,7,45.529,2.546,39.116)
  slot(a,-99,y+56.601,25.8875,36.67,10.74)
  slot(a,86,y+22.456,29.5,52.44,5.883)
  // Lift cabs enter through the rear jamb and travel the bridge from
  // inside. A deep soffit above the inspection aisle shelters pipework.
  block(b.dark,0,y+20.973,4.39,126.452,5.483,26.573)
  block(b.frame,0,y+27.588,4.39,124.181,11.431,24.34)
  block(b.shell,0,y+33.816,4.39,123.818,3.546,25.128)
  block(b.trim,0,y+25.41,16.553,121.276,2.493,1.226)
  for(const x of [-104,-74,74,99]){
    const z=x<0?34.43:29.5
    block(seal,x,y+8.231,z,19.713,16.282,1.649)
    block(b.flank,x,y+8.353,z+.83,17.481,15.532,.877)
    block(b.shell,x,y+17.141,z+1.514,21.471,2.273,6.14)
    if(lod){
      block(b.trim,x,y+8.344,z+1.341,.667,15.36,.439)
      for(const s of [-1,1])block(b.frame,x+s*8.413,y+8.27,z+1.512,.841,16.421,2.544)
      if(near)for(let j=1;j<6;j++)
        block(iron,x,y+.613+j*2.433,z+1.242,17.194,.112,.091)
    }
  }
  if(!lod)return
  for(const x of [-48,-32,-16,0,16,32,48]){
    block(b.rib,x,y+27.126,17.303,.838,11.529,2.361)
    if(near)block(zinc,x,y+28.118,18.49,.364,6.389,.208)
  }
  for(const x of [67,86,105]){
    seat(a,b.flank,x,y+27.496,6,14.18,41.17,3.337)
    block(b.shell,x,y+30.582,6,14.882,1.331,42.143)
    hatch(a,x,1.15,y+31.199,7.627,6.77,b.frame,.553)
  }
  for(const z of [-6.837,7.754])
    a.tube(zinc,[[-86,y+63,z],[-86,y+73.612,z],[-112,y+73.612,z],[-112,y+63,z]],
      1.664,3.647,near?14:8)
}

function shades(a:Yard){
  const {site:b,block,lod,near}=a
  // A pair of deep sun screens flank a vertical replacement slot.
  for(const [x,l,h] of [[-82,88,37],[57,127,24]]){
    for(const q of [-1,1])for(const z of [-4,34])
      seat(a,b.frame,x+q*(l*.5-9.45),y,z,7.484,7.149,h+1.58)
    block(b.line,x,y+h,16,l,3.195,54)
    for(const z of [-1,31]){
      block(iron,x,y+h+1.441,z,l-1.87,1.799,13.926)
      if(lod)for(let j=0;j<8;j++){
        const u=x+(l-7.768)*(j/7-.5)
        block(b.trim,u,y+h+2.213,z,1.441,1.33,13.313)
      }
    }
    for(let j=0;j<3;j++){
      const u=x+(j-1)*(l-10)/3
      seat(a,iron,u,y,14.112,(l-12)/3,22.433,9.713)
      if(lod)slot(a,u,y+5,25.3285,(l-20)/3,6.2)
    }
    if(near)guard(a,x,y+h+1.5975,42.271,l-2.284)
  }
}

// Grounded deck stores in the lee of the forward fascia. One side of
// each stack stays open to the painted transport lane.
function coils(a:Yard){
  const {site:b,lod,near,block}=a
  for(const x of [-68,59]){
    seat(a,iron,x,y,21,30.532,26,3.029)
    block(b.frame,x,y+3.663,21,29.872,2.566,24.1)
    for(const q of [-1,1]){
      const u=x+q*6.41
      a.g.pipe(b.rib,[u,y+10.694,11],[u,y+10.694,31],6.174,near?28:lod?16:8)
      if(!lod)continue
      for(const z of [13.1,28.9]){
        a.g.pipe(iron,[u,y+10.694,z-.372],[u,y+10.694,z+.372],6.36,near?24:12)
        block(b.trim,u,y+6.819,z,12.596,4.516,.418)
      }
      a.g.pipe(iron,[u,y+10.694,30.74],[u,y+10.694,31.446],2.71,12)
      if(near)a.g.pipe(copper,[u,y+10.694,31.13],[u,y+10.694,31.727],1.652,16)
    }
  }
}

// The front road and guard remain south of the slip posts. No equipment
// crosses the keel cranes, the rear lift glazing or the broadcast sockets.
export function slipRoof(b:District){
  const a=bench(b),{block,lod}=a
  cap(a,0,-59,153.29,33.29,6.71,111)
  if(a.cold)transfer(a)
  else if(a.hot)shades(a)
  else{
    transporter(a)
    coils(a)
  }
  traverse(a,0,y,56.18,276.441,6.367)
  seat(a,b.frame,133.31,y,22,19.2,52,12.69)
  block(b.line,133.31,y+12.05,22,20.196,3.131,53.177)
  lock(a,133.31,y,48)
  if(!lod)return
  guard(a,0,y,72.271,269.63)
  guard(a,0,314,84.717,260.36)
  folded(a,-126,125,[
    [66.42,y-.091,iron],[66.42,y+.771,zinc],[67.813,y+.771,b.frame],
    [68.47,y+.114,b.frame],[68.47,y-.091,iron],
  ],b.rib)
}
