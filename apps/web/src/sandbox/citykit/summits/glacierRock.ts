import { metal } from '../../port/metalwork'
import { type Coating, type V, cross, sub, dot, unit, add, Z } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { slab, lanes, box, type Lane, type GlacierBox } from './glacierPlan'
import { basalt, trench, marine, seal, nickel, rescue, sodium } from './section'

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

// The rise is sampled independently of lithology. A vein can traverse
// the entire mountain on a bias, a bed of talus ends at a fracture, and
// snow only collects where the resulting slope will carry it.
const steps=22
const returnAir={left:-1157,right:-1071,lo:13,hi:18,base:433,top:503,wall:-1344}
const foot=[
  [0,0],[.132,7],[.253,15],[.328,6],
  [.46,2],[.61,14],[.73,19],[.89,4],
]
const end=foot.length+steps
const strata:Coating[][]=[
  [0x202b33,0x283135,0x202931,0x242e35],
  [0x3b4348,0x38464a,0x37424a,0x42474a],
  [0x54595b,0x514f4c,0x4b5456,0x4a5054],
  [0x677477,0x6d7071,0x637476,0x686e72],
  [0x82969d,0x8f9da3,0x8c9b9d,0x8e9ca2],
].map(row=>row.map(metal.grit))

type Slice = { x:number, front:V[], back:V[], crest:V }
type Strip = { row:Slice[], lane?:Lane }
let cache:Strip[]|undefined

