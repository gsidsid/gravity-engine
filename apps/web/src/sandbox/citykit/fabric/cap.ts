import type { Drawing } from '../../urban/estates/drawing'
import type { Wing } from '../../urban/estates/sections'
import { metal } from '../../port/metalwork'
import { type Coating, type V } from '../../vessel/geometry'
import { membrane } from './membrane.ts'
import { course } from './boundary.ts'

// Upstand and its standing cap are a single section above the wall. The
// occupied height, survey and central equipment deck always remain fixed.
export const crownStep = (lip: number) => Math.max(0,Math.min(.251,lip*.46))
const seal = metal.elastic(0x242829)
const zinc = metal.satin(0x797e7e)
const rust = metal.enamel(0x84513b)
type Row = [inset:number,height:number,stock:Coating]

export function parapet(site:Drawing,wing:Wing,k:number,y:number,lip:number) {
  const {g,p,back,hot,cold,near,lod} = site
  const stone = hot ? .472 : cold ? .829 : .597
  const home = wing[6]==='garden' || wing[6]==='home'
  const base = home ? site.deck : back
  const material = cold ? p.rib : home ? p.shell : p.flank
  const top = lip, drop = crownStep(lip)
  const lines: Row[] = [[0,top-drop,p.frame]]
  // Dark reveal below a hemmed, projecting zinc cover. The raised
  // outside edge throws water to the inboard gutter, away from the glass.
  if (near) lines.push([.057,top-drop*.903,back],[.057,top-drop*.627,seal])
  lines.push([.009,top-drop*.484,p.frame],[.061,top,material],
    [stone-.068,top-drop*.176,cold?p.rib:hot?rust:zinc],
    [stone,top-drop*.521,p.flank])
  if (near) lines.push([stone-.024,top-drop*.882,p.frame],[stone-.082,top-drop,seal])
  lines.push([stone,.086,p.frame],[stone+.07,0,back])
  // Expansion joint between the waterproof flashing and the membrane.
  // Empty deck, stand and pavement are coplanar, never layered decals.
  lines.push([stone+.136,0,seal],[stone+.318,0,site.core],[stone+.383,0,back])
  const sections=lines.map(([inset,h])=>course(wing,k,lod,inset)
    .map(({point:[x,z]}):V=>[x,y+h,z]))
  const size = sections[0].length
  for (let j=1;j<sections.length;j++) {
    const a=sections[j-1], b=sections[j]
    const diff=lines[j][1]-lines[j-1][1],offset=lines[j][0]-lines[j-1][0]
    for (let i=0;i<size;i++) {
      const k=(i+1)%size
      const x=a[k][0]-a[i][0],z=a[k][2]-a[i][2]
      const n:V=[-z*diff,offset*Math.hypot(x,z),x*diff]
      g.g.face([a[i],a[k],b[k],b[i]],lines[j][2],n)
    }
  }
  membrane(site,sections[sections.length-1],base,y)
}
