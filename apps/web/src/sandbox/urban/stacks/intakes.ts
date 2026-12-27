import type { Workshop } from '../../citykit/stackskin/workshop'
import { seal, soot, sides } from '../../citykit/stackskin/workshop'
import { type V, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'

// Every drive has two solid, level end plates. Keep at least the outer
// fifth of the span intact for the paired optical mounts. A cut through
// the middle exposes the machinery without raising the flight datum.
export function headlight(r: Workshop, x: number, z: number, width: number,
  depth: number, sill: number, h: number, bay: number) {
  const { site, t, at, u, v, p, ice, copper, lod, fine, block, jacket, ink, alloy } = r
  const a=width/2, d=depth/2
  const cut=Math.min(.312,d*.211,a*.112)
  const P=(dx:number,dz:number,y=h) => at(x+dx,y,z+dz)
  const ring=(y:number)=>[
    P(-a+cut,-d,y),P(a-cut,-d,y),P(a,cut-d,y),P(a,d-cut,y),
    P(a-cut,d,y),P(cut-a,d,y),P(-a,d-cut,y),P(-a,cut-d,y),
  ]
  const upper=ring(h), low=ring(sill-.044)
  const end=ice ? p.frame : copper ? site.cheek : site.style.pier
  const air=ice ? site.chalk : copper ? soot : jacket
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const n:V = i===0 ? [-v[0],0,-v[2]] : i===4 ? v : i<4 ? u : [-u[0],0,-u[2]]
    t.face([low[i],low[j],upper[j],upper[i]],i%2 ? alloy : i===4 ? p.frame : end,n)
  }
  const q=a*(ice?.473:copper?.548:.514)
  const k=d*(ice?.561:copper?.717:.667)
  const cap=(l:number,w:number,b:number,f:number,y:number)=>[P(l,b,y),P(w,b,y),P(w,f,y),P(l,f,y)]
  t.face([upper[0],P(-q,-d),P(-q,d),upper[5],upper[6],upper[7]],bay%2 ? air : ink,Y)
  t.face([P(q,-d),upper[1],upper[2],upper[3],upper[4],P(q,d)],bay%2 ? ink : air,Y)
  t.face(cap(-q,q,-d,-k,h),air,Y)
  t.face(cap(-q,q,k,d,h),air,Y)
  if (!lod) {
    t.face(cap(-q,q,-k,k,h),seal,Y)
    return
  }

  const floor=h-Math.min(.528,depth*.144,(h-sill)*.359)
  const lip=cap(-q,q,-k,k,h), inner=cap(-q,q,-k,k,floor)
  const normals:V[]=[v,[-u[0],0,-u[2]],[-v[0],0,-v[2]],u]
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    t.face([lip[i],lip[j],inner[j],inner[i]],i%2 ? soot : alloy,normals[i])
  }
  t.face(inner,seal,Y)
  if(ice) {
    // Flush removable heater cassettes with a single exposed return slot.
    const n=Math.min(fine?6:3,Math.max(2,Math.ceil(q/1.72)))
    for(let i=0;i<n;i++){
      const w=q*2/n
      block(i===0 ? ink : p.rib,x-q+(i+.5)*w,z-k*.159,w*.867,k*1.442,floor-.023,h-.049)
    }
    if(fine)block(site.accent,x,z+k*.798,q*1.916,k*.159,floor-.036,h-.076)
  } else if(copper) {
    // Sand trap. Stubby cross-blades sit below the replaceable leading edge.
    const n=fine?Math.min(14,Math.ceil(q*1.684)):4
    for(let i=0;i<n;i++) {
      block(i===n-1 ? ink : p.rib,x+q*((i+.5)*2/n-1),z,q*.858/n,k*1.833,floor-.016,h-.083)
    }
  } else {
    // Two drain channels down the long sides of a removable strainer.
    for(const sign of sides)block(alloy,x,z+sign*k*.618,q*1.91,k*.272,floor-.02,h-.031)
    if (fine) for (const sign of sides)
      block(jacket,x+sign*q*.642,z,.114,k*1.784,floor-.06,h-.017)
  }
}

// Louver cartridges sit above the low transfer plenum, on a vertical
// face. Their casing returns into the wall behind, including at the ends.
export function leeward(r: Workshop, x: number, z: number, w: number, sill: number, h: number) {
  const { ice, copper, site, fine, panel, block, alloy, ink } = r
  const height=h-sill
  const l=w*.727
  const y=sill+height*.183, top=h-height*.226
  panel(tile.vent,ice?0x838b8f:copper?0x8a7462:0x687977,x,z+.059,l,y,top,.078)
  block(ink,x,z+.072,l+.271,.228,top-.039,top+.107)
  if (!fine) return
  const n=Math.min(7,Math.max(2,Math.ceil(l/(copper?2.65:3.79))))
  for(let j=1;j<n;j++)block(alloy,x+l*(j/n-.5),z+.078,.115,.214,y-.061,top+.018)
  if(ice)block(site.paper,x-.261*l,z+.193,l*.342,.067,top+.008,top+.072)
}
