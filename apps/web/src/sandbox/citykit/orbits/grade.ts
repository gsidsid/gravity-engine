import type { Mark } from './alignment'

export const halfWidth=6.4
type Slope={ dx:number, dz:number }

/** The stock roadway face is triangulated from the left edge of the
 * first cut to the right edge of the second. On a rising curve the
 * triangles have different plane equations. Each plane has a level
 * transverse edge, so its gradient follows one of the two tangents. */
export function grade(a:Mark,b:Mark) {
  const p=Math.cos(a.tangent),q=Math.sin(a.tangent)
  const u=Math.cos(b.tangent),v=Math.sin(b.tangent)
  const x=a.x+halfWidth*q,z=a.z-halfWidth*p
  const h=b.x-halfWidth*v-x,k=b.z+halfWidth*u-z
  const rise=b.y-a.y
  const normal=(c:number,s:number):Slope=>{
    const scale=rise/(h*c+k*s)
    return {dx:c*scale,dz:s*scale}
  }
  const first=normal(p,q),last=normal(u,v)
  const flat=Math.abs(first.dx-last.dx)+Math.abs(first.dz-last.dz)<1e-9
  return {x,z,y:a.y,h,k,first,last,flat}
}
export type Grade=ReturnType<typeof grade>
export function side(g:Grade,x:number,z:number) {
  return g.h*(z-g.z)-g.k*(x-g.x)
}
export function slope(g:Grade,x:number,z:number) {
  return g.flat||side(g,x,z)>=0?g.first:g.last
}
export function elevation(g:Grade,x:number,z:number,t=slope(g,x,z)) {
  return g.y+(x-g.x)*t.dx+(z-g.z)*t.dz
}
