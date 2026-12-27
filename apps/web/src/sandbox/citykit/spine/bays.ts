import type { Coating, V } from '../../vessel/geometry'
import { add, sub, dot, cross, unit, mul } from '../../vessel/geometry'
import { type Yard, distance } from '../../urban/admiralty/works'
import type { Program } from './plan'

/** An orthogonal drawing on a tapered, leaning wall. X is measured from
 * the left foot, Y is rise, and positive depth runs INSIDE the survey.
 * The two ends of a wall need not lean the same way. Retain a constant
 * real width for each glass sheet in the overlapping portion. */
export function bay(d: Yard,a: V,b: V,c: V,e: V,side: number,key: number,use: Program,coat: Coating) {
  const tangent=unit(sub(b,a))
  const n: V=[tangent[2],0,-tangent[0]]
  const h=e[1]-a[1]
  const lower=distance(a,b),upper=distance(e,c),w=Math.min(lower,upper)
  const delta=sub(e,a),shift=dot(delta,tangent),lean=dot(delta,n)/h
  const left=Math.max(shift,0),right=Math.min(lower,shift+upper)
  const edge=(u: number,y: number)=>lower*u+(shift+u*(upper-lower))*y/h
  const at=(x: number,y: number,z=0): V=>[
    a[0]+tangent[0]*x+n[0]*(lean*y-z),a[1]+y,
    a[2]+tangent[2]*x+n[2]*(lean*y-z),
  ]
  const station=(u: number,y: number,z=0)=>at(edge(u,y),y,z)
  const pane=(l: number,r: number,base: number,head: number,z=0)=>
    [at(l,head,z),at(r,head,z),at(r,base,z),at(l,base,z)]
  const wall=(m: Coating,l: number,r: number,base: number,head: number,z=0)=>
    d.t.face(pane(l,r,base,head,z),m,n)
  const sheet=(id: number,ink: number,l: number,r: number,base: number,head: number,z=0)=>
    d.g.sheet(id,ink,pane(r,l,base,head,z),n)
  const outer=(m: Coating,lo=0,hi=h)=>d.quad(m,station(0,lo),station(1,lo),station(1,hi),station(0,hi),n)
  const opposite=mul(tangent,-1)
  return {d,tangent,opposite,n,h,w,left,right,at,edge,station,pane,wall,sheet,outer,side,key,use,coat}
}
export type Bay = ReturnType<typeof bay>

/** A chamfered rail, following either an upright or a mitred service
 * line. The rear shoulders enter the substrate at 'seat'. All returns
 * are physical, including the two folded ends. */
export function rib(f: Bay,stations: [x:number,y:number][],seat: number,reach: number,width: number,
  metal: Coating) {
  const {at,d,tangent,n}=f
  const cut=Math.min(reach*.429,width*.249)
  const s=width*.5,lip=seat-reach
  const rings=stations.map(([x,y],i)=>{
    const before=stations[Math.max(0,i-1)],after=stations[Math.min(i+1,stations.length-1)]
    const angle=(a: [number,number],b: [number,number])=>Math.atan2(b[0]-a[0],b[1]-a[1])
    const m=i>0&&i+1<stations.length?
      Math.tan((angle(before,stations[i])+angle(stations[i],after))*.5):0
    const point=(u: number,z: number)=>at(x+u,y-m*u,z)
    return [point(-s,seat+.051),point(-s,lip+cut),point(-s+cut,lip),
      point(s-cut,lip),point(s,lip+cut),point(s,seat+.051)]
  })
  const t=d.t
  t.face(rings[0],d.p.dark,[0,-1,0])
  t.face(rings[rings.length-1],d.lip,[0,1,0])
  for(let i=1;i<rings.length;i++) {
    const a=rings[i-1],b=rings[i]
    d.quad(d.p.frame,a[0],b[0],b[1],a[1],f.opposite)
    d.quad(d.spine,a[1],b[1],b[2],a[2],n)
    d.quad(metal,a[2],b[2],b[3],a[3],n)
    d.quad(d.lip,a[3],b[3],b[4],a[4],n)
    d.quad(d.p.dark,a[4],b[4],b[5],a[5],tangent)
  }
}

/** A vertical service cover lying on a recessed sheet. Cut its plan
 * and exposed nose on the same tooling as the larger structural bands. */
export function hatch(f: Bay,x: number,y: number,width: number,h: number,
  seat: number,reach: number,metal: Coating) {
  const {d,at,tangent}=f
  const bevel=Math.min(width*.12,h*.16,reach*.41)
  const k=Math.min(width,h)*.18
  // X × Y points into the structure for a clockwise elevation.
  const origin=at(x,y,seat)
  const upright=unit(sub(at(x,y+1,seat),origin))
  const axis=unit(cross(upright,tangent))
  d.t.loft(metal,[
    [-.08,width*.5,h*.5,k],[reach-bevel,width*.5,h*.5,k],
    [reach,width*.5-bevel,h*.5-bevel,k-.45*bevel],
  ],origin,[axis,mul(tangent,-1),upright])
  return add(origin,mul(axis,reach))
}
