import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { type Rig, signs, gasket, steel, iron, glass, brake, diode } from '../../motorpool/shop'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import { standardOf } from '../letterpress/measure'
import { channel, grate, rail, soot } from './expressFixtures'

export type Enamel={cream:number; paint:number; line:number; glass:number}
const bar=metal.satin(0x829190), rubber=metal.elastic(0x161b21), blank=metal.carbon(0x2e393e)
const steelCoat=metal.grit(0x464c50)
const lip=metal.turned(0x98a1a4),white=metal.optic(0xe4ebde)

// Copper and Range both operate the R1, with their own civic plates.
// Standalone airport consists may arrive without a regional commission.
const routeFace=(r:Rig)=>r.frost?'ice':r.copper||standardOf(r.g)==='badlands'?'badlands':'alpine'

type Station=[z:number,x:number,underside:number,top:number,half:number,clip:number]
export function pressing(r:Rig,c:Coating,stations:Station[]){
  r.g.g.loft(c,stations.map(([z,x,b,a,w,k])=>[z,w,(a-b)*.5,k,x,(a+b)*.5]),[0,0,0],[Z,X,Y])
}

// The pressure hull is fabricated in three long sections. Both sills
// and the full-length cantrails are level between the end diaphragms.
// The shell will be trimmed around the active vestibules by the depot.
export function trunkShell(r:Rig,l:Enamel,front:number){
  const t=r.g.g,k=r.frost?.333:.256
  pressing(r,metal.ceramic(l.cream),[
    [-11.314,0,1.118,4.152,2.138,.242],
    [-11.017,0,.832,4.414,2.381,k],
    [front-.597,0,.832,4.414,2.381,k],
    [front,0,.973,4.333,2.225,.211],
  ])
  for(const s of signs) {
    // The outside end of an open leaf reaches station 9.534. The belt
    // stops just short of its innermost limit at station 4.846.
    // Return the sill through the 333 mm polar chine to pick up the
    // pressure skin. Keep the outboard lip on the 2.516 m tangent.
    channel({t},rail,[s*2.136,.91,0],[s,0,0],9.531,.151,.38,.041)
    t.box(soot,[s*2.388,4.172,0],[.113,.251,9.483])
    if(!r.near)continue
    for(const z of [-4.582,-1.631,1.631,4.582]){
      t.box(blank,[s*2.467,.896,z],[.186,.196,.217])
      t.pipe(bar,[s*2.548,.869,z],[s*2.584,.869,z],.039,6)
      t.box(bar,[s*2.447,4.164,z],[.041,.226,.126])
    }
    // A removable stencil bed lapped into both sides of the roof curb.
    const code=r.frost?'F2':'R1'
    t.box(rail,[s*2.456,4.204,0],[.074,.327,2.896])
    t.box(rubber,[s*2.498,4.201,0],[.056,.273,2.721])
    // A 29 mm reveal keeps the illuminated cap clear of the dark
    // support plate. The inboard 8 mm of the return keys into it.
    castText(t,routeFace(r),code+'   INTERCITY',2.584,.199,white,[s,0,0],
      (u,v,w)=>[s*(2.555+w),4.201+v,-s*u],.037,rail,true)
  }
}

// The windscreen is two flat, independently replaceable laminates.
// Both sit at a true 45 degrees. The shallow gutter, indexed washer and
// blade positions all derive from the same plane, including the wiper root.
function screen(r:Rig,l:Enamel,s:number) {
  const t=r.g.g,i=Math.SQRT1_2,n:V=[0,i,i]
  const p=(u:number,v:number,d:number):V=>[s*(1.016+u),3.208+i*(v+d),10.599+i*(d-v)]
  const ring=(w:number,h:number,c:number,d:number):V[]=>[
    p(-w+c,-h,d),p(w-c,-h,d),p(w,-h+c,d),p(w,h-c,d),
    p(w-c,h,d),p(-w+c,h,d),p(-w,h-c,d),p(-w,-h+c,d),
  ]
  let prev=ring(.987,1.071,.162,-.067)
  for(const [w,h,c,d,paint] of [
    [.987,1.071,.162,.084,iron],[.94,1.024,.136,.084,steel],
    [.911,.995,.118,.041,gasket],
  ] as const){
    const next=ring(w,h,c,d)
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      const face=[prev[j],prev[k],next[k],next[j]]
      const a=prev[j],b=prev[k],h=b[1]-a[1],u=b[0]-a[0]
      const edge:V=[h*s*2,-u*s,u*s]
      r.skin(paint,face,d===.041?edge.map(x=>-x) as V:w===.94?n:edge)
    }
    prev=next
  }
  r.skin(l.glass,prev,n,glass)
  const pivot=p(-.639,-1.044,.13),head=p(-.021,-.807,.136)
  t.beam(rail,p(-.639,-1.044,.018),pivot,.088,.088)
  t.beam(bar,pivot,head,.046,.033)
  t.beam(rubber,p(-.755,-.831,.131),p(.763,-.781,.131),.051,.049)
  if(!r.near)return
  t.beam(lip,p(-.561,-.815,.148),p(.61,-.779,.148),.023,.025)
  for(const q of signs) {
    t.pipe(blank,p(q*.713,.986,.037),p(q*.713,.986,.11),.042,10)
    t.pipe(lip,p(q*.713,.986,.106),p(q*.713,.986,.122),.023,6)
  }
  if(r.frost)for(const q of signs)
    t.beam(bar,p(q*.889,-.809,.04),p(q*.889,.821,.04),.023,.019)
}

