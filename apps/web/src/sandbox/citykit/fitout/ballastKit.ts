import { type Coating, type Shell, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'

export const scale=metal.grit(0x614432)
export const tar=metal.elastic(0x232425)
export const shoe=metal.carbon(0x414649)
export const zinc=metal.satin(0x989988)
export const rub=metal.turned(0xb4a38c)
export const drain=metal.enamel(0x445d58)
export const slag=metal.enamel(0x7c4934)
export const mesh=metal.grate(0x323737)
export const wadding=metal.grit(0x958767)
export const paper=metal.grit(0xb3aa91)

// A station is the actual face of the casting, with +d out. Units
// mirror automatically on a return. No alpha or texture overlays.
export function station(t:Shell,origin:V,out:V){
  const [x,,z]=origin
  const [nx,,nz]=out
  const point=(u:number,y:number,d:number):V=>[x+u*nz+d*nx,y,z-u*nx+d*nz]
  const dir=(u:number,y:number,d:number):V=>[u*nz+d*nx,y,-u*nx+d*nz]
  const block=(m:Coating,u:number,w:number,low:number,high:number,d:number,r:number)=>
    t.box(m,point(u,(low+high)*.5,(d+r)*.5),[w,high-low,r-d],0,[dir(1,0,0),Y,out])
  const nut=(m:Coating,u:number,y:number,d:number,r:number,h=.013)=>
    t.turn(m,point(u,y,d-.006),[[0,r],[.006+h,r],[.006+h,0]],6,[out,Y,dir(-1,0,0)],0,Math.PI*2,true)
  // The back of the fold is let into the rebate. Stiffeners on
  // short edges are separate solids, where they are exposed.
  const fold=(m:Coating,u:number,w:number,section:[number,number][],ends=false)=>{
    const l=u-.5*w,r=u+.5*w
    const left=section.map(([y,d])=>point(l,y,d)),right=section.map(([y,d])=>point(r,y,d))
    for(let i=1;i<section.length;i++)
      t.face([left[i-1],right[i-1],right[i],left[i]],m,
        dir(0,section[i-1][1]-section[i][1],section[i][0]-section[i-1][0]))
    if(ends){
      t.face(left,m,dir(-1,0,0))
      t.face(right,m,dir(1,0,0))
    }
  }
  // Raised rub rail with the coating worn off at the impact centre.
  // Partition the face itself at the wear line. Vary the direction and
  // length of the missing edge on opposite sides of a loading bay.
  const nosing=(m:Coating,u:number,y:number,w:number,d:number,f:number,k:number)=>{
    const a=u-w*.5,b=u+w*.5,h=.043,top=y+h,lo=y-h
    const u0=u+w*(k?.13:-.151)
    const v=point(u0+.051*w,top-.014,f),l=point(u0-.16*w,top,f),r=point(u0+.19*w,top,f)
    const p=point(a,lo,f),q=point(b,lo,f),L=point(a,top,f),R=point(b,top,f)
    t.face([p,L,l,v],m,out)
    t.face([q,R,r,v],m,out)
    t.face([p,q,v],m,out)
    t.face([l,v,r],rub,out)
    for(const j of [-1,1]){
      const x=j<0?a:b
      t.face([point(x,lo,d),point(x,lo,f),point(x,top,f),point(x,top,d)],m,dir(j,0,0))
    }
    t.face([L,R,point(b,top,d),point(a,top,d)],m,Y)
    t.face([p,q,point(b,lo,d),point(a,lo,d)],m,[0,-1,0])
  }
  // Single folded scrap caught against an attachment. Each crease
  // shares an edge. Only the top is visible against the paving.
  const scrap=(u:number,d:number,s:number,card=false)=>{
    const a=point(u,.007,d),b=point(u+.119*s,.005,d-.017)
    const q=point(u+.128*s,.034,d+.029),r=point(u+.019*s,.042,d+.04)
    const l=point(u+.044*s,0,d+.101),v=point(u+.171*s,.003,d+.091)
    const stock=card?wadding:paper
    for(const f of [[a,b,q],[a,q,r],[r,q,v],[r,v,l]])t.face(f,stock,Y)
    if(card)t.face([l,v,point(u+.123*s,.015,d+.129)],paper,Y)
    else t.face([l,v,point(u+.057*s,.015,d+.119)],wadding,Y)
  }
  return {t,point,block,nut,fold,nosing,scrap}
}
export type Station=ReturnType<typeof station>
