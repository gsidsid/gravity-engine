// Fittings which share the canal or cycle right-of-way. Keep the visible
// working dimensions independent of the reserved space for servicing.
import { asset,type CityPlacement } from '../asset.ts'
import { type Yard,yard } from './coachwork.ts'
import { type Coating,type Axes,type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { at,die,gun,rect,screw,steel,top } from './machining.ts'
import { bleed,fretting } from './yardwear.ts'
import { stamp } from './waybill.ts'

export const tar=metal.grit(0x30312e), scale=metal.grit(0x58443b)
export const tin=metal.satin(0x7f837d), flake=metal.enamel(0x705443)
export const primer=metal.enamel(0x703e2e), chalk=metal.ceramic(0xbdb8a7)
export const ash=metal.grit(0x5b5a51), worn=metal.grit(0x725743)
export const amber=metal.enamel(0xb17a32)
export function fleet(
  id:string, size:V, fitting:CityPlacement, builder:(a:Yard)=>void,
) {
  return asset('micro-transit','micro-transit-'+id,size,fitting,(w,t,f)=>builder(yard(w,t,f)))
}

/** Top datum on a bolted base plate. Fasteners follow the four corner
 * radius centres. The visible rubber shim stops water wicking underneath. */
export function feet(a:Yard,p:V,w:number,d:number,depth:number,h=.021,m:Coating=gun) {
  const {g,fine}=a,r=Math.min(d*.118,w*.117,.029)
  const c=(x:number,z:number,y=0):V=>[p[0]+x,p[1]+y,p[2]+z]
  if(!fine) {
    g.box(m,c(0,0,-.5*depth),[w,depth,d],.004)
    return
  }
  die(a,m,p,top,rect(w,d),depth*.878,r,3)
  die(a,tar,c(0,0,-depth*.849),top,rect(w-.008,d-.008),depth*.151,r*.84,2)
  for(const x of [-1,1])for(const z of [-1,1]){
    const s=c(x*(w*.5-r*1.16),z*(d*.5-r*1.17))
    screw(a,s,top,h)
  }
}

/** Fired ceramic code plate in its original replaceable metal bezel. */
export function docket(a:Yard,p:V,b:Axes,w:number,h:number,text:string,
  face:Coating=gun,ink:Coating=chalk) {
  const {g,fine}=a
  if(!fine) {
    g.box(face,at(p,b,0,0,-.009),[.019,w,h],.002,b)
    g.box(ink,at(p,b,0,0,0),[.004,w*.54,h*.126],0,b)
    return
  }
  die(a,steel,at(p,b,0,0,-.004),b,rect(w,h),.015,.008)
  die(a,face,p,b,rect(w-.007,h-.006),.006,.005)
  const scale=Math.min((w-.039)/(.893*text.length),h*.54)
  stamp(a,p,b,text,scale,ink)
  for(const x of [-1,1]){
    const q=at(p,b,(w*.5-.014)*x,h*.116)
    screw(a,q,b,.012)
    bleed(a,q,b,h*.37,.011,x+387)
  }
  fretting(a,at(p,b,0,-h*.392),b,.68*w,.052*h,7,82+text.length)
}
