import { hireWing } from './pressingWing'
import { hail, haunch, cantRail } from './pressworkHire'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { type Frame, monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { bonnet } from './bonnet'
import { press,roll } from './pressingDie'
import { black, panel, edge } from './die'
import { hireSide } from './fareDoors'
import { apron } from './fareShell'

// ROTHE Riva. A short luggage deck behind an upright passenger cell.
// The driver and both passenger doors share a level rail. The rise into
// the boot is entirely aft of the rear door at the separate quarter.
export const chariotFrame:Frame={
  // Keep the 407 mm body station. The replaceable arch return occupies
  // the outer 39.2 mm, beyond the swept tyre and its stone clearance.
  rear:-1.992,front:1.213,arch:.3678,welt:.0392,wing:hireWing,
  ribs:[
    [-2.176,.272,.828,.887,.814,.752,.883,0],
    [-2.086,.254,.843,.919,.834,.779,.893,.002],
    [-1.992,.226,.847,.931,.837,.795,.899,.003],
    [-1.917,.212,.848,.94,.836,.811,.897,0],
    [-1.719,.211,.847,.949,.824,.813,.884,0],
    [-1.51,.211,.847,.949,.809,.812,.868,0],
    [-1.312,.212,.848,.944,.793,.809,.853,0],
    [-1.103,.212,.848,.928,.791,.804,.853,0],
    [-.975,.212,.871,.908,.786,.803,.853,.012],
    [-.715,.202,.887,.903,.784,.802,.853,.019],
    [-.169,.192,.887,.904,.784,.801,.853,.021],
    [.469,.197,.887,.905,.784,.805,.853,.019],
    [.862,.206,.879,.908,.785,.806,.853,.018],
    [1.083,.205,.848,.919,.787,.808,.853,0],
    [1.213,.204,.848,.929,.789,.807,.853,0],
    [1.49,.21,.848,.935,.802,.79,.839,0],
    [1.711,.215,.848,.934,.794,.783,.833,0],
    [1.897,.221,.848,.922,.762,.756,.801,0],
    [2.034,.238,.852,.906,.735,.71,.783,.007],
    [2.167,.251,.831,.861,.709,.689,.761,0],
  ],
}
export const rivaPosts:Post[]=[
  [-1.992,-1.373,.646,1.337],[-1.312,-1.054,.676,1.35],
  [-.169,-.169,.682,1.35],[1.213,.502,.656,1.35],
]

// A five-piece closure with paired extractors in the flanges. Narrow
// vent throats run outwards over the two front towers and open towards
// the low-pressure area at the screen. The centre sheds water into a
// divided scuttle. All exposed fins follow that crown and share a seal.
function lid(b:Car){
  const {t,fine,mid}=b
  bonnet(b,[
    [1.196,.672,.032,.017,0,.831],[1.279,.712,.036,.022,0,.837],
    [1.543,.704,.038,.023,0,.835],[1.713,.685,.038,.021,0,.821],
    [1.936,.631,.038,.028,0,.791],[2.19,.607,.028,.018,0,.752],
    [2.311,.598,.023,.014,0,.728],
  ])
  for(const s of sides){
    roll(b,b.ink,[
      [1.142,.034,.021,.013,s*.751,.831],
      [1.271,.097,.044,.028,s*.764,.825],
      [1.508,.11,.045,.03,s*.759,.825],
      [1.719,.123,.042,.022,s*.757,.814],
      [1.917,.131,.04,.023,s*.725,.791],
      [2.189,.127,.033,.017,s*.692,.737],
      [2.328,.106,.025,.015,s*.657,.709],
    ])
    const vent=(x:number,y:number,z:number):V=>[s*x,y,z]
    const p=(u:number,h:number,z:number)=>
      vent(.715+u-.047*(z-1.563),.859+h-.074*(z-1.563),z)
    // Fold the three sides of a continuous throat into the fender.
    const trough=[1.448,1.503,1.682,1.794].map((z,j)=>{
      const w=j===3?.051:j===0?.043:.064
      const y=(j===3||j===0)?.002:.008
      return [p(-w,-.031,z),p(-w,y,z),p(-w+.007,y+.006,z),
        p(w-.009,y+.009,z),p(w,y,z),p(w,-.029,z)]
    })
    press(b,black,trough,s)
    if(!mid)continue
    t.beam(black,vent(.048,.867,1.236),vent(.55,.868,1.249),.025,.071,.008)
    const count=fine?5:3
    for(let i=0;i<count;i++){
      const z=1.513+.198*i/(count-1)
      t.beam(iron,p(-.057,.012,z-.014),p(.062,.018,z+.015),.018,.034,.004)
      if(fine)t.beam(edge,p(-.053,.02,z-.016),p(.057,.026,z+.009),.005,.01)
    }
    if(!fine)continue
    const jet=vent(.328,.872,1.249)
    t.pipe(seal,jet,vent(.327,.886,1.234),.012,10)
    t.pipe(steel,vent(.328,.883,1.241),vent(.328,.888,1.228),.006,8)
    // Defroster slots sit on the rear edge of the plenum.
    for(let i=0;i<7;i++){
      const x=.079+i*.066
      t.beam(panel,vent(x,.88,1.224),vent(x+.009,.88,1.258),.008,.012)
    }
  }
}

export function chariot(b:Car) {
  monocoque(b,chariotFrame)
  glasshouse(b,chariotFrame,rivaPosts,-1,undefined,(car,s)=>cantRail(car,s,rivaPosts),false,.0125,.0065)
  salon(b)
  for(const s of sides){
    hireSide(b,s,chariotFrame)
    apron(b,s)
    haunch(b,s)
  }
  lid(b)
  hail(b)
}
