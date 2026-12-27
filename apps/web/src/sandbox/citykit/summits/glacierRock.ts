import { metal } from '../../port/metalwork'
import { type Coating, type V, cross, sub, dot, unit, add, Z } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { slab, lanes, box, type Lane, type GlacierBox } from './glacierPlan'
import { basalt, trench } from './section'

// The quarry is a series of surveyed vertical sections through the same
// rock body. Only the exposed stone has bedding and faults. Three saw cuts
// leave continuous side walls, rear faces and an actual horizontal soffit.
type Section = [x:number, spring:number, nose:number, high:number, fore:number, aft:number]
const [west,centre,east]=lanes
const cut=(lane:Lane,x:number,h:number,a:number,b:number):Section=>[x,lane.roof,lane.rock,h,a,b]
const sections:Section[]=[
  [-1940,22,-1156,176,-1357,-1518],
  cut(west,west.left,271,-1382,-1543),
  cut(west,-1744,362,-1331,-1508),
  cut(west,-1639,345,-1345,-1472),
  cut(west,-1556,432,-1327,-1522),
  cut(west,west.right,487,-1317,-1540),
  [-1334,214,-983,448,-1237,-1512],
  cut(centre,centre.left,528,-1291,-1532),
  cut(centre,-1157,605,-1341,-1508),
  cut(centre,-1071,620,-1372,-1471),
  cut(centre,-971,554,-1277,-1522),
  cut(centre,centre.right,481,-1292,-1526),
  [-812,163,-1008,392,-1344,-1488],
  cut(east,east.left,423,-1385,-1586),
  cut(east,-652,345,-1347,-1493),
  cut(east,-561,388,-1403,-1519),
  cut(east,-476,305,-1453,-1559),
  cut(east,east.right,257,-1419,-1592),
  [-252,-15,-1218,87,-1409,-1564],
]

// Vertical fraction above the excavation, recession of the seaward and
// inland faces, then the exposed lithology on the next course. Small lips
// receive snow. Brecciated bands terminate at the two main faults.
const beds=[
  [0,0,0,2],[.083,.017,.085,1],[.139,.023,.129,0],
  [.157,.094,.141,2],[.251,.163,.151,0],[.27,.177,.232,1],
  [.298,.144,.262,0],[.346,.157,.278,1],[.39,.284,.347,3],
  [.403,.327,.392,1],[.467,.345,.453,2],[.545,.353,.499,0],
  [.591,.389,.561,1],[.604,.387,.554,1],[.633,.49,.652,3],
  [.68,.561,.727,2],[.714,.554,.748,1],[.81,.588,.764,2],
  [.843,.65,.831,3],[.913,.716,.882,4],[.948,.839,.931,3],
  [.968,.859,.939,4],[1,1,1,4],
]
const foot=[
  [0,0,2],[.132,7,1],[.253,15,0],[.277,6,1],
  [.46,2,2],[.61,14,0],[.66,19,1],[.89,4,2],
]
const strata:Coating[][]=[
  [0x303b42,0x35404a,0x364145,0x2a3842],
  [0x4e5c62,0x46575c,0x4d575d,0x47545a],
  [0x626d70,0x5d6971,0x687272,0x5f686c],
  [0x778f9b,0x83979d,0x8ca5aa,0x90a5ab],
  [0xc3cfd4,0xd3d9d7,0xc9d4d3,0xc6d0d2],
].map(row=>row.map(metal.grit))

type Slice = { x:number, front:V[], back:V[] }
type Strip = { row:Slice[], lane?:Lane }
let cache:Strip[]|undefined

// Correlated, metre-space displacements let a seam continue across
// panels. A section always rises monotonically, including the shoulders.
function slice(a:Section,b:Section,t:number,lane?:Lane):Slice {
  const at=(j:number)=>a[j]+(b[j]-a[j])*t
  const x=at(0),spring=at(1),z=at(2)
  const cut=Math.sin(x*.0681)+.6*Math.cos(x*.1247)
  const high=at(3)+5.71*cut
  const tilt=.194*Math.sin(x*.0177)+.112*Math.cos(x*.0421)
  const front:V[]=[],back:V[]=[]
  const heel=-1748+7*Math.sin(x*.022)+4.71*cut
  for(const [p,d] of foot) {
    const v=p+tilt*p*(1-p),y=slab+(spring-slab)*v
    const s=lane||t===0||t===1?0:Math.sin(t*Math.PI)*(d+7.28*cut)
    front.push([x,y,z+s])
    back.push([x,y,heel+7.67*Math.sin(.0321*x+5.2*p)-d*.24])
  }
  for(const [p,f,r] of beds) {
    const v=p+tilt*p*(1-p)
    const y=spring+(high-spring)*v
    const slip=6.35*Math.sin(x*.021+v*5.96)+4.94*Math.cos(x*.086+v*11.2)
    front.push([x,y,z+(at(4)-z)*f+Math.min(1,p*15)*(slip+7.81*cut)])
    back.push([x,y,heel+(at(5)-heel)*r+slip-2.93*cut])
  }
  return {x,front,back}
}

