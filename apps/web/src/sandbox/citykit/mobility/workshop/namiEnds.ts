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
  [.547,.873,2.399,.007],[.636,.875,2.395,.014],
  [.718,.871,2.399,.021],[.746,.866,2.396,.026],
  [.759,.857,2.383,.031],[.767,.838,2.353,.036],
  [.771,.8,2.267,.041],[.763,.742,2.131,.045],
]
const tail:Section[]=[
  [.238,.767,2.186,.021],[.238,.8,2.265,.023],[.251,.824,2.303,.019],
  [.267,.845,2.322,.012],[.291,.848,2.326,.011],[.312,.858,2.341,.006],
  [.333,.866,2.362,.006],[.356,.879,2.378,.006],[.371,.887,2.4,.004],
  [.393,.888,2.421,.001],[.419,.888,2.422,.001],[.435,.884,2.411,.002],
  [.441,.872,2.387,.003],[.455,.869,2.37,.006],
  [.503,.867,2.364,.007],[.706,.869,2.379,.009],
  [.774,.861,2.39,0],[.82,.851,2.395,.002],[.836,.848,2.397,.004],
  [.854,.838,2.39,.006],[.868,.82,2.358,.011],
  [.908,.799,2.312,.011],[.954,.787,2.226,.008],[.982,.736,2.148,.005],
]

