import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, safety, slab, weld } from '../fabric/armour'
import { returnWall } from './reveal'
import { placard } from './carrierStop'
import { pilaster } from './tracery'

const cold=metal.optic(0x99d8cc)
const stop=metal.optic(0xf46e43)
const shutter=metal.satin(0x566363)
const casework=metal.enamel(0x385453)

// Two separate leaf seats. The landing doors seal below the wear course.
// Place the emergency release on the dry side, behind the projecting jaw.
function gate(d:Yard,x:number,lift:boolean) {
  const {box,mid,fine}=d
  const s=Math.sign(x)
  jamb(d,[x,195.919,10.955,9.273,[.484,.484,1.523,1.523]],8.598,3.053,.792,d.lip)
  slab(d,[x,195.85,9.782,8.65,.674],8.461,9.276,ink,.193)
  if(lift){
    for(const e of sides) {
      const p=x+2.271*e
      slab(d,[p,195.874,4.406,7.924,.48],9.149,9.873,shutter,mid?.172:0)
      box(cast,p,196.86,9.951,3.517,1.353,.391)
      box(d.glass,p,196.86,10.119,3.114,.926,.319)
      if(mid)for(let j=0;j<3;j++)
        box(rib,p,192.926+.86*j,9.876,3.593,.561,.211)
      if(fine)for(const k of sides)
        box(zinc,p+1.881*k,195.485,9.978,.134,5.943,.265)
    }
  }else {
    const n=mid?8:4
    for(let j=0;j<n;j++) {
      const y=192.06+(j+.5)*7.73/n
      box(j===1?casework:shutter,x,y,9.387,9.073,7.73/n-.079,.521)
      if(fine)box(weld,x,y+.358,9.668,8.63,.095,.148)
    }
    box(d.service,x,192.181,9.54,9.134,.672,.822)
  }
  const pole=x+4.977*s
  box(ink,pole,198.276,11.653,.469,2.261,.306)
  box(stop,pole,198.832,11.818,.289,.877,.166)
  box(d.dim,pole,197.79,11.819,.261,.724,.148)
  d.g.lamp([pole,198.853,12.019],stop[0],1.242)
  if(mid) {
    box(ink,x,200.014,11.657,5.377,.463,.326)
    box(lamp,x,200.012,11.832,4.916,.259,.113)
    box(safety,pole,193.396,11.631,.663,2.671,.497)
    if(fine)for(let j=0;j<3;j++)
      box(ink,pole,192.537+j*.776,11.888,.514,.287,.19)
  }
}

// This crosshead does not cross the trolley lines overhead. The broad
// locks have separate winding closets, interlocks and vehicle barriers.
function vestibule(d:Yard,lift:boolean){
  const {box,mid,fine}=d
  slab(d,[0,197.789,82.661,13.798,[.66,.66,3.26,3.26]],-.453,8.744,
    lift?d.service:d.spine,.517,weld)
  slab(d,[0,202.547,34.983,3.916,.738],8.344,11.409,rib,.329,d.lip)
  slab(d,[0,202.523,25.45,3.248,.419],11.29,11.642,ink)
  placard(d,lift?'LIFT':'DOCK',0,202.519,11.654,18.31,2.775)
  // Dominant eyebrows catch the light beneath the upper truss.
  box(cast,0,204.417,10.13,55.71,.813,5.145,mid?.247:0)
  for(const s of sides) {
    gate(d,s*5.64,lift)
    const x=s*17.86
    slab(d,[x,196.128,9.548,9.728,1.04],8.372,10.228,cast,mid?.38:0)
    slab(d,[x,196.132,8.21,8.983,.641],9.87,10.561,d.spine,mid?.309:0)
    box(ink,x,197.585,10.679,7.496,2.661,.596)
    box(d.sheen,x,197.546,10.959,7.025,2.227,.312)
    box(s<0?lamp:cold,x,199.467,10.694,7.38,.394,.67)
    if(mid) {
      box(d.lip,x,195.873,10.882,8.421,.376,1.278)
      box(ink,x,193.678,10.633,5.932,2.715,.386)
      for(const e of sides)box(weld,x+e*1.21,197.585,11.111,.214,2.89,.319)
      for(let k=-1;k<=1;k++)box(rib,x+k*1.835,193.686,10.821,1.616,2.476,.233)
    }
    const q=s*31.72
    slab(d,[q,197.059,16.304,9.893,1.774],8.341,9.728,d.lip,mid?.593:0)
    intake(d,q,197.117,9.781,14.258,7.922,9,rib)
    box(d.feature,q,203.121,8.846,12.88,1.153,1.271)
    if(fine)for(const a of sides)
      box(ink,q+5.582*a,203.162,9.43,.643,.964,.299)
    // A pair of impact shoes protect the lock at wheel height.
    for(const u of [11.069,24.457]){
      const h=u<15?2.397:3.35
      box(cast,u*s,191+h*.5,12.534,1.282,h+.328,2.143,mid?.233:0)
      box(safety,u*s,191+h*.716,13.619,1.012,h*.331,.35)
    }
  }
}

