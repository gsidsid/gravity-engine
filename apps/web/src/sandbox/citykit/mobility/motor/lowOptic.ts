import type { V } from '../../../vessel/geometry'
import type { Car } from '../../../urban/fleet/schedule'
import { coat } from '../../../port/kit'
import { diode } from '../../../motorpool/shop'

// A projector and a running light have independent optics. Like a signed
// cab window, a signed diode keeps its original finish and UV extent. Its
// only extra information is that the emitter sits behind a focusing lens.
// Supply the actual edge of the optic, with an optional domed centre. Even
// on a mirror-image corner the chart runs left to right, bottom to top.
export function projectorFace({t}: Car, ring: V[], apex?: V) {
  let x=Infinity, y=Infinity, r=-Infinity, h=-Infinity
  for (const p of ring) {
    x=Math.min(x,p[0]); y=Math.min(y,p[1])
    r=Math.max(r,p[0]); h=Math.max(h,p[1])
  }
  const optic=coat(0xd3e6f2)
  const vertex=(p:V)=>t.vertex(p,[0,0,1],optic,
    -.018-.192*(p[0]-x)/(r-x), -4-2*diode-(p[1]-y)/(h-y))
  const base=ring.map(vertex)
  const origin=apex??ring[0], a=apex?vertex(apex):base[0]
  for (let j=apex?0:1;j<(apex?ring.length:ring.length-1);j++) {
    const k=(j+1)%ring.length, u=ring[j], v=ring[k]
    const face=(u[0]-origin[0])*(v[1]-origin[1])-(v[0]-origin[0])*(u[1]-origin[1])
    if (face>0) t.idx.push(a,base[k],base[j])
    else t.idx.push(a,base[j],base[k])
  }
}
