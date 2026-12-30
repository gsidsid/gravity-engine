import { yard, type Yard } from '../../urban/admiralty/works'
import type { Works } from '../../port/kit'
import type { V } from '../../vessel/geometry'

// Return walls carry the same folded frame, glass survey and lamp sockets
// as the front of the building. Rotate exactly one quarter turn. Transform
// whole faces before the exposure chart so a return has metric panel UVs.
export function returnWall(d:Yard, x:number, z:number, side:1|-1=1):Yard {
  return orient(d,x,z,0,side)
}

export function inland(d:Yard,x:number,z:number):Yard {
  return orient(d,x,z,-1,0)
}

/** Position a drawing on a bearing in the ground plane. Supply a
 * unit cosine and sine pair so sections retain their metric pitch. */
export function orient(d:Yard,x:number,z:number,c:number,s:number):Yard {
  const point=([u,y,q]:V):V=>[x+u*c+q*s,y,z-u*s+q*c]
  const vector=([u,y,q]:V):V=>[u*c+q*s,y,-u*s+q*c]
  const t:typeof d.t=Object.create(d.t)
  t.face=(p,m,n,ns,tag)=>d.t.face(p.map(point),m,vector(n),ns?.map(vector),tag)
  // Pipes with indexed rings and the raw ends of swept sections use
  // individual vertex writes. Their normals turn with the wall.
  t.vertex=(p,n,m,u,v)=>d.t.vertex(point(p),vector(n),m,u,v)
  const g:Works=Object.create(d.g,{g:{value:t}})
  g.sheet=(id,tint,p,n,row)=>d.g.sheet(id,tint,p.map(point),vector(n),row)
  g.lamp=(p,...rest)=>d.g.lamp(point(p),...rest)
  const {box,quad}=yard(g,d.theme,d.lod)
  return {...d,g,t,box,quad}
}
