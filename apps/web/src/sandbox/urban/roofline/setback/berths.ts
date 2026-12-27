import type { House } from '../../commons/district'
import type { Point, Plan } from '../../commons/plans'

type Strip = [left: number, right: number]
export interface Berth {
  x: number
  z: number
  a: number
  r: number
  c: number
  s: number
  edge: number
}

const separation = 1.91
const walk = 1.93
const height = 3.82
export const room = height

// Project only the slice of an upper floor which can enter this strip.
// Projecting the whole storey gives no useable shoulder on skew plots.
// The clearance includes projecting oriels and their washing rails.
function exclude(intervals: Strip[], polygon: Point[], front: number, back: number, spare: number) {
  const lo = front - spare
  const hi = back + spare
  let min = Infinity, max = -Infinity
  for (let j = 0; j < polygon.length; j++) {
    const [x, z] = polygon[j], [u, v] = polygon[(j + 1) % polygon.length]
    if (Math.min(z,v) > hi || Math.max(z,v) < lo) continue
    const p = z === v ? 0 : (lo - z) / (v - z)
    const q = z === v ? 1 : (hi - z) / (v - z)
    const a = x + Math.max(0, Math.min(p,q)) * (u-x)
    const b = x + Math.min(1, Math.max(p,q)) * (u-x)
    min = Math.min(min,a,b)
    max = Math.max(max,a,b)
  }
  if (min > max) return intervals
  const kept: Strip[] = []
  for (const [a,b] of intervals) {
    if (min-spare>a) kept.push([a,Math.min(b,min-spare)])
    if (max+spare<b) kept.push([Math.max(a,max+spare),b])
  }
  return kept
}

// For each street edge, intersect both long sides of the proposed terrace
// with every inward-facing wall of the podium. A convex bearing polygon
// contains all four corners iff the *whole* terrace is supported.
function widest(p: Point[], front: number, back: number) {
  let lo = -Infinity, hi = Infinity
  for (let i = 0; i < p.length; i++) {
    const [x,z] = p[i], [u,v] = p[(i+1) % p.length]
    const left = z-v, up = u-x
    const margin = left*x+up*z+walk*Math.hypot(left,up)-up*(up>0 ? front : back)
    if (Math.abs(left)<.00001) {
      if (margin>.00001) return []
    } else if (left>0) lo = Math.max(lo,margin/left)
    else hi = Math.min(hi,margin/left)
  }
  const result: Strip[] = []
  if (hi>lo) result.push([lo,hi])
  return result
}

export function corners(t: Berth): Point[] {
  const { x,z,a,r,c,s } = t
  return [[-a,r],[a,r],[a,-r],[-a,-r]].map(([u,v])=>[x+c*u+s*v,z-s*u+c*v])
}

const strips = new WeakMap<Plan, Map<number, Berth[]>>()

// Reserve the outer maintenance walk first, then fit the largest coherent
// rooms (not arbitrarily scaled props) in the remaining space. One survey
// per signed wing for all viewing distances, climates and instances.
export function terraces(b: House) {
  const { outline, hi, index, d: { plan } } = b
  let known = strips.get(plan)
  if (!known) strips.set(plan, known = new Map())
  const existing = known.get(index)
  if (existing) return existing
  const overhead = plan.houses.filter(([,sill,crown]) =>
    sill <= hi+height+.31 && crown>hi).map(row=>row[3])
  const berths: Berth[] = []
  known.set(index,berths)
  if (b.open || b.bridge || overhead.length===0) return berths
  const candidates = outline.map(([x,z],edge)=>{
    const [xx,zz]=outline[(edge+1)%outline.length]
    const length = Math.hypot(xx-x,zz-z)
    const c=(xx-x)/length, s=(z-zz)/length
    const local = ([u,v]: Point): Point => [c*(u-x)-s*(v-z), -s*(u-x)-c*(v-z)]
    const plot = outline.map(local), blocked = overhead.map(p=>p.map(local))
    return {x,z,c,s,plot,blocked,edge,local}
  })
  for(let pass=0;pass<3;pass++){
    let best: Berth|undefined, score=0
    for (const {x,z,c,s,plot,blocked,edge,local} of candidates) {
      if (berths.some(other=>other.edge===edge))continue
      const taken = berths.map(t=>corners(t).map(local))
      for (const depth of [11,9,7.5,6.2,5.1,4.3,3.6,3.1]){
        const back = depth+walk
        let free=widest(plot,walk,back)
        for(const p of blocked)free=exclude(free,p,walk,back,separation)
        for(const p of taken)free=exclude(free,p,walk,back,1.68)
        for(const [lo,hi] of free){
          const width=Math.min(36,hi-lo)
          if(width<9||width<depth*1.35)continue
          const area=width*depth
          const rank=area * (edge===b.street?1.11:1) * (width>depth*5?.89:1)
          if(rank<=score || (pass>0&&area<60*pass))continue
          const u=(lo+hi)/2,v=walk+depth/2
          best={x:x+c*u-s*v,z:z-s*u-c*v,c,s,a:width*.5,r:depth*.5,edge}
          score=rank
        }
      }
    }
    if(!best)break
    berths.push(best)
  }
  return berths
}
