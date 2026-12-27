import type {Works} from '../../port/kit'
import type {V} from '../../vessel/geometry'

/** Rigid chart transform, including surveyed room corners and lights.
 * Use right-handed quarter turns around Y. No part is scaled or skewed.
 * A caller may nest smaller fittings inside the assembly. */
export function station(g:Works,x:number,y:number,z:number,turn:number,draw:()=>void) {
  const t=g.g,first=t.pos.length,lights=g.lamps.length,windows=g.faces.length
  draw()
  const q=turn&3,c=[1,0,-1,0][q],s=[0,1,0,-1][q]
  const vector=([a,h,b]:V):V=>[a*c+b*s,h,b*c-a*s]
  const point=([a,h,b]:V):V=>[x+a*c+b*s,y+h,z+b*c-a*s]
  for(let j=first;j<t.pos.length;j+=3) {
    const u=t.pos[j],v=t.pos[j+2],a=t.norm[j],b=t.norm[j+2]
    t.pos[j]=x+u*c+v*s
    t.pos[j+1]+=y
    t.pos[j+2]=z+v*c-u*s
    t.norm[j]=a*c+b*s
    t.norm[j+2]=b*c-a*s
  }
  for(let j=lights;j<g.lamps.length;j++)g.lamps[j].at=point(g.lamps[j].at)
  for(let j=windows;j<g.faces.length;j++){
    const sheet=g.faces[j]
    sheet.p=sheet.p.map(point)
    sheet.normal=vector(sheet.normal)
  }
}
