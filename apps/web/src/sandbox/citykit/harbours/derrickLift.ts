import { yard, type Yard } from '../../urban/admiralty/works'
import type { V } from '../../vessel/geometry'
import { run } from './derrickStock'

// The two sides have six full square panels on the girder. Three more
// panels carry the bridge on the existing bogies. Keep the machined
// parts in their own factory drawing coordinates, including their lamps.
export const pitch=(run[1]-run[0])/6
export const lower=pitch*3
export const upper=lower+pitch/2

export function lift(d:Yard,rise:number):Yard {
  const at=([x,y,z]:V):V=>[x,y+rise,z]
  const t:typeof d.t=Object.create(d.t)
  // All folded plates terminate in face(). Turned stock also writes
  // indexed rings, so move the origin of the lathe on the parent shell.
  t.face=(p,m,n,ns,tag)=>d.t.face(p.map(at),m,n,ns,tag)
  t.turn=(m,p,...parts)=>d.t.turn(m,at(p),...parts)
  const g:typeof d.g=Object.create(d.g,{g:{value:t}})
  g.sheet=(id,tint,p,n,row)=>d.g.sheet(id,tint,p.map(at),n,row)
  g.lamp=(p,...args)=>d.g.lamp(at(p),...args)
  const {box,quad}=yard(g,d.theme,d.lod)
  return {...d,t,g,box,quad}
}
