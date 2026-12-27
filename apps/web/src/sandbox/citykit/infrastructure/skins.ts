/** Edge-closed fabric and rolled sheet. The perimeter follows the curved
 * midsurface exactly. Even on a half-open sunshade the underside is real. */
import { type V, type Coating, add, sub, mul, unit, cross, dot } from '../../vessel/geometry.ts'
import { metal } from '../../port/metalwork.ts'
import type { Stock } from './stock.ts'
import { braid, tone, grime, ash } from './precision.ts'

export const sailcloth=metal.grit(0xb4a078)
export const felt=metal.cord(0x464449)
export const rawhide=metal.cord(0x81664a)
export const wetWood=metal.grit(0x6f5641)
export const frostGlass=metal.ceramic(0x9eaeb5)
export const basalt=metal.grit(0x454a48)
export const carbonWeave=metal.cord(0x293337)
export const linen=metal.grit(0xc7bea2)

type Warp=(u:number,v:number)=>V

/** Positive thickness lies behind `out`. A section may be highly cambered,
 * but its projection normal to that axis must not fold back on itself. */
export function membrane(a:Stock,warp:Warp,out:V,width:number,length:number,
  thickness:number,skin:Coating,lining:Coating=tone(skin,grime,.37),faceted=false) {
  const {g}=a
  const grid=Array.from({length:width+1},(_,i)=>
    Array.from({length:length+1},(_,j)=>warp(i/width,j/length)))
  const back=grid.map(row=>row.map(p=>sub(p,mul(out,thickness))))
  const at=(u:number,v:number)=>grid[Math.min(width,Math.max(0,u))][Math.min(length,Math.max(0,v))]
  const normal=grid.map((row,i)=>row.map((_,j)=>{
    const n=unit(cross(sub(at(i+1,j),at(i-1,j)),sub(at(i,j+1),at(i,j-1))))
    return dot(n,out)<0?mul(n,-1):n
  }))
  for(let i=0;i<width;i++)for(let j=0;j<length;j++) {
    const indices=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]
    for(const k of [1,2]) {
      const f=[indices[0],indices[k],indices[k+1]]
      const ns=faceted?undefined:f.map(([u,v])=>normal[u][v])
      g.face(f.map(([u,v])=>grid[u][v]),skin,out,ns)
      g.face(f.map(([u,v])=>back[u][v]),lining,mul(out,-1),ns?.map(n=>mul(n,-1)))
    }
  }
  const welt=tone(skin,ash,.129)
  function edge(i:number,j:number,ii:number,jj:number,du:number,dv:number) {
    g.face([grid[i][j],grid[ii][jj],back[ii][jj],back[i][j]],welt,sub(grid[i][j],grid[i+du][j+dv]))
  }
  for(let i=0;i<width;i++) {
    edge(i,0,i+1,0,0,1)
    edge(i,length,i+1,length,0,-1)
  }
  for(let j=0;j<length;j++) {
    edge(0,j,0,j+1,1,0)
    edge(width,j,width,j+1,-1,0)
  }
}

export function hem(a:Stock,path:(u:number)=>V,n:number,r:number,stock:Coating) {
  braid(a,Array.from({length:n+1},(_,i)=>path(i/n)),r,stock,a.fine?7:5)
}

export function sagPoint(a:V,b:V,fall:number,t:number):V {
  return add(add(mul(a,1-t),mul(b,t)),[0,-4*t*(1-t)*fall,0])
}
