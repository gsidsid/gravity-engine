import { X, Y, Z, type V, cross, sub, unit, dot } from '../../../vessel/geometry'
import { type Car, iron, seal } from '../../../urban/fleet/schedule'
import { nrm, sheet } from './die'

// Station, half width, half depth, edge radius, transverse offset and
// height. These are the same weld landings as the reduced drawing.
type Landing = [number, number, number, number, number, number]
type Course = { top: V[], low: V[] }

// Monotone cubic between flanges. Split each span in thirds near the
// observer. At a crest or trough the tangent is horizontal, so no new
// extremum can exceed a measured pressing or nick the adjacent light.
function blend(ribs: Landing[], i: number, t: number): Landing {
  const a = ribs[i], b = ribs[i+1]
  const h = b[0] - a[0]
  const u = 1-t
  const slope = (j: number, k: number) => {
    const x = ribs[j], y = ribs[j+1]
    return (y[k]-x[k])/(y[0]-x[0])
  }
  const joint = (a: number, b: number) => a*b > 0 ? 2*a*b/(a+b) : 0
  const field = (k: number) => {
    const secant = (b[k]-a[k])/h
    const l = i ? joint(slope(i-1,k),secant) : secant
    const r = i+2<ribs.length ? joint(secant,slope(i+1,k)) : secant
    return u*u*((1+2*t)*a[k]+h*t*l) + t*t*((1+2*u)*b[k]-h*u*r)
  }
  return [a[0]+t*h, field(1), field(2), field(3), field(4), field(5)]
}

/** A formed lid. The outer 11–19 mm roll down into a folded return.
 * The wide field between the beads bows only a few millimetres. A
 * pressure relief at the outboard edge runs parallel to each hinge.
 * Use separate normals on each band of the water channel. */
export function bonnet(b: Car, ribs: Landing[]) {
  if (!b.mid) {
    b.t.loft(b.ink, ribs, [0,0,0], [Z,X,Y])
    return
  }
  const estate = b.model === 4
  const rise = estate ? .0063 : .0041
  const lip = estate ? .0141 : .0106
  // Normalised half sections. A narrow swaged line brings the two
  // shallow ridges of the hire car up to the paired demister vents.
  const valley = estate ? .436 : .684
  const half = b.fine ? [0, valley*.45, valley-.062, valley-.011,
    valley+.004, valley+.019, valley+.044, .842, .951, .976, .993, 1] :
    [0, valley-.035, valley, valley+.037, .948, .991, 1]
  const track = [...half.slice(1).reverse().map(x=>-x),...half]
  function form([z,w,h,r,x,y]: Landing): Course {
    const roll = Math.min(lip, .566*r, .81*h)
    const top = track.map((s): V => {
      const a = Math.abs(s), channel = Math.max(0, 1-Math.abs(a-valley)/.035)
      const edge = a===1 ? 1 : a>.99 ? .372 : a>.966 ? .074 : 0
      return [x+w*s, y+h+rise*(1-1.3*a*a)-channel*.0042-roll*edge, z]
    })
    return {top,low:top.map(([p]): V => [p,y-h+.0007,z])}
  }
  const curves: Course[] = []
  for (let i=0;i<ribs.length-1;i++) {
    curves.push(form(ribs[i]))
    if (b.fine) for (const f of [1/3,2/3]) curves.push(form(blend(ribs,i,f)))
  }
  curves.push(form(ribs.at(-1)!))
  const last = curves.length-1, n = track.length-1
  const smooth = curves.map(({top:p},i)=>p.map((_,j) => {
    const along = sub(curves[Math.min(last,i+1)].top[j],curves[Math.max(0,i-1)].top[j])
    const across = sub(p[Math.min(n,j+1)],p[Math.max(0,j-1)])
    return unit(cross(along,across))
  }))
  // Bottom and sides are folded into the base. The four long surfaces
  // share the original hard points with the boot and the corner returns.
  for (let i=0;i<last;i++) {
    const a=curves[i], c=curves[i+1]
    for (let k=0;k<n;k++) {
      const j=k+1, p=a.top[k], q=a.top[j], r=c.top[j], s=c.top[k]
      const channel = Math.abs(Math.abs((track[j]+track[k])*.5)-valley)<.046
      const ns=[smooth[i][k],smooth[i][j],smooth[i+1][j],smooth[i+1][k]]
      const f=nrm(p,q,r,Y), g=nrm(p,r,s,Y)
      if (channel || !ns.every(d=>dot(d,f)>.82&&dot(d,g)>.82))
        sheet(b,b.ink,p,q,r,s,Y)
      else b.t.face([p,q,r,s],b.ink,Y,ns)
    }
    for (const j of [0,n])
      sheet(b,iron,a.top[j],c.top[j],c.low[j],a.low[j],[j?1:-1,0,0])
    sheet(b,seal,a.low[0],a.low[n],c.low[n],c.low[0],[0,-1,0])
  }
  for (const i of [0,last]) {
    const {top,low}=curves[i]
    for(let k=0;k<n;k++)
      b.t.face([low[k],low[k+1],top[k+1],top[k]],i?b.ink:seal,[0,0,i?1:-1])
  }
}
