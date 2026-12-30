import { metal } from '../../port/metalwork'
import { type Coating, type V, cross, sub, dot, unit, add, mul, Z } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { slab, lanes, box, type Lane, type GlacierBox } from './glacierPlan'
import { snowBridge } from './snowBridge'
import { snowWatch, weatherCut, weatherVolumes } from './snowWatch'
import { basalt, trench, marine, seal, nickel, rescue, sodium } from './section'

// The quarry is a series of surveyed vertical sections through the same
// rock body. Only the exposed stone has bedding and faults. Three saw cuts
// leave continuous side walls, rear faces and an actual horizontal soffit.
type Section = [x:number, spring:number, nose:number, fore:number, aft:number]
const [west,centre,east]=lanes
const cut=(lane:Lane,x:number,a:number,b:number):Section=>[x,lane.roof,lane.rock,a,b]
const sections:Section[]=[
  [-1940,22,-1156,-1357,-1518],
  cut(west,west.left,-1312,-1543),
  cut(west,-1744,-1237,-1508),
  cut(west,-1639,-1282,-1472),
  cut(west,-1556,-1223,-1522),
  cut(west,west.right,-1215,-1540),
  [-1334,214,-983,-1361,-1512],
  cut(centre,centre.left,-1271,-1532),
  cut(centre,-1157,-1323,-1508),
  cut(centre,-1071,-1287,-1471),
  cut(centre,-971,-1161,-1522),
  cut(centre,centre.right,-1245,-1526),
  [-812,163,-1008,-1332,-1488],
  cut(east,east.left,-1344,-1586),
  cut(east,-652,-1272,-1493),
  cut(east,-561,-1360,-1519),
  cut(east,-476,-1368,-1559),
  cut(east,east.right,-1329,-1592),
  [-252,-15,-1218,-1384,-1564],
]

// Follow the actual breaks in the crest independently of the gate axes.
// The west bench ends at a steep couloir between the two galleries. Across
// it a single rising slab exposes a long broken face over the flight lock.
// Its eastern end drops sharply to a scree field behind the cold dock.
type Profile = [station:number,value:number][]
const crestLine:Profile=[
  [-1940,386],[-1891,459],[-1872,526],[-1817,555],[-1797,632],
  [-1734,649],[-1697,680],[-1667,669],[-1590,707],[-1526,713],
  [-1452,744],[-1439,762],[-1408,753],[-1384,674],[-1334,593],
  [-1299,633],[-1280,722],[-1243,737],[-1223,814],[-1176,807],
  [-1108,852],[-1071,855],[-1017,904],[-973,897],[-958,801],
  [-934,786],[-912,663],[-856,586],[-812,464],[-759,417],
  [-694,443],[-659,434],[-637,371],[-567,332],[-522,347],
  [-466,293],[-427,287],[-389,237],[-351,225],[-332,147],[-252,87],
]

// The cooling joints continue down the face, crossing the inclined beds.
// Each block has a shallow weathered side and a sharper break on the
// exposed edge. Irregular spacing keeps the cuts legible from a distance.
const jointsAcross:Profile=[
  [-2000,0],[-1857,12],[-1828,38],[-1802,-21],[-1782,19],
  [-1686,44],[-1660,-36],[-1638,-52],[-1556,3],[-1531,-16],
  [-1498,49],[-1416,68],[-1388,-5],[-1363,-43],[-1319,-56],
  [-1287,27],[-1239,36],[-1217,-7],[-1122,-39],[-1099,-19],
  [-1083,4],[-1064,-18],[-1015,47],[-942,64],[-918,8],
  [-837,-38],[-782,4],[-691,14],[-657,37],[-601,-44],
  [-546,-12],[-519,21],[-430,6],[-373,27],[-326,-16],[-220,0],
]
const beds:Profile=[
  [-140,0],[113,12],[127,-14],[219,11],[278,29],[295,-31],
  [346,-17],[373,-20],[449,17],[486,25],[503,-18],[574,-8],
  [632,13],[656,-23],[687,-17],[731,18],[743,-9],[842,8],[911,0],
]

