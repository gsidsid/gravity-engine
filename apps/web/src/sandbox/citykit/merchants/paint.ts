import { metal } from '../../port/metalwork'
import type { Coating, Shell, V } from '../../vessel/geometry'
import type { Merchant } from './shops'

const stock={lacquer:metal.enamel,cement:metal.grit,ceramic:metal.ceramic,
  sheet:metal.carbon,bronze:metal.satin,glass:metal.glass,canvas:metal.grit}

function tint(rgb:number,r:number,g=r,b=r){
  return Math.min(255,Math.round((rgb>>16)*r))<<16 |
    Math.min(255,Math.round((rgb>>8&255)*g))<<8 |
    Math.min(255,Math.round((rgb&255)*b))
}

// Keep unlit returns dull. On fired panels the case is the ceramic and
// the thin face is a reverse-painted lens, lit through opal glass.
export function finishes(m:Merchant){
  const ice=m.theme==='ice',dry=m.theme==='badlands'
  const stockColor=ice?tint(m.ground,.85,.99,1.13):
    dry?tint(m.ground,1.17,.91,.78):m.ground
  const field=stock[m.finish](stockColor)
  const bead=(m.finish==='bronze'?metal.turned:m.finish==='canvas'?metal.grit:metal.satin)(m.edge)
  const wall=(ice?metal.turned:dry?metal.satin:metal.enamel)(tint(m.edge,ice?.77:dry?.58:.64))
  const letter=metal.optic(m.ink)
  const leaf=metal.ceramic(tint(m.ink,.94))
  const rim=metal.optic(tint(m.ink,.85,.89,.92))
  return {field,bead,wall,letter,leaf,rim}
}

export type Bed=(u:number,v:number,d:number)=>V
export function datum(c:V,n:V):Bed{
  return (u,v,d)=>[c[0]+u*n[2]+d*n[0],c[1]+v,c[2]-u*n[0]+d*n[2]]
}

// Tiny exposed undercoat along the parts a service hand can actually
// reach. A dot of zinc below a split on the weather lip, or long narrow
// abrasions on sand-blasted paint. No new textures and no floated quads.
export function edgeWear(t:Shell,m:Merchant,at:Bed,n:V,width:number,y:number,z:number){
  const dry=m.theme==='badlands',ice=m.theme==='ice'
  const count=dry?11:ice?5:7
  const zinc=metal.grit(dry?0x8f7551:ice?0x879393:0x727164)
  const grain=metal.grit(tint(m.ground,1.4))
  const seed=m.name.charCodeAt(0)+m.name.charCodeAt(m.name.length-1)*.731
  for(let i=0;i<count;i++){
    const a=Math.sin(seed+i*2.18)
    const x=(i+.5+.19*a)*width/count-width*.5
    const r=Math.min(width/count*.141,(dry?.025:.013)*(1.2+a*.8))
    const h=(ice?.008:.004)*(1.23-a*.61)
    const c=y+.004*Math.cos(i*3+seed)
    const ink:Coating=i%3?grain:zinc
    const p=at(x-r,c-h*.32,z+.001),q=at(x+r,c+h*.21,z+.001),w=at(x-r*.16,c+h,z+.001)
    t.face([p,q,w],ink,n,[n,n,n])
    const left=at(x-r,c-h*.32,z-.001),right=at(x+r,c+h*.21,z-.001)
    t.face([p,left,right,q],grain,[0,-1,0])
  }
}
