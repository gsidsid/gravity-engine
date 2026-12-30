import type { Yard } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { type V, type Coating, X, Y, Z, add, sub, cross, mul } from '../../vessel/geometry'

// Bay 4 datum. Ship longitudinal coordinates follow the slip, stern seaward.
export const axis=-1506,waist=-225
export const flank=[-1,1] as const
export const shell=metal.grit(0xb0afa0)
export const bone=metal.ceramic(0xd2cbb9)
export const patch=metal.grit(0x797e79)
export const ash=metal.carbon(0x303838)
export const pump=metal.enamel(0x294952)
export const raw=metal.satin(0x4c5556)
export const lining=metal.elastic(0x141b1d)
export const forged=metal.turned(0x7c8280)
export const copper=metal.turned(0x855939)
export const stain=metal.grit(0x734838)
export const ochre=metal.amber(0xb07a43)
export const lamp=metal.optic(0xdaeae0)
export const yardLight=metal.optic(0xfeb26e)

export type Cut={x:number,y:number,u:number,h:number,k:number}

// Sheet outlines as viewed from the end of the slip. E is the normal
// machining allowance, including on the 45-degree chine and bilge.
export function outline({x,y,u,h,k}:Cut,z:number,e=0):V[] {
  const l=x-u+e,r=x+u-e,b=y-h+e,t=y+h-e,c=k-(2-Math.SQRT2)*e
  return [[l+c,b,z],[r-c,b,z],[r,b+c,z],[r,t-c,z],[r-c,t,z],[l+c,t,z],[l,t-c,z],[l,b+c,z]]
}

// Sweep a closed section around the opening. Each station gives the
// longitudinal position, inset and the coating up to the next fold.
export function hoop(d:Yard,cut:Cut,profile:[number,number,Coating][]) {
  const paths=profile.map(([z,e])=>outline(cut,z,e))
  for(let i=0;i<paths.length;i++){
    const a=paths[i],b=paths[(i+1)%paths.length],m=profile[i][2]
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      const n=cross(sub(a[k],a[j]),sub(b[j],a[j]))
      d.t.face([a[j],a[k],b[k],b[j]],m,n)
    }
  }
}

// A plate cut to the actual surface tangent. Depth is positive away
// from the pressure shell. The border is an equal-width rolled return.
export function panel(d:Yard,m:Coating,a:V,t:V,n:V,w:number,v:number,k:number,depth:number,lip=0) {
  const l=-w*.5,r=w*.5,b=-v*.5,f=v*.5
  const path=(e:number,h:number)=>{
    const c=k-e*(2-Math.SQRT2)
    const pairs=[[l+e+c,b+e],[r-e-c,b+e],[r-e,b+e+c],[r-e,f-e-c],
      [r-e-c,f-e],[l+e+c,f-e],[l+e,f-e-c],[l+e,b+e+c]]
    return pairs.map(([p,q])=>add(a,add(mul(t,p),add(mul(Z,q),mul(n,h)))))
  }
  const join=(p:V[],q:V[],metal:Coating)=>{
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      // The plan can be reflected for either gunwale.
      const hint=sub(add(p[j],p[k]),mul(a,2))
      d.t.face([p[j],p[k],q[k],q[j]],j%2?raw:metal,hint)
    }
  }
  const buried=path(0,-.25),rim=path(0,depth-lip)
  d.t.face(buried,ash,mul(n,-1))
  join(buried,rim,ash)
  const top=lip?path(lip,depth):rim
  if(lip)join(rim,top,forged)
  d.t.face(top,m,n)
}

// Feed shafts aligned to the drive axis. Open profiles can change
// materials without introducing coplanar closures between two castings.
export function mandrel(d:Yard,x:number,y:number,sides:number) {
  return (m:Coating,points:[number,number][])=>d.t.turn(m,[x,y,0],points,sides,[Z,X,Y])
}
