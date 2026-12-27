import { Y, type Coating } from '../../../vessel/geometry'
import { type House, bronze, zinc, seal } from '../../commons/district'
import type { Point } from '../../commons/plans'
import { terraces, type Berth } from './berths'
import { tenants } from './tenancy'
import { routes } from './access/survey'
import { floorUv, stone, mineral } from './flooring'

const cross = ([x,z]:Point, [p,q]:Point, [a,b]:Point) => (p-x)*(b-z)-(q-z)*(a-x)

// Every plate is a convex polygon. Intersections belong to a common edge
// and are calculated just once for the two new pieces. Remove duplicate
// corners (a joint through an existing vertex) before triangulating.
function clean(p: Point[]) {
  const points: Point[] = []
  for(let i=0;i<p.length;i++){
    const a=p[(i+p.length-1)%p.length],v=p[i]
    if(Math.abs(v[0]-a[0])+Math.abs(v[1]-a[1])>1e-6)points.push(v)
  }
  for(let i=points.length-1;i>=0&&points.length>=3;i--){
    const n=points.length
    if(Math.abs(cross(points[(i+n-1)%n],points[i],points[(i+1)%n]))<1e-6)
      points.splice(i,1)
  }
  return points.length<3 ? [] : points
}

function slice(p:Point[],a:Point,b:Point):[Point[],Point[]] {
  const keep:Point[]=[], rest:Point[]=[]
  let start=p[p.length-1], u=cross(a,b,start)
  for (const end of p) {
    const v=cross(a,b,end)
    if ((u<0)!==(v<0)){
      const t=u/(u-v)
      const point:Point=[start[0]+t*(end[0]-start[0]),start[1]+t*(end[1]-start[1])]
      keep.push(point)
      rest.push(point)
    }
    ;(v>=0?keep:rest).push(end)
    start=end
    u=v
  }
  return [clean(keep),clean(rest)]
}

function divide(pieces:Point[][], seam:Point[], fill?:(p:Point[])=>void) {
  const plain:Point[][]=[]
  for (let p of pieces) {
    if (seam.some((a,i)=>p.every(v=>cross(a,seam[(i+1)%seam.length],v)<=1e-6))) {
      plain.push(p)
      continue
    }
    for(let i=0;i<seam.length && p.length;i++){
      const [inside,outside]=slice(p,seam[i],seam[(i+1)%seam.length])
      if(outside.length)plain.push(outside)
      p=inside
    }
    if(p.length && fill)fill(p)
  }
  return plain
}

function point(t:Berth, x:number,z:number):Point {
  return [t.x+t.c*x+t.s*z,t.z-t.s*x+t.c*z]
}

function shape(t:Berth, extra:number) {
  const a=t.a+extra,r=t.r+extra
  return [point(t,-a,-r),point(t,a,-r),point(t,a,r),point(t,-a,r)]
}

function surface(b:House,p:Point[],m:Coating,kind=stone,along?:Point){
  const g=b.d.t
  const first=g.pos.length/3
  g.face(p.map(([x,z])=>[x,b.top,z]),m,Y)
  if (m[2]!==74) return
  // One continuous projection across offcuts, including the thin returns
  // on either side of a recessed doorway.
  const {uv}=g.content()
  const [a,c]=along??[1,0]
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i]
    uv[(first+i)*2]=-1-(a*x+c*z)/256
    uv[(first+i)*2+1]=floorUv(kind,a*z-c*x)
  }
}

// A row of zinc expansion covers around the work area, bronze edging to
// the sheltered public rooms. The two seals turn the same corners at all
// drawing distances. Each strip meets the next at its actual mitre.
function surround(b:House,t:Berth,code:number){
  const trade = code>=10 && code<20
  const shoe = trade || b.d.ice ? zinc : bronze
  let a=shape(t,0)
  function band(e:number,m:Coating) {
    const ring=shape(t,e)
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      surface(b,[a[k],a[j],ring[j],ring[k]],m)
    }
    a=ring
  }
  if(b.d.fine){
    band(.027,seal)
    band(.084,shoe)
    band(.126,b.d.iron)
    band(.155,b.d.p.rib)
  } else band(.155,trade?b.d.p.rib:b.d.iron)
  return a
}

const strip = (p:Point,q:Point,width:number,lead:number,run:number)=>{
  const x=q[0]-p[0], z=q[1]-p[1], w=Math.hypot(x,z)
  const dx=x/w,dz=z/w
  const at=(u:number,v:number):Point=>[p[0]+u*dx-v*dz,p[1]+u*dz+v*dx]
  return [at(-lead,-width),at(w+run,-width),at(w+run,width),at(-lead,width)]
}

// The original roof is a single irregular membrane. First reserve the fit
// of every occupied room. Then expose the cast stone paths between the
// actual doors and those rooms. Crossing paths consume the leftover slab,
// never another drawing laid at almost the same elevation.
export function grounds(b:House, edge:Point[], base:Coating) {
  const uses=tenants(b)
  const plots=uses?terraces(b):[]
  let slab=[edge]
  for(let i=0;i<plots.length;i++)slab=divide(slab,surround(b,plots[i],uses![i]))
  for(const {start,end,width,heading,room,code} of routes(b)) {
    const t=plots[room]
    const work=code>=10 && code<20
    const tint=b.d.ice ? 0x879997 : b.d.dry ? 0xc39870 : work ? 0x838374 : 0xada892
    const paint:Coating=[tint,.548,74]
    const tile=(p:Point[])=>surface(b,p,paint,mineral,heading)
    const w=width*.5
    const dx=end[0]-t.x, dz=end[1]-t.z
    // The reserved walk finishes just over 90 cm from the fitted area.
    // Return the wear course square to its nearest edge.
    const x=Math.max(-t.a,Math.min(t.a,dx*t.c-dz*t.s))
    const z=Math.max(-t.r,Math.min(t.r,dx*t.s+dz*t.c))
    const there=point(t,x,z)
    if(Math.hypot(...heading)>.5)slab=divide(slab,strip(start,end,w,.22,w),tile)
    if(Math.hypot(there[0]-end[0],there[1]-end[1])>.1)
      slab=divide(slab,strip(end,there,w,w,.19),tile)
  }
  for (const p of slab) surface(b,p,base)
}
