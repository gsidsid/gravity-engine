import { type Bay, hatch, rib } from './bays'
import { down, ink, up, zinc } from '../../urban/admiralty/works'

/** Blind backs are seam-welded transfer plates, never occupied windows.
 * A recessed belt carries the shear connection between adjacent plates. */
export function plating(f: Bay) {
  const {d,outer,h,w,coat,key,station,n}=f
  if (!d.mid || w<6.5 || h<25) {
    outer(coat)
    return
  }
  const y=h*(key%2?.318:.664)
  const k=Math.min(h*.019,w*.038,.97)
  outer(coat,0,y-k)
  outer(key%3===0?d.spine:coat,y+k,h)
  d.quad(d.lip,station(0,y-k),station(1,y-k),station(1,y,k),station(0,y,k),n)
  d.quad(ink,station(0,y,k),station(1,y,k),station(1,y+k),station(0,y+k),n)
  for(const u of [0,1])d.t.face([station(u,y-k),station(u,y,k),station(u,y+k)],
    d.p.frame,u===0?f.tangent:f.opposite)
}

/** An entire service chase lies behind the bearing line. The exposed
 * metal flanks run through all architectural tapers. At the plant and
 * lift floors a 45° run shifts around the inspection cover. */
export function riser(source: Bay,continuous?: { start: boolean; end: boolean }) {
  const {d,edge,n,h,key,use,w,coat}=source
  const {mid,fine,dry,ice,t}=d
  const broad=use==='core'||use==='shaft'
  const depth=ice?.084:dry?.123:.109
  const rear=continuous?w*depth:Math.min(w*depth,h*.153,broad?5.932:4.117)
  // A continuous slot meets its neighbour exactly at both y datums.
  // Scale depth with the local width, including at the elbow. It needs
  // a cap at each end of the entire run, none inside it.
  const scale=(y: number)=>continuous?(edge(1,y)-edge(0,y))/w:1
  const at=(x: number,y: number,z=0)=>source.at(x,y,z*scale(y))
  const station=(u: number,y: number,z=0)=>at(edge(u,y),y,z)
  const f=continuous?{...source,at,station}:source
  const centre=use==='duct'?.5:key%3===0?.432:key%3===1?.589:.492
  const half=use==='duct'?.242:ice?.215:dry?.184:.193
  const x=centre-half,y=centre+half
  const drift=rear/w
  const a=x-drift,b=y+drift
  const sweep=(l: number,r: number,p: number,q: number,m: typeof coat,lo=0,hi=h)=>
    d.quad(m,station(l,lo,p),station(r,lo,q),station(r,hi,q),station(l,hi,p),l===r?(p>q?f.opposite:f.tangent):n)
  sweep(0,a,0,0,coat)
  sweep(a,x,0,rear,key%2?d.lip:d.service)
  sweep(x,y,rear,rear,d.p.dark)
  sweep(y,b,rear,0,d.p.frame)
  sweep(b,1,0,0,key%4===1?d.spine:coat)
  const lid=(u: number)=>[station(a,u),station(b,u),station(y,u,rear),station(x,u,rear)]
  if (!continuous||continuous.start)t.face(lid(0),d.lip,up)
  if (!continuous||continuous.end)t.face(lid(h),ink,down)
  if(!mid)return

  // Straight stock when the station moves laterally by more than its
  // width. The cover lands stay inside even the narrower bearing.
  const l=Math.max(edge(x,0),edge(x,h)),r=Math.min(edge(y,0),edge(y,h))
  const free=r-l
  if(free<5.1 || h<26) {
    if (w<6.5)return
    const s=Math.min(half*.425,1.33/w)
    const z=rear*.46,lo=.584,hi=h-.572
    sweep(centre-s,centre+s,z,z,use==='duct'?zinc:d.lip,lo,hi)
    sweep(centre-s,centre-s,rear,z,d.spine,lo,hi)
    sweep(centre+s,centre+s,z,rear,d.p.frame,lo,hi)
    t.face([station(centre-s,lo,z),station(centre+s,lo,z),
      station(centre+s,lo,rear),station(centre-s,lo,rear)],d.p.dark,down)
    t.face([station(centre-s,hi,z),station(centre+s,hi,z),
      station(centre+s,hi,rear),station(centre-s,hi,rear)],d.lip,up)
    return
  }

  const width=Math.min(free*(continuous?.228:.181),continuous?(ice?4.3:3.711):ice?2.76:1.984)
  const jog=Math.min(free*.404,h*.167,12.6)
  const x0=(l+r-jog)*.5,x1=x0+jog
  const bend=h*(key%2?.294:.612)
  const u=key%3===1?x1:x0,v=u===x0?x1:x0
  const start=Math.min(1.312,.047*h)
  const seat=rear*.642
  rib(f,[[u,start],[u,bend],[v,bend+jog],[v,h-start]],rear,seat,width,
    use==='duct'?zinc:dry?d.lip:ice?d.alum:d.service)
  if(!fine)return
  const access=bend>h*.461?bend*.623:bend+jog+(h-bend-jog)*.468
  const panel=bend>h*.461?v:u
  const height=Math.min(9.68,h*.091)
  hatch(f,panel,access,Math.min(5.71,free*.324),height,rear,
    Math.min(rear*.447,1.549),dry?d.service:d.spine)
  const clips=Math.max(2,Math.min(7,Math.round(h/24)))
  for(let k=0;k<clips;k++) {
    const y=h*(k+.48)/clips
    if (y>bend-width&&y<bend+jog+width)continue
    const x=y<bend?u:v
    const a=f.at(x-width*.862,y,rear-seat*.926)
    const b=f.at(x+width*.862,y,rear-seat*.926)
    t.beam(k===0?d.service:d.spine,a,b,.463,Math.min(1.026,rear*.424))
  }
}