// The rise is sampled independently of lithology. A vein can traverse
// the entire mountain on a bias, a bed of talus ends at a fracture, and
// snow only collects where the resulting slope will carry it.
const steps=33
const returnAir={left:-1157,right:-1071,lo:14,hi:21,base:433,top:503,wall:-1344}
const excavations=[returnAir,weatherCut]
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

type Slice = { x:number, front:V[], back:V[], crest:V, ridge:V[] }
type Strip = { row:Slice[], lane?:Lane }
let cache:Strip[]|undefined

function hash(x:number,y:number){
  let k=Math.imul(x,374761393)^Math.imul(y,668265263)
  k=Math.imul(k^(k>>>13),1274126177)
  return ((k^(k>>>16))>>>0)/2147483648-1
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function level(line:Profile,x:number){
  if(x<=line[0][0])return line[0][1]
  for(let i=1;i<line.length;i++)if(x<=line[i][0]){
    const [a,low]=line[i-1],[b,high]=line[i]
    return mix(low,high,(x-a)/(b-a))
  }
  return line[line.length-1][1]
}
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

// The windward side exposes the abrupt break under the cap. Snow
// accumulates in its lee. Keep both profiles strictly inside the rise
// and run of the two ends, including where a narrow saddle crosses them.
const lip=[0,.32,.47,.55,.83,.926]
const snowShelf=[0,.14,.238,.514,.69,.861]
function shoulder(base:V,peak:V) {
  const [x,y,z]=base
  const points=[base]
  const course=z>peak[2]?lip:snowShelf
  for(let j=1;j<6;j++){
    const t=j/6,w=x===-1940||x===-252?0:4*t*(1-t)
    const q=mix(z,peak[2],t)
    const shear=field((x+.24*q)/53,(q-.26*x)/47)
    const chip=field((x-.36*q)/19,(q+.32*x)/16)
    const run=t+w*(.042*shear+.031*chip)
    const rise=w?course[j]+w*(.023*shear-.016*chip):t
    points.push([x,mix(y,peak[1],rise),mix(z,peak[2],run)])
  }
  return points
}

// Keep x monotonic and rise monotonic within each column. Sampling the
// two slopes at different heights breaks the regular horizontal terraces
// without changing a single point on the three surveyed excavations.
function slice(a:Section,b:Section,t:number,lane?:Lane):Slice {
  const at=(j:number)=>a[j]+(b[j]-a[j])*t
  const x=at(0),spring=at(1),z=at(2)
  const recess=excavations.find(q=>x>=q.left&&x<=q.right)
  const scale=field(x/117,2.71), rake=field(x/41,-4.173)
  const crown=level(crestLine,x)+9.7*scale+6.3*rake+4.1*field(x/13,5.94)
  const high=Math.max(recess?recess.top+100:spring+83,crown)
  const near=Math.max(recess?recess.top+43:spring+36,high-54-21*field(x/74,-2.41))
  const far=Math.max(spring+41,high-78-35*field(x/112,7.44))
  // Carry the bedding out past the cut returns for several columns.
  // This prevents a high, thin triangle at the first natural edge
  // where the fixed masonry courses meet the irregular wall again.
  const bank=excavations.find(q=>x>=q.left-78&&x<=q.right+78&&near>q.top+8)
  const align=bank?sat(1-Math.max(bank.left-x,x-bank.right)/78):0
  const front:V[]=[],back:V[]=[]
  const heel=-1740+13*scale+9*rake
  // Only the pilot-facing cut has a straight spring line. Inland the
  // weathered shoulder recedes from the caisson towards each hall's
  // actual rear wall, breaking at its own height. Keep a solid web
  // behind the excavated wall, even where two section strips meet.
  const side=x===-1940||x===-252
  const hall=lanes.find(g=>x>=g.left&&x<=g.right)
  const limit=(hall?.rear??-1516)-18
  const turn=mix(heel,limit,.66+.19*field(x/129,1.56)+.12*field(x/63,2.98))
  const seam=side?spring:spring-34+28*field(x/138,-1.53)+17*field(x/47,1.97)
  for(const [p,d] of foot) {
    const v=p+.21*rake*p*(1-p),y=mix(slab,spring,v)
    const s=lane||t===0||t===1?0:Math.sin(t*Math.PI)*(d+14*field(x/54,y/32))
    front.push([x,y,z+s])
    const by=mix(slab,seam,v)
    const basal=heel+10.71*field(x/42,by/71)
    const shear=field((x+.32*by)/64,by/65)+.34*field(x/37,by/31)
    const run=mix(basal,turn,v)+4*v*(1-v)*27*shear
    back.push([x,by,Math.max(-1774.3,Math.min(limit,run))])
  }
  const px=Math.round(x*10)
  for(let j=0;j<=steps;j++){
    const v=(j+(j && j<steps ? .28*hash(px,j) : 0))/steps
    const s=(j+(j && j<steps ? .31*hash(px,-j) : 0))/steps
    let y=mix(spring,near,v)
    if(bank){
      const q=bank
      const course=j<=q.lo?mix(spring,q.base,j/q.lo):
        j<=q.hi?mix(q.base,q.top,(j-q.lo)/(q.hi-q.lo)):
        mix(q.top,near,(j-q.hi)/(steps-q.hi))
      y=mix(y,course,align)
    }
    const by=side ? y : mix(seam,far,s)
    const across=x+.24*y
    const spur=field(across*.0091,y*.0077)
    const joints=field((x-.48*y)/45,y/76)+.46*field(across/21,y/23)
    const heave=1-4*(v-.5)*(v-.5)
    const block=level(jointsAcross,x+.142*(y-462)+5.2*joints)
    const bench=level(beds,y-.195*(x+1307)+8.4*spur+3.2*joints)
    const relief=block+bench+(29*spur+12*joints-44*fault(x,y))*(.68+.32*heave)
    const tip=mix(z,at(3),v-.31*v*(1-v))
    const rear=mix(turn,at(4),s)+Math.min(1,s*7)*(43*field((x-by*.23)/83,by/89)+16*field(x/34,by/61))
    const bz=Math.max(-1774.3,Math.min(-1414,rear))
    const fz=tip+Math.min(1,v*6)*relief
    const cutFace=recess&&j>=recess.lo&&j<=recess.hi
    // Keep a solid ledge behind the visible fasteners. The mounting
    // plane retreats above the anchors instead of covering their faces.
    let nose=Math.min(-898,Math.max(cutFace?-1270:Math.max(-1387,bz+49),fz))
    // Two solid ribs lead up to the ends of the weather station. The
    // ledge is chipped away under the centre so that its shadow line
    // continues from the natural rock into the concrete soffit.
    const sill=Math.abs(x-(weatherCut.left+weatherCut.right)*.5)
    if(sill<214&&y>282&&y<428){
      const w=sat((214-sill)/58)*sat((y-282)/72)*sat((428-y)/24)
      const rib=sat((sill-43)/84)
      const shelf=-1136+43*rib+.26*block+9*joints+.27*(381-y)
      nose=mix(nose,shelf,w)
    }
    if(x>=-1654&&x<=-1397&&y>=206&&y<=301)
      nose=Math.max(-1197,Math.min(-1091+9*joints,nose))
    if(x>=-825&&x<=-548&&y>=177&&y<=267)
      nose=Math.max(-1163,Math.min(-1127+6*joints,nose))
    // The heat main climbs to the right of the freight cut. It leans
    // into the mountain between its two hard elbows, so the cut deepens
    // with height. Feather the shoulders past the jambs. A rectangular
    // clamp here can leave a tongue of rock in front of the upper fan.
    const offset=Math.abs(x+1114)
    if(offset<187&&y>256&&y<664){
      const band=sat((187-offset)/88)*sat((y-256)/55)*sat((664-y)/123)
      const groove=-1097-.87*Math.min(149,y-304)+5.8*joints
      const stop=mix(nose,Math.min(nose,groove),band)
      // Bury the toe of each return pipe in the heated plinth.
      const footing=sat((338-y)/14)*sat((y-263)/44)*sat((89-offset)/32)
      nose=mix(stop,Math.max(stop,-1103+2.12*joints),footing)
    }
    if(cutFace)nose=Math.min(recess===weatherCut?-1136:-1197,nose)
    front.push([x,y,nose])
    back.push([x,by,bz])
  }
  const crest:V=[x,high,mix(front[end][2],back[end][2],.43+.18*rake)]
  const ridge=[...shoulder(front[end],crest),crest,...shoulder(back[end],crest).reverse()]
  return {x,front,back,crest,ridge}
}

function strips() {
  if(cache)return cache
  const out:Strip[]=[]
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    const lane=lanes.find(g=>g.left<=a[0]&&g.right>=b[0])
    const row:Slice[]=[]
    const breaks=crestLine.filter(([x])=>x>a[0]&&x<b[0]).map(([x])=>x)
    row.push(i>1?out[i-2].row.at(-1)!:slice(a,b,0,lane))
    let l=a[0]
    for(const r of [...breaks,b[0]]){
      // Share column breaks at both shoulders of each vertical fault.
      // Keep wider end stations to clear the frost wedges on the return.
      const pitch=l===-1940||r===-252?14:9.42
      const n=Math.max(1,Math.round((r-l)/pitch))
      for(let j=1;j<=n;j++){
        const x=j===n?r:mix(l,r,(j+.195*Math.sin(j*67.43+l*3.67))/n)
        row.push(slice(a,b,(x-a[0])/(b[0]-a[0]),lane))
      }
      l=r
    }
    out.push({row,lane})
  }
  // Shared end columns also share their normal and mineral gradient.
  const columns=out.flatMap(({row},i)=>i?row.slice(1):row)
  weather(columns.map(({front,ridge,back})=>[
    ...front.slice(0,-1),...ridge,...back.slice(0,-1).reverse()
  ]))
  cache=out
  return out
}

