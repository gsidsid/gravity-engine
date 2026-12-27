import {occupiedBand} from './stack'
import { tile } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'
import { up, down, ink, zinc } from '../../urban/admiralty/works'
import { type Bay, rib } from './bays'
import { armour as shield } from './armour'

/** Each observation level is an open, deeply set loggia between the
 * regular office floors. The inner window actually stops at the sill.
 * The foreground shadow, exposed deck and soffit are independent faces. */
function loggia(f: Bay,l: number,r: number,y: number,top: number,z: number) {
  const {d,at,wall,tangent,opposite}=f
  const {t,ice,dry,mid,fine}=d
  const h=top-y,w=r-l
  const well=Math.min(w*.121,h*.395,dry?7.412:ice?4.87:6.12)
  const back=z+well,reveal=Math.min(.121*w,.477*well)
  const lower=y+h*(ice?.239:.193)
  const upper=top-h*(dry?.234:.164)
  const front=z*.586
  const foot=lower-Math.min(.616,h*.046,.26*z)
  const apron=upper+Math.min(.732,h*.058,.28*z)
  const ledge=(bottom: number,head: number,near: number,far: number,lip: number,m: Coating,hint: V)=>
    d.quad(m,at(l,bottom,near),at(r,bottom,near),at(r-lip,head,far),at(l+lip,head,far),hint)
  // The diagonal kick overhangs the observer by the thickness of the
  // folded slab. A second shoulder keeps the station lights in shade.
  ledge(y,y+.117*h,z,front,0,d.p.frame,down)
  wall(d.spine,l,r,y+.117*h,foot,front)
  ledge(foot,lower,front,front+lower-foot,0,d.lip,up)
  ledge(lower,lower,front+lower-foot,back,reveal,d.alum,up)
  ledge(upper,upper,front+apron-upper,back,reveal,ink,down)
  ledge(apron,upper,front,front+apron-upper,0,d.p.frame,down)
  wall(d.service,l,r,apron,top-.071*h,front)
  ledge(top-.071*h,top,front,z,0,d.lip,up)
  for(const side of [-1,1]) {
    const x=side<0?l:r,q=x-side*reveal
    const hint=side<0?tangent:opposite,outer=side<0?opposite:tangent
    // A vertical cheek seats both folded edges. The visible jamb spans
    // between those edges and the inner working floor.
    const u=front+lower-foot,v=front+apron-upper
    d.quad(d.p.frame,at(x,lower,u),at(q,lower,back),at(q,upper,back),at(x,upper,v),hint)
    // The jamb folds out past the glazing before turning back. Its
    // outer return faces the adjacent wall, away from the gallery.
    d.quad(ink,at(x,lower,u),at(x,lower,z),at(x,upper,z),at(x,upper,v),outer)
    t.face([at(x,y,z),at(x,y+.117*h,front),at(x,foot,front),at(x,lower,u),
      at(x,lower,z)],d.p.dark,outer)
    t.face([at(x,top,z),at(x,top-.071*h,front),at(x,apron,front),at(x,upper,v),
      at(x,upper,z)],d.p.dark,outer)
  }
  f.sheet(tile.ribbon,ice?0x8597a1:dry?0x84796b:0x778f8b,l+reveal,r-reveal,lower,upper,back)
  if(!mid)return

  // Wind screens at cold ports. The open apron in the mineral yards has
  // a deep guard and offset canopy, the alpine gate a glazed rail.
  const a=l+reveal+.106,b=r-reveal-.112
  const guard=front+Math.min(well*.61,1.77)
  const base=lower+.037,height=lower+Math.min(1.59,.28*(upper-lower))
  const screen=ice?d.sheen:dry?d.p.frame:d.glass
  wall(screen,a,b,base,height,guard)
  wall(d.lip,a,b,height,height+.246,guard)
  t.face([at(a,height+.246,guard),at(b,height+.246,guard),
    at(b,height+.246,guard+.323),at(a,height+.246,guard+.323)],zinc,up)
  // A real folded guard with a drainage gap at the foot. A side view
  // past the cheek sees the reverse of the barrier and both end caps.
  const rear=guard+.323
  t.face(f.pane(a,b,base,height+.246,rear),screen,[-f.n[0],0,-f.n[2]])
  d.quad(ink,at(a,base,guard),at(b,base,guard),at(b,base,rear),at(a,base,rear),down)
  for(const x of [a,b])d.quad(d.p.frame,at(x,base,guard),at(x,base,rear),
    at(x,height+.246,rear),at(x,height+.246,guard),x===a?opposite:tangent)
  const count=Math.min(fine?10:6,Math.max(2,Math.round((b-a)/(fine?9.4:16.3))))
  for(let j=0;j<=count;j++) {
    const x=a+(b-a)*j/count
    t.beam(ink,at(x,lower-.071,guard+.071),at(x,height+.247,guard+.071),.213,.291)
    if(j===0||j===count||!fine)continue
    const span=Math.min(.89,(b-a)/count*.123)
    rib(f,[[x,lower+.011],[x,upper-.011]],back,well*.518,span,d.spine)
  }
  // Occupied exceptions have an actual ceiling fixture under the lip.
  // Keep the rest of the facade non-emissive.
  if (fine && f.side===4 && f.use==='core' && b-a>18) {
    const x=a+(b-a)*.31
    const z=front+well*.82
    t.beam(d.p.frame,at(x-2.4,upper-.059,z),at(x+2.4,upper-.059,z),.241,.686)
    t.beam(d.dim,at(x-1.73,upper-.191,z),at(x+1.73,upper-.191,z),.079,.38)
  }
}

