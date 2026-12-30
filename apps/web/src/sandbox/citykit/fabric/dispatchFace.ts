import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { flightLabel as inscription } from '../letterpress/cast'
import { metal } from '../../port/metalwork'
import { type Coating } from '../../vessel/geometry'
import { cast, recess, weld, screw, slab, jamb, rooms, intake, lamp } from './armour'

const bone=metal.ceramic(0xbec3b6)
const basalt=metal.grit(0x343d3d)
const green=metal.enamel(0x2a594d)
const bronze=metal.satin(0x9d744f)
const felt=metal.elastic(0x1c2127)
const cherry=metal.enamel(0x813e2c)
const salt=metal.ceramic(0xc0c7bd)
const blue=metal.enamel(0x34566a)
const oxide=metal.grit(0x794638)
const amber=metal.optic(0xe0ad71)
const jade=metal.optic(0xb2ddd1)

function sign(d:Yard,id:string,x:number,y:number,z:number,w:number,h:number,m:Coating,bold=false){
  inscription(d.g,id,[x,y,z+.022],w,h,m,true,bold,bold ? .224 : .111)
}

// A lookout over the transfer route. The upper concrete beam has real
// end bearings. Long anode plates under the rain lip pick out the local
// name, and a second, shorter row lights the ticket desk below.
function range(d:Yard){
  const {box,mid,fine}=d
  slab(d,[0,31.53,107.71,32.26,1.04],137.72,141.75,basalt,.42)
  for(const s of sides){
    const x=47.36*s
    slab(d,[x,31.91,12.89,33.67,[1.4,1.4,3.2,3.2]],141.1,151.52,d.hull,.63,d.lip)
    slab(d,[x,31.77,6.43,28.17,1.67],151.27,151.69,cast,.12)
    for(const k of sides)box(d.lip,x+k*3.18,31.47,151.79,.272,23.71,.346)
    box(green,x,32.04,151.96,2.377,24.04,.801)
    box(jade,x,36.78,152.34,.71,13.646,.27)
    if(mid)for(let k=0;k<4;k++){
      box(bronze,x,20.71+6.17*k,152.302,3.82,.46,.41)
      if(fine)for(const h of sides)screw(d,x+h*1.34,20.71+6.17*k,152.51,.119)
    }
  }
  // Two occupied levels behind deep saw-cut shade blades. No glass or
  // contact map passes behind the solid fascia.
  for(const [y,h,w,n] of [[20.78,7.72,78.84,12],[42,7.23,80.11,16]]){
    rooms(d,0,y,143.53,w,h,n,false)
    for(const s of sides)box(rib,0,y+s*(h*.5+.36),144.31,w+.76,.81,6.68)
    for(let i=-6;i<=6;i++){
      const x=i*6.144
      box(d.lip,x,y,145.39,.613,h+.3,5.52)
      if(mid){
        box(i%3?bronze:zinc,x,y+.26,148.2,.417,h-1.12,.273)
        if(fine)for(const s of sides)screw(d,x,y+s*(h*.5-1.037)+.26,148.331,.089)
      }
    }
  }
  slab(d,[0,31.65,83.4,12.73,[2.51,2.51,.61,.61]],141.55,149.82,green,.53,d.lip)
  jamb(d,[0,31.68,82.47,11.78,[2.46,2.46,.59,.59]],149.49,.83,.53,bronze)
  sign(d,'RANGE',-.16,32.57,149.82,43.67,6.21,bone,true)
  sign(d,'FLIGHT OPERATIONS',0,27.912,149.823,31.16,1.412,jade)
  for(const s of sides) {
    // Paired reliefs side by side give the sign its silhouette at dusk.
    for(let i=0;i<3;i++){
      const x=s*(27.89+i*3.05),y=29.29
      d.t.beam(i?d.lip:jade,[x,y,149.9],[x+4.81*s,y+4.81,149.9],.72,.51)
    }
  }
  slab(d,[0,47.38,105.67,3.59,.74],140.23,152.15,d.hull,.37,bone)
  box(ink,0,46.02,148.494,84.16,.597,6.87)
  box(lamp,0,45.854,151.81,77.219,.288,.666)
  if(mid)for(let j=-7;j<=7;j++)box(d.lip,j*6.548,47.41,152.18,.324,2.71,.18)
}