// Use the stone's actual coordinates for mineral bands and ice scoring.
// The field is shared at adjacent triangles, including the opposite sides
// of the ridge. An open quarry cut or pressure jacket keeps its own normals.
const patina=new WeakMap<V,{guide:V,colour:V,drift:number,outcrop:boolean}>()
const sat=(q:number)=>Math.min(1,Math.max(0,q))
function deposit(p:V,n:V,bank:V,closed:boolean){
  const [x,y,z]=p
  const bed=field((x-.37*y+.26*z)/126,(y-.41*z)/83)
  const quartz=field((x+.23*z)/53,(y+.27*x-.36*z)/41)
  const rake=field((x+.67*z)/24,(z-.56*y)/20)
  const h=y+.14*x-.21*z+13.7*bed+3.9*rake
  const seam=field((x-.13*z)/114,h/11.7)
  const oxide=Math.max(0,quartz-.07)*Math.max(0,.85-seam)
  const prism=field((x+.63*z)/12.4,h/7.9)
  const shade=Math.max(58,Math.min(175,112+25*bed+9*quartz+12*rake+
    21*seam+12*prism+13*n[1]-15*fault(x,y)))
  // The broad slope carries the drift. Tiny break planes on a steep
  // face do not each become a band of white paint. Snow collects on
  // sheltered shoulders and is scoured from the west-facing scarps.
  const wind=field((x-.43*z)/169,(z+.23*y)/101)
  const shelter=.16*bank[0]-.119*bank[2]+.19*wind+.14*bed+.08*rake
  const cap=sat((y+315)/416)
  // Out on the moraine the pack follows the long slope. On the wall
  // above the locks, expose the upright faces below each snow shelf.
  const slope=closed?.79*bank[1]+.21*n[1]:.47*bank[1]+.53*n[1]
  const cover=closed?1.47*slope+.19*cap+shelter-.309:1.69*slope+.16*cap+.81*shelter-.497
  const drift=sat(cover)*(.117+.883*cap)
  const snow=.57*drift
  const colour:V=[mix(shade+12*oxide,204,snow)/255,
    mix(shade+4-4*oxide,216,snow)/255,mix(shade+9-15*oxide,223,snow)/255]
  const stone=closed?n:unit(add(n,[.091*rake,.134*quartz+.092*rake,.073*bed]))
  // Wind fills short fractures before it buries a shelf. The packed
  // surface follows the longer slope, including across the crest.
  const blanket=.57*drift*drift*sat(dot(n,bank))
  const guide=unit(add(mul(stone,1-blanket),mul(bank,blanket)))
  patina.set(p,{guide,colour,drift,outcrop:closed})
}
export function weather(columns:V[][],closed=false) {
  const last=columns.length-1
  for(let i=0;i<=last;i++){
    const left=columns[i?i-1:closed?last:0],right=columns[i<last?i+1:closed?0:last]
    const row=columns[i]
    for(let j=0;j<row.length;j++){
      const p=row[j]
      const across=sub(right[j],left[j]),along=sub(row[Math.min(j+1,row.length-1)],row[Math.max(0,j-1)])
      const n=unit(cross(across,along))
      const strike=sub(row[Math.min(j+3,row.length-1)],row[Math.max(j-3,0)])
      deposit(p,n,unit(cross(across,strike)),closed)
    }
  }
}