function hash(x:number,y:number){
  let k=Math.imul(x,374761393)^Math.imul(y,668265263)
  k=Math.imul(k^(k>>>13),1274126177)
  return ((k^(k>>>16))>>>0)/2147483648-1
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function field(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}

// Faults run through several metres of fractured scree before meeting
// the hard core. Align their darkest material with the actual clefts.
function fault(x:number,y:number){
  const slip=x+.32*y+field(x*.016,y*.021)*11
  return Math.max(0,1-Math.abs(slip+1482)/39,1-Math.abs(slip+863)/61,
    1-Math.abs(slip+427)/47,1-Math.abs(x-.24*y+1432)/24)
}

// Keep x monotonic and rise monotonic within each column. Sampling the
// two slopes at different heights breaks the regular horizontal terraces
// without changing a single point on the three surveyed excavations.
function slice(a:Section,b:Section,t:number,lane?:Lane):Slice {
  const at=(j:number)=>a[j]+(b[j]-a[j])*t
  const x=at(0),spring=at(1),z=at(2)
  const q=returnAir, recess=x>=q.left&&x<=q.right
  const scale=field(x/117,2.71), rake=field(x/41,-4.173)
  const crown=at(3)+46*scale+23*rake+9.3*field(x/16,5.94)-38*fault(x,at(3))
  const high=Math.min(628.6+field(x*.07,1.1),Math.max(recess?556:spring+78,crown))
  const near=Math.max(recess?532:spring+29,high-47-32*field(x/74,-2.41))
  const far=Math.max(spring+25,high-69-39*field(x/112,7.44))
  const front:V[]=[],back:V[]=[]
  const heel=-1740+13*scale+9*rake
  for(const [p,d] of foot) {
    const v=p+.21*rake*p*(1-p),y=mix(slab,spring,v)
    const s=lane||t===0||t===1?0:Math.sin(t*Math.PI)*(d+14*field(x/54,y/32))
    front.push([x,y,z+s])
    back.push([x,y,heel+10.71*field(x/42,y/71)])
  }
  const px=Math.round(x*10)
  for(let j=0;j<=steps;j++){
    const v=(j+(j && j<steps ? .28*hash(px,j) : 0))/steps
    const s=(j+(j && j<steps ? .31*hash(px,-j) : 0))/steps
    let y=mix(spring,near,v)
    if(recess){
      if(j<=q.lo)y=mix(spring,q.base,j/q.lo)
      else if(j<=q.hi)y=mix(q.base,q.top,(j-q.lo)/(q.hi-q.lo))
      else y=mix(q.top,near,(j-q.hi)/(steps-q.hi))
    }
    const by=x===-1940||x===-252 ? y : mix(spring,far,s)
    const across=x+.24*y
    const spur=field(across*.0091,y*.0077)
    const joints=field((x-.48*y)/45,y/76)+.46*field(across/21,y/23)
    const heave=1-4*(v-.5)*(v-.5)
    const relief=(73*spur+27*joints-77*fault(x,y))*(.48+.52*heave)
    const tip=mix(z,at(4),v-.37*v*(1-v))
    const rear=mix(heel,at(5),s)+Math.min(1,s*7)*(43*field((x-by*.23)/83,by/89)+16*field(x/34,by/61))
    const bz=Math.max(-1774.3,Math.min(-1414,rear))
    const fz=tip+Math.min(1,v*6)*relief
    const cutFace=recess&&j>=q.lo&&j<=q.hi
    front.push([x,y,Math.min(-898,Math.max(cutFace?-1270:bz+49,fz))])
    back.push([x,by,bz])
  }
  const crest:V=[x,high,mix(front[end][2],back[end][2],.43+.18*rake)]
  return {x,front,back,crest}
}

function strips() {
  if(cache)return cache
  const out:Strip[]=[]
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    const lane=lanes.find(g=>g.left<=a[0]&&g.right>=b[0])
    const n=Math.max(5,Math.round((b[0]-a[0])/13.74))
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
export function fracture(d:Yard,a:V,b:V,c:V,e:V,key:number) {
  const n=unit(cross(sub(b,a),sub(c,a)))
  const m=unit(cross(sub(c,a),sub(e,a)))
  const merge=dot(n,m)>.68,mid=merge?unit(add(n,m)):n
  const slope=(n[1]+m[1])*.5
  const x=(a[0]+c[0])/2, y=(a[1]+c[1])/2
  const vein=field((x-.39*y)/126,y/83)+.36*field(x/47,(y+.21*x)/36)
  const shade=vein+.46*slope-.9*fault(x,y)
  const stone=shade<-.52?0:shade<-.08?1:shade<.42?2:shade<.82?3:4
  const coat=strata[stone][(key^(key>>4))&3]
  d.t.face([a,b,c],coat,n,[mid,n,mid])
  d.t.face([a,c,e],coat,m,merge?[mid,mid,m]:[m,m,m])
}

// The heat-recovery gallery occupies a real pocket, opened through five
// rock intervals. Floors, end returns and ceiling follow its exact mouth.
function scar(d:Yard,a:Slice,b:Slice) {
  const q=returnAir, lo=foot.length+q.lo, hi=foot.length+q.hi
  const rear=(p:V):V=>[p[0],p[1],q.wall]
  const A=a.front[lo],B=b.front[lo],C=b.front[hi],D=a.front[hi]
  d.t.face([rear(A),rear(B),rear(C),rear(D)],trench,Z)
  d.t.face([A,B,rear(B),rear(A)],basalt,[0,1,0])
  d.t.face([D,C,rear(C),rear(D)],trench,[0,-1,0])
  for(const col of [a,b]){
    const s=col.x===q.left?1:col.x===q.right?-1:0
    if(!s)continue
    for(let j=lo;j<hi;j++){
      const p=col.front[j],r=col.front[j+1]
      d.t.face([p,r,rear(r),rear(p)],basalt,[s,0,0])
    }
  }
}

function recovery(d:Yard) {
  const {box,g,mid,fine}=d, x=-1114
  g.heatedFloor(()=>{
    box(marine,x,459,-1266,81.4,61,173.4,4.2)
    box(basalt,x,432.4,-1224,83.6,8.1,172,2.44)
    box(rescue,x,486.72,-1178,80.21,7.4,31.74,2.4)
    box(seal,x,460.58,-1181,67.3,39.2,17.6,1.54)
    box(nickel,x,439.4,-1165,75.9,6.21,32.1,1.43)
    for(const s of [-1,1]){
      const t=x+15.32*s
      box(rescue,t,461,-1172,27.7,30.3,3.1,.94)
      box(sodium,t,462.5,-1170.62,24.3,8.85,2.44)
      for(const h of [451.31,456.47,462.2,467.74,473.11]){
        box(trench,t,h,-1169.53,25.86,2.44,5.65,mid?.59:0)
      }
      box(d.spine,x+35.38*s,460.8,-1171.54,7.44,48,23.23,2.16)
      box(d.dim,x+35.38*s,467.47,-1159.8,2.77,12.3,1.41)
      g.lamp([t,464.89,-1169.37],sodium[0],3.64)
      if(mid){
        box(nickel,t,444.8,-1167.5,26.54,3.43,9.96,.73)
        for(const i of [-1,1])box(basalt,t+8.77*i,461,-1168,1.55,33.13,4.67)
        box(rescue,x+s*35.32,452.26,-1159.76,4.3,4.87,2.16,.42)
      }
      if(fine)for(let i=0;i<6;i++)box(nickel,x+35.38*s,447+i*5.7,-1159.71,5.88,.61,.86)
    }
    if(mid){
      box(trench,x,487.47,-1162.87,62.1,4.41,3.45)
      for(const s of [-1,1])box(rescue,x+28*s,487.14,-1160.97,2.33,3.91,1.85)
    }
  })
}

export function bedrock(d:Yard) {
  for(const [k,{row,lane}] of strips().entries()){
    for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i],key=(k*137+i*73)|0
      const open=a.x>=returnAir.left&&b.x<=returnAir.right
      for(let j=0;j<end;j++) {
        const missing=open&&j>=foot.length+returnAir.lo&&j<foot.length+returnAir.hi
        if(!missing&&(j>=foot.length||!lane))
          fracture(d,a.front[j],b.front[j],b.front[j+1],a.front[j+1],key+j*5)
        fracture(d,b.back[j],a.back[j],a.back[j+1],b.back[j+1],key+j*13)
      }
      if(open)scar(d,a,b)
      fracture(d,a.front[end],b.front[end],b.crest,a.crest,key)
      fracture(d,a.crest,b.crest,b.back[end],a.back[end],key+11)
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
    const n:V=[side,0,0]
    for(let j=0;j<end;j++){
      const m=strata[j<foot.length?1:2][(j>>2)%4]
      d.t.face([col.front[j],col.back[j],col.back[j+1]],m,n,[n,n,n])
      d.t.face([col.front[j],col.back[j+1],col.front[j+1]],m,n,[n,n,n])
    }
    d.t.face([col.front[end],col.back[end],col.crest],strata[2][1],n,[n,n,n])
    for(const {left,right,roof,rear,rock} of lanes){
      const x=side<0?right:left
      d.t.face([[x,slab,rear],[x,slab,rock],[x,roof,rock],[x,roof,rear]],basalt,[side,0,0])
    }
  }
  recovery(d)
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
        const [ ,y,z]=col.front[j],by=col.back[j][1]
        low=Math.min(low,y,by);high=Math.max(high,y,by,j===end?col.crest[1]:y)
        back=Math.min(back,col.back[j][2]);front=Math.max(front,z)
      }
      yield box(l,r,low,high,back,first===0&&lane?lane.rear:front)
      first=last
    }
  }
  yield box(-1156,-1072,428,493,-1354,-1137)
}
