import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import type { Merchant } from './shops'
import { faceplate } from './arcade'
import { datum, finishes } from './paint'

const rail=metal.satin(0x646a69),iron=metal.carbon(0x292d2d)
const recess=metal.elastic(0x151b1c),alum=metal.turned(0x99a3a0)
const tape=metal.optic(0xeeaf70),fibre=metal.grate(0x373835)
const pair=[-1,1]

// Shop fascia directly above the display window. The glazed display,
// serrated canopy, shutter bearing, price shelf and end piers stay in
// place. The datum is the old fascia's exterior plane, 61.5 mm proud.
export function cornice(g:Works,m:Merchant,c:V,w:number,hand:number,service:boolean,lod:number){
  const t=g.g,n:V=[0,0,1],at=datum(c,n)
  const {bead}=finishes(m)
  const box=(skin:Coating,x:number,y:number,z:number,a:number,b:number,d:number)=>
    t.box(skin,at(x,y,z),[a,b,d])
  const stud=(x:number,y:number,d:number)=>{
    if(lod<2)return
    t.pipe(alum,at(x,y,d-.009),at(x,y,d+.012),.026,8)
    t.pipe(iron,at(x,y,d+.008),at(x,y,d+.015),.012,6)
  }
  const far=lod===0,dry=m.theme==='badlands',cold=m.theme==='ice'
  const span=w-2.239
  if(service){
    // There is no duplicate customer sign above a closed goods shutter.
    // A sealed pressure plenum and two status lenses take its place.
    const x=hand*span*.157,width=span*.567
    box(iron,x,0,.012,width,.52,.047)
    box(fibre,x,.023,.037,width-.097,.363,.019)
    const count=far?2:dry?7:cold?3:5
    for(let i=0;i<count;i++){
      const pitch=.32/count
      box(rail,x,.185-pitch*(i+.5),.053,width-.202,pitch*.49,.022)
    }
    box(bead,x,.275,.022,width+.061,.053,.091)
    for(const s of pair){
      const a=-hand*span*.316+s*.087
      box(recess,a,.012,.021,.129,.297,.071)
      box(s===1?tape:bead,a,.045,.061,.077,.092,.027)
    }
    stud(x-width*.5+.079,.261,.071)
    return
  }
  faceplate(g,m,c,w,hand,lod)
}
