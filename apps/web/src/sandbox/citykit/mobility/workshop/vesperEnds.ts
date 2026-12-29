import { type Car, sides, steel, iron, seal, alloy } from '../../../urban/fleet/schedule'
import { type Coating, type V } from '../../../vessel/geometry'
import { roll, press, type Landing } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { bonnet } from '../motor/bonnet'
import { end, top, pin } from '../heavy/form'
import { orbit, flint, silver, cast } from './marqueShell'
import { coal, edge, garnet } from './shop'

// Shoulder tangent stations, including the return behind the light
// buckets. The low splitter, crash beam and nose are sections of one
// pressing. Only the cooling throats and the rear diffuser interrupt it.
// x, z, normal x, normal z, rise, front and rear crown, then the
// matching weld lands: x, z, height at bonnet, height at boot.
const shoulder=[
  [0,2.354,0,1,0,.729,.803,  0,2.125,.731,.858],
  [.156,2.353,.012,1,-.002,.728,.802,  .138,2.125,.731,.857],
  [.258,2.352,.022,.999,-.003,.726,.801,  .224,2.124,.73,.857],
  [.403,2.349,.035,.999,-.004,.718,.793,  .35,2.122,.728,.856],
  [.547,2.343,.064,.998,-.003,.71,.784,  .476,2.12,.727,.855],
  [.67,2.332,.133,.991,.002,.707,.775,  .565,2.116,.726,.854],
  [.765,2.313,.242,.968,.008,.705,.764,  .642,2.112,.724,.847],
  [.813,2.295,.466,.886,.013,.708,.763,  .695,2.104,.721,.834],
  [.847,2.268,.729,.684,.019,.709,.764,  .731,2.096,.715,.822],
  [.866,2.24,.869,.495,.023,.711,.77,  .754,2.086,.707,.813],
  [.876,2.212,.959,.284,.026,.714,.778,  .77,2.076,.698,.804],
  [.881,2.171,.999,.018,.028,.723,.796,  .782,2.061,.694,.795],
  [.876,2.117,.976,-.212,.03,.743,.823,  .791,2.042,.694,.789],
  [.843,2.061,.814,-.581,.031,.756,.843,  .795,2.02,.703,.791],
  [.812,2.032,.53,-.848,.036,.776,.862,  .793,1.998,.716,.794],
]

function tooling(b:Car,f:number){
  const {mid,fine}=b
  const rear=f<0
  const sweep=(row:number[],s:number)=>{
    const [x,z,u,v,l,forward,aft,inside,back,lid,hatch]=row
    const y=rear?aft:forward
    const p=(d:number,h:number):V=>[s*(x+u*d),h,f*(z+v*d)]
    // A constant inset folds over itself as soon as the radius of
    // the corner becomes shorter than the return. Blend to a separate
    // weld line inside the wing and stop the normal sweep at 21 mm.
    const root=(height:number):V=>[s*inside,height,f*back]
    const crown=rear?hatch:lid
    const shelf:V=[s*(.62*(x-u*.021)+.38*inside),
      y+.34*(crown-y),f*(.62*(z-v*.021)+.38*back)]
    const lower=l+(rear?.234:.191)
    const kick=l*(rear?.372:.7)
    const relief=rear?-.032:-.073
    const room=rear&&x<.261?-.038:0
    // The thumb lip of the front bumper turns up into a deep
    // grille pocket. The tail lands higher, on a vented apron.
    const rim=rear?.327:.25
    const r=rear?.493:.443
    const line=[
      root(lower+.034),p(-.021,lower-.008),
      p(.041,lower),p(.054,lower+.012),p(.055,lower+.022),
      p(.039,rim-.014+l),p(.026,rim+l),
      p(relief+.013,rim+.017+l),p(relief,rim+.041+l),
      p(relief,r-.021+kick),p(-.008+room,r-.012+kick),
      p(.041+room,r+kick),p(.047+room,r+.014+kick),
      p(.046+room,.513+kick),p(.033+room,.528+kick),
      p(.026,.595+kick),p(.034,y-.048),p(.044,y-.026),
      p(.038,y-.012),p(.025,y-.003),p(-.021,y),
      shelf,root(crown),
    ]
    if(!mid)return [line[0],line[2],line[6],line[7],line[9],line[11],line[14],line[17],line[19],line[22]]
    return line
  }
  const stations=fine?shoulder:shoulder.filter((_,i)=>!(mid?[1,9,13]:[1,3,5,7,9,11,13]).includes(i))
  const rows=[...stations.slice(1).reverse().map(r=>sweep(r,-1)),...stations.map(r=>sweep(r,1))]
  const paint=(m:Coating,i:number,j:number)=>press(b,m,rows,f,i,j)
  if(!mid){
    paint(coal,0,2)
    paint(seal,2,5)
    paint(b.ink,5,9)
    return
  }
  paint(coal,0,3)
  paint(fine?flint:cast,3,4)
  paint(rear?cast:b.ink,4,6)
  paint(coal,6,8)
  paint(seal,8,10)
  paint(iron,10,11)
  paint(rear?cast:b.ink,11,14)
  paint(b.ink,14,17)
  paint(b.ink,17,20)
  paint(b.ink,20,22)
}