// Blend snow across shallow folds but keep the sharp breaks between
// exposed joints. Stay within 19 degrees of the actual fracture plane.
function normal(p:V,n:V) {
  const sample=patina.get(p)
  if(!sample)return n
  const h=sample.guide
  const c=dot(n,h)
  if(sample.outcrop) {
    // Keep hard edges at real clefts. A small change of tangent in
    // scree or windpack should not light the underlying triangulation.
    const cover=sat((sample.drift-.063)*1.37)
    const face=mix(.74,.48,cover)
    const join=sat((c-face)/(.977-face))
    if(join<=0)return n
    if(c>.977)return h
    const blend=Math.min(join*(2-join),.258/Math.sqrt(1-c*c))
    return unit(add(mul(n,1-c*blend),mul(h,blend)))
  }
  if(c>=.954)return h
  const edge=mix(.53,.23,sample.drift)
  if(c<=edge)return n
  const weight=Math.min(1,Math.min(.322,.76*(c-edge))/Math.sqrt(1-c*c))
  return unit(add(mul(n,1-c*weight),mul(h,weight)))
}

// Keep the same face stock at all three corners. Mix the fresh fracture
// with the weathered deposit per vertex, through the public Shell API.
const coatings=new WeakMap<Yard['t'],Yard['t']>()
function exposed(source:Yard['t']) {
  const cached=coatings.get(source)
  if(cached)return cached
  const shell:typeof source=Object.create(source)
  shell.vertex=function(p,n,coat,u=-1,v=-1){
    const f=patina.get(p)
    if(!f)return source.vertex(p,n,coat,u,v)
    const rgb=coat[0]
    const visible=.091*(1-sat(1.73*f.drift))
    const r=Math.round(mix(f.colour[0]*255,rgb>>16&255,visible))
    const g=Math.round(mix(f.colour[1]*255,rgb>>8&255,visible))
    const b=Math.round(mix(f.colour[2]*255,rgb&255,visible))
    const pigment:Coating=[(r<<16)|(g<<8)|b,coat[1],coat[2]]
    // Undecaled solid shale. The second coordinate transfers the
    // continuous drift depth to the local quarry stock in finish.ts.
    return source.vertex(p,n,pigment,-1.125,-72.125-f.drift)
  }
  coatings.set(source,shell)
  return shell
}

