import { type V, type Coating, add, sub, mul, cross, dot, unit, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { type Yard, blade, ink, zinc, rib } from '../../urban/admiralty/works'
import type { Use } from '../../urban/admiralty/decks'

type Pin = (x:number,y:number,z?:number)=>V
type Frame = [left:number,right:number,sill:number,head:number,depth:number]
const facing = (a:V,b:V) => unit(cross(sub(b,a),Y))
const len = (a:V,b:V) => Math.hypot(b[0]-a[0],b[2]-a[2])

/** Recess with manufactured returns. Each course shares the exact corner
 * positions of the last. The back is open for the room sheet or shutter. */
function reveal(d:Yard,p:Pin,n:V,across:V,outer:Frame,inner:Frame,m:Coating) {
  const ring = ([l,r,b,t,z]:Frame)=>[p(l,t,z),p(r,t,z),p(r,b,z),p(l,b,z)]
  const a=ring(outer), b=ring(inner)
  const normals=[mul(Y,-1),mul(across,-1),Y,across]
  for(let i=0;i<4;i++) {
    const j=(i+1)%4
    d.t.face([a[i],a[j],b[j],b[i]],i===0?ink:i===2?d.lip:m,
      inner[4]===outer[4] ? n : normals[i])
  }
}

function louver(d:Yard,p:Pin,n:V,[l,r,b,t,z]:Frame) {
  const h=t-b, w=r-l
  // Cold intake blades overlap for snow rejection. A screened process
  // opening uses deeper, more widely spaced horizontal pressure vanes.
  d.t.face([p(l,b,z),p(r,b,z),p(r,t,z),p(l,t,z)],ink,n)
  const count=Math.max(2,Math.min(18,Math.floor(h/(d.ice?1.28:1.92))))
  const pitch=h/count
  const recess=Math.min(.77*pitch,-z*.89)
  for(let i=0;i<count;i++){
    const y=b+pitch*(i+.69), reach=Math.min(pitch*.47,recess)
    const a=p(l,y,z), c=p(r,y-reach,z+recess)
    d.t.face([a,p(r,y,z),c,p(l,y-reach,z+recess)],i%4?d.spine:d.lip,n)
    if(d.mid) {
      blade(d,rib,p(l,y-reach,z+recess-.086),c,n,.14,.181)
    }
  }
  if(!d.mid)return
  const posts=Math.max(1,Math.floor(w/5.1))
  for(let k=1;k<posts;k++) {
    const x=l+k*w/posts
    blade(d,d.p.frame,p(x,b,z-.05),p(x,t,z-.05),n,.274,-z+.091)
  }
}

function panelFrame(d:Yard,p:Pin,n:V,across:V,fields:Frame,depth:number,
                   use:Use,seed:number) {
  const [l,r,low,top] = fields, width=r-l, h=top-low
  const land=Math.min(h*.087,width*.084,depth*.83)
  const [a,b,y,t] = [l+land,r-land,low+land,top-land]
  const inner:Frame = [a,b,y,t,-depth]
  if(d.mid) {
    const fold:Frame = [a,b,y,t,-land]
    reveal(d,p,n,across,fields,fold,d.lip)
    reveal(d,p,n,across,fold,inner,rib)
  } else reveal(d,p,n,across,fields,inner,d.p.frame)

  if((use==='hangar' && seed%3===1) || use==='platform' && seed%4===0) {
    louver(d,p,n,inner)
    return
  }
  // Width is always horizontal. A sloped station instead has two unequal
  // spandrels below/above, so the engine receives exact rectangular rooms.
  const sheet = use==='platform'?tile.ribbon:use==='operations'?tile.offices:tile.glazing
  const tint=d.ice?0x657281:d.dry?0x6d6052:0x53696b
  d.g.sheet(sheet,tint,[p(a,t,-depth),p(b,t,-depth),p(b,y,-depth),p(a,y,-depth)],n)
  if(!d.mid) return
  const bays=Math.max(1,Math.round((b-a)/(sheet===tile.offices?1.7:sheet===tile.ribbon?1.35:2.4)))
  const rows=Math.max(1,Math.round((t-y)/(sheet===tile.offices?3.5:sheet===tile.ribbon?3.3:3.6)))
  const every=d.ice?2:d.dry?3:4
  const post=Math.min(depth*.72,.92)
  for(let i=every; i<bays; i+=every) {
    const x=a+(b-a)*i/bays
    blade(d,d.p.frame,p(x,y,-depth-.038),p(x,t,-depth-.038),n,.27,post)
    if (d.fine) blade(d,d.lip,p(x,y+.034,-depth+post-.059),p(x,t-.034,-depth+post-.059),n,.136,.115)
  }
  for(let j=1;j<rows;j++){
    const q=y+(t-y)*j/rows
    const refuge=use==='public'&&j===Math.ceil(rows*.42)
    if(!d.fine&&!refuge&&j%2)continue
    const stop=refuge?.49:d.dry?-.085:-.25
    const depthOut=Math.max(.128,depth+stop)
    blade(d,refuge?d.spine:d.p.frame,p(a,q,-depth-.02),p(b,q,-depth-.02),n,
      refuge?.66:.251,depthOut)
    if(refuge&&d.fine) {
      const end=Math.min(.57,depthOut*.29)
      const top=q+1.26, z=-depth+depthOut-.16
      d.t.beam(zinc,p(a,top,z),p(b,top,z),.091,.097)
      for(let i=0;i<=bays;i++){
        const x=a+.12+(b-a-.24)*i/bays
        d.t.beam(d.lip,p(x,q,z),p(x,top,z),.071,.077)
      }
      blade(d,d.feature,p(a+.063,q+.31,z-end*.18),p(a+Math.min(3.2,width*.4),q+.31,z-end*.18),n,.134,.282)
    }
  }
}
/** A punched gallery following the keel of one bridge. The heavy cut
 * around a horizontal room absorbs the rise between the two bearings.
 * Night lighting therefore belongs to rooms at every approach distance. */
export function arcade(d:Yard,a:V,b:V,c:V,e:V,n:V,seed:number,use:Use) {
  if(dot(facing(a,b),n)<0) {
    const A=a, E=e
    a=b; b=A; e=c; c=E
  }
  const width=len(a,b)
  if(width<1.5) {
    d.quad(d.service,a,b,c,e,n)
    return
  }
  const out=facing(a,b)
  const across=cross(Y,out)
  const anchor:V=[a[0],0,a[2]]
  const p:Pin=(x,y,z=0)=>add(add(anchor,mul(across,x)),[z*out[0],y,z*out[2]])
  const low=(s:number)=>a[1]+(b[1]-a[1])*s/width
  const high=(s:number)=>e[1]+(c[1]-e[1])*s/width
  const minH=Math.min(high(0)-low(0),high(width)-low(width))
  const climb=Math.max(Math.abs(b[1]-a[1]),Math.abs(c[1]-e[1]))
  const step=use==='hangar'?34:use==='operations'?21:27
  const modules=Math.max(1,Math.min(Math.max(1,Math.floor(width/6)),
    Math.ceil(Math.max(width/step,climb/Math.max(4,.39*minH)))))
  const span=width/modules
  for(let i=0;i<modules;i++) {
    const x0=i*span, x1=(i+1)*span
    const code=(seed+7*i+modules*5+173)
    const pier = Math.min(span*.173, use==='hangar' ? 2.89 : d.ice ? 2.47 : 1.97)
    const left=x0+pier, right=x1-pier
    const sill=Math.max(low(left),low(right))
    const cap=Math.min(high(left),high(right))
    const h=cap-sill, shelf=Math.min(3.41,h*.13), lintel=Math.min(h*.18,4.55)
    const stock=use==='operations'?d.spine:code%3===0?d.hull:d.service
    const fill=(l:number,r:number,m:Coating) =>
      d.t.face([p(l,low(l)),p(r,low(r)),p(r,high(r)),p(l,high(l))],m,out)
    if(h<4.61||right-left<2.89) {
      fill(x0,x1,stock)
      continue
    }
    fill(x0,left,stock)
    fill(right,x1,stock)
    d.t.face([p(left,low(left)),p(right,low(right)),p(right,sill+shelf),p(left,sill+shelf)],d.p.frame,out)
    d.t.face([p(left,cap-lintel),p(right,cap-lintel),p(right,high(right)),p(left,high(left))],d.spine,out)
    const depth=Math.min(d.ice?1.49:d.dry?1.32:1.16,(right-left)*.104,h*.143)
    panelFrame(d,p,out,across,[left,right,sill+shelf,cap-lintel,0],depth,use,code)
    if(!d.mid)continue
    // A single blade bridges the edge shared by two punched bays.
    const post=x0+(.31*pier), lo=low(post)+.31, hi=high(post)-.31
    const prominence=code%3 ? .713 : 1.48
    const abut = Math.min(pier*.69,1.33)
    if(hi>lo+2.) {
      blade(d,d.spine,p(post,lo,-.128),p(post,hi,-.128),out,abut,prominence)
      if(d.fine) {
        const e=prominence-.196
        blade(d,rib,p(post,lo+.42,e),p(post,hi-.47,e),out,abut*.584,.123)
        const run=hi-lo
        const inside=post+Math.min(abut*.176,.21)
        blade(d,code%3?d.lip:d.feature,p(inside,lo+run*.16,e+.085),
          p(inside,hi-run*.22,e+.085),out,abut*.12,.129)
      }
    }
    // Drip tray spans the full opening, held by the two side shoulders.
    const y=sill+shelf-.19
    blade(d,d.lip,p(left-.21,y,-.165),p(right+.21,y,-.165),out,.309, .746)
    if(code%5===0) {
      const end=Math.min(left+2.45,right)
      blade(d,rib,p(left,y-.15,.297),p(end,y-.15,.297),out,.278,.142)
      blade(d,d.dim,p(left+.24,y-.17,.414),p(end-.24,y-.17,.414),out,.096,.083)
    }
  }
}
