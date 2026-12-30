import { movement, copingJoint } from './pressureJoint'
import { relayWall } from './broadcast'
import type { Drawing } from '../../urban/estates/drawing'
import type { Coating, V } from '../../vessel/geometry'
import { Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { conduit } from './conduit'

/** Face station x increases along the street. Positive d goes into the
 * structure. All folds use that frame, including the diagonal returns. */
export type Elevation = {
  site: Drawing
  n: V
  point(x: number,y: number,d?: number): V
  wall(paint: Coating,l: number,r: number,bottom: number,top: number,d?: number): void
  quad(l: number,r: number,bottom: number,top: number,d?: number): V[]
}
type Station = [x: number, depth: number]
const down: V = [0,-1,0]

// Each strip in an open press-brake section is flat, even on a raking
// mullion. The hint includes the local return, so almost vertical flanks
// do not depend on the sign of a floating-point cross product.
function web(f: Elevation, a: Station, b: Station, bottom: number, top: number,
  material: Coating, shift = 0) {
  const {point,n,site}=f
  const [x,d]=a,[u,v]=b
  const across=u-x,into=v-d
  site.g.g.face([
    point(x,bottom,d), point(u,bottom,v),
    point(u+shift,top,v), point(x+shift,top,d),
  ],material,[n[0]*across+n[2]*into,0,n[2]*across-n[0]*into])
}

/** A hat-section stud. The hollow side beds on the glass or the wall.
 * A full-height mullion meets the sill and lintel, so its ends have no
 * coincident caps. Exposed, raking and suspended members have real ends. */
export function stud(f: Elevation,x: number,bottom: number,top: number,w: number,
  d: number,rear: number,paint: Coating,shift = 0,caps = false) {
  const {site,point}=f
  const {p,hot,cold,back,near}=site
  const l=x-w*.5,r=x+w*.5,h=rear-d
  const radius=Math.min(w*(hot?.168:cold?.187:.137),h*.36,.233)
  const a: Station=[l,rear], b: Station=[r,rear]
  const u: Station=[l,d+radius], v: Station=[r,d+radius]
  const left: Station=[l+radius,d], right: Station=[r-radius,d]
  web(f,a,u,bottom,top,back,shift)
  web(f,u,left,bottom,top,hot?p.frame:p.flank,shift)
  web(f,right,v,bottom,top,cold?p.shell:p.rib,shift)
  web(f,v,b,bottom,top,back,shift)
  // The rolled cap of a large load-bearing member carries a recessed
  // weather spline. Break the face itself so it still reads from above.
  if (w>1 && !caps && top-bottom>9 && (near || w>1.24)) {
    const centre=x+(hot?.127:cold?-.138:-.119)*w
    const dx=Math.min(.117,.079*w), notch=Math.min(.111,.23*h)
    const i: Station=[centre-dx,d], j: Station=[centre+dx,d]
    const k: Station=[centre,d+notch]
    web(f,left,i,bottom,top,paint,shift)
    web(f,i,k,bottom,top,site.soffit,shift)
    web(f,k,j,bottom,top,p.frame,shift)
    web(f,j,right,bottom,top,paint,shift)
  } else web(f,left,right,bottom,top,paint,shift)
  if (caps) {
    const rim=[a,u,left,right,v,b]
    site.g.g.face(rim.map(([x,d])=>point(x,bottom,d)),back,down)
    site.g.g.face(rim.map(([x,d])=>point(x+shift,top,d)),p.rib,Y)
  }
}

/** A full-height rainscreen chase in place of a solid rectangle. The
 * chamfered ledges close against the original deck and roof with no change
 * to the outside envelope. All surveyable window sheets remain separate. */
export function chase(f: Elevation,l: number,r: number,lo: number,top: number,paint: Coating,
  side: number,role: 'jamb'|'corner'|'shaft',service = false) {
  const {site,point,wall}=f
  const {hot,cold,p,near,style}=site
  if (relayWall(f,l,r,lo,top,paint,role)) return
  const w=r-l,h=top-lo,shaft=role==='shaft',corner=role==='corner'
  if (w<(corner?2.05:shaft?1.72:1.88) || h<(corner?6.1:5.1)) {
    movement(f,paint,l,r,lo,top,corner)
    if(service)conduit(f,l,r,lo,top,side)
    return
  }
  // Keep the outside third of the jamb solid for lift rails and knees.
  const centre=(l+r)*.5+(shaft||corner?0:side*.15*w)
  const half=Math.min((shaft?.279:corner?.298:.183)*w,shaft?5.41:corner?1.841:1.468)
  const depth=Math.min((cold?.37:hot?.454:.418)*half,shaft?.831:corner?.343:.384)
  const flare=depth
  const x=centre-half,z=centre+half,a=x+flare,b=z-flare
  movement(f,paint,l,x,lo,top,corner)
  movement(f,paint,z,r,lo,top,corner)
  if (service || (shaft && w>5.4)) {
    if (side<0)conduit(f,z,r,lo,top,-1)
    else conduit(f,l,x,lo,top,1)
  }
  web(f,[x,0],[a,depth],lo,top,hot?p.flank:site.back)
  web(f,[b,depth],[z,0],lo,top,cold?p.flank:p.frame)
  const lid=(y: number)=>[point(x,y),point(z,y),point(b,y,depth),point(a,y,depth)]
  site.g.g.face(lid(lo),site.deck,Y)
  site.g.g.face(lid(top),site.soffit,down)
  const broad=b-a>1.46
  const lining=shaft?site.core:corner?site.back:hot?site.soffit:p.frame
  if (broad && (shaft || h>15)) {
    site.g.sheet(tile.rib,hot?0x695047:cold?0x667780:0x556463,f.quad(a,b,lo,top,depth),f.n)
  } else wall(lining,a,b,lo,top,depth)
  if (shaft && broad) {
    const w=Math.min((b-a)*.401,1.275)
    stud(f,centre,lo,top,w,depth*.134,depth,cold?p.shell:style.rail)
  }
  if (h<8.6 || (!near && !shaft && !broad)) return
  // Replaceable horizontal cleats wrap the chase at splice floors. Their
  // heel runs into both angled sides, with a narrow soot-dark undercut.
  const count=Math.min(near?4:2,Math.max(1,Math.floor(h/(cold?14:11))))
  for(let k=0;k<count;k++) {
    const y=lo+h*(k+(cold?.632:hot?.371:.49))/count
    const height=Math.min(.681,h/count*.065)
    const d=depth*(cold?.293:.414)
    const u=flare*d/depth
    const band0=[point(x+u,y,d),point(z-u,y,d)]
    const band1=[point(x+u,y+height,d),point(z-u,y+height,d)]
    site.g.g.face([...band0,band1[1],band1[0]],k===0?style.rail:p.flank,f.n)
    site.g.g.face([...band0,point(b,y,depth),point(a,y,depth)],site.soffit,down)
    site.g.g.face([...band1,point(b,y+height,depth),point(a,y+height,depth)],p.rib,Y)
  }
}

export type Opening = {
  left: number
  right: number
  depth: number
  flare: number
}

/** Section through an actual spandrel. Lines of constant depth terminate
 * on the splayed jamb and the last two points sit on the glazing plane.
 * The hot section sheds sand from a deep brow. The cold section has a
 * sloped ice break. In rain the cap folds over a recessed drip edge. */
export function slabEdge(f: Elevation,o: Opening,y: number,width: number,
  paint: Coating,at: number) {
  const {site,point,n}=f
  const {hot,cold,p,soffit}=site
  const {left,right,depth,flare}=o
  const top=y+width*.5,bottom=y-width*.5
  const cut=Math.min(width*.197,(depth-at)*.201,.192)
  const back=at+cut
  const pair=(h: number,d: number)=>{
    const q=flare*(1-d/depth)
    return [point(left-q,h,d),point(right+q,h,d)]
  }
  const edge=(a: V[],b: V[],m: Coating,hint: V)=>
    site.g.g.face([a[0],a[1],b[1],b[0]],m,hint)
  const t=pair(top,hot?at:back), a=pair(top-(hot?0:cut),at)
  const b=pair(bottom+cut,hot?back:at),u=pair(bottom,hot?at+2.41*cut:back)
  edge(pair(top,depth),t,p.rib,Y)
  if(!hot)edge(t,a,cold?p.shell:p.flank,n)
  if (width>.62 && (site.near || width>.78)) {
    const e=pair(top-width*.394,hot?at+.491*cut:at)
    const j=pair(top-width*.501,hot?at+.87*cut:at+cut*.43)
    edge(a,e,paint,n)
    edge(e,j,site.core,n)
    edge(j,b,cold?site.style.lintel:paint,n)
  } else if (!copingJoint(f,o,y,width,at,cut,paint)) edge(a,b,paint,n)
  edge(b,u,hot?site.back:p.frame,n)
  edge(u,pair(bottom,depth),soffit,down)
}