function stone(d:Yard,a:V,b:V,c:V,coat:Coating){
  const n=unit(cross(sub(b,a),sub(c,a)))
  exposed(d.t).face([a,b,c],coat,n,[normal(a,n),normal(b,n),normal(c,n)])
}

export function capstone(d:Yard,a:V,b:V,c:V){
  if(!patina.has(c))deposit(c,[0,1,0],[0,1,0],true)
  stone(d,a,b,c,strata[3][1])
}

const span2=(a:V,b:V)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2
export function fracture(d:Yard,a:V,b:V,c:V,e:V,key:number) {
  const tone=patina.get(a)?.colour[1]??.3
  const coat=strata[Math.min(4,Math.max(0,Math.floor(11*tone-1)))][(key^(key>>4))&3]
  if(span2(e,b)<span2(c,a)){
    stone(d,a,b,e,coat)
    stone(d,b,c,e,coat)
  }else{
    stone(d,a,b,c,coat)
    stone(d,a,c,e,coat)
  }
}

// Carve a separate depth for the heat plant and the weather station.
// Floors, end returns and ceilings each follow the actual rock mouth.
function scar(d:Yard,a:Slice,b:Slice,q:typeof returnAir) {
  const lo=foot.length+q.lo, hi=foot.length+q.hi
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

// Close the two exposed returns with the actual boundary vertices of
// the summit. Keep the foot and perimeter in place. Freeze-thaw wedges
// recede into the excavated end plate by at most 7.4 m, well short
// of the next surveyed column. The shoulder meets each of the six
// existing crest segments at both sides of the fan.
function cutEnd(d:Yard,col:Slice,side:number) {
  const n:V=[side,0,0]
  const count=Math.ceil((col.front[0][2]-col.back[0][2])/24)
  const half=(col.ridge.length-1)/2
  let prev:V[]=[]
  for(let j=0;j<end+half;j++){
    const a=j<=end?col.front[j]:col.ridge[j-end]
    const b=j<=end?col.back[j]:col.ridge[2*half-j+end]
    const row:V[]=[a]
    for(let i=1;i<count;i++){
      const t=(i+.223*hash(i+side*117,j))/count
      const z=mix(a[2],b[2],t),y=mix(a[1],b[1],t)
      const ridge=field((z+.26*y)/61,(y-.177*z)/84)
      const shear=field((z-.42*y)/16,(y+.28*z)/17)
      const depth=Math.min(7.4,Math.max(.07,3.83+3.1*ridge+2.37*shear),
        .139*Math.min(a[2]-z,z-b[2]),.23*(y-slab))
      const p:V=[col.x-side*depth,y,z]
      deposit(p,n,n,true)
      row.push(p)
    }
    row.push(b)
    if(j)for(let i=0;i<count;i++){
      const l=side>0?i:i+1,r=side>0?i+1:i
      fracture(d,prev[l],prev[r],row[r],row[l],i*41+j*73)
    }
    prev=row
  }
  for(let i=0;i<count;i++){
    const l=side>0?i:i+1,r=side>0?i+1:i
    stone(d,prev[l],prev[r],col.crest,strata[3][1])
  }
}

export function bedrock(d:Yard) {
  for(const [k,{row,lane}] of strips().entries()){
    for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i],key=(k*137+i*73)|0
      const open=excavations.find(q=>a.x>=q.left&&b.x<=q.right)
      for(let j=0;j<end;j++) {
        const missing=open&&j>=foot.length+open.lo&&j<foot.length+open.hi
        if(!missing&&(j>=foot.length||!lane))
          fracture(d,a.front[j],b.front[j],b.front[j+1],a.front[j+1],key+j*5)
        fracture(d,b.back[j],a.back[j],a.back[j+1],b.back[j+1],key+j*13)
      }
      if(open)scar(d,a,b,open)
      for(let j=1;j<a.ridge.length;j++)
        fracture(d,a.ridge[j-1],b.ridge[j-1],b.ridge[j],a.ridge[j],key+j*11)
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
    cutEnd(d,col,side)
    for(const {left,right,roof,rear,rock} of lanes){
      const x=side<0?right:left
      d.t.face([[x,slab,rear],[x,slab,rock],[x,roof,rock],[x,roof,rear]],basalt,[side,0,0])
    }
  }
  recovery(d)
  snowWatch(d)
  snowBridge(d)
}

/** Envelope each group of strata across a short surveyed run. Below
 * the springing a cut occupies only the land beyond its rear bulkhead. */
export function* rockBoxes():Iterable<GlacierBox> {
  for(const {row,lane} of strips()){
    const l=row[0].x,r=row[row.length-1].x
    let first=0
    for(const last of [foot.length,foot.length+8,foot.length+14,foot.length+21,foot.length+28,end]){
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
  // A steep cleared rock face can recede behind the service gear.
  // Keep the anchors in the survey even on an exposed bank.
  yield box(-1632,-1411,219,275,-1229,-1054)
  yield box(-805,-565,193,243,-1242,-1086)
  yield box(-1166,-1062,319,430,-1259,-1085)
  yield* weatherVolumes()
}
