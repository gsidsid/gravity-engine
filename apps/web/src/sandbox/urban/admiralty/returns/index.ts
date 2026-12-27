import type { Contract } from '../../../citykit/harbours/plan'
import { inland, returnWall } from '../../../citykit/harbours/reveal'
import { type V, type Coating, sub, cross, dot } from '../../../vessel/geometry'
import { type Yard, ink, rib } from '../works'
import { coldStore, freight } from './quarantine'
import { relief, sortation } from './transit'

// The bearings and flying clearances of the four exposed faces cannot
// move. Fit the recessed works in place of the outer skin. In particular
// the pressure dock cannot grow towards the adjacent open lift shaft.
type Station = (u: number, v: number, out: number) => V
type Pocket = {
  at: Station
  span: [halfWidth: number, halfHeight: number, corner: number]
  depth: number
  fit: (d: Yard) => void
}

const customs: Pocket[] = [
  { at: (u,v,z) => [1340+z,240+v,-174-u], span: [175,46,0], depth: 19,
    fit: d => coldStore(returnWall(d,1340,-174)) },
  { at: (u,v,z) => [1541+z,22+v,-271-u], span: [192,94,0], depth: 32,
    fit: d => freight(returnWall(d,1541,-271)) },
]
const baggage: Pocket[] = [
  { at: (u,v,z) => [1302-u,135+v,-911-z], span: [711,22,0], depth: 15,
    fit: d => sortation(inland(d,1302,-911)) },
  { at: (u,v,z) => [1034+u,350.7+z,-800-v], span: [172,75,17], depth: 18,
    fit: relief },
]

// Normalised edge order of an extruded harbour plate. The small outer
// rim belongs to the slab; the folded reveals sit behind that rim.
// If the fabricator changes the dimensions, retain their original face.
function letIn(d: Yard, cut: Pocket, src: V[], material: Coating) {
  const { at, span: [w,h,c], depth } = cut
  const center = at(0,0,0), outward = sub(at(0,0,1),center)
  const station = (edge: number, z: number) => {
    const a=w-edge, b=h-edge, r=c-edge*(2-Math.SQRT2)
    return c ? [
      at(a-r,-b,z),at(a,-b+r,z),at(a,b-r,z),at(a-r,b,z),
      at(-a+r,b,z),at(-a,b-r,z),at(-a,-b+r,z),at(-a+r,-b,z),
    ] : [at(-a,-b,z),at(a,-b,z),at(a,b,z),at(-a,b,z)]
  }
  const opening = station(0,0)
  if (src.length!==opening.length) return false
  for (let i=0;i<src.length;i++) {
    const p=src[i]
    if (Math.abs(dot(sub(p,center),outward))>.001) return false
    const inwards=cross(outward,sub(src[(i+1)%src.length],p))
    if (opening.some(v=>dot(inwards,sub(v,p))<=0)) return false
  }
  let prev = src
  function ring(next: V[], m: Coating, rim=false) {
    for (let i=0;i<src.length;i++) {
      const k=(i+1)%src.length
      const n=rim ? outward : cross(outward,sub(prev[k],prev[i]))
      d.t.face([prev[i],prev[k],next[k],next[i]],m,n)
    }
    prev=next
  }
  ring(opening,material,true)
  if (d.mid) ring(station(1.2,-1.45),d.lip)
  ring(station(2.5,-depth),rib)
  d.t.face(prev,ink,outward)
  cut.fit(d)
  return true
}

export function drawHarbour(d: Yard, part: Contract) {
  const cuts = d.theme!=='alpine' ? undefined :
    part.name==='east berth' ? baggage : part.name==='customs settlement' ? customs : undefined
  if (!cuts) return part.draw(d)
  // Use a local view of the plate builder, so no other contract,
  // including the return galleries themselves, inherits these openings.
  const skin: typeof d.t = Object.create(d.t)
  const remaining = cuts.map(cut => {
    const origin = cut.at(0,0,0)
    const axis = cut.at(0,0,1).findIndex((value,i) => value!==origin[i])
    return { cut, axis, station: origin[axis] }
  })
  skin.face = (p,m,n,ns,tag) => {
    if (!ns && tag===undefined && (p.length===4||p.length===8)) {
      for (let i=0;i<remaining.length;i++) {
        const { cut, axis, station } = remaining[i]
        if (p[0][axis]===station && letIn(d,cut,p,m)) {
          remaining.splice(i,1)
          return
        }
      }
    }
    d.t.face(p,m,n,ns,tag)
  }
  part.draw({...d,t:skin})
}
