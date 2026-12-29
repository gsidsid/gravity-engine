import { type Car, seal, steel, iron, sides } from '../../../urban/fleet/schedule'
import type { V, Coating } from '../../../vessel/geometry'
import { sheet } from '../motor/die'
import { press, roll } from '../motor/pressingDie'
import { end, pin, top } from '../heavy/form'
import { cast, flint, silver, fog, orbit } from './marqueShell'
import { coal, edge, garnet, scrub } from './shop'

// Transverse die stations from undertray up to the sill of each lid.
// A short flat end and a broad wrap into the wheel arch define the
// forward-control shape. There is no second bumper behind the wing.
type Section=[y:number,w:number,z:number,lift:number]
const front:Section[]=[
  [.233,.786,2.176,.022],[.231,.817,2.29,.023],[.243,.837,2.341,.019],
  [.261,.851,2.358,.016],[.278,.852,2.357,.012],[.287,.85,2.342,.01],
  [.311,.848,2.325,.004],[.405,.851,2.332,.01],[.421,.858,2.358,.012],
  [.438,.871,2.384,.006],[.452,.882,2.396,.003],[.484,.887,2.398,0],
  [.493,.884,2.392,0],[.505,.879,2.385,.004],
  [.547,.873,2.388,.007],[.657,.875,2.395,.014],
  [.718,.871,2.399,.021],[.742,.866,2.396,.026],
  [.759,.857,2.383,.031],[.767,.838,2.353,.036],
  [.771,.8,2.267,.041],[.763,.742,2.131,.045],
]
const tail:Section[]=[
  [.238,.767,2.186,.021],[.238,.8,2.265,.023],[.251,.824,2.303,.019],
  [.267,.845,2.322,.012],[.291,.848,2.326,.011],[.312,.858,2.341,.006],
  [.333,.866,2.362,.006],[.356,.879,2.378,.006],[.371,.887,2.4,.004],
  [.393,.888,2.421,.001],[.419,.888,2.422,.001],[.435,.884,2.411,.002],
  [.441,.872,2.387,.003],[.455,.869,2.37,.006],
  [.503,.867,2.364,.007],[.659,.869,2.379,.009],
  [.774,.861,2.39,0],[.82,.851,2.395,.002],[.836,.848,2.397,.004],
  [.854,.838,2.39,.006],[.868,.82,2.358,.011],
  [.91,.799,2.312,.028],[.963,.787,2.226,.037],[.995,.736,2.148,.033],
]

function die(b:Car,f:number){
  const {fine,mid}=b
  // z is the fraction of the overhang left at each plan station.
  // Hold the first three stations level across the load aperture.
  const road=f>0
  const plan=[
    [0,1],[.318,1],[.592,.995],[.749,.976],[.841,.934],
    [.896,.879],[.944,.783],[.974,.676],[.993,.54],[1,.392],
    [.999,.273],[.987,.157],[.959,.069],[.899,0],
  ].filter((_,i)=>fine||!(mid?[1,5,8,11]:[1,3,5,7,8,10,11,12]).includes(i))
  const all=road?front:tail
  const stations=mid?all:all.filter((_,i)=>[0,2,5,7,10,13,15,17,19,all.length-1].includes(i))
  const arc=(s:number,[u,t]:number[])=>stations.map(([y,w,h,c]):V=>{
    const collapse=Math.min(1,Math.max(0,(u-.676)*3))
    const foot=road?1.982:1.996
    return [s*w*u,y+c*collapse,f*(foot+(h-foot)*t)]
  })
  const ribs=[...plan.slice(1).reverse().map(a=>arc(-1,a)),...plan.map(a=>arc(1,a))]
  const tool=(m:Coating,i:number,j:number)=>press(b,m,ribs,f,i,j)
  if(!mid){
    tool(coal,0,2)
    tool(road?seal:cast,2,4)
    tool(road?cast:coal,4,5)
    tool(b.ink,5,9)
    return
  }
  tool(coal,0,3)
  tool(road?flint:cast,3,5)
  tool(road?seal:iron,5,7)
  tool(cast,7,9)
  tool(flint,9,11)
  tool(coal,11,13)
  tool(b.ink,13,16)
  tool(b.ink,16,19)
  tool(b.ink,19,stations.length-1)
}

