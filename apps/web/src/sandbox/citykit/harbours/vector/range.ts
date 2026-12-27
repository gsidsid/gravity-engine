import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { cast, pad, slab } from '../../fabric/armour'
import { brass, hatch, nickel, sight, strip } from '../lofts/fabric'
import type { Book } from '../plan'
import { inland, returnWall } from '../reveal'
import { bays, roof, seams } from '../rangespan/joinery'
import { antenna, objective } from './aperture'
import { control, riser } from './control'
import { aerial, scanner } from './scanner'

// The large central daylight opening faces into the valley. Each lift
// pier lands separately on the outer edge of the express terminal.
// The western return carries the terrain camera and the eastern return
// a second, longer-focus instrument for terminal-area traffic.
const x=3730,z=-1408
function head(d:Yard) {
  const {t,box,mid,fine}=d
  for(const s of [-1,1] as const){
    const a=x+129*s
    pad(d,a,z,165,253,319.84,354.41,23,d.service,1.97)
    pad(d,a,z,139,216,350.76,395.19,18,d.hull,1.69)
    pad(d,a,z,116,174,391.36,595.93,11,d.spine,1.72)
    pad(d,a,z,136,207,586.14,631.64,21,cast,2.11)
    bays(d,a,373,z+108,95,29,2,2)
    hatch(d,a,323.33,z+126.5,'R')
    strip(d,a,333,z+127.12,47,sight)
    const rear=inland(d,a,z-87)
    bays(rear,0,539,0,86,61,2,1)
    seams(rear,0,450,0,87,81,2)
    const outside=returnWall(d,a+s*58,z,s)
    const inside=returnWall(d,a-s*58,z,s>0?-1:1)
    seams(inside,0,491,0,142,166,3)
    riser(outside,-46,490,0,44,178,5)
    for(let i=0;i<3;i++)bays(outside,24,430+60*i,0,79,39,2,i)
    const v=s===1?525:451
    slab(d,[a,v,98,98,17],z+85,z+105,d.hull,3.92)
    objective(d,a,v,z+105,s===1?42:34)
    riser(d,a,s===1?433:548,z+87,62,s===1?72:73,2)
    if(mid)for(const j of sides){
      const b=a+j*42
      t.pipe(nickel,[b,381.34,z+96],[b,602.49,z+96],4.79,12)
      for(let k=0;k<5;k++){
        const p=408+41.5*k
        box(k===3?d.feature:rib,b,p,z+94.1,14,7.31,21.54,.71)
        if(fine)t.pipe(zinc,[b,p,z+104],[b,p,z+106.42],2.84,6)
      }
    }
  }
  // An occupied underslung block between the transverse diaphragms.
  slab(d,[x,623,419,68,[29,29,9,9]],z-123,z+123,d.service,3.73,d.lip)
  pad(d,x,z,478,256,649,666,29,d.alum,1.74)
  pad(d,x,z,434,237,664,682,19,ink,1.63)
  bays(d,x,625,z+123,339,33,5,6)
  seams(inland(d,x,z-123),0,625,0,338,39,6)
  for(let i=-1;i<2;i++){
    const a=x+38*i
    box(ink,a,590,z,22,8.73,221)
    box(i===0?sight:brass,a,586,z,12,1.21,196)
  }
}

// Across the landing zone, the receiver looks along the very same axis.
// Keep it off the adjoining observation cabin and behind the drip edge.
function remote(d:Yard){
  const a=-1552,q=-1944
  pad(d,a,q,134,227,783.76,798.97,16,d.service,1.3)
  pad(d,a,q,117,207,795.17,816,11,d.alum,1.11)
  bays(d,a,806,q+103.5,86,13,2,3)
  seams(inland(d,a,q-103.5),0,805,0,88,12,2)
  roof(d,a,816,q-73,91,28,4)
  antenna(d,a,816,q+11,59)
  aerial(d,a-46,816,q+82,105)
}

export function range(book:Book){
  book('range ATC piers',[
    [x-129,z,85,129,319.84,632],[x+129,z,85,129,319.84,632],
    [x,z,240,134,585,682]
  ],head)
  book('range ATC gallery',[[x,z,300,142,674,776]],d=>control(d,x,676,z,558,246,'RANGE ATC'))
  book('range terminal radar',[[x-109,z,132,53,767.5,907],[x-235,z+80,17,10,767.5,898]],d=>{
    scanner(d,x-109,768,z,248,96)
    aerial(d,x-235,768,z+80,130)
  })
  book('range tracking dish',[[x+151,z,87,95,767.5,920]],d=>antenna(d,x+151,768,z,82))
  book('crosswind receiver',[[-1552,-1944,69,116,783.76,925]],remote)
}
