import type { Car } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { iron, seal } from '../../../urban/fleet/schedule'
import { press } from '../motor/pressingDie'
import { coal } from './shop'
import { cast } from './marqueShell'

// Preserve the movable hatch reveal over the corner lamp. At mid-chord
// the top of the extruded guide is lower than the pressing by 13 mm.
// A dark pressure seal bridges that gap, returning inside the housing.
export function hatchEdge(b:Car,q:number){
  const path=[
    // Door edge, fixed wing, turned toe over lens.
    [-2.156,.831,.776,.863,.751,.863,.736],
    [-2.142,.859,.813,.876,.767,.881,.739],
    [-2.119,.865,.82,.889,.771,.892,.742],
    [-2.091,.872,.827,.897,.773,.901,.743],
    [-2.063,.877,.833,.901,.771,.906,.742],
    [-2.033,.883,.84,.903,.766,.908,.741],
    [-1.982,.87,.843,.9,.76,.908,.734],
    [-1.94,.86,.846,.895,.748,.903,.728],
    [-1.902,.851,.845,.891,.743,.895,.718],
  ]
  const rows=path.map(([z,x,y,t,h,w,k])=>{
    const p=(u:number,v:number):V=>[q*u,v,z]
    return [p(x-.008,y+.019),p(x+.002,y+.005),p(x+.008,y+.003),
      p(t-.002,h+.011),p(t,h),p(w,k),p(w-.007,k-.009),p(w-.034,k-.037)]
  })
  press(b,seal,rows,q,0,2)
  press(b,b.ink,rows,q,2,5)
  press(b,coal,rows,q,5,7)
}

// Rear pressure outlet. The two vanes continue across the centreline
// under the deck lip, with a boxed trailing edge and an open throat.
export function hatchMouth(b:Car){
  if(!b.mid)return
  const points=b.fine?[-.794,-.747,-.713,-.631,-.428,0,.428,.631,.713,.747,.794]:
    [-.794,-.713,-.428,0,.428,.713,.794]
  for(const j of [0,1]){
    const rows=points.map(x=>{
      const r=Math.max(0,Math.abs(x)-.61)/.184,h=.783+j*.031-r*r*(.002+j*.009)
      const p=(v:number,z:number):V=>[x,h+v,-z+.021*r*r+.006*x*x]
      return [p(-.004,2.152),p(-.003,2.18),p(-.001,2.184),
        p(.002,2.185),p(.005,2.182),p(.012,2.15)]
    })
    press(b,coal,rows,-1,0,2)
    press(b,j?cast:iron,rows,-1,2,4)
    press(b,seal,rows,-1,4,5)
    b.t.face(rows[0],seal,[-1,0,0])
    b.t.face(rows.at(-1)!,seal,[1,0,0])
  }
}