function charging(b:Car){
  const {t,fine,mid}=b
  // Flush central socket panel between the two lamp cassettes. The
  // charge flap opens upward, lifting the maker badge with it.
  roll(b,b.ink,[[2.199,.263,.103,.028,0,.647],[2.344,.263,.111,.025,0,.64],
    [2.385,.251,.107,.024,0,.64],[2.401,.224,.087,.018,0,.638]])
  if(!mid)return
  const face=end(1)
  edge(b,[0,.555,2.406],face,seal,.312,.029,.04,.009)
  edge(b,[0,.558,2.408],face,flint,.226,.013,.019,.004)
  for(const s of sides){
    edge(b,[s*.283,.654,2.395],face,orbit,.035,.057,.039,.013)
    t.pipe(steel,[s*.284,.654,2.393],[s*.284,.654,2.4],.01,fine?14:8)
    if(fine)t.pipe(fog,[s*.284,.654,2.398],[s*.284,.654,2.405],.007,12)
  }
}

function shutter(b:Car){
  const {t,mid,fine}=b
  const ice=b.theme==='ice',dust=b.theme==='badlands'
  const levels=mid?ice?2:dust?5:3:2
  for(let j=0;j<levels;j++){
    const y=.308+.099*(j+.48)/levels
    const w=.457+(y-.308)*.647
    const d=ice?.038:.053/levels
    t.beam(ice?cast:iron,[-w,y,2.345],[w,y,2.345],d,.054)
    if(mid)t.beam(j===0?silver:flint,[-w+.011,y+.007,2.372],[w-.011,y+.007,2.372],.006,.009)
  }
  for(const s of sides){
    const p=(x:number,y:number,z:number):V=>[s*x,y,z]
    const uprights=[[.292,.301,2.367],[.333,.362,2.366],[.397,.389,2.365],[.43,.421,2.358]]
      .map(([y,x,z])=>[p(x,y,z-.105),p(x+.082,y,z-.005),p(x+.114,y,z),
        p(.684,y,z-.016),p(.751,y,z-.074),p(.814,y,z-.156)])
    press(b,cast,uprights,-s)
    if(!mid)continue
    t.beam(flint,p(.616,.349,2.345),p(.717,.365,2.289),.024,.042,.004)
    t.beam(coal,p(.733,.516,2.337),p(.823,.514,2.228),.039,.044,.006)
    if(fine){
      for(let i=0;i<8;i++){
        const x=.017+i*.049
        t.beam(iron,p(x,.311,2.332),p(x,.416,2.353),.008,.011)
      }
      t.pipe(steel,p(.659,.463,2.36),p(.659,.463,2.392),.009,8)
    }
  }
}

function bonnet(b:Car){
  const {t,mid,fine}=b
  // A short bonnet folds over the transverse wash rail. Split the
  // crease at the two gutters and land the rail below the glass seal.
  const sections=[
    [1.577,.74,.882],[1.66,.773,.895],[1.764,.787,.89],
    [1.956,.779,.858],[2.159,.747,.816],[2.284,.712,.797],
    [2.337,.626,.783],[2.367,.462,.763],
  ]
  for(const s of sides){
    const ribs=sections.map(([z,w,y])=>{
      const p=(k:number,h:number):V=>[s*w*k,y+h,z]
      return [p(0,0),p(.47,-.005),p(.748,-.014),p(.76,-.018),p(.776,-.015),
        p(.82,-.007),p(.877,-.007),p(.913,-.012),p(.983,-.033),p(1,-.061),p(.864,-.099)]
    })
    press(b,b.ink,ribs,s,0,2)
    press(b,mid?iron:b.ink,ribs,s,2,4)
    press(b,b.ink,ribs,s,4,8)
    press(b,b.ink,ribs,s,8)
    if(!mid)continue
    const points:V[]=[[.132,.892,1.628],[.298,.886,1.646],[.468,.878,1.674]]
    for(let i=1;i<points.length;i++){
      const [x,y,z]=points[i-1],[u,h,k]=points[i]
      t.beam(coal,[x*s,y,z],[u*s,h,k],.014,.03)
    }
    if(fine)t.pipe(flint,[s*.317,.857,1.697],[s*.317,.898,1.702],.014,12,.009)
  }
}

