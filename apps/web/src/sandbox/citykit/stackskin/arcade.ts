import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import type { Address } from '../../urban/stacks/frame'
import { workshop, sides } from './workshop.ts'
import { stackPier } from '../fitout/supportsStack.ts'

type Grid = { span: number; bays: number; width: number; shutter: (side: number, bay: number) => boolean }
const down: V = [0,-1,0], left: V = [-1,0,0]

function opening(x: number, right: number, lo: number, hi: number, z: number) {
  return [[x,hi,z],[right,hi,z],[right,lo,z],[x,lo,z]] as V[]
}

// The wall above a service bay is largely fire-rated infill. Public
// windows share the gate pitch and set back behind real masonry returns.
export function mezzanine(s: Address, grid: Grid, z: number, lo: number, hi: number) {
  const { g, p, ice, copper, lod, style }=s
  const { span, width, bays, shutter }=grid
  const mill=s.masses[0][0]==='mill'
  const h=hi-lo
  g.g.face(opening(-span,span,lo,hi,z),style.lintel,Z)
  for (const sign of sides) for (let k=0;k<bays;k++){
    const q=sign*(span+(k+.5)*width)
    const l=q-width/2, r=q+width/2
    const service=shutter(sign,k)
    const size=width*(service ? .398 : mill ? .468 : ice ? .528 : copper ? .563 : .654)
    const x=service ? q+sign*.091*width : q
    const a=x-size/2, b=x+size/2
    const top=hi-Math.min(.773,h*.115)
    const sill=lo+h*(service ? .479 : mill ? .382 : .237)
    const d=lod ? (ice ? .436 : copper ? .816 : .528) : 0
    g.g.face(opening(l,a,lo,hi,z),k%2 ? s.rock : style.pier,Z)
    g.g.face(opening(b,r,lo,hi,z),service ? p.frame : s.cheek,Z)
    g.g.face(opening(a,b,top,hi,z),p.frame,Z)
    g.g.face(opening(a,b,lo,sill,z),mill ? p.rib : style.lintel,Z)
    const glass=opening(a,b,sill,top,z-d)
    if (d) {
      const edge=opening(a,b,sill,top,z), normals=[down,left,Y,X]
      for(let i=0;i<4;i++){
        const j=(i+1)%4
        g.g.face([edge[i],edge[j],glass[j],glass[i]],i===2 ? p.flank : s.eaves,normals[i])
      }
    }
    const id=service ? tile.vent : mill ? tile.ribbon : tile.glazing
    g.sheet(id,service ? style.shadow : style.frame,glass,Z)
  }
}

// The distant shop row must not become a single lit plane from floor
// to coping. Keep both transfers, centred doors and actual freight bays.
export function arcadeFront(s:Address, grid:Grid, z:number, soffit:number, hood:number, curb:number) {
  const { g, base, u, p, style }=s
  const { span, bays, width, shutter }=grid
  const edge=u-.398
  g.g.face(opening(-edge,edge,curb,base,z),s.rock,Z)
  g.g.face(opening(-edge,edge,soffit,hood,z),s.ice ? p.rib : p.frame,Z)
  mezzanine(s,grid,z,hood,curb)
  const wall=span-1.622
  g.sheet(tile.door,style.shadow,opening(-2.17,2.17,0,3.417,z),Z)
  g.g.face(opening(-2.17,2.17,3.417,soffit,z),p.frame,Z)
  for(const side of sides) {
    const l=side<0 ? -span : wall
    g.g.face(opening(l,l+1.622,0,soffit,z),style.pier,Z)
    g.sheet(tile.glazing,style.shadow,opening(side<0 ? -wall : 2.17,side<0 ? -2.17 : wall,0,soffit,z),Z)
    for (let k=0;k<bays;k++) {
      const x=side*(span+width*(k+.5))
      const service=shutter(side,k)
      const w=width*.5
      const left=x-w, right=x+w
      const pier=s.ice ? 1.743 : s.copper ? .973 : 1.257
      const a=side<0 ? left+pier : left, b=side<0 ? right : right-pier
      g.g.face(opening(side<0?left:b,side<0?a:right,0,soffit,z),s.cheek,Z)
      g.sheet(service ? tile.shutter : tile.transit,service ? 0x98998f : style.frame,opening(a,b,0,soffit,z),Z)
    }
  }
}

// Surveyed centres and load planes shared with the street layout.
export function arcade(s:Address,x:number,end:boolean,soffit:number) {
  const z=s.v-(s.copper ? 2.364 : s.ice ? 1.881 : 2.034)
  stackPier(workshop(s,(u,y,d)=>[x+u,y,z+d]),x,end,soffit)
}
