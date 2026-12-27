import type { Yard } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import { type Coating,type V,X,Y,Z } from '../../vessel/geometry'
import { formedTube,metal } from '../../port/metalwork'
import { finishedWorks } from '../surface'
import { type Shop,iron,steel } from '../crown/shop'

export type Unit=Shop & { red:Coating; reflector:Coating }
export const warning=metal.optic(0xff471f)
export const white=metal.optic(0xffddac)
export const red=metal.enamel(0x932f25)
export const blue=metal.carbon(0x253141)
export const oxide=metal.enamel(0x773929)
export const rubber=metal.elastic(0x21252a)

// The apron is level. Hold both floor and clearance measurements in this
// frame, including alarm lights. A draw-local Works augments small fittings
// without changing the terminal's shared vertex writer.
export function unit(d:Yard,site:number[],index:number):Unit{
  const [x,z,u,v,h]=site
  const { lod, dry:hot, ice:cold, fine:near, p }=d
  const w=d.mid?finishedWorks(d.g,d.theme,index?'runoff':'fire bay'):d.g
  const g=w.g
  const at=(a:number,y:number,b:number):V=>[x+a,y,z+b]
  return {
    at,w,g,p,index,h,length:2*u,width:2*v,u:X,v:Z,axes:[X,Y,Z],up:[Y,Z,X],
    hot,cold,near,lod,
    red:cold?metal.enamel(0xc74327):hot?metal.enamel(0x853826):red,
    reflector:cold?metal.ceramic(0xdac89c):metal.enamel(0xb6b7a7),
    paint:d.hull,band:d.feature,pane:d.glass,seam:d.spine,insulator:p.rib,light:d.light,
    block:(m,a,y,b,l,r,t,k=0)=>{
      if(Math.abs(y-.5*r)<1e-7)d.box(m,x+a,y,z+b,l,r,t)
      else g.box(m,at(a,y,b),[l,r,t],near?k:0)
    },
    bar:(m,a,b,h,d=h,k=0)=>g.beam(m,at(...a),at(...b),h,d,near?k:0),
    tube:(m,pts,r,b,n=8)=>formedTube(g,m,pts.map(point=>at(...point)),r,b,n),
    turn:(m,a,y,b,rings,n)=>g.turn(m,at(a,y,b),rings,n,[Y,Z,X]),
  }
}

export function sign(a:Unit,text:string,x:number,y:number,z:number,l:number,h:number,m:Coating){
  const { block }=a
  block(iron,x,y,z,l,h,.169,.039)
  if(!a.lod)return
  block(m,x,y,z+.077,l-.092,h-.096,.057)
  inscription(a.w,text,a.at(x,y,z+.139),l-.33,h-.216,white,true,true)
  if(!a.near)return
  for(const s of [-1,1]){
    block(steel,x+s*(l*.5-.084),y,z+.086,.065,h-.133,.081)
  }
}
