import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import type { Address } from '../../urban/stacks/frame'
import { workshop, seal, steel, bronze, sides } from './workshop.ts'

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

// Each pier is a constant-section casting on a separately replaceable
// shoe. Upper sockets meet the same level soffit over every entrance.
export function arcade(s:Address,x:number,end:boolean,soffit:number) {
  const { p, v, ice, copper, fine }=s
  const z=v-(copper ? 2.364 : ice ? 1.881 : 2.034)
  const { block, cast, ink, jacket }=workshop(s,(u,y,d)=>[x+u,y,z+d])
  const a=end ? 1.657 : ice ? .925 : copper ? .363 : .573
  const web=a*(end ? 1.631 : 1.542)
  const depth=ice ? 1.299 : copper ? 1.154 : 1.203
  const foot=ice ? .878 : .616
  const cap=soffit-(end ? .683 : ice ? .579 : .413)
  cast(p.frame,0,.118,2*a,1.531,0,foot,.127,fine ? .076 : 0)
  cast(end ? s.rock : s.cheek,0,.109,web,depth,foot-.108,cap+.109,.117)
  cast(end ? jacket : p.rib,0,.158,1.957*a,1.622,cap,soffit+.074,.169,.048)
  const face=depth/2+.109
  if(ice) {
    block(seal,0,face,web*.614,.164,foot-.124,cap+.066)
    block(ink,0,face+.074,web*.331,.169,foot+.093,cap-.178)
  } else if(copper) {
    block(p.frame,0,face,web*.516,.235,foot-.043,cap+.045)
    if(fine)for(const y of [1.168,2.287,3.406])
      block(p.trim,0,face+.109,web*.72,.187,y,y+.152)
  } else {
    const lead=end ? .731*Math.sign(x) : 0
    block(bronze,lead,face,.292,.276,foot-.059,cap+.042)
    if(fine)for(const y of [.976,2.224,3.635])
      block(steel,lead,face+.033,.388,.304,y,y+.079)
  }
  if(!fine)return
  const center=end ? -.533*Math.sign(x) : 0
  block(p.dark,center,face+.127,.284,.274,1.42,2.735)
  block(s.paper,center,face+.263,.112,.047,1.769,2.591)
  block(s.accent,0,.156,1.911*a,1.664,cap+.119,cap+.217)
  if(end)for(const sign of sides) {
    const q=a*.667*sign
    block(p.rib,q,.852,.292,.148,.149,.447)
    block(steel,q,.93,.139,.078,.222,.384)
  }
}
