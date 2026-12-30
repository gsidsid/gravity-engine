import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { type Coating, type Shell, type V, X, Y, Z } from '../../vessel/geometry'
import { exposure } from '../exposure.ts'

export const hands=[-1,1] as const
export const steel=metal.satin(0x8b9291),nickel=metal.turned(0xb0b2aa)
export const seal=metal.elastic(0x25282a),iron=metal.carbon(0x3c4549)
export const brass=metal.satin(0xaa8052),gun=metal.enamel(0x374246)
export const porcelain=metal.ceramic(0xbec3c0),oxide=metal.enamel(0x76432f)
export const basalt=metal.grit(0x5c5d59),felt=metal.grate(0x303538)
export const shell=metal.enamel(0x405762),green=metal.enamel(0x22554c)

// A bearing is drawn in its installed position so paint wash, the
// ambient-occlusion bake, lights and surrounding glazing all agree.
// The foot is the moisture datum. Soil follows exposed corners, with
// a stronger tide mark on the lower castings than on optical inserts.
export function bench(source:Shell,theme:PortTheme,key:string,x:number,z:number,fine:boolean){
  const t:Shell=fine?Object.create(source):source
  if(fine){
    const sample=exposure(theme,key)
    t.vertex=(p,n,m,u,v,a)=>source.vertex(p,n,sample(m,p,n),u,v,a)
  }
  const at=(u:number,y:number,v:number):V=>[x+u,y,z+v]
  const box=(m:Coating,u:number,y:number,v:number,w:number,h:number,d:number)=>
    t.box(m,at(u,y,v),[w,h,d])
  // Use a single 45-degree break at exposed corners. The webs that
  // meet them remain square-cut steel and do not need bevelled caps.
  const shoe=(m:Coating,u:number,v:number,w:number,d:number,a:number,b:number,r:number)=>{
    if(!r)return box(m,u,(a+b)*.5,v,w,b-a,d)
    t.loft(m,[[a,d*.5,w*.5,r],[b,d*.5,w*.5,r]],at(u,0,v),[Y,Z,X])
  }
  const panel=(m:Coating,u:number,y:number,v:number,w:number,h:number,d:number,r:number)=>
    t.loft(m,[[-d*.5,h*.5,w*.5,r],[d*.5,h*.5,w*.5,r]],at(u,y,v),[Z,Y,X])
  const stud=(m:Coating,u:number,y:number,v:number,r:number)=>
    t.pipe(m,at(u,y,v-r*.42),at(u,y,v+r*.59),r,6)
  return {t,at,box,shoe,panel,stud,fine}
}
export type Bench=ReturnType<typeof bench>
