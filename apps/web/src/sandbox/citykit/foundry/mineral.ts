// Polymer concrete, cast against board shutters. Batten seams change the
// actual plane. Conical tie sockets are milled into the skin and have an
// inset plug. No opaque circles laid over a face, no texture dependency.
import { add, cross, mul, sub, unit, type Axes, type Coating, type Shell, type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { coordinate, shade, tau } from './form.ts'

export const basalt = metal.grit(0x484846)
export const marl = metal.grit(0x86847c)
export const slag = metal.grit(0x5f605e)
const reveal = metal.grit(0x292925)
const ferrule = metal.turned(0x554d40)
type Casting = {
  /** Inset the left and right at the top. A negative value opens the head. */
  batter?: [left:number,right:number]
  /** Form-tie pattern. At most one hole per shutter cell. */
  ties?: [columns:number,rows:number]
  /** Vary board pattern independently of the material. */
  lot?:number
  /** Target spacing across a shutter, for multi-metre civil structures. */
  pitch?:number
}

function ripple(i:number,j:number,k:number){
  let h=Math.imul(i+0x4357,736031)^Math.imul(j,37273)^Math.imul(k,19387)
  h=Math.imul(h^(h>>>15),0x7feb352d)
  return ((h^(h>>>16))>>>0)/4294967295
}

/** Anchor is the centre of the exposed face. The extrusion goes back along
 * negative axes[0]. Finished edge bounds stay inside the casting envelope. */
export function cast(g:Shell,stock:Coating,center:V,frame:Axes,w:number,h:number,
  depth:number,fine:boolean,settings:Casting={}) {
  const {ties=[0,0],batter=[0,0],lot=37}=settings
  const [n,x,y]=frame
  const spacing=Math.min(w/Math.max(1,ties[0]),h/Math.max(1,ties[1]))
  const r=Math.min(.018,spacing*.069,depth*.17)
  const [u,v]=batter
  const taper=Math.min(.011,depth*.077,h*.029,w*.036)
  const loc=(s:number,t:number,d:number,cut=0):V=>{
    const width=w-t*(u+v)-2*cut
    return coordinate(center,frame,d,(s-.5)*width+t*(u-v)*.5,(t-.5)*(h-2*cut))
  }
  const corners:[[number,number],[number,number],[number,number],[number,number]]=[[0,0],[1,0],[1,1],[0,1]]
  const bezel=[[-depth,taper],[-depth+taper,0],[-taper,0],[0,taper]]
  const rings=bezel.map(([d,cut])=>corners.map(([s,t])=>loc(s,t,d,cut)))
  g.face(rings[0],shade(stock,.72),mul(n,-1))
  for(let j=1;j<rings.length;j++)for(let i=0;i<4;i++){
    const k=(i+1)%4
    const edge=sub(rings[j][k],rings[j][i]), rise=sub(rings[j][i],rings[j-1][i])
    const q=[rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i]]
    g.face(q,shade(stock,j===1?.76:j===2?.95:1.086),unit(cross(edge,rise)))
  }
  if(!fine){
    g.face(rings[3],stock,n)
    return
  }
  const mx=Math.max(1,ties[0]),my=Math.max(1,ties[1])
  const perCell=(span:number,cells:number)=>1+2*Math.max(2,Math.min(21,Math.ceil(span/cells/(settings.pitch??.036))))
  const sx=perCell(w,mx),sy=perCell(h,my)
  const nx=sx*mx,ny=sy*my
  const base=g.pos.length/3
  const wet=(i:number,j:number)=>.9+.21*ripple(i,j,lot)-.164*ripple(i,0,lot+97)**9
  function block(i:number,j:number){
    const s=i/nx,t=j/ny
    const edge=i===0||j===0||i===nx||j===ny
    const board=Math.floor(t*h/.143)
    const line=j&&Math.floor((j-1)/ny*h/.143)!==board
    const step=line?.0008:.00016
    const d=edge?0:-step*(.41+.59*ripple(i,j,lot))
    const value=(edge?1.11:1)*wet(i,j)*(line?.76:1)*(.956+.086*ripple(board,15,lot))
    const tx=mul(x,.118*(.5-ripple(i,j,lot+1)))
    const ty=mul(y,.127*(.5-ripple(i,j,lot+2)))
    return g.vertex(loc(s,t,d,taper),unit(add(n,add(tx,ty))),shade(stock,value,(ripple(i,j,lot+71)-.5)*9))
  }
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)block(i,j)
  const position=(index:number):V=>[g.pos[3*index],g.pos[3*index+1],g.pos[3*index+2]]
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const a=base+j*(nx+1)+i,b=a+1,c=b+nx+1,d=a+nx+1
    if(!ties[0]||!ties[1]||i%sx!==sx>>1||j%sy!==sy>>1){
      g.idx.push(a,c,b,a,d,c)
      continue
    }
    const middle=loc((i+.5)/nx,(j+.5)/ny,0,taper)
    const p=[a,b,c,d].map(position)
    const size=Math.min(r,.376*Math.min(Math.hypot(...sub(p[1],p[0])),Math.hypot(...sub(p[3],p[0]))))
    const collar=Array.from({length:16},(_,k)=>coordinate(middle,frame,-.0009,
      size*Math.cos(-.375*tau+k*tau/16),size*Math.sin(-.375*tau+k*tau/16)))
    for(let k=0;k<4;k++){
      const q=(k+1)%4
      for(let l=0;l<4;l++){
        const f=k*4+l
        g.face([p[l<2?k:q],collar[f],collar[(f+1)%16]],shade(stock,.889+.028*l),n)
      }
      g.face([p[k],p[q],collar[4*k+2]],stock,n)
    }
    g.turn(reveal,middle,[[-.0009,size],[-size*.53,size*.823],[-size*1.6,size*.51],[-size*1.6,0]],
      16,frame,-tau*.375,tau*.625)
    g.band(ferrule,middle,-size*1.64,-size*1.39,size*.406,0,.001,8,frame)
  }
}