function strips() {
  if(cache)return cache
  const out:Strip[]=[]
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    const lane=lanes.find(g=>g.left<=a[0]&&g.right>=b[0])
    const n=Math.max(4,Math.round((b[0]-a[0])/20.61))
    const row:Slice[]=[]
    for(let j=0;j<=n;j++){
      const t=j===n||j===0?j/n:(j+.224*Math.sin(j*67.43+i*3.67))/n
      row.push(slice(a,b,t,lane))
    }
    out.push({row,lane})
  }
  cache=out
  return out
}

// Draw the two facets of a fractured bedding plane with the same
// vertex normal along the shared diagonal. Interrupt the highlight at
// an actual break. Uncut rock carries no manufactured panel channels.
function fracture(d:Yard,a:V,b:V,c:V,e:V,bed:number,key:number) {
  const n=unit(cross(sub(b,a),sub(c,a)))
  const m=unit(cross(sub(c,a),sub(e,a)))
  const merge=dot(n,m)>.6,mid=merge?unit(add(n,m)):n
  const slope=(n[1]+m[1])*.5
  const stone=bed===4&&slope<.42?3:slope>.72&&bed>0?4:bed
  const coat=strata[stone][(key^(key>>4))&3]
  d.t.face([a,b,c],coat,n,[mid,n,mid])
  d.t.face([a,c,e],coat,m,merge?[mid,mid,m]:[m,m,m])
}

const end=foot.length+beds.length-1
export function bedrock(d:Yard) {
  const layers=[...foot,...beds]
  for(const [k,{row,lane}] of strips().entries()){
    for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i],key=(k*137+i*73)|0
      for(let j=0;j<end;j++) {
        const bed=layers[j].at(-1)!
        if(j>=foot.length||!lane)
          fracture(d,a.front[j],b.front[j],b.front[j+1],a.front[j+1],bed,key+j*5)
        fracture(d,b.back[j],a.back[j],a.back[j+1],b.back[j+1],bed,key+j*13)
      }
      fracture(d,a.front[end],b.front[end],b.back[end],a.back[end],4,key)
      if(lane){
        const {roof,rear,rock}=lane
        const back=(x:number,y:number):V=>[x,y,rear]
        d.t.face([back(a.x,slab),back(b.x,slab),back(b.x,roof),back(a.x,roof)],basalt,Z)
        d.t.face([back(a.x,roof),back(b.x,roof),[b.x,roof,rock],[a.x,roof,rock]],trench,[0,-1,0])
      }
    }
  }
  const run=strips()
  for(const side of [-1,1]){
    const col=side<0?run[0].row[0]:run[run.length-1].row.at(-1)!
    for(let j=0;j<end;j++){
      const m=strata[layers[j].at(-1)!][j%4],n:V=[side,0,0]
      d.t.face([col.front[j],col.back[j],col.back[j+1],col.front[j+1]],m,n,[n,n,n,n])
    }
    for(const {left,right,roof,rear,rock} of lanes){
      const x=side<0?right:left
      d.t.face([[x,slab,rear],[x,slab,rock],[x,roof,rock],[x,roof,rear]],basalt,[side,0,0])
    }
  }
}

/** Envelope each group of strata across a short surveyed run. Below
 * the springing a cut occupies only the land beyond its rear bulkhead. */
export function* rockBoxes():Iterable<GlacierBox> {
  for(const {row,lane} of strips()){
    const l=row[0].x,r=row[row.length-1].x
    let first=0
    for(const last of [foot.length,foot.length+6,foot.length+13,foot.length+18,foot.length+21,end]){
      let low=Infinity,high=-Infinity,back=Infinity,front=-Infinity
      for(const col of row)for(let j=first;j<=last;j++){
        const [ ,y,z]=col.front[j]
        low=Math.min(low,y);high=Math.max(high,y)
        back=Math.min(back,col.back[j][2]);front=Math.max(front,z)
      }
      yield box(l,r,low,high,back,first===0&&lane?lane.rear:front)
      first=last
    }
  }
}
