import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'

export const basalt=metal.grit(0x474e50)
export const saddle=metal.carbon(0x283139)
export const anchor=metal.turned(0xaf8259)
export const cable=metal.satin(0x7a8587)
export const enamel=metal.ceramic(0xc4c6be)
export const alert=metal.optic(0xee6744)

export function stayForm(span:number,rise:number,depth:number){
  const back=Math.min(150,.46*span),tail=span+back
  const height=Math.max(43,.306*span+19),top=rise+height
  const count=Math.max(4,Math.round((span-15)/14.63))
  const level=(x:number)=>rise*Math.max(0,Math.min(1,(x-21)/(span-21)))
  const station=(i:number)=>15+(span-15)*i/count
  const fans=[-19.32,15]
  const pickets=Math.max(1,Math.floor((span-15)/46))
  for(let i=1;i<=pickets;i++)fans.push(station(Math.round(i*count/(pickets+1))))
  const lines:{start:V,end:V,main:boolean}[]=[]
  // Elevation on the tower increases toward the outermost shoe.
  // The two backstays land on separate transverse clamps. Their
  // fixed deck elevation allows a sliding road seat on either grade.
  for(const [i,x] of fans.entries()){
    lines.push({start:[x,level(x)+4.267,19.719],end:[span-4.239,
      top-5.77-(height*.486)*i/(fans.length-1),19.719],main:i<2})
  }
  lines.push({start:[tail,6.814+rise,19.923],end:[span+4.239,top-7.627,19.923],main:true})
  lines.push({start:[span+back*.581,6.127+rise,19.313],
    end:[span+4.239,top-height*.391,19.313],main:false})
  return {span,rise,depth,back,tail,height,top,count,level,station,lines}
}
export type StayForm=ReturnType<typeof stayForm>