// Mouths beside the splitter carry separate heat-exchanger runs.
// The rising painted outboard cheek returns into the wheelhouse,
// leaving the light guide and all the fin ends visible from the side.
function cooling(b:Car,s:number){
  const {mid,fine,t}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const pillar=(x:number,y:number,z:number,w:number)=>{
    const v=(u:number,d:number)=>p(x+w*u,y,z-d)
    const r=[v(-1,.12),v(-.858,.014),v(-.631,.001),v(.603,0),v(.919,.011),v(1,.134)]
    return [...r,r[0]]
  }
  const arch=[
    pillar(.573,.234,2.377,.062),pillar(.568,.272,2.382,.039),
    pillar(.526,.407,2.392,.034),pillar(.506,.466,2.39,.068),
  ]
  press(b,b.ink,arch,-s)
  for(const j of [0,3])t.face(arch[j].slice(0,-1),b.ink,[0,j?1:-1,0])
  const side=[
    pillar(.807,.238,2.331,.078),pillar(.809,.302,2.328,.065),
    pillar(.801,.411,2.337,.061),pillar(.794,.502,2.343,.072),
  ]
  press(b,b.ink,side,-s)
  for(const j of [0,3])t.face(side[j].slice(0,-1),cast,[0,j?1:-1,0])
  if(!mid)return
  const snow=b.theme==='ice',dust=b.theme==='badlands'
  // An Alpine core breathes through three variable shutters. Dust
  // grilles use tighter vanes. A cold shutter almost closes the core.
  const n=snow?2:dust?5:3
  for(let i=0;i<n;i++){
    const y=.269+.145*(i+.5)/n,cut=.517-(y-.271)*.304
    const fin=(x:number,z:number)=>{
      const h=(snow?.065:.024)*3/n
      const lip=(l:number,d:number)=>p(x,y+l*h,z-d)
      return [lip(-.45,.082),lip(-.2,.011),lip(-.01,0),lip(.145,.004),lip(.55,.081)]
    }
    const span=[fin(0,2.364-i*.003),fin(.342,2.354-i*.003),fin(cut+.044,2.342-i*.003)]
    press(b,cast,span,s,0,2)
    press(b,snow?silver:flint,span,s,2,3)
    press(b,iron,span,s,3)
  }
  for(let i=0;i<(dust?2:3);i++){
    const x=.643+.034*i
    t.beam(cast,p(x,.265,2.312),p(x-.019,.457,2.342),.022,.046,.004)
  }
  if(!fine)return
  for(let i=0;i<(dust?13:8);i++){
    const x=.021+i*(dust?.033:.056)
    t.beam(iron,p(x,.27,2.285),p(x,.426,2.303),dust?.007:.01,.021)
  }
  pin(b,p(.533,.378,2.391),end(1),.009,steel)
  edge(b,p(.817,.35,2.349),end(1),orbit,.041,.019,.043,.006)
}