export function intercityCab(r:Rig,l:Enamel,tail:boolean){
  const t=r.g.g, ice=r.frost, line=metal.enamel(l.line)
  const nose=metal.enamel(l.paint),whiteCar=metal.ceramic(l.cream)
  const rise=ice?1.85:1.47
  // The datum of the upper edge of the screen bed is y + z = 13.807.
  pressing(r,nose,[
    [7.521,0,.769,3.916,2.243,.294],[8.603,0,.713,4.142,2.387,.309],
    [9.689,0,.717,4.118,2.358,.208],[11.447,0,.787,2.36,2.115,.141],
    [11.61,0,.982,2.197,1.957,.123],
  ])
  pressing(r,whiteCar,[
    [7.649,0,3.688,4.511,2.19,.162],[8.415,0,3.792,4.6,2.352,.209],
    [9.323,0,3.908,4.533,2.266,.134],[9.963,0,3.943,4.217,2.183,.091],
  ])
  pressing(r,blank,[
    [10.693,0,.671,1.414,2.067,.11],[11.242,0,.592,1.428,2.198,.133],
    [11.648,0,.597,1.273,1.954,.109],
  ])
  t.box(rubber,[0,1.678,11.624],[2.36,.293,.111])
  t.box(line,[0,1.67,11.671],[1.967,.18,.063])
  t.box(blank,[0,1.666,11.701],[.903,.296,.102])
  castText(t,routeFace(r),ice?'F2':'R1',.569,.219,white,Z,
    (u,v,d)=>[u,1.666+v,11.784+d],.041,rail,true)
  channel({t},rail,[0,1.067,11.595],Z,3.854,.211,.164,.044)
  t.beam(rail,[0,2.377,11.49],[0,4.023,9.844],.103,.118)
  t.box(grate,[0,2.133,11.604],[1.619,.179,.072])
  for(const s of signs) {
    screen(r,l,s)
    const x=s*1.413
    t.box(soot,[x,rise,11.506],[.883,.347,.365])
    t.box(rubber,[x,rise,11.669],[.821,.274,.041])
    for(const q of signs)
      t.box(bar,[x+q*.336,rise+.037,11.687],[.031,.122,.043])
    r.strip([x-.34,rise+.037,11.694],[x+.34,rise+.037,11.694],Z,.091,tail?brake:diode)
    r.g.lamp([x,rise+.039,11.739],tail?0xea4f32:0xdceefd,tail?.89:1.18)
    r.g.lamp([s*2.54,3.929,7.299],l.line,.714)
    const z=ice?10.09:10.28
    // Suspension access behind a removable two-layer side cheek.
    t.box(rubber,[s*2.28,1.44,z],[.251,.647,1.444])
    t.box(whiteCar,[s*2.401,1.457,z],[.109,.548,1.321])
    t.box(line,[s*2.458,1.591,z],[.023,.097,1.173])
    // Fixed corner post and the driver quarter-light under its brow.
    t.box(blank,[s*2.346,3.071,9.069],[.091,1.859,1.153])
    t.box(whiteCar,[s*2.405,3.057,8.555],[.124,1.949,.166])
    r.skin(l.glass,[
      [s*2.406,2.339,8.693],[s*2.406,3.806,8.693],
      [s*2.406,3.806,9.377],[s*2.406,3.633,9.55],[s*2.406,2.339,9.55],
    ],[s,0,0],glass)
    for(const u of [8.679,9.563]) t.box(rail,[s*2.39,3.105,u],[.099,1.611,.069])
    if(!r.near)continue
    t.box(bar,[s*2.401,2.359,9.113],[.073,.116,.917])
    for(const u of [-.417,.417]) {
      t.pipe(bar,[s*2.44,1.312,z+u],[s*2.491,1.312,z+u],.053,8)
      t.pipe(blank,[s*2.481,1.312,z+u],[s*2.503,1.312,z+u],.026,6)
    }
    for(const q of signs)
      t.box(bar,[x+q*.145,rise-.089,11.69],[.023,.069,.033])
    r.strip([x-.15,rise-.089,11.694],[x+.15,rise-.089,11.694],Z,.042,tail?brake:diode)
    t.pipe(rail,[s*1.17,.794,11.598],[s*1.17,.794,11.73],.149,16)
    t.pipe(blank,[s*1.17,.794,11.717],[s*1.17,.794,11.762],.102,14)
    t.box(lip,[s*.353,1.671,11.745],[.038,.164,.051])
    for(let j=0;j<3;j++) {
      const v=s*(.157+j*.247)
      t.box(steelCoat,[v,1.064,11.692],[.072,.234,.169])
    }
  }
}
