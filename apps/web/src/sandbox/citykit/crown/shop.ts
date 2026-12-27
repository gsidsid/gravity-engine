import { metal, formedTube } from '../../port/metalwork'
import { type Axes, type Coating, type V, Y, sub, mul } from '../../vessel/geometry'
import type { Drawing } from '../../urban/estates/drawing'
import type { fabrication } from '../../urban/estates/terraces'
import { finishedWorks } from '../surface'

export type Plot = ReturnType<typeof fabrication>
export const sides = [-1, 1]
export const seal = metal.elastic(0x1b2124)
export const iron = metal.carbon(0x353b3e)
export const charcoal = metal.carbon(0x23292b)
export const cast = metal.enamel(0x515b5a)
export const zinc = metal.satin(0x838881)
export const steel = metal.turned(0xabb0a6)
export const copper = metal.satin(0xa56742)
export const rust = metal.grit(0x6f4230)
export const caution = metal.enamel(0xb79049)
export const down: V = [0, -1, 0]

// A view on the caller's buffers. Keep the survey, roof and pad in a single
// coordinate system even when the plot turns to align with a longer street.
export function shop(site: Drawing, frame: Plot, h: number) {
  const { hot, cold, near, lod, lease, p } = site
  const { point: at, length, width } = frame
  const w = lod ? finishedWorks(site.g, site.theme, lease.name) : site.g
  const g = w.g
  const o = at(0, 0, 0), u = sub(at(1, 0, 0), o), v = sub(at(0, 0, 1), o)
  const axes: Axes = [u, Y, v], up: Axes = [Y, v, u]
  const paint = cold ? metal.ceramic(0xb6bebd) : hot ? metal.enamel(0x986744) : metal.enamel(0x677976)
  const seam = hot ? metal.grit(0x634d3f) : cold ? metal.carbon(0x405363) : metal.satin(0x4b5657)
  const band = cold ? metal.amber(0xbf6834) : hot ? metal.enamel(0x9a4b33) : metal.enamel(0x35615b)
  const insulator = hot ? metal.ceramic(0xa39779) : cold ? metal.ceramic(0xc4cbc8) : metal.ceramic(0x939788)
  const light = cold ? metal.optic(0xffad69) : hot ? metal.optic(0xb2d7d9) : metal.optic(0xf5cd94)
  const pane = hot ? metal.glass(0x334147) : cold ? metal.glass(0x2e4152) : metal.glass(0x263944)
  const block = (m: Coating, x: number, y: number, z: number, l: number, b: number, d: number, r = 0) =>
    g.box(m, at(x, y, z), [l, b, d], near ? r : 0, axes)
  const bar = (m: Coating, first: V, last: V, b: number, d = b, r = 0) =>
    g.beam(m, at(...first), at(...last), b, d, near ? r : 0)
  const tube = (m: Coating, pts: V[], radius: number, bend: number, n = 8) =>
    formedTube(g, m, pts.map(q => at(...q)), radius, bend, n)
  const turn = (m: Coating, x: number, y: number, z: number, shape: [number, number][], n: number) =>
    g.turn(m, at(x, y, z), shape, n, up)
  return { g, w, at, u, v, axes, up, hot, cold, near, lod, h, length, width, p, paint, band, pane, seam,
    insulator, light, block, bar, tube, turn, index: site.index }
}
export type Shop = ReturnType<typeof shop>

// Folded casing. The perimeter is measured to the outside faces. A corner
// removes a c x c square on a 45 degree line. Separate planes keep the
// crease on a diagonal return crisp at both viewing distances.
type Station = [y: number, length: number, width: number, cut: number, coating: Coating]
export function casing(a: Shop, x: number, z: number, levels: Station[], cap?: Coating) {
  const { at, g } = a
  const ring = ([y, l, w, c]: Station) => {
    const b = l * .5, d = w * .5
    return [at(x+b,y,z+d-c),at(x+b-c,y,z+d),at(x-b+c,y,z+d),at(x-b,y,z+d-c),
      at(x-b,y,z-d+c),at(x-b+c,y,z-d),at(x+b-c,y,z-d),at(x+b,y,z-d+c)]
  }
  let first = ring(levels[0])
  if (levels[0][0] > 0) g.face(first, levels[0][4], down)
  for (let k = 1; k < levels.length; k++) {
    const next = ring(levels[k])
    for (let i=0;i<8;i++) {
      const j = (i + 1) % 8
      const [dx,,dz] = sub(first[j],first[i])
      g.face([first[i], next[i], next[j], first[j]], levels[k - 1][4], [dz,0,-dx])
    }
    first = next
  }
  if(cap)g.face(first,cap,Y)
}

// A solid cable tray with mitred returns. Crossing a seam on the host
// panel changes the tray's route only. Its width remains constant.
type Waypoint = [x: number, z: number]
export function tray(a: Shop, m: Coating, y: number, route: Waypoint[], width: number, h: number) {
  const { at, g } = a
  const walls=route.slice(1).map(([x,z],i)=>{
    const dx=x-route[i][0],dz=z-route[i][1], d=Math.hypot(dx,dz)
    return [-dz/d,dx/d]
  })
  const pair = route.map(([x,z],i)=>{
    const b = walls[Math.max(0,i-1)], c = walls[Math.min(walls.length-1,i)]
    const scale = width * .5 / (1 + b[0]*c[0]+b[1]*c[1])
    const u = (b[0]+c[0])*scale, v=(b[1]+c[1])*scale
    return [at(x-u,y,z-v),at(x+u,y,z+v),at(x+u,y+h,z+v),at(x-u,y+h,z-v)]
  })
  for(let i=1;i<pair.length;i++){
    const u=pair[i-1],v=pair[i],n=sub(u[1],u[0]),d=sub(v[0],u[0])
    if(i===1)g.face(u,m,mul(d,-1))
    if(i===pair.length-1)g.face(v,m,d)
    g.face([u[0],u[1],v[1],v[0]],m,down)
    g.face([u[2],u[3],v[3],v[2]],m,Y)
    g.face([u[0],u[3],v[3],v[0]],m,mul(n,-1))
    g.face([u[1],u[2],v[2],v[1]],m,n)
  }
}

// Extrude a convex cross section along the ridge. Each change in material
// is a single shared edge, including the underside of the gutter return.
export type Fold = [z: number, y: number, coating: Coating]
export function folded(a: Shop, l: number, r: number, line: Fold[], end: Coating) {
  const { at, g, u, v } = a
  const first = line.map(([z,y]) => at(l,y,z)), last = line.map(([z,y]) => at(r,y,z))
  g.face(first, end, mul(u,-1))
  g.face(last, end, u)
  for (let i = 0; i < line.length; i++) {
    const j = (i + 1) % line.length
    const [z,y,m] = line[i], [d,h] = line[j]
    if (!y && !h) continue
    g.face([first[i],last[i],last[j],first[j]], m, [v[0] * (y-h),d-z,v[2] * (y-h)])
  }
}