// Two insulated shutter cassettes flank the central airlock display.
// The two rows of slit windows sit behind a separate heated brow.
// Gaps in the cladding expose the return mains and isolation collars.
function frost(d:Yard){
  const {box,mid,fine,t}=d
  slab(d,[0,31.75,107.92,32.55,.86],137.59,142.01,felt,.477)
  for(const s of sides){
    const x=36.73*s
    slab(d,[x,31.71,31.85,32.6,[1.12,1.12,5.16,5.16]],141.67,149.4,d.spine,.59,weld)
    slab(d,[x,26.62,28.42,19.16,2.51],149.23,149.69,blue,.14)
    jamb(d,[x,26.52,28.07,18.56,2.38],149.54,2.9,1.31,salt)
    for(let i=0;i<2;i++){
      const y=22.94+i*7.53
      rooms(d,x,y,151.18,23.19,4.74,82+i+4*s)
      box(cast,x,y+2.54,151.34,24.89,1.06,3.97)
      box(d.light,x,y+2.23,153.27,19.76,.277,.29)
      if(mid)for(let j=-2;j<=2;j++){
        const a=x+j*4.49
        box(d.lip,a,y,151.04,.42,5.18,2.98)
        if(fine)box(zinc,a,y,152.51,.22,4.37,.17)
      }
    }
    intake(d,x,41.49,149.27,23.58,8.71,8)
    slab(d,[x,46.28,29.64,1.97,.48],146.81,153.14,d.hull,.303,salt)
    for(const k of sides){
      const a=x+k*11.43
      box(d.feature,a,46.32,153.04,3.67,.875,.52)
      const u=s*18.42+k*.81
      t.pipe(k>0?d.lip:d.feature,[u,16.66,146.11],[u,47.39,146.11],.733,mid?10:6)
      for(let i=0;i<4;i++){
        const y=17.43+i*9.801
        box(cast,u,y,144.49,1.59,1.101,5.39)
        if(mid)t.pipe(zinc,[u,y-.352,146.11],[u,y+.354,146.11],.788,12)
      }
    }
  }
  slab(d,[0,31.61,33.36,32.62,[3.12,3.12,5.71,5.71]],141.62,153.06,d.hull,.83,salt)
  slab(d,[0,31.24,30.07,26.73,[2.8,2.8,5.34,5.34]],152.97,153.77,d.service,.37)
  slab(d,[0,30.68,27.52,11.89,1.41],153.56,154.32,ink,.349)
  sign(d,'FROST',0,31.77,154.32,25.28,5.51,salt,true)
  sign(d,'FLIGHT OPERATIONS',0,27.26,154.32,23.59,1.57,d.light)
  for(const s of sides){
    const x=s*9.322
    slab(d,[x,39.427,4.86,4.89,.772],153.6,154.17,d.feature,.31)
    box(d.light,x,39.452,154.17,2.88,.746,.076)
    for(let i=0;i<3;i++){
      box(weld,s*(2.72+i*3.513),21.48,153.88,2.486,2.87,.512)
      if(mid)box(cast,s*(2.72+i*3.513),21.48,154.207,.66,1.657,.214)
    }
  }
  if(fine)for(let i=-2;i<=2;i++)screw(d,3.13*i,43.47,153.76,.24)
}

// A high-temperature receiving gallery. The hot mains are on the dry
// side of the balcony. The heavier right bearing holds the valve ladder.
function copper(d:Yard){
  const {box,t,mid,fine}=d
  slab(d,[0,31.87,107.78,33.29,1.07],137.94,141.46,cast,.488)
  slab(d,[-6,32.72,90.15,17.82,.78],141.22,142.77,ink,.34)
  rooms(d,-6.19,31.79,144.61,87.49,10.74,28)
  for(const s of sides)box(d.hull,-6,31.63+s*6.17,145.239,91.336,1.74,9.388)
  for(let i=0;i<8;i++){
    const x=-48.91+i*12.233
    box(oxide,x,31.74,146.74,.938,11.88,6.94)
    if(mid)box(bronze,x,31.74,150.21,.626,9.42,.39)
  }
  for(const [y,r,m] of [[42.11,1.394,cherry],[45.32,1.173,bronze]] as const){
    t.pipe(m,[-49.61,y,144.943],[44.63,y,144.943],r,mid?16:8)
    for(let i=0;i<6;i++){
      const x=-45.492+i*17.494
      t.pipe(i%3?d.lip:d.feature,[x-.327,y,144.943],[x+.328,y,144.943],r+.32,mid?14:7)
      box(rib,x,y+.043,142.517,1.561,3.139,3.68)
    }
  }
  // A caged stair and linked isolate switches anchor the right-hand end.
  slab(d,[45.86,31.746,14.712,33.627,[1.91,1.91,3.82,3.82]],141.31,154.92,oxide,.46,d.lip)
  slab(d,[46.181,31.64,9.337,29.064,[.89,.89,2.72,2.72]],154.64,155.32,recess,.234)
  for(const s of sides)box(bronze,46.162+s*2.578,31.81,155.881,.387,26.98,1.515)
  for(let i=0;i<13;i++){
    box(d.lip,46.162,19.771+i*1.977,156.22,5.417,.296,.397)
    if(mid&&i%3===0)box(d.feature,46.162,19.91+i*1.977,156.456,5.78,.146,.149)
  }
  slab(d,[-6.9,20.932,90.91,8.537,1.169],141.03,150.054,d.service,.44,d.hull)
  for(const s of sides)intake(d,-6.9+s*36.79,20.98,149.99,12.69,5.93,5)
  sign(d,'COPPER',-16.73,21.032,150.054,31.94,5.39,bone,true)
  sign(d,'FLIGHT',8.022,22.58,150.054,14.626,2.23,amber)
  sign(d,'OPERATIONS',12.16,19.84,150.054,23.321,2.04,amber)
  box(cast,-6,26.48,149.68,93.271,.683,8.14)
  for(const y of [26.889,27.923])box(d.lip,-6,y,153.482,92,.158,.234)
  if(mid)for(let j=-12;j<=12;j++){
    const x=-6+j*3.763
    box(weld,x,27.211,153.476,.151,1.651,.248)
    if(fine&&j%3===0)box(amber,x,26.462,153.809,1.28,.236,.193)
  }
}

export function dispatchFace(d:Yard){
  if(d.ice)frost(d)
  else if(d.dry)copper(d)
  else range(d)
}
