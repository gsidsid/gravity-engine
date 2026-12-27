import type { Eye } from '../../metropolis/intercity'
import type { Prototype } from '../batches'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

// One texel per 6.25 cm. A full step between charts is an integer number
// of texels, regardless of the angle of incidence.
export const pixels = 1536, span = 96, behind = 72, reach = 188
export const direct = {pixels, span, behind, reach, layers:false}
// Four fixed floors in one RGBA texel, each resolves 16 mm of relief.
export const diffuse = {pixels:1024, span:40, behind:8, reach:8, layers:true}
// A second shopfront across a carriageway can be past the edge of the
// contact map. Its lights still reach the visible footway. Leave room
// for floorView's 3.5 m horizontal and 2.75 m vertical snap allowance.
export const lampRange = 34
export const lightMargin = lampRange+4, floorMargin = 12
const fittings = {...diffuse,span:lightMargin*2,behind:floorMargin,reach:floorMargin}
export type Volume = typeof direct
export type Axis = [x: number, y: number, z: number]
export type View = { along: Axis, u: Axis, v: Axis, centre: Axis }

// Transform the light into the unbent street survey. At a neighbouring
// site the local meridian can be very different from the pilot's.
export function incident(sun: Eye, m: ArrayLike<number>): Axis {
  const x = m[0]*sun.x + m[1]*sun.y + m[2]*sun.z
  const y = m[4]*sun.x + m[5]*sun.y + m[6]*sun.z
  const z = m[8]*sun.x + m[9]*sun.y + m[10]*sun.z
  const length = Math.hypot(x, y, z) || 1
  return [x/length, y/length, z/length]
}

export function lightView(eye: Eye, direction: Axis, old?: View): View {
  const [x, y, z] = direction
  if (old && Math.hypot(x-old.along[0], y-old.along[1], z-old.along[2]) < .00064) {
    // Allow the pilot to rock back and forth across the snap boundary.
    const [a,b,c] = old.centre
    if ((eye.x-a)**2 + (eye.y-b)**2 + (eye.z-c)**2 < 10**2) return old
    return aim(eye, old.u, old.v, old.along)
  }
  // Rotate the horizontal axes up to the light. This basis stays
  // continuous as the sun crosses the zenith.
  const r = 1/(1+y)
  return aim(eye, [1-x*x*r, -x, -x*z*r], [-x*z*r, -z, 1-z*z*r], direction)
}

export function floorView(eye: Eye, old?: View): View {
  if (old && Math.abs(eye.x-old.centre[0]) < 3.5 &&
      Math.abs(eye.z-old.centre[2]) < 3.5 &&
      Math.abs(eye.y-old.centre[1]) < 2.75) return old
  // Move by whole texels horizontally and complete bands vertically,
  // so a room in view keeps exactly the same measurements after a step.
  const snap = (p:number)=>5*Math.round(p/5)
  return {u:[1,0,0], v:[0,0,1], along:[0,1,0],
    centre:[snap(eye.x),4*Math.round(eye.y/4),snap(eye.z)]}
}

function aim(eye: Eye, u: Axis, v: Axis, along: Axis): View {
  const snap = ([a,b,c]: Axis) => 8*Math.round((a*eye.x+b*eye.y+c*eye.z)/8)
  const x = snap(u), y = snap(v), z = snap(along)
  const at = (i: number) => u[i]*x + v[i]*y + along[i]*z
  return {u, v, along, centre: [at(0), at(1), at(2)]}
}

type Extent = {minimum: Eye, maximum: Eye}
export type Hull = {
  px: number, py: number, pz: number, hx: number, hy: number, hz: number
}
export function hull({minimum: a, maximum: b}: Extent): Hull {
  return {
    px: (a.x+b.x)*.5, py: (a.y+b.y)*.5, pz: (a.z+b.z)*.5,
    hx: (b.x-a.x)*.5, hy: (b.y-a.y)*.5, hz: (b.z-a.z)*.5,
  }
}

function gap(n: Axis, x: number, y: number, z: number, a: number, b: number, c: number, lo: number, hi: number) {
  const d = x*n[0] + y*n[1] + z*n[2]
  const bound = a*Math.abs(n[0]) + b*Math.abs(n[1]) + c*Math.abs(n[2])
  return Math.max(lo-d,d-hi)-bound
}

// Use geometry bounds, not the thin-instance mesh's union, which may
// include every other copy of this house out to the far horizon.
export function priority(view: View, h: Hull, m: Float32Array, i: number, {span,reach,behind}: Volume=direct) {
  const x = m[i+12]-view.centre[0] + m[i]*h.px + m[i+4]*h.py + m[i+8]*h.pz
  const a = Math.abs(m[i])*h.hx + Math.abs(m[i+4])*h.hy + Math.abs(m[i+8])*h.hz
  if (Math.abs(x)-a > reach+span) return Infinity
  const z = m[i+14]-view.centre[2] + m[i+2]*h.px + m[i+6]*h.py + m[i+10]*h.pz
  const c = Math.abs(m[i+2])*h.hx + Math.abs(m[i+6])*h.hy + Math.abs(m[i+10])*h.hz
  if (Math.abs(z)-c > reach+span) return Infinity
  const y = m[i+13]-view.centre[1] + m[i+1]*h.px + m[i+5]*h.py + m[i+9]*h.pz
  const b = Math.abs(m[i+1])*h.hx + Math.abs(m[i+5])*h.hy + Math.abs(m[i+9])*h.hz
  if (gap(view.u,x,y,z,a,b,c,-span/2,span/2)>0 ||
      gap(view.v,x,y,z,a,b,c,-span/2,span/2)>0 ||
      gap(view.along,x,y,z,a,b,c,-behind,reach)>0) return Infinity
  return Math.max(0,Math.abs(x)-a)**2 + Math.max(0,Math.abs(y)-b)**2 + Math.max(0,Math.abs(z)-c)**2
}

export type Cast = {mesh: Mesh, data: Float32Array, index: number, order: number, sources?: Float32Array}
export function casters(models: Iterable<Prototype>, view: View, volume: Volume=direct, lights?: Cast[]) {
  const selected: Cast[] = []
  for (const {mesh,data,count,sources} of models) {
    if (!count || !mesh?.isVisible || !mesh.geometry) continue
    const h = hull(mesh.geometry.extend)
    const nearby = lights && volume.layers && (sources || mesh.isVerticesDataPresent('pane')) ? lights : undefined
    for (let index = 0; index < count; index+=16) {
      const order = priority(view,h,data,index,nearby ? fittings : volume)
      if (order===Infinity) continue
      const part={mesh,data,index,order,sources}
      if (nearby) {
        // The same instance test rejects distant lamps and geometry.
        // The fringe never enters either depth pass or its draw budget.
        nearby.push(part)
        if (priority(view,h,data,index,volume)===Infinity) continue
      }
      selected.push(part)
    }
  }
  if (lights && lights.length>96) {
    lights.sort((a,b)=>a.order-b.order)
    lights.length=96
  }
  selected.sort((a,b)=>a.order-b.order)
  let remaining = (volume.layers ? 470_000 : 1_150_000)*3, n = 0
  for (const item of selected) {
    const size = item.mesh.getTotalIndices()
    if (remaining<size && n>0) continue
    remaining-=size
    selected[n++]=item
    if (n===96) break
  }
  selected.length=n
  return selected
}

