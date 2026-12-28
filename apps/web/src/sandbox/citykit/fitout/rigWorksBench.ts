import type { Site } from '../../urban/fronts/site'
import type { V, Axes, Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { inscription } from '../letterpress/cast'

export const dark=metal.carbon(0x252e32),seal=metal.elastic(0x171e1e)
export const oxidised=metal.satin(0x475257),alloy=metal.satin(0x7d8582),edge=metal.turned(0x999f99)
export const chalk=metal.ceramic(0xcabfa4),brass=metal.turned(0xa37649)
export const darkBrass=metal.satin(0x795d48),rust=metal.enamel(0x8a4531)
export const amber=metal.optic(0xd78247),ivory=metal.optic(0xc9c4a7)
export const duo=[-1,1] as const

// Coordinates on a particular ribbon. Local +Z is out of the aperture,
// Y=0 is the lower edge of the sheet, d is the face of the outer shell.
// Use the shader's 1.35 by 3.30 metre grid when seating the spandrels.
// The Blue Run return elevations are 633 mm reveals, not front balconies.
export function bench(b:Site,corners:V[],out:V,d:number,index:number){
  const [a,c,,origin]=corners,t=b.t
  const w=Math.hypot(c[0]-a[0],c[2]-a[2]),h=a[1]-origin[1]
  const columns=Math.max(1,Math.round(w/1.35)),rows=Math.max(1,Math.round(h/3.3))
  const pitch=w/columns,rise=h/rows,fore=index===0,hero=fore&&b.id===10
  const large=origin[0]>0&&hero,close=b.fine&&fore
  const u:V=[out[2],0,-out[0]],up:V=[0,1,0]
  const frame:Axes=[u,up,out],lathe:Axes=[out,u,up]
  const at=(x:number,y:number,z:number):V=>[
    origin[0]+u[0]*x+out[0]*z,origin[1]+y,origin[2]+u[2]*x+out[2]*z,
  ]
  const block=(m:Coating,x:number,y:number,z:number,width:number,height:number,depth:number,k=0)=>{
    t.box(m,at(x,y,z),[width,height,depth],close?k:0,frame)
  }
  const pipe=(m:Coating,p:V,q:V,r:number,steps=10)=>{
    t.pipe(m,at(...p),at(...q),r,close?steps:6)
  }
  const bolt=(x:number,y:number,z:number,m=edge,r=.023)=>{
    pipe(m,[x,y,z-.013],[x,y,z+.026],r,6)
  }
  const beam=(m:Coating,p:V,q:V,width:number,depth=width)=>{
    t.beam(m,at(...p),at(...q),width,depth)
  }
  const label=(x:number,y:number,z:number,name:string,width:number,colour:Coating=chalk)=>{
    block(dark,x,y,z,width,.397,.086,.023)
    if(!close)return
    inscription(b.g,name,at(x,y,z+.044),width-.259,.206,colour,true,true,.005,
      b.ice?'ice':b.dry?'badlands':'alpine')
    for(const s of duo)bolt(x+s*(width*.5-.073),y,z+.043,alloy,.017)
  }
  // A height-indexed take-off with independent seals and landing collars.
  const riser=(x:number,z:number,lo:number,hi:number,r:number,m:Coating)=>{
    pipe(m,[x,lo,z],[x,hi,z],r,14)
    if(!close)return
    for(const v of [lo+.269,hi-.317]){
      pipe(dark,[x,v-.085,z],[x,v+.055,z],r+.042,14)
      pipe(edge,[x,v+.016,z],[x,v+.081,z],r+.053,14)
    }
  }
  return {b,t,at,w,h,d,columns,rows,rise,pitch,index,fore,hero,large,close,
    lathe,block,pipe,beam,bolt,riser,label}
}
export type WorksBench=ReturnType<typeof bench>
