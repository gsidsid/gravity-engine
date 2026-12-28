import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { type V, type Coating, type Axes, X,Y,Z } from '../../../vessel/geometry'
import { finishes } from '../paint'
import type { Shop } from './plan'

export { edge, ember, glass, linen, oxide, pair, seal, soot, zinc } from '../../tenants/workbench'
export const bronze=metal.turned(0xb78b51),nickel=metal.turned(0xb8b6a7)
export const steel=metal.satin(0x505c61),gun=metal.carbon(0x343337)
export const grout=metal.grit(0x413e39),flint=metal.grit(0x797469),chalk=metal.grit(0xbdac90)
export const putty=metal.ceramic(0xe0dacc),oak=metal.grit(0x956142),ebony=metal.grit(0x40281d)
export const flax=metal.cord(0xc4ae86),berry=metal.cord(0x68333b),oil=metal.cord(0x273136)
export const terracotta=metal.ceramic(0x9d4831),jade=metal.enamel(0x2c5756)
export const milk=metal.optic(0xf2e5c9),pearl=metal.optic(0xcce5eb),warm=metal.optic(0xf6b86e)
export const ahead:Axes=[Z,X,Y],up:Axes=[Y,Z,X]
export type Rig=ReturnType<typeof rig>

// X is measured along the street, out from the residential stair. Turned
// and type parts retain a right-handed basis on both sides of the court.
export function rig(g:Works,p:Shop,lod:number){
  const t=g.g, fine=lod>1,ice=p.theme==='ice',dry=p.theme==='badlands'
  const at=(x:number,y:number,z:number):V=>[p.side*(p.start+x),y,p.front+z]
  const box=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>
    t.box(m,at(x,y,z),[w,h,d],fine?r:0)
  const plate=(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>{
    const a=Math.min(r,w*.415,h*.415)
    t.loft(m,[[-d*.5,w*.5,h*.5,a],[d*.5,w*.5,h*.5,a]],at(x,y,z),ahead)
  }
  const rod=(m:Coating,a:V,b:V,r:number,n=10,tip=r)=>
    t.pipe(m,at(...a),at(...b),r,fine?n:Math.max(5,n>>1),tip)
  const bolt=(x:number,y:number,z:number,r=.013)=>{
    if(!fine)return
    t.pipe(steel,at(x,y,z-.005),at(x,y,z+.008),r,6)
    box(gun,x,y,z+.008,r*1.13,r*.217,.002)
  }
  // Folded edge, a narrow crease at the apex of a pre-painted skirt.
  function seam(m:Coating,x:number,z:number,w:number,y:number){
    box(m,x,y,z,w,.028,.032)
    if(fine)for(const d of [-1,1])bolt(x+d*(w*.5-.045),y,z+.016,.009)
  }
  const span=p.right-p.left,mid=(p.right+p.left)*.5
  const family=finishes(p.m)
  return {t,g,p,at,box,plate,bolt,seam,rod,fine,ice,dry,mid,span,...family}
}

// Brought in from the street as a welded steel frame. Splayed shoes
// leave a recess for toes. Equipment sits on the isolated phenolic top.
export function bench(b:Rig,x:number,z:number,width:number,height:number,depth:number,top:Coating,foot=steel){
  const {box,fine}=b
  box(top,x,height-.039,z,width,.078,depth,.012)
  box(foot,x,height-.111,z-.017,width-.118,.113,depth-.06,.008)
  for(const s of [-1,1]){
    const u=x+s*(width*.5-.123)
    box(foot,u,height*.5-.021,z-.012,.087,height-.084,depth-.173,.009)
    box(gun,u,.052,z,.131,.072,depth-.081,.009)
    if(fine)box(grout,u,height*.388,z+depth*.5-.095,.048,height*.468,.012)
  }
  if(fine){
    box(gun,x,height-.132,z+depth*.5-.046,width-.257,.033,.022)
    box(nickel,x,height-.018,z+depth*.5,width-.088,.02,.011)
  }
}