// The wake is attached at the bottom of the hatch, above a full-width
// stone shield. Three vertical diffuser fences bolt to the undertray.
function returnAir(b:Car,s:number){
  const {t,fine,mid}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,-z]
  const r=[
    [.265,.312,.499,2.334],[.299,.319,.488,2.352],[.407,.34,.471,2.357],
    [.614,.354,.459,2.353],[.715,.352,.47,2.336],[.797,.332,.489,2.317],
    [.837,.299,.511,2.295],[.87,.278,.528,2.246],[.878,.271,.52,2.168],
  ].map(([x,y,h,z])=>[
    p(x-.034,y-.034,z-.091),p(x,y-.019,z-.008),p(x,y,z),
    p(x-.002,y+.012,z-.009),p(x-.018,y+.029,z-.055),
    p(x-.018,h-.023,z-.054),p(x,h-.014,z-.012),p(x,h,z+.017),
    p(x,h+.019,z+.012),p(x-.032,h+.039,z-.089),
  ])
  if(!mid){
    const rail=r.filter((_,i)=>![1,3,5].includes(i)).map(a=>[a[0],a[2],a[4],a[5],a[7],a[9]])
    press(b,cast,rail,-s,0,2)
    press(b,coal,rail,-s,2,3)
    press(b,b.ink,rail,-s,3)
    return
  }
  press(b,cast,r,-s,0,2)
  press(b,b.ink,r,-s,2,4)
  press(b,coal,r,-s,4,6)
  press(b,b.ink,r,-s,6,9)
  for(let j=0;j<3;j++){
    const x=.161+.187*j
    const side=(d:number)=>[
      p(x+d,.185,2.045),p(x+d,.2,2.262),p(x+d,.247,2.388),
      p(x+d,.299,2.372),p(x+d,.26,2.085),
    ]
    const a=side(-.011),c=side(.011)
    t.face(a,iron,[-s,0,0]);t.face(c,cast,[s,0,0])
    for(let k=0;k<5;k++){
      const u=(k+1)%5
      sheet(b,k===2?flint:coal,a[k],c[k],c[u],a[u],[0,a[u][2]-a[k][2],a[k][1]-a[u][1]])
    }
  }
  // Exhaust venting for the aft power pack discharges below the lamp.
  t.beam(steel,p(.271,.397,2.337),p(.744,.418,2.342),.013,.03)
  for(const [x,h] of [[.301,.399],[.731,.417]]){
    t.beam(cast,p(x,h,2.345),p(x,h,2.285),.021,.023)
  }
  if(!fine)return
  for(let j=0;j<12;j++){
    const x=.317+.033*j
    t.beam(iron,p(x,.347,2.325),p(x+.025,.469,2.336),.011,.019)
  }
  pin(b,p(.715,.482,2.35),end(-1),.008,alloy)
}

function lids(b:Car){
  const nose:Landing[]=[
    [1.143,.733,.024,.015,0,.821],[1.228,.748,.041,.023,0,.828],
    [1.583,.745,.046,.024,0,.819],[1.876,.701,.038,.018,0,.772],
    [2.184,.646,.029,.016,0,.724],[2.313,.46,.018,.011,0,.709],
  ]
  bonnet(b,nose)
  roll(b,b.ink,[[-2.302,.759,.045,.018,0,.795],[-2.254,.812,.064,.027,0,.827],
    [-2.154,.802,.067,.036,0,.851],[-2.053,.762,.055,.031,0,.878]],true)
  // A pressure lip is stowed above dark pivot pockets. Keep the coat
  // visible around its ends rather than spanning the car with a block.
  roll(b,cast,[[-2.353,.593,.017,.009,0,.838],[-2.303,.716,.022,.012,0,.856],
    [-2.188,.773,.021,.012,0,.869],[-2.117,.759,.014,.009,0,.879]])
  edge(b,[0,.837,-2.361],end(-1),garnet,.508,.018,.035,.008)
  if(!b.mid)return
  for(const s of sides){
    roll(b,b.ink,[[1.133,.069,.039,.017,s*.802,.825],[1.517,.083,.041,.023,s*.791,.84],
      [1.822,.084,.038,.029,s*.77,.804],[2.069,.087,.029,.019,s*.707,.738],
      [2.22,.064,.021,.009,s*.665,.702]],true)
    if(!b.fine)continue
    pin(b,[s*.585,.881,-2.233],top,.008)
    for(let i=0;i<4;i++){
      const z=1.232+.026*i
      b.t.beam(iron,[s*.191,.872,z],[s*.403,.87,z],.011,.013)
    }
  }
}

export function vesperEnds(b:Car){
  lids(b)
  for(const s of sides){
    tooling(b,s)
    cooling(b,s)
    returnAir(b,s)
  }
}