/** One clipped structural opening in an upright bearing. Mitred cheek
 * plates connect eight real edge stations to four rectangular window
 * lands. Trapezoids stay on the concrete, never in the survey atlas. */
export function gallery(f: Bay,clearance: number) {
  const {d,n,h,left,right,at,station,key,coat,use}=f
  const {t,dry,ice,mid}=d
  const width=right-left,armour=use==='armour'
  const deep=dry?.089:ice?.063:.081
  const z=Math.min(width*deep,h*.084,dry?6.44:ice?4.74:6.11)
  const seam=Math.min(.163*width,.089*h,armour?4.12:9.74)
  const l=left+seam*1.174
  const r=right-seam*1.174
  const y=Math.min(h*.14,armour?10.72:6.28),top=h-Math.min(h*.138,dry?8.33:6.992)
  const k=Math.min(z,(r-l)*.143,(top-y)*.137)
  const a=l+k,b=r-k,lo=y+k,hi=top-k
  const out=[station(0,0),station(1,0),station(1,h),station(0,h)]
  const rim=[at(a,y),at(b,y),at(r,lo),at(r,hi),at(b,top),at(a,top),at(l,hi),at(l,lo)]
  const glass=[at(a,lo,z),at(b,lo,z),at(b,hi,z),at(a,hi,z)]
  const type=armour?tile.ribbon:use==='shaft'?tile.offices:tile.glazing
  const colour=dry?0x5e6261:ice?0x647884:0x59716f
  if (!mid) {
    // Arrival range preserves the actual opening, setback and silhouette.
    // One folded return connects each edge. Keep a full-depth observation
    // deck on the apron face without stamping rows of emissive strips.
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      d.quad(i===0?d.lip:i===2?d.p.dark:i===1?coat:d.spine,out[i],out[j],glass[j],glass[i],n)
    }
    if (f.side!==4 || hi-lo<21 || b-a<12 || armour) {
      occupiedBand(f,type,colour,a,b,lo,hi,z)
      return
    }
  } else for(let i=0;i<4;i++) {
    const j=(i+1)%4,q=i*2
    const front=i===0?d.spine:i===2?d.lip:i===1?coat:d.alum
    const side=i===0?d.lip:i===2?d.p.dark:i===1?d.service:d.p.frame
    if(i===2||f.side===4||i===1&&key%2===1||i===3&&key%2===0)
      shield(f,out[i],out[j],rim[q+1],rim[q],i,front,clearance)
    else d.quad(front,out[i],out[j],rim[q+1],rim[q],n)
    t.face([out[j],rim[q+1],rim[2*j]],front,n)
    d.quad(side,rim[q],rim[q+1],glass[j],glass[i],n)
    t.face([rim[q+1],rim[2*j],glass[j]],d.p.frame,n)
  }
  const w=b-a,span=hi-lo
  const regular=(y: number,head: number)=>occupiedBand(f,type,colour,a,b,y,head,z)
  if (span<21 || w<12 || (armour && key%2===0)) {
    regular(lo,hi)
    return
  }
  const height=Math.min(ice?13.6:dry?14.34:11.87,span*.37)
  const floor=lo+(span-height)*(use==='core'?.6:.4)
  regular(lo,floor)
  loggia(f,a,b,floor,floor+height,z)
  regular(floor+height,hi)
}