// Electrical termination lives in the ceiling reservation. Each exposed
// bus bar enters a ceramic shoulder tied to the underside of the roof.
function hanger(d:Yard) {
  const {box,mid,fine,t}=d
  slab(d,[0,330.404,185.21,29.857,4.251],-.741,7.844,d.spine,1.371,rib)
  slab(d,[0,328.151,87.49,20.246,2.436],7.28,9.98,cast,.736)
  box(ink,0,328.22,10.096,77.48,14.131,.782)
  placard(d,'TRANSFER',0,328.236,10.509,66.216,9.54)
  for(const e of sides){
    box(d.light,e*35.966,328.281,10.449,1.726,11.062,.861)
    for(const s of sides) {
      const x=e*(66+14*s)
      box(ink,x,325.19,7.413,11.64,19.457,3.81,mid?.93:0)
      t.pipe(d.lip,[x,318.43,9.186],[x,318.43,14.585],3.277,mid?14:8)
      if(mid){
        box(zinc,x,329.54,9.436,7.821,5.168,.762)
        box(cast,x,329.695,9.904,6.421,3.112,.722)
        if(fine)for(let j=-1;j<=1;j++)box(weld,x+j*1.72,329.739,10.231,.843,2.443,.364)
      }
    }
  }
}

// The airlock faces only have three metres of free depth above the road.
// Use the rear wall of the pressure dock as the head of the switch room.
function bulkhead(d:Yard) {
  const {box,mid}=d
  slab(d,[0,255.126,149.793,98.043,7.847],-.64,.816,casework,.63)
  for(const s of sides) {
    const x=s*62.48
    pilaster(d,x,.58,207.713,298.923,20.514,1.738,rib)
    box(cast,22*s,253.83,.891,37.44,80.65,.761)
    if(mid)for(let i=-3;i<=3;i++)
      box(i%3?d.spine:d.service,22*s,253.73+10.832*i,1.333,34.41,9.348,.756)
    box(d.lip,s*3.531,249.851,1.791,2.447,74.302,1.249)
    box(d.light,s*3.556,246.394,2.393,1.441,63.09,.24)
  }
  slab(d,[0,294.071,73.461,13.975,2.317],.628,2.112,ink,.431)
  placard(d,'EAST',0,294.013,2.13,58.47,10.04)
}

export function roadLocks(d:Yard){
  vestibule(returnWall(d,1256.61,-692),true)
  vestibule(returnWall(d,1978.16,-692,-1),false)
  hanger(returnWall(d,1270.13,-692))
  bulkhead(returnWall(d,1978.139,-692,-1))
  isolators(returnWall(d,1977.5,-692,-1))
}
// The east insulators share the pickup centres and pitch with the
// transfer head. Each bus penetrates the pressure wall through two
// ceramic shoulders, with the last exposed ring clear of the cable clip.
function isolators(d:Yard){
  const {box,mid,fine,t}=d
  for(const e of sides){
    const p=e*66
    slab(d,[p,330.01,48.618,26.874,[2.44,2.44,6.37,6.37]],-.414,4.347,rib,1.042)
    box(d.service,p,335.611,4.385,39.93,8.811,3.433)
    box(ink,p,335.546,6.066,29.346,4.488,1.381)
    box(d.dim,p,335.188,6.759,25.61,1.272,.658)
    for(const s of sides){
      const x=p+s*14
      box(cast,x,322.053,4.161,11.684,13.198,5.166,mid?.76:0)
      t.pipe(d.lip,[x,318.43,6.302],[x,318.43,9.918],3.062,mid?14:8)
      if(!mid)continue
      t.pipe(weld,[x,318.43,7.958],[x,318.43,8.883],3.354,14)
      box(ink,x,325.591,6.713,6.762,3.899,1.251)
      if(fine)for(let k=-1;k<=1;k++)box(zinc,x+k*1.791,325.492,7.278,.812,2.722,.611)
    }
  }
}
