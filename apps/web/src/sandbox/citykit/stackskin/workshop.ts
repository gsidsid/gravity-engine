import type { Address } from '../../urban/stacks/frame'
import { type Axes, type Coating, type V, Y, sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { exposure } from '../exposure.ts'

export type Point = (x: number, y: number, z: number) => V
export const seal = metal.elastic(0x1d2324)
export const soot = metal.grit(0x3f403c)
export const steel = metal.satin(0x838684)
export const bronze = metal.turned(0x916643)
export const lens = metal.optic(0xe26346)
export const sides = [-1, 1]

// Measure runoff from this roof, not the distant ground plane. Pass the
// original positions and UVs to the building mapper, tint only the metal.
function weathered(site: Address, floor: number) {
  const source = site.g.g
  if (!site.lod) return source
  const sample = exposure(site.theme, site.plan.name)
  const local: V = [0,0,0]
  const t: typeof source = Object.create(source)
  t.vertex = function(p,n,paint,u,v) {
    local[0] = p[0]
    local[1] = p[1] - floor
    local[2] = p[2]
    return source.vertex(p,n,sample(paint,local,n),u,v)
  }
  return t
}

// Heights are measured from this terrace's membrane. The long axis can
// follow either wall. Fold cuts always remove equal lengths on both legs.
export function workshop(site: Address, at: Point) {
  const { g, p, lod, fine, ice, copper } = site
  const origin = at(0,0,0), t = weathered(site,origin[1])
  const u = sub(at(1,0,0),origin), v = sub(at(0,0,1),origin)
  const axes: Axes = [u,Y,v], upright: Axes = [Y,v,u]
  const jacket = ice ? metal.ceramic(0xb4c0c3) : copper ? metal.grit(0x936249) : metal.enamel(0x566c67)
  const alloy = copper ? bronze : steel
  const ink = ice ? metal.enamel(0x93482f) : copper ? metal.amber(0xb78745) : metal.satin(0x83a49c)
  const block = (m: Coating, x: number, z: number, w: number, d: number, low: number, high: number) =>
    t.box(m,at(x,(low+high)/2,z),[w,high-low,d],0,axes)
  const cast = (m: Coating, x: number, z: number, w: number, d: number,
    low: number, high: number, cut: number, lip = 0) => {
    const b = Math.min(w*.37,d*.37,cut)
    const e = lod ? Math.min((high-low)*.42, b*.638, lip) : 0
    if (!lod && b < .225) return block(m,x,z,w,d,low,high)
    const stations: [number,number,number,number][] = [[low,d/2,w/2,b],[high-e,d/2,w/2,b]]
    if (e) stations.push([high,d/2-e,w/2-e,b-e*(2-Math.SQRT2)])
    t.loft(m,stations,at(x,0,z),upright)
  }
  // A panel is set in a real sleeve. The folded perimeter meets the
  // backing without laying another front face beneath the insert.
  const panel = (id: number, tint: number, x: number, z: number, w: number,
    low: number, high: number, depth: number) => {
    const ring = (q: number) => [at(x-w/2,high,q),at(x+w/2,high,q),at(x+w/2,low,q),at(x-w/2,low,q)]
    const face = ring(z), seat = ring(z-depth)
    const normals: V[] = [Y,u,[0,-1,0],[-u[0],0,-u[2]]]
    for (let i=0;i<4;i++) {
      const j=(i+1)%4
      t.face([face[i],face[j],seat[j],seat[i]],i===0 ? alloy : seal,normals[i])
    }
    g.sheet(id,tint,face,v)
  }
  return { site, at, u, v, t, p, lod, fine, ice, copper, jacket, ink, alloy, block, cast, panel }
}

export type Workshop = ReturnType<typeof workshop>