// The lamp is replaced from the back of the body. Fold a painted
// shoulder and return into the rebate rather than exposing the rear of
// the lamp tray. The flared top follows the glass corners and tapers
// out below the quarter window, clear of the lower demister.
function cheeks(b:Car,s:number){
  const rows=[
    [2.05,.87,.785,.478,.865],[2.135,.898,.747,.46,.874],
    [2.252,.904,.707,.45,.876],[2.321,.899,.664,.445,.872],
    [2.386,.884,.585,.455,.842],[2.41,.865,.45,.479,.818],
    [2.421,.836,.399,.501,.788],[2.426,.794,.38,.518,.748],
  ].filter((_,i)=>b.mid||![1,3,6].includes(i)).map(([z,x,l,h,k])=>{
    const p=(x:number,y:number):V=>[s*x,y,-z]
    const line=[p(x-.125,h),p(x-.034,h+.008),p(x-.006,h+.046),p(x,h+.084),
      p(x,k-.126),p(x-.008,k-.065),p(x-.032,k-.031),p(x-.075,k-.014),p(l,k-.007),p(l-.031,k-.066)]
    return b.mid?line:[line[0],line[2],line[4],line[6],line[8],line[9]]
  })
  press(b,b.ink,rows,s)
}

function loading(b:Car){
  const {t,mid,fine}=b
  // Folded loading lip. The side bosses retain the rub plate clear
  // of both the registration panel and the lamp service opening.
  roll(b,cast,[[-2.435,.522,.021,.013,0,.417],[-2.411,.589,.029,.015,0,.413],
    [-2.298,.657,.034,.017,0,.408]])
  roll(b,b.ink,[[-2.399,.246,.063,.011,0,.779],[-2.339,.281,.07,.026,0,.78],
    [-2.211,.314,.083,.026,0,.787]])
  const f=end(-1)
  for(const s of sides)cheeks(b,s)
  edge(b,[0,.878,-2.384],f,coal,.394,.042,.087,.014)
  if(mid){
    edge(b,[0,.881,-2.389],f,silver,.291,.018,.022,.005)
    for(const s of sides){
      if(!fine)continue
      for(let j=0;j<5;j++){
        const x=s*(.071+j*.094)
        edge(b,[x,.444,-2.385],top,iron,.054,.069,.027,.008)
      }
      pin(b,[s*.451,.423,-2.436],f,.008)
    }
    if(fine)scrub(b,[0,.414,-2.435],f,.661,.017,591)
  }
  // The lower screen is recessed into the door. Its folded seals
  // stop at both side columns, below the swept main rear window.
  const n=fine?18:mid?10:4
  const edgeLoop=(j:number,v:number,d=0):V=>{
    const u=2*j/n-1
    return [(.585+.086*v)*u,.902+.125*v-.009*u*u,-2.399+.024*u*u+.284*v+d]
  }
  for(let i=0;i<n;i++){
    const c=edgeLoop(i,0),d=edgeLoop(i+1,0),a=edgeLoop(i,1),r=edgeLoop(i+1,1)
    sheet(b,fog,c,a,r,d,[0,1,-1])
    for(const k of [0,1]){
      const u=edgeLoop(i,k),v=edgeLoop(i+1,k)
      sheet(b,orbit,u,v,edgeLoop(i+1,k,.137),edgeLoop(i,k,.137),[0,2*k-1,-.2])
      if(mid)t.beam(seal,u,v,.016,.014)
    }
    if(fine)for(const k of [.28,.587])t.beam(steel,edgeLoop(i,k,-.002),edgeLoop(i+1,k,-.002),.002,.003)
  }
  for(const i of [0,n]){
    const s=i?1:-1,a=edgeLoop(i,0),c=edgeLoop(i,1)
    const p:V=[s*.814,.945,-2.169]
    sheet(b,b.ink,a,c,p,[s*.74,.844,-2.311],[s,1,-1])
    t.beam(coal,a,c,.021,.024)
  }
  edge(b,[0,.328,-2.383],f,garnet,.143,.027,.071,.007)
}

export function namiEnds(b:Car){
  die(b,1)
  die(b,-1)
  bonnet(b)
  charging(b)
  shutter(b)
  loading(b)
}
