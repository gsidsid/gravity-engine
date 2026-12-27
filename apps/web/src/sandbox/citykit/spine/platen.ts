import type { Use } from '../../urban/admiralty/decks'
import { up, type Yard } from '../../urban/admiralty/works'
import type { Coating, V } from '../../vessel/geometry'

/** A station spans two transverse bearings with different elevations
 * and overhang. Keep x and z in survey metres so every 45° cut is real
 * even on the steep Ice and Alpine outer sectors. Lifts are vertical. */
export function platen(d: Yard,use: Use,seed: number,j: number,A: V,B: V,C: V,D: V) {
  const w=B[0]-A[0]
  const at=(x: number,z: number,lift=0): V=>[A[0]+x,A[1]+(B[1]-A[1])*x/w+lift,z]
  const rear=Math.max(A[2],B[2]),front=Math.min(C[2],D[2])
  const span=front-rear
  const key=seed+j*5
  const publicHall=use==='public',control=use==='operations',cargo=use==='hangar'
  // A dirty bank receives a broad set of pressure shutters. A clean
  // hall or the bridge needs daylight. Keep the wet edge for services.
  const side=Math.min(.133*w,9.86)
  const l=side*(key%2?.812:1.177),r=w-side*(key%2?1.319:.766)
  const depth=span*(cargo?.376:control?.278:publicHall?.312:.236)
  const back=rear+span*(d.ice?.194:d.dry?.298:.263)
  const face=back+depth
  const cut=Math.min(.117*(r-l),.162*depth,d.ice?2.81:d.dry?4.76:3.38)
  return {d,use,key,w,span,rear,front,back,face,at,l,r,cut,A,B,C,D}
}
export type Plate = ReturnType<typeof platen>

/** Right angle returns between eight 45° corners. Elevations follow
 * the roof's structural pitch. Corners remain planar through a bevel. */
export function octagon(f: Plate,x: number,y: number,b: number,a: number,cut: number,h=0) {
  const p=f.at
  return [
    p(x+cut,b,h),p(y-cut,b,h),p(y,b+cut,h),p(y,a-cut,h),
    p(y-cut,a,h),p(x+cut,a,h),p(x,a-cut,h),p(x,b+cut,h),
  ]
}

export function roll(f: Plate,outer: V[],inner: V[],lip: Coating,side: Coating) {
  for(let i=0;i<8;i++) {
    const j=(i+1)%8
    f.d.quad(i%2===0?lip:side,outer[i],outer[j],inner[j],inner[i],up)
  }
}

/** Die-formed service lid. The lower rim lands directly on the plate.
 * Using a true bevel all the way round avoids floating corner overlays. */
export function lid(f: Plate,x: number,y: number,b: number,a: number,h: number,paint: Coating) {
  const c=Math.min(y-x,a-b)*.176
  const inset=Math.min(c*.59,h)
  const low=octagon(f,x,y,b,a,c)
  const high=octagon(f,x+inset,y-inset,b+inset,a-inset,c-(2-Math.SQRT2)*inset,h)
  roll(f,low,high,f.d.spine,f.d.lip)
  f.d.t.face(high,paint,up)
}
