import type { Ward } from '../../urban/chart'
import type { Position } from './interchanges'

/** Cross-section of the local road bridges. The high-speed rings have
 * separate controlled junctions and never admit pedestrians. */
export const divider=6.12
export const promenade=6.72
export const rail=8.94
export const bank=(promenade+rail)*.5
export function footway(mode:number,width:number){
  return mode===0&&Math.abs(width-9.8)<.001
}

/** The two pavement strips stay a fixed distance from each local
 * road axis, even on an oblique joint. At the far end the opening's
 * outward normal points against the positive bridge direction. */
export function abutment(w:Ward,point:Position,second:boolean,side:number):Position{
  const [x,y,z]=point
  const [a,b,u,v,,,c,s]=w
  const i=(x-a)*c-(z-b)*s,k=(x-a)*s+(z-b)*c
  const dx=Math.abs(i/u)>.99?Math.sign(i):0
  const dz=Math.abs(k/v)>.99?Math.sign(k):0
  const sign=(second?-1:1)*side*bank
  return [x+sign*(dz*c-dx*s),y,z-sign*(dx*c+dz*s)]
}

/** An asymmetric abutment has the same diagonal split as fitSpan().
 * A line at fixed cross-section distance changes frame there. */
export function seam(a:Position,b:Position,first:Position,second:Position,hand:number):Position{
  const f=.5*(1-hand*bank/9.8)
  // Diagonal from the first right corner to the last left corner.
  const r=9.8/(hand*bank)
  const x=a[0]+(first[0]-a[0])*r,z=a[2]+(first[2]-a[2])*r
  const u=b[0]-(second[0]-b[0])*r,v=b[2]-(second[2]-b[2])*r
  return [x+(u-x)*f,a[1]+(b[1]-a[1])*f,z+(v-z)*f]
}
