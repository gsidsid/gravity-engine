import type { Axes, V } from '../../vessel/geometry'
import { Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Elevation } from './reveals'

const scuff=metal.satin(0x797971)
const oxide=metal.grit(0x6a5447)
const grease=metal.carbon(0x2b3336)
const mitre=Math.SQRT2-1

/** A protected service trunk folded around the window return. Lay the
 * centreline in the elevation plane and intersect both side folds at
 * each 45° diversion. All stations share a profile, including the
 * inside elbow. No stacked boxes or open mitres at the change in run.
 *
 * l..r is the available flat face, never the whole wall. Avoid street
 * clearance and the adjacent wing by retaining the architectural datum.
 */
export function conduit(f: Elevation,l: number,r: number,lo: number,top: number,side: number) {
  const {site,n,point}=f
  const {g,p,hot,cold,near,style}=site
  const height=top-lo,w=r-l
  if(w<.807 || height<6.91 || (!near && height<10.1))return
  const half=Math.min(w*.112,cold?.191:hot?.144:.163)
  const reach=Math.min(half*1.03,.146)
  for (const x of [l,r]) {
    const [px,,pz]=point(x,lo,-reach-.137)
    if (Math.abs(px)>site.u-.041 || Math.abs(pz)>site.v-.041)return
  }
  // The two vertical falls exchange sides at the transfer or service
  // floor. The drainage box on a wet facade sits at the lower kick.
  const run=Math.min(w*(cold?.41:hot?.481:.467),height*.149,1.631)
  const mid=(r+l)*.5
  const lower=lo+Math.min(.718,height*.052),upper=top-Math.min(1.14,height*.082)
  const y=lo+(height-run)*(hot?.632:cold?.328:style.walk?.236:.44)
  const sign=side*(cold?-1:1)
  const x0=mid-run*.5*sign,x1=mid+run*.5*sign
  const t=g.g,cut=reach*.378
  const across: V=[n[2],0,-n[0]],against: V=[-n[2],0,n[0]]
  const rim=(x: number,h: number,turn: boolean)=>{
    const step=(u: number,d: number)=>point(x+u,h-(turn?mitre*sign*u:0),d)
    return [step(-half,.016),step(-half,-reach+cut),step(-half+cut,-reach),
      step(half-cut,-reach),step(half,-reach+cut),step(half,.016)]
  }
  const rings=[rim(x0,lower,false),rim(x0,y,true),rim(x1,y+run,true),rim(x1,upper,false)]
  t.face(rings[0],grease,[0,-1,0])
  t.face(rings[3],scuff,Y)
  for(let i=1;i<rings.length;i++) {
    const a=rings[i-1],b=rings[i]
    const cover=i===2?(cold?p.rib:hot?oxide:style.rail):cold?p.flank:hot?site.p.frame:site.core
    t.face([a[0],a[1],b[1],b[0]],grease,against)
    t.face([a[1],a[2],b[2],b[1]],site.back,n)
    t.face([a[2],a[3],b[3],b[2]],cover,n)
    t.face([a[3],a[4],b[4],b[3]],scuff,n)
    t.face([a[4],a[5],b[5],b[4]],p.frame,across)
  }
  if(!near && w<1.83)return
  // Replaceable inspection cover. Its recess and key are short enough
  // to miss the elbow and stay accessible from the adjacent service deck.
  const clearance=Math.min(y-lower,upper-y-run)
  if(clearance<1.37)return
  const axis: Axes=[n,across,Y]
  const h1=cold?y+run+.749:y-.736
  const lock=point(cold?x1:x0,h1,0)
  const plate=Math.min(w*.167,half*1.69)
  t.loft(hot?site.lining:style.pier,[
    [-.013,plate,.337,.066],
    [reach+.049,plate,.337,.066],
    [reach+.093,plate-.044,.293,.047],
  ],lock,axis)
  if(near) {
    const x=cold?x1:x0
    t.beam(grease,point(x-.641*plate,h1+.037,-reach-.096),
      point(x+.641*plate,h1+.037,-reach-.096),.136,.046)
    t.beam(scuff,point(x-.621*plate,h1-.149,-reach-.097),
      point(x+.621*plate,h1-.149,-reach-.097),.043,.043)
  }
}
