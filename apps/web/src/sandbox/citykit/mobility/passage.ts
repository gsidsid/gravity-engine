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
  return shift(w,point,(second?-1:1)*side*bank)
}

function shift(w:Ward,point:Position,offset:number):Position{
  const [x,y,z]=point
  const [a,b,u,v,,,c,s]=w
  const i=(x-a)*c-(z-b)*s,k=(x-a)*s+(z-b)*c
  const dx=Math.abs(i/u)>.99?Math.sign(i):0
  const dz=Math.abs(k/v)>.99?Math.sign(k):0
  return [x+offset*(dz*c-dx*s),y,z-offset*(dx*c+dz*s)]
}

// Stock sections scale sideways to the 4.55 m half-width of a ward
// gate. Positive and negative rack centrelines flank a service walk.
export const rackCentre=(width:number)=>width*.56
export const rackHead=.205
export const rackHalfGauge=.79

/** Follow a constant lateral coordinate in the two actual fitSpan
 * triangles. In reverse the right and left corners swap ends, so this
 * works in direction of travel without sorting the wards. */
export function galleryPath(from:Ward,to:Ward,a:Position,b:Position,width:number,
  rack=false):[Position,Position,Position]{
  const fraction=rack?-rackCentre(width)/width:0,half=4.55
  const u=shift(from,a,half),v=shift(to,b,half),t=(1-fraction)*.5
  const mid:Position=[u[0]+t*(v[0]-u[0]),a[1]+t*(b[1]-a[1]),u[2]+t*(v[2]-u[2])]
  if(!rack)return [a,mid,b]
  const first=shift(from,a,fraction*half),last=shift(to,b,-fraction*half)
  first[1]+=rackHead
  mid[1]+=rackHead
  last[1]+=rackHead
  return [first,mid,last]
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
