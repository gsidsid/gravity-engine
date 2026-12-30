import type { Elevation, Opening } from './reveals'
import type { Coating, V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'

const mastic = metal.elastic(0x292824)
const weatherStrip = metal.satin(0x848078)
const cladding = metal.enamel(0x877257)
const returnLip = metal.turned(0x9a9082)

type End = [x: number, depth: number]
type Level = [y: number, depth: number]

// Replace a strip of the actual wall by an open movement joint. The two
// outermost arrises stay put. No battens floating in front of a second skin.
export function movement(f: Elevation, paint: Coating, l: number, r: number,
  lo: number, top: number, corner: boolean) {
  const {site, wall, point, n} = f
  const {hot, cold, near, lease} = site
  const w = r - l, h = top - lo
  if (!site.lod || lease.use === 0 || h < 10.5 || w < (near ? 1.52 : 2.69) ||
      (!corner && (n[2] < .99 || (!near && w < 3.86))))
    return wall(paint, l, r, lo, top)
  // Corners of a tall range are assembled from paired factory casts.
  // Preserve a continuous toe on both edges for chase bends and weather seals.
  const count = Math.min(near ? 4 : 2, Math.max(2,Math.round(h / 7.62)))
  const t = site.g.g
  const step = cold ? .084 : hot ? .103 : .072
  let foot = lo
  for (let k=1;k<count;k++) {
    const y = lo + h * k / count
    const a = y - step, b = y + step, pad = .113
    wall(paint, l, r, foot, a)
    const front = f.quad(l, r, a, b)
    const back = f.quad(l + pad, r - pad, a + .041, b - .036, step)
    for (let j=0;j<4;j++) {
      const i=(j+1)%4
      t.face([front[j],front[i],back[i],back[j]],j===2 ? (cold ? site.p.rib : weatherStrip) : site.soffit,n)
    }
    t.face(back,mastic,n)
    foot=b
  }
  wall(paint,l,r,foot,top)
}

// A coping has a continuous upper flashing, a replaceable front skirt and
// a folded lower return. Joints stop behind the lip. Even the back of a
// splice lives inside the curtain recess, including at the splayed ends.
export function copingJoint(f: Elevation, o: Opening, y: number, width: number,
  at: number, cut: number, paint: Coating) {
  const {site,point,n} = f
  const {near,hot,cold} = site
  const {left,right,flare,depth} = o
  const span = right-left
  if (site.lease.use===0 || width < .29 || width > .55 || depth-at < .46 || span < 11.5 ||
      (!near && span < 16.3) || n[2] < .99) return false
  const top = y + width*.5 - (hot ? 0 : cut)
  const bottom = y - width*.5 + cut
  const t = site.g.g
  const p = (x:number, [level,d]:Level) => point(x,level,d)
  const edge = (v:Level, side:number) =>
    p((side<0?left:right)+side*flare*(1-v[1]/depth),v)
  const strip = (a:Level,b:Level,m:Coating) =>
    t.face([edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)],m,n)
  const h = top-bottom
  const z = cold ? .062 : hot ? .112 : .094
  const a:Level = [top,at]
  const b:Level = [bottom,at+(hot ? cut : 0)]
  const lip:Level = [top-h*(cold?.27:.196),at]
  const fold:Level = [lip[0]-h*.081,at+z]
  const toe:Level = [bottom+h*.209,at+z]
  strip(a,lip,cold?site.p.rib:hot?cladding:weatherStrip)
  strip(lip,fold,site.soffit)
  // Each field ends at the pressure bar, well short of the occupied pane.
  const panels = near ? Math.min(6,Math.round(span/(cold?6.09:hot?7.1:8.54))) : 1
  const across:V=[n[2],0,-n[0]]
  const reverse:V=[-n[2],0,n[0]]
  let upper=edge(fold,-1),lower=edge(toe,-1)
  const field = (end:V,foot:V) => {
    t.face([upper,end,foot,lower],paint,n)
  }
  for(let j=1;j<panels;j++) {
    const x = left+span*j/panels
    const l=x-.052,r=x+.052
    const q=p(l,fold),v=p(l,toe),u=p(r,fold),w=p(r,toe)
    field(q,v)
    const rear=fold[1]+.051
    const ba=point(l,fold[0],rear),bb=point(r,fold[0],rear)
    const bc=point(r,toe[0],rear),bd=point(l,toe[0],rear)
    t.face([q,v,bd,ba],weatherStrip,across)
    t.face([u,bb,bc,w],site.back,reverse)
    t.face([q,ba,bb,u],site.soffit,[0,-1,0])
    t.face([v,w,bc,bd],weatherStrip,[0,1,0])
    t.face([ba,bb,bc,bd],mastic,n)
    upper=u; lower=w
  }
  field(edge(fold,1),edge(toe,1))
  if (cold) {
    // Closed compressible return below the heater channel.
    const hem:Level=[bottom+h*.089,at]
    strip(toe,hem,site.core)
    strip(hem,b,site.p.shell)
  } else if (hot) {
    strip(toe,b,returnLip)
  } else {
    // The gutter drains outboard of the seal.
    const hem:Level=[bottom+h*.166,at-.014]
    strip(toe,hem,weatherStrip)
    strip(hem,b,site.p.frame)
  }
  return true
}

