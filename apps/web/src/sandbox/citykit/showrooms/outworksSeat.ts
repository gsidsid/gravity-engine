import { metal } from '../../port/metalwork'
import type { Axes, Coating, V } from '../../vessel/geometry'
import { iron, nickel, type Drawing } from './stock.ts'

// Long Arc fields are dimensioned from the hall axis. x grows towards
// a shaft, y from the tower base, z out into the weather. The signed
// pressure glass is at 50, its outermost shade stops at 51.625.
export type Side=-1|1
export function seat(d:Drawing,hand:Side,end:Side) {
  const {t,h,ice,sand,mid,fine}=d
  const wall=ice?metal.ceramic(0xadbabc):sand?metal.grit(0x956344):metal.enamel(0x435953)
  const lip=ice?metal.satin(0x70818a):sand?metal.satin(0xb18557):metal.satin(0x89948c)
  const rib=ice?metal.carbon(0x304252):sand?metal.carbon(0x473a30):metal.carbon(0x293637)
  const pad=metal.elastic(0x1e2327)
  const point=(x:number,y:number,z:number):V=>[x*hand,y,z*end]
  const block=(m:Coating,x:number,y:number,z:number,w:number,a:number,b:number,r=0)=>
    d.box(m,hand*x,y,end*z,w,a,b,r)
  const pier=(m:Coating,x:number,z:number,lo:number,hi:number,w:number,b:number,k=0)=>{
    if(!k){block(m,x,(lo+hi)*.5,z,w,hi-lo,b);return}
    // The four arrises are eased in plan only. Bearings are square-cut.
    t.loft(m,[[lo,w*.5,b*.5,k],[hi,w*.5,b*.5,k]],point(x,0,z),[[0,1,0],[1,0,0],[0,0,-1]])
  }
  const stay=(m:Coating,a:V,b:V,width:number,depth:number,r=0)=>
    t.beam(m,point(...a),point(...b),width,depth,fine?r:0)
  const tube=(m:Coating,a:V,b:V,r:number)=>
    t.pipe(m,point(...a),point(...b),r,fine?14:mid?9:7)
  // Brake-formed weatherblade. The final bend rejects wind-driven rain.
  // In the dust climate the same tooling is turned upright, clear of
  // debris collecting underneath. Angle changes only at the brake.
  const blade=(m:Coating,x:number,y:number,z:number,span:number,depth:number,
    thickness:number,kick:number,upright=false)=>{
    const axes:Axes=upright?[[0,0,end],[0,-hand*end,0],[hand,0,0]]:
      [[0,0,end],[end,0,0],[0,1,0]]
    const a=span*.5,b=thickness*.5,k=fine?thickness*.107:0
    t.loft(m,[[0,a,b,k],[depth-kick,a,b,k],[depth,a,b,k,0,-kick]],point(x,y,z),axes)
  }
  const lock=(x:number,y:number,z:number,size=.18)=>{
    if(!fine)return
    tube(iron,[x,y,z-.031],[x,y,z+.068],size)
    t.pipe(nickel,point(x,y,z+.054),point(x,y,z+.139),size*.702,6)
  }
  return {d,t,h,ice,sand,hand,end,mid,fine,wall,lip,rib,pad,point,block,pier,stay,tube,blade,lock}
}
export type Seat=ReturnType<typeof seat>
