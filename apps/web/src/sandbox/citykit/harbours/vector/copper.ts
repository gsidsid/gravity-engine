import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V } from '../../../vessel/geometry'
import { cast, pad, slab } from '../../fabric/armour'
import { brass, nickel, sight, strip } from '../lofts/fabric'
import { interval, type Book } from '../plan'
import { inland, returnWall } from '../reveal'
import { bays, roof, seams } from '../rangespan/joinery'
import { antenna, objective } from './aperture'
import { control, riser } from './control'
import { aerial, scanner } from './scanner'

const x=-2425,z=-1009
// The load path runs between the two sills of the calibration house.
// Leave air above its paired ventilators. The control bridge cantilevers
// out toward the basin with daylight between it and the telescope.
function mast(d:Yard){
  const {t,box,mid,fine}=d
  for(const q of [-1173,-852]){
    pad(d,-2360,q,212,28,263.78,310,5,d.hull,1.9)
    seams(d,-2360,279,q+14,184,21,4)
  }
  pad(d,-2355,z,362,379,298.67,332,31,cast,3.6)
  pad(d,x,z,193,346,328.84,403,29,d.hull,2.08)
  pad(d,x,z,132,287,398.52,614.81,15,d.spine,2.36)
  pad(d,x,z,167,299,608.37,676,23,d.service,2.93)
  bays(d,x,363,z+173,119,46,3,0)
  riser(d,x,506,z+143.5,82,183,5)
  const back=inland(d,x,z-143.5)
  seams(back,0,485,0,83,142,2)
  const side=returnWall(d,x-66,z,-1)
  for(const s of sides){
    riser(side,s*94,505,0,55,176,6)
    const a=x+s*53
    t.pipe(nickel,[a,352,z+151],[a,631,z+151],5.91,mid?16:8)
    for(let j=0;j<6;j++){
      const p=411.71+j*37
      box(j%3===1?d.feature:d.lip,a,p,z+148,19.21,12.37,24.6,mid?1.73:0)
      if(fine)t.pipe(zinc,[a,p,z+158],[a,p,z+162.18],2.83,8)
    }
  }
  for(let i=0;i<4;i++)bays(side,0,434+i*48,0,105,29,2,4+i)
  const bridge=-2313
  slab(d,[bridge,649,381,68,[13,32,8,8]],z-117,z+117,d.hull,3.29)
  seams(d,bridge+90,653,z+117,138,37,3)
  pad(d,bridge,z,424,254,676,696,26,d.alum,2.14)
  strip(d,bridge+90,682,z+127.31,121,sight)
}

// A long-focus optical rangefinder in an exposed fork. The outboard
// cheek carries the two-stage declination drive and its brass cover.
// The two arms attach to the machine floor under the mast.
function scope(d:Yard) {
  const {t,mid,fine}=d
  const a=-2224,p=478,n=fine?48:mid?24:12
  pad(d,a,z,213,206,331.59,357,32,d.service,2.17)
  t.pipe(ink,[a,355,z],[a,369,z],79,n,74)
  t.pipe(nickel,[a,367,z],[a,385,z],69,n,65)
  pad(d,a,z,198,101,380,403,18,d.hull,2.14)
  for(const s of [-1,1] as const){
    const u=a+s*84
    slab(d,[u,447,22,119,8],z-33,z+33,d.alum,1.72)
    const q=(k:number):V=>[a+s*k,p,z]
    t.pipe(cast,q(51),q(101),24,n)
    t.pipe(d.hull,q(95),q(106),32,n,27)
    t.pipe(brass,q(104),q(111),19,n,16)
    if(!mid)continue
    for(let j=0;j<12;j++){
      const angle=j*Math.PI/6
      const r=(k:number):V=>[a+s*k,p+22*Math.cos(angle),z+22*Math.sin(angle)]
      t.pipe(zinc,r(105),r(107.4),2.12,8)
      if(fine)t.pipe(ink,r(106.9),r(108.17),1.173,6)
    }
  }
  t.pipe(rib,[a,p,z-119],[a,p,z-54],47,n,58)
  t.pipe(d.hull,[a,p,z-60],[a,p,z+93],62,n)
  t.pipe(nickel,[a,p,z+89],[a,p,z+127],67,n,69)
  objective(d,a,p,z+127,66)
  if(!mid)return
  for(let i=0;i<16;i++){
    const k=Math.PI*i/8
    const pt=(q:number,r:number):V=>[a+Math.cos(k)*r,p+Math.sin(k)*r,z+q]
    t.beam(i%4?d.lip:d.feature,pt(-57,63),pt(98,63),6.33,6.35,.76)
    if(fine)t.pipe(zinc,pt(-61,62),pt(-54,62),2.74,8)
  }
}

// The second receiver is supported behind the tall billet bins. Its
// crosshead only widens once clear of the hot exhaust and service rails.
function remote(d:Yard){
  const a=1921,q=-2510
  pad(d,a,q,234,66,333.79,379,11,cast,2.32)
  pad(d,a,q,157,55,375.73,522,9,d.hull,1.77)
  seams(inland(d,a,q-27.5),0,443,0,129,105,3)
  for(const s of sides)riser(d,a+47*s,445,q+27.5,39,111,3)
  pad(d,a,q,215,143,515,554,23,d.spine,2.08)
  pad(d,a,q,241,218,549,578,21,d.hull,3.14)
  bays(d,a,562,q+109,181,17,3,5)
  roof(d,a,578,q+84,183,29,6)
  antenna(d,a,578,q-14,93)
  aerial(d,a-95,578,q+32,163)
}

export function copper(book:Book){
  book('copper ATC headstock',[
    interval(-2467,-2253,-1188,-1152,263.78,310),
    interval(-2467,-2253,-867,-831,263.78,310),
    [-2355,z,183,191,298.67,332],
    [x,z,98,182,328,404],[x,z,85,165,398,676],
    [-2313,z,214,133,615,696]
  ],mast)
  book('copper optical station',[[-2224,z,114,166,331.59,551]],scope)
  book('copper ATC gallery',[[-2297,z,247,156,686,786]],d=>control(d,-2297,688,z,452,267,'YARD ATC'))
  book('copper terminal radar',[[-2191,z,109,51,779.5,919],[-2130,z+96,17,11,779.5,914]],d=>{
    scanner(d,-2191,780,z,208,96)
    aerial(d,-2130,780,z+96,134)
  })
  book('copper tracking dish',[[-2415,z,82,91,779.5,924]],d=>antenna(d,-2415,780,z,77))
  book('charge house receiver',[
    [1921,-2510,119,36,333.79,379],[1921,-2510,79,45,375,522],
    [1921,-2510,123,119,515,750]
  ],remote)
}