// The exposed jamb is a jacket around the two side chords of the service
// riser. A folded inner nib shelters the cassettes, a butt strap joins the
// two lengths at the transfer floor. All dimensions follow the same opening.
export function pressureBar(f:Elevation,x:number,low:number,high:number,width:number,
  depth:number,floors:number,hand:number) {
  const {site,point,n,wall} = f
  const {g,lining,p,cold,hot,near} = site
  const t=g.g
  const front=depth*.078, left=x-width*.5,right=x+width*.5
  const roll=Math.min(width*.123,cold?.092:hot?.044:.063)
  const a=left+roll,b=right-roll
  const web=(u:End,v:End,coating:Coating)=>{
    const [l,z]=u,[r,d]=v,dx=r-l,dz=d-z
    t.face([point(l,low,z),point(r,low,d),point(r,high,d),point(l,high,z)],
      coating,[dx*n[0]+dz*n[2],0,dx*n[2]-dz*n[0]])
  }
  web([left,depth],[left,front+roll],site.back)
  web([left,front+roll],[a,front],hand>0?weatherStrip:p.frame)
  web([b,front],[right,front+roll],hand<0?weatherStrip:p.frame)
  web([right,front+roll],[right,depth],site.soffit)
  const midpoint=low+Math.ceil(floors*.5)*(high-low)/floors
  const coating=cold?p.shell:lining
  const foot=midpoint-(hot?.461:.362),head=midpoint+(cold?.541:.394)
  wall(coating,a,b,low,foot,front)
  wall(coating,a,b,head,high,front)
  const jacket=(y:number,z:number)=>[point(a,y,z),point(b,y,z)]
  const fold=(y:number,d:number,v:number,z:number,m:Coating)=>{
    const [j,k]=jacket(y,d),[u,q]=jacket(v,z)
    t.face([j,k,q,u],m,n)
  }
  // The collar is a pressed inset. Close its sides against the shoulder.
  const q=front+.047
  fold(foot,front,foot+.063,q,site.back)
  fold(foot+.063,q,head-.063,q,cold?p.rib:hot?cladding:p.frame)
  fold(head-.063,q,head,front,weatherStrip)
  for(const [u,sign] of [[a,1],[b,-1]]) {
    t.face([point(u,foot,front),point(u,head,front),point(u,head-.063,q),point(u,foot+.063,q)],
      mastic,[sign*n[2],0,-sign*n[0]])
  }
  if(!near)return
  const boltX=x+hand*width*.13
  const along:V=[n[2],0,-n[0]]
  for (const h of [foot+.138,head-.138]) {
    t.box(p.frame,point(boltX,h,q-.023),[.127,.114,.061],0,[along,[0,1,0],n])
    t.box(returnLip,point(boltX,h,q-.065),[.071,.072,.029],0,[along,[0,1,0],n])
  }
}
