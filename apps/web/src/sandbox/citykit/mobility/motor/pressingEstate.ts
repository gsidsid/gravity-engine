import type { V, Coating } from '../../../vessel/geometry'
import { type Car, seal, iron } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { edge, panel, cheek, black } from './die'
import { press } from './pressingDie'

// Three weatherstrips, each ending on its own leaf. Turn the higher sail
// bead down into the door frame with an adhesive land below the metal.
export function waist(b:Car,s:number,anodised:Coating){
  const pieces=[
    [[-2.042,1.048,.861],[-1.512,1.047,.862],[-1.332,1.044,.862],[-1.268,1.038,.861]],
    [[-1.248,1.036,.861],[-1.176,1.022,.859],[-1.066,.988,.856],[-.948,.956,.851],
      [-.811,.94,.847],[-.515,.928,.844],[-.158,.914,.841]],
    [[-.14,.914,.841],[.461,.91,.842],[.75,.91,.842],[.938,.924,.846]],
  ]
  for(const piece of pieces){
    const rows=piece.map(([z,h,x])=>{
      const p=(d:number,u:number):V=>[s*(x+d),h+u,z]
      const rail=[p(-.036,-.009),p(.008,-.013),p(.013,-.007),p(.013,.002),
        p(.006,.008),p(-.03,.006)]
      rail.push(rail[0])
      return rail
    })
    press(b,seal,rows,-s,0,2)
    press(b,anodised,rows,-s,2,5)
    press(b,seal,rows,-s,5)
    for(const j of [0,rows.length-1])b.t.face(rows[j].slice(0,-1),seal,[0,0,j?1:-1])
  }
}

// Separate draws for the two passenger doors. Their hollow blade tucks
// into the kick panel fore and aft and breaks at the actual B-post seam.
export function estateBlade(b:Car,s:number) {
  const leaves=[
    [[-.915,.487,.504,.917],[-.777,.467,.533,.928],[-.464,.462,.543,.934],[-.159,.469,.556,.935]],
    [[-.139,.469,.557,.935],[.281,.477,.571,.936],[.734,.486,.587,.931],[.861,.539,.555,.919]],
  ]
  for(const leaf of leaves){
    const rows=leaf.map(([z,l,h,x])=>{
      const p=(d:number,t:number):V=>[s*(x-d),l+t*(h-l),z]
      const row=[p(.104,.065),p(.027,0),p(.007,.142),p(0,.498)]
      if(b.fine)row.push(p(.002,.736))
      row.push(p(.015,.924),p(.104,1),row[0])
      return row
    })
    press(b,b.ink,rows,-s)
    for(const j of [0,rows.length-1])b.t.face(rows[j].slice(0,-1),b.ink,[0,0,j?1:-1])
  }
}

const satin=metal.turned(0xb4a58b)

// Two leaves share a belt crease but do not carry a single moulding
// across the shut line. In section the door pinches back below the
// rolled lip. Each inlay dies into the pressing at the two returns.
export function doorWaist(b:Car,s:number){
  const leaves=[
    [[-.991,.714,.915,.007],[-.872,.684,.928,.034],[-.49,.666,.933,.041],[-.16,.657,.934,.039]],
    [[-.138,.656,.934,.039],[.34,.651,.934,.036],[.791,.648,.929,.024],[.918,.663,.918,.006]],
  ]
  for(const leaf of leaves){
    const rows=leaf.map(([z,h,x,r])=>{
      const v=(k:number,y:number):V=>[s*(x+k),h+y*r,z]
      return [v(-.087,-1.95),v(-.018,-1.11),v(-.006,-.62),v(-.003,-.17),
        v(.001,-.019),v(.002,.236),v(-.004,.39),v(-.023,.76),v(-.08,1.23)]
    })
    press(b,b.ink,rows,-s,0,3)
    press(b,iron,rows,-s,3,4)
    press(b,satin,rows,-s,4,6)
    press(b,b.ink,rows,-s,6)
    for(const j of [0,rows.length-1]){
      const row=rows[j]
      const hinge:V=[s*.856,row[3][1],row[0][2]]
      for(let i=1;i<row.length;i++)
        b.t.face([hinge,row[i-1],row[i]],iron,[0,0,j?1:-1])
    }
  }
}

// A canted duct discharges wheelhouse air under the mirror. Its front
// wall is above the tyre sweep. The rear wall stops short of the hinge.
export function wingVent(b:Car,s:number){
  cheek(b,s,.944,iron,[[1.025,.735],[1.087,.789],[1.398,.809],
    [1.339,.747],[1.162,.658],[1.058,.651]],.106,.012)
  cheek(b,s,.95,black,[[1.056,.729],[1.097,.777],[1.353,.793],
    [1.311,.75],[1.151,.676],[1.08,.67]],.028,.006)
  const v=(x:number,y:number,z:number):V=>[s*x,y,z]
  for(const j of [0,1,2]){
    const h=.693+j*.028
    b.t.beam(j===2?satin:panel,v(.95,h,1.098-j*.006),
      v(.951,h+.013,1.169+j*.072),.012,.018,.003)
  }
  if(b.fine){
    // Recessed bridge presses on the trailing pillar, separate from
    // the rubber wiper below the quarterlight.
    cheek(b,s,.865,black,[[-1.481,1.583],[-1.393,1.589],[-1.195,1.249],
      [-1.218,1.199],[-1.315,1.288]],.123,.009)
    b.t.beam(satin,v(.865,1.554,-1.409),v(.865,1.272,-1.239),.012,.015,.002)
  }
}

// Kerbside charge port. The lamp end of the hatch follows the wheel
// return and its lower corner clears the radius of the stone guard.
export function estateSocket(b:Car) {
  if(!b.mid)return
  const p=(z:number,y:number,d:number):V=>[.9374+.183*y+.036*z+d,.764+y,z-1.916]
  const shape=[
    [.102,.051],[.096,.066],[.081,.072],[-.084,.072],[-.099,.067],[-.103,.054],
    [-.103,-.051],[-.096,-.066],[-.082,-.072],[.068,-.072],[.088,-.063],[.102,-.04],
  ]
  const ring=(k:number,d:number)=>{
    const points=shape.map(([z,y])=>p(z*k,y*k,d))
    points.push(points[0])
    return points
  }
  const rings=[ring(1,-.043),ring(1,-.0005),ring(.961,.0013),ring(.949,.0021),ring(.909,.0049)]
  press(b,seal,rings,1,0,rings[0].length-1)
  b.t.face(rings[0].slice(0,-1),seal,[-1,0,0])
  b.t.face(rings.at(-1)!.slice(0,-1),b.ink,[1,0,0])
  if(!b.fine)return
  // Thumb recess and rolled catch lie on the same inclined skin.
  b.t.beam(panel,p(.069,-.019,.004),p(.069,.017,.004),.011,.014,.002)
  b.t.beam(edge,p(.069,-.014,.01),p(.069,.004,.01),.004,.006)
}
