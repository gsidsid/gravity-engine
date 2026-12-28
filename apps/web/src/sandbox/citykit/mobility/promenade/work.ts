import type { Works } from '../../../port/kit'
import type { Section } from '../../../urban/viaducts/sections'
import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y, Z } from '../../../vessel/geometry'

export const dark=metal.carbon(0x343a3b), rubber=metal.elastic(0x202329)
export const zinc=metal.satin(0x91928c), steel=metal.turned(0xacb6b6)
export const bone=metal.stripe(0xd9d6c8), amber=metal.stripe(0xd5a039)
export const oxide=metal.enamel(0xa24c2a), old=metal.grit(0x4a4742)

// Section dimensions are measured outward from the carriageway.
// Split the nose at every fold. Every piece then has one convex end,
// including the inner returns of the crash box and handrail.
export type Fold=[y:number,inside:number,outside:number,inner?:Coating,outer?:Coating]

export function sideworks(g:Works,s:Section,near:boolean,d:number) {
  const t=g.g
  const p=(x:number,y:number,z:number):V=>[d*x,y,z]
  const west:V=[-d,0,0],east:V=[d,0,0]
  function web(a:number,y:number,b:number,h:number,m:Coating,start=-50,end=50) {
    t.face([p(a,y,start),p(b,h,start),p(b,h,end),p(a,y,end)],m,[(y-h)*d,b-a,0])
  }
  function contour(rows:Fold[],start=-50,end=50){
    for(let j=1;j<rows.length;j++){
      const [y,l,r,inside=s.frame,outside=inside]=rows[j-1]
      const [h,u,v]=rows[j]
      web(l,y,u,h,inside,start,end)
      web(v,h,r,y,outside,start,end)
      for(const k of [-1,1]){
        const z=k<0?start:end
        t.face([p(l,y,z),p(r,y,z),p(v,h,z),p(u,h,z)],s.frame,[0,0,k])
      }
    }
  }
  // A clipped escutcheon with the machined edge on the exposed side.
  // The back sits past the receiving face, the leading edge is at x.
  function pad(m:Coating,x:number,y:number,z:number,length:number,height:number,
    depth:number,clip:number,outer=false){
    const n=outer?east:west
    const b=length*.5,h=height*.5,k=Math.min(.009,depth*.33,clip*.43)
    t.loft(m,near?
      [[-depth,h,b,clip],[-k,h,b,clip],[0,h-k,b-k,clip-.586*k]]:
      [[-depth,h,b,clip],[0,h,b,clip]],p(x,y,z),[n,Y,Z])
  }
  function pin(x:number,y:number,z:number,r:number,outer=false){
    const side=outer?1:-1
    t.pipe(steel,p(x-.006*side,y,z),p(x+.013*side,y,z),r,6)
  }
  return {t,s,d,p,near,east,west,web,contour,pad,pin,dry:s.theme==='badlands',ice:s.theme==='ice'}
}
export type Side=ReturnType<typeof sideworks>