function die(b:Car,f:number){
  const {fine,mid}=b
  // z is the fraction of the overhang left at each plan station.
  // Hold the first three stations level across the load aperture.
  const road=f>0
  // The nose has a wider die above the air duct. Give the lamps a
  // continuous load seat, with a shorter return into the wheelhouse.
  // Reserve the narrow centre land for the charge door and emblem.
  const plan=[
    [0,1,1],[.274,1,1],[.592,.995,1],[.749,.976,.999],[.841,.934,.997],
    [.896,.879,.991],[.944,.783,.977],[.974,.676,.928],[.993,.54,.806],[1,.392,.626],
    [.999,.273,.418],[.987,.157,.233],[.959,.069,.097],[.899,0,0],
  ].filter((_,i)=>fine||!(mid?[5,8,11]:[3,5,7,8,10,11,12]).includes(i))
  const all=road?front:tail
  const stations=mid?all:all.filter((_,i)=>[0,2,5,7,10,13,15,17,19,all.length-1].includes(i))
  const sections=(s:number,[u,t,shoulder]:number[])=>stations.map(([y,w,h,c]):V=>{
    const collapse=Math.min(1,Math.max(0,(u-.676)*3))
    const foot=road?1.982:1.996
    // Both production badges sit directly on the stamped steel, with
    // the last stations returning to the glass pocket and bonnet.
    const land=u<=.274&&(road?y>=.636&&y<=.746:y>=.706&&y<=.82)
    const tray=!road&&u<=.274&&y>=.455&&y<=.503
    let z=foot+(h-foot)*t
    if(road&&u>.274){
      const rise=Math.min(1,Math.max(0,(y-.34)/.13))*Math.min(1,(.852-y)/.112)
      const fold=y<=.484?.009:y<=.505?.017:y<=.547?.013:y<=.636?.017:.016
      z+=rise*((shoulder-t)*(h-foot)+fold*shoulder)
    }
    return [s*w*u,y+c*collapse,f*(land?2.412:tray?2.387:z)]
  })
  const arc=(s:number,p:number[])=>{
    const row=sections(s,p)
    if(!road){
      // Fold the upper reveal clear of the production number and the
      // two plate lights, then rise into the constant badge support.
      const i=stations.findIndex(v=>v[0]===.706)
      const prev=row[i-1],next=row[i]
      const edge:V=[prev[0]*.25+next[0]*.75,.674,p[0]<=.274?-2.387:prev[2]*.25+next[2]*.75]
      row.splice(i,0,edge)
    }
    return row
  }
  const ribs=[...plan.slice(1).reverse().map(a=>arc(-1,a)),...plan.map(a=>arc(1,a))]
  const tool=(m:Coating,i:number,j:number)=>press(b,m,ribs,f,i,j)
  if(!mid){
    tool(coal,0,2)
    tool(road?seal:cast,2,4)
    tool(road?cast:coal,4,5)
    tool(b.ink,5,ribs[0].length-1)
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
  tool(b.ink,19,ribs[0].length-1)
}

// On the Nami, the transparent lower door rides between removable
// vertical cassettes. Their outside ends turn into the deep load cheek.
// X, distance aft, outer normal X, top blade centre, shoulder,
// lower guide centre and half-height. The liftback seal at .612 runs
// all the way through both blades and the rolled service cover.
type Corner=[number,number,number,number,number,number,number]
const glazing:Corner[]=[
  [.218,2.35,  0,    .668,.762,.594,.005],
  [.249,2.394, 0,    .668,.768,.594,.005],
  [.268,2.421, 0,    .67, .777,.594,.006],
  [.28, 2.431, 0,    .673,.787,.594,.006],
  [.294,2.437, 0,    .675,.793,.594,.008],
  [.312,2.441, 0,    .677,.797,.594,.011],
  [.342,2.443, 0,    .679,.802,.594,.012],
  [.411,2.443, 0,    .682,.804,.594,.013],
  [.484,2.443, 0,    .685,.806,.594,.015],
  [.593,2.443, 0,    .69, .804,.594,.018],
  [.612,2.443, 0,    .691,.803,.594,.019],
  [.618,2.443, 0,    .692,.802,.594,.019],
  [.688,2.443, 0,    .698,.798,.594,.022],
  [.706,2.443, 0,    .7,  .796,.594,.022],
  [.717,2.443, 0,    .702,.796,.594,.031],
  [.755,2.442, .041, .704,.794,.594,.034],
  [.778,2.439, .181, .703,.792,.597,.029],
  [.803,2.432, .371, .7,  .79, .605,.022],
  [.827,2.42,  .591, .694,.788,.618,.016],
  [.849,2.4,   .793, .685,.783,.631,.011],
  [.867,2.374, .889, .68, .776,.639,.008],
  [.88, 2.341, .961, .676,.756,.643,.006],
  [.888,2.305, .996, .674,.742,.645,.005],
  [.887,2.278, 1,    .672,.727,.646,.004],
  [.873,2.253, 1,    .671,.718,.646,.004],
  [.85, 2.234, 1,    .67, .714,.646,.004],
]
export function liftback(b:Car,s:number){
  const line=glazing.filter((_,i)=>b.fine||!(b.mid?[1,5,8,9,17,21,24]:
    [1,3,5,7,8,9,10,11,14,17,18,20,22,24]).includes(i))
  return line.map(([x,z,u,h,cap,y,half])=>{
    const v=Math.sqrt(1-u*u)
    // The top post lands inside the same seam at the base of the
    // glass. The lower edge pitches up to meet the load threshold.
    const corner=Math.max(0,Math.min(1,(x-.6)/.28))
    const rim=Math.max(.431,.45+.049*corner-.013*(1-u))
    const toe=y-half,lip=y+half
    const top=h+.029-.013*u
    const low=toe-.035+.018*u
    const p=(height:number,d:number):V=>[s*(x-u*d),height,-z+v*d]
    const lamp=(height:number):V=>x>=.312&&x<=.755?
      [s*x,height,-2.445]:p(height,-.0015)
    return {x,h,cap,y,half,rim,toe,lip,top,low,p,lamp}
  })
}

// The nickel sill is continuous across the tail, rises around the
// optics and then runs out flush with the rear wheel arch. The flange
// underneath is folded into a two-piece thermoplastic corner shoe.
function casework(b:Car,s:number) {
  const course=liftback(b,s)
  const rows=course.map(({x,cap,rim,top,low,p})=>{
    const turn=Math.min(1,Math.max(0,(x-.741)/.115))
    const mute=x===.612||x===.618?.004:0
    const depth=.015-.008*turn
    const toe=rim+(low-rim)*.42
    const ridge=top+(cap-top)*.65
    return [
      p(rim-.038,.092),p(rim-.03,.06),p(rim-.022,.031),
      p(rim-.012,.02),p(rim-.006,.019),p(rim,.025),
      p(toe,.033),p(low-.014,depth),p(low-.008,.007),
      p(low-.005,.008),p(low,.012+mute),p(low+.002,.024+mute),
      p(top-.002,.022+mute),p(top,.011+mute),p(top+.006,.007),
      p(top+.009,.007),p(ridge,.015),p(cap-.012,.027),
      p(cap,.046),p(cap+.009,.092),
    ]
  })
  const divide=course.findIndex(k=>k.x===.612)
  const stamp=(m:Coating,i:number,j:number)=>{
    if(divide<0){press(b,m,rows,-s,i,j);return}
    press(b,m,rows.slice(0,divide+1),-s,i,j)
    press(b,seal,rows.slice(divide,divide+2),-s,i,j)
    press(b,m,rows.slice(divide+1),-s,i,j)
  }
  if(!b.mid){
    const draw=rows.map(r=>[r[0],r[3],r[8],r[10],r[13],r[15],r[19]])
    press(b,cast,draw,-s,0,1)
    press(b,b.ink,draw,-s,1,3)
    press(b,orbit,draw,-s,3,4)
    press(b,b.ink,draw,-s,4)
    return
  }
  stamp(coal,0,3);stamp(flint,3,4)
  stamp(b.ink,4,7);stamp(b.ink,7,9)
  stamp(seal,9,11);stamp(orbit,11,12)
  stamp(seal,12,14);stamp(flint,14,15)
  stamp(b.ink,15,18);stamp(b.ink,18,19)
}

function charging(b:Car){
  const {t,fine,mid}=b
  if(!mid)return
  // The die itself is the door. Follow the swept hinge and push-open
  // return across its flat and down the break onto the nose pressing.
  const slit=(x:number,y:number,h=0):V=>[x,y,2.4135-.013*Math.max(0,(.636-y)/.089)+h]
  const half=[[0,.743],[.177,.743],[.209,.738],[.222,.727],
    [.222,.663],[.212,.636],[.163,.585],[.146,.58],[0,.58]]
  const face=end(1)
  for(const s of sides){
    const line=half.map(([x,y])=>[slit(s*x,y),
      slit(s*x*.972,.665+(y-.665)*.943,-.0004)])
    press(b,seal,line,-s)
    // Small forward parking sensor, wet aperture inside a rubber grommet.
    edge(b,[s*.27,.66,2.412],face,cast,.035,.037,.033,.014)
    t.pipe(steel,[s*.27,.66,2.402],[s*.27,.66,2.413],.011,fine?14:8)
    if(fine)t.pipe(fog,[s*.27,.66,2.41],[s*.27,.66,2.415],.008,12)
  }
  edge(b,[0,.586,2.408],face,seal,.168,.015,.021,.005)
  if(fine)edge(b,[0,.589,2.411],face,flint,.127,.007,.008,.002)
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
    if(fine){
      for(let i=0;i<8;i++){
        const x=.017+i*.049
        t.beam(iron,p(x,.311,2.332),p(x,.416,2.353),.008,.011)
      }
      t.pipe(steel,p(.659,.463,2.394),p(.659,.463,2.409),.009,8)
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

// The side press runs from the back edge of the wheelhouse right round
// to the loading panel. At the pane the last two returns follow the
// rake of the glass exactly. Retain the wide spot-weld flange beneath
// the seal. This also covers the black end cap of the passenger cell.
function cheeks(b:Car,s:number){
  const rows=[
    // distance aft, shoulder, waist, lower swage, inner corner, edge
    [2.011,.837,.912,.433,.682,.996],
    [2.052,.878,.955,.424,.683,1.036],
    [2.091,.882,.956,.417,.671,1.018],
    [2.108,.881,.951,.416],
    [2.165,.88,.927,.413],
    [2.249,.876,.884,.414],
    [2.321,.869,.846,.422],
    [2.375,.843,.801,.441,.585,.893],
    [2.391,.814,.78,.463,.499,.876],
    [2.403,.77,.761,.485,.407,.833],
    [2.407,.616,.727,.501,.303,.782],
  ].filter((_,j)=>b.mid||![3,4,6,8].includes(j)).map(([z,x,y,h,l,k])=>{
    const v=(2.375-z)/.284
    const u=l??.585+.086*v,r=k??.893+.125*v
    const p=(x:number,y:number):V=>[s*x,y,-z]
    const line=[p(x-.173,h+.014),p(x-.064,h-.007),p(x-.035,h),
      p(x-.007,h+.04),p(x-.001,h+.075),p(x,y-.117),
      p(x-.002,y-.026),p(x-.004,y),p(x-.019,y+.025),
      p(x-.095,r+.017),p(u+.024,r+.009),p(u,r),p(u-.031,r-.079)]
    return b.mid?line:[line[0],line[2],line[4],line[7],line[8],line[9],line[11],line[12]]
  })
  // Close the short return under the reflector, also in the skyline mesh.
  const limit=rows[0].length-2
  press(b,b.ink,rows,s,0,limit)
  press(b,seal,rows,s,limit)
  const a=rows.at(-1)!
  const toe:V=[s*.483,.653,-2.397]
  for(let i=1;i<a.length;i++)b.t.face([a[i-1],a[i],toe],b.ink,[0,0,-1])
  b.t.face([a.at(-1)!,a[0],toe],b.ink,[0,0,-1])
}

// Pull the full width of a gloved hand from the shadow below the lip.
// Ends follow the face round the observation window. No bolt-on boss.
function latch(b:Car){
  const draw=[
    [-.293,.829,2.377],[-.247,.84,2.394],[-.183,.848,2.405],
    [-.119,.85,2.409],[.119,.85,2.409],[.183,.848,2.405],
    [.247,.84,2.394],[.293,.829,2.377],
  ].filter((_,i)=>b.mid||![1,3,4,6].includes(i))
  const rows=draw.map(([x,y,z])=>{
    const p=(v:number,u:number):V=>[x,y+v,-z-u]
    return [p(-.024,-.037),p(-.02,.001),p(.004,.003),
      p(.008,.021),p(.016,.023),p(.022,.015),p(.028,-.038)]
  })
  press(b,coal,rows,-1,0,3)
  press(b,b.mid?silver:flint,rows,-1,3,5)
  press(b,b.ink,rows,-1,5)
  if(b.fine)edge(b,[0,.849,-2.416],end(-1),cast,.08,.012,.019,.004)
}

function loading(b:Car){
  const {t,mid,fine}=b
  // Folded loading lip. The side bosses retain the rub plate clear
  // of both the registration panel and the lamp service opening.
  roll(b,cast,[[-2.435,.522,.021,.013,0,.417],[-2.411,.589,.029,.015,0,.413],
    [-2.298,.657,.034,.017,0,.408]])
  latch(b)
  const f=end(-1)
  for(const s of sides){
    cheeks(b,s)
    casework(b,s)
  }
  if(mid){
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
    const a=edgeLoop(i,0),c=edgeLoop(i,1)
    t.beam(coal,a,c,.024,.019)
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
