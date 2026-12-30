import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { beacon, cast, pad, slab } from '../../fabric/armour'
import { hatch, nickel, strip } from '../lofts/fabric'
import { interval, type Book } from '../plan'
import { inland, returnWall } from '../reveal'
import { bays, roof, seams } from '../rangespan/joinery'
import { receiverRoof } from './maintenance'
import { antenna, objective } from './aperture'
import { control, riser } from './control'
import { aerial, array } from './scanner'

const x=1330,z=-1322
// A recessed heated radar curtain sits between two ice breaks. The air
// gaps behind the side baffles continue to the underside of the bridge.
function screen(d:Yard){
  const {box,t,mid,fine}=d
  pad(d,x,z,242,144,331.76,375.36,22,d.service,2.45)
  pad(d,x,z,223,113,371.17,612.82,13,d.alum,2.14)
  slab(d,[x,489,205,214,19],z+53,z+64,cast,2.1)
  array(d,x,497,z+64,188,166,10,8)
  for(const s of [-1,1] as const){
    hatch(d,x+s*44,338,z+72,'P')
    strip(d,x+s*44,347,z+72.45,47,d.light)
    const a=x+s*182
    pad(d,a,z,105,151,331.87,410.12,17,d.spine,2.23)
    pad(d,a,z,87,127,406.29,526.19,11,d.hull,2)
    pad(d,a,z,76,116,523.8,591.42,9,d.feature,2.18)
    pad(d,a,z,63,92,587.39,634.23,11,d.hull,1.79)
    bays(d,a,378,z+75.5,64,48,2,4)
    riser(d,a,467,z+63.5,61,101,3)
    seams(d,a,554,z+58,51,47,2)
    const wall=returnWall(d,a+s*43.5,z,s)
    seams(wall,0,466,0,91,99,2)
    const reverse=inland(d,a,z-63.5)
    bays(reverse,0,464,0,59,84,2,5)
    if(!mid)continue
    const u=x+s*106
    box(rib,u,495,z+55,9.43,188.17,21.7)
    t.pipe(nickel,[u,403,z+65.1],[u,586,z+65.1],3.84,12)
    for(let j=0;j<7;j++){
      const p=408+j*28
      box(j%3?d.lip:d.feature,u,p,z+68,13.61,6.83,10.54,.86)
      if(fine)t.pipe(zinc,[u,p,z+72],[u,p,z+74.96],2.18,6)
    }
  }
  seams(inland(d,x,z-56.5),0,483,0,181,182,4)
  pad(d,x,z,277,158,606,661,21,d.service,2.87)
  slab(d,[x,638,437,39,[16,16,4,4]],z-83,z+83,d.hull,3.27)
  bays(d,x,639,z+83,381,25,7,2)
  pad(d,x,z,386,171,656,667,26,ink,1.7)
}

function telescope(d:Yard) {
  pad(d,x,z,115,138,753.61,813.71,21,d.service,1.83)
  slab(d,[x,826,104,119,19],z-64,z+61,d.alum,2.31)
  objective(d,x,828,z+61,44)
  seams(inland(d,x,z-64),0,824,0,82,82,2)
  for(const s of [-1,1] as const){
    riser(returnWall(d,x+s*52,z,s),0,827,0,46,79,2)
    beacon(d,x+s*21,885.34,z-37,2.63,2+s)
  }
  roof(d,x,885.5,z+9,56,79,3)
}

// Independent pier and reception laboratory over the brine store. Its
// sight line clears both the cold store and the process plant to the west.
function outrigger(d:Yard){
  const a=3930,q=-2228
  pad(d,a,q,240,338,148.77,214,33,d.spine,3.07)
  pad(d,a,q,179,263,208.71,303,22,d.service,2.23)
  pad(d,a,q,127,169,297.07,519,17,d.hull,2.76)
  pad(d,a,q,161,194,515,561,21,cast,1.68)
  pad(d,a,q,196,214,557,575,23,d.alum,1.84)
  seams(d,a,181,q+169,154,43,3)
  bays(d,a,252,q+131.5,129,59,3,4)
  riser(d,a,406,q+84.5,75,178,5)
  bays(d,a,537,q+97,109,26,2,2)
  seams(inland(d,a,q-84.5),0,402,0,84,177,2)
  for(const s of [-1,1] as const){
    const side=returnWall(d,a+s*63.5,q,s)
    seams(side,0,376,0,112,122,3)
    bays(side,0,467,0,114,39,2,2)
  }
  receiverRoof(d,a,575,q,196,214,23)
  antenna(d,a,575,q,81)
  aerial(d,a+68,575,q-76,143)
}

export function frost(book:Book){
  book('polar ATC ice breaks',[
    [x,z,122,77,331.76,613],
    interval(1094,1201,z-77,z+85,331.87,635),interval(1459,1566,z-77,z+85,331.87,635),
    [x,z,141,82,606,661],[x,z,221,94,617,667]
  ],screen)
  book('polar ATC gallery',[[x,z,250,131,660,759]],d=>control(d,x,662,z,456,218,'POLAR ATC'))
  book('polar optical station',[[x,z,70,84,753.5,898]],telescope)
  for(const s of sides){
    const a=x+s*151
    book(s>0?'polar east dish':'polar west dish',[[a,z,82,91,753.5,899]],d=>antenna(d,a,754,z,78))
  }
  book('brine store receiver',[
    [3930,-2228,121,176,148.77,214],[3930,-2228,91,141,208,304],
    [3930,-2228,77,104,297,519],[3930,-2228,100,111,515,724],
  ],outrigger)
}
