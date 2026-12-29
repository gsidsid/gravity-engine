import type { Block } from '../../urban/bazaars/section'
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { merchant } from './shops'
import { finishes } from './paint'
import { signature } from './lettering'

export const pair=[-1,1]
export const up:Axes=[Y,Z,X],forward:Axes=[Z,X,Y]
export const lead=metal.carbon(0x343e3e),char=metal.carbon(0x212728),slate=metal.grit(0x515456)
export const nickel=metal.turned(0xacb2aa),gold=metal.turned(0xb38b56),tin=metal.satin(0x848a88)
export const ash=metal.grit(0xb3855a),walnut=metal.grit(0x613e2d),linen=metal.cord(0xcabb9c)
export const brick=metal.grit(0x994f32),porcelain=metal.ceramic(0xdad5bd),silt=metal.grit(0xb8ad95)
export const glass=metal.glass(0x223336),reed=metal.cord(0x516453),tan=metal.cord(0x996343)
export const cold=metal.optic(0xc7e1df),amber=metal.optic(0xffba64),cream=metal.optic(0xffdb9a)
export const green=metal.enamel(0x28534c),navy=metal.enamel(0x243e4c),skin=metal.grit(0xd9c798)
export type Stall=ReturnType<typeof stall>

// The district pass is the structural drawing. Detail is additive at
// this address and must never repaint a face in the structural drawing.
export function stall(b:Block,x:number,z:number,lease:string){
  const {g,theme,detail}=b,t=g.g,m=merchant(theme,lease)
  const at=(u:number,y:number,v:number):V=>[x+u,y,z+v]
  const box=(c:Coating,u:number,y:number,v:number,w:number,h:number,d:number,r=0)=>
    t.box(c,at(u,y,v),[w,h,d],detail?r:0)
  const plate=(c:Coating,u:number,y:number,v:number,w:number,h:number,d:number,k:number)=>
    t.loft(c,[[-d*.5,w*.5,h*.5,k],[d*.5,w*.5,h*.5,k]],at(u,y,v),forward)
  const rod=(c:Coating,a:V,b:V,r:number,n=10,tip=r)=>
    t.pipe(c,at(...a),at(...b),r,detail?n:Math.max(6,n>>1),tip)
  const beam=(c:Coating,a:V,b:V,h:number,d=h)=>t.beam(c,at(...a),at(...b),h,d)
  const stamp=(u:number,y:number,v:number,w:number,h:number,mode:'name'|'seal'|'signature'='signature')=>
    signature(g,m,at(u,y,v),w,h,.048,detail?1:0,mode,Z)
  return {g,t,m,at,box,plate,beam,rod,stamp,detail,dry:theme==='badlands',ice:theme==='ice',...finishes(m)}
}

// Lipping projects past a shadowed toe space. The shell is deliberately
// narrow enough for an attendant to reach the handover surface from behind.
export function cabinet(b:Stall,x:number,z:number,w:number,h:number,d:number,
                        stock:Coating,top:Coating){
  const {box,detail,bead}=b
  if(!detail){
    box(char,x,.098,z-.01,w-.222,.196,d-.206)
    box(stock,x,.5*(h+.105),z-.017,w-.108,h-.213,d-.099)
    box(top,x,h-.044,z,w,.088,d)
    return
  }
  const v=z+d*.5
  box(lead,x,.182,v-.057,w-.161,.059,.04)
  box(bead,x,h-.081,v-.013,w-.076,.031,.049)
  const n=Math.ceil(w/1.319)
  const step=(w-.198)/n
  for(let j=0;j<n;j++){
    const q=x+step*(j+.5-.5*n)
    box(j%3?stock:b.wall,q,(h+.084)*.5,v-.059,step-.027,h-.403,.031)
    box(char,q,h-.211,v-.037,step*.339,.048,.035)
    box(nickel,q,h-.199,v-.027,step*.279,.02,.032)
  }
}

// Wire point-of-sale stand, real cut-under below the hinged reader
// and a separate receipt slot on the customer side.
export function register(b:Stall,x:number,y:number,z:number){
  const {box,rod,plate,field,detail}=b
  if(!detail){
    box(lead,x,y+.039,z,.405,.096,.341)
    box(field,x,y+.192,z-.034,.206,.251,.137)
    plate(field,x,y+.359,z,.407,.309,.171,.039)
    return
  }
  plate(char,x,y+.362,z+.082,.364,.266,.069,.028)
  box(glass,x,y+.389,z+.117,.301,.142,.017)
  box(cold,x-.041,y+.398,z+.127,.161,.021,.009)
  box(cream,x+.098,y+.394,z+.129,.046,.048,.014)
  box(nickel,x,y+.269,z+.118,.259,.034,.031)
  box(char,x,y+.265,z+.134,.218,.018,.009)
  for(const s of pair)rod(tin,[x+s*.12,y+.065,z],[x+s*.12,y+.258,z-.021],.022,8)
}
