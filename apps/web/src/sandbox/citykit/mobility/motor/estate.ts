import { bonnet } from './bonnet'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V, Z, X, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Frame, monocoque, rib } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { black, edge, mirror, obsidian, panel } from './die'
import { landau, prow, estateHardware } from './pressworkEstate'
import { longroofEnd } from './longroofGate'
import { press, roll } from './pressingDie'

// ROTHE Ordo. A long, continuous luggage opening over a compact floor.
// The four glazing bays land directly in the upper sills of the inner
// press. Keep the screen endpoints in register with the optical cabin.
export const estateFrame:Frame={
  rear:-2.103,front:1.385,arch:.391,welt:.039,
  ribs:[
    [-2.177,.289,.851,.904,.873,.824,.97,0],
    [-2.103,.278,.859,.929,.884,.841,.964,.002],
    [-2.024,.272,.855,.938,.883,.841,.963,.006],
    [-1.94,.268,.851,.941,.881,.841,.962,0],
    [-1.722,.263,.85,.945,.875,.841,.959,0],
    [-1.51,.26,.85,.946,.869,.841,.957,0],
    [-1.258,.256,.85,.94,.859,.841,.954,0],
    [-1.08,.253,.851,.931,.854,.84,.952,0],
    [-.934,.248,.886,.92,.851,.839,.951,.012],
    [-.746,.244,.892,.918,.849,.838,.949,.017],
    [-.149,.241,.896,.915,.846,.837,.944,.021],
    [.747,.247,.894,.921,.844,.837,.944,.022],
    [.949,.256,.888,.928,.844,.837,.944,.01],
    [1.06,.266,.851,.931,.844,.839,.944,0],
    [1.385,.266,.851,.944,.849,.837,.944,0],
    [1.49,.266,.851,.946,.853,.837,.947,0],
    [1.779,.266,.851,.944,.836,.839,.922,0],
    [1.92,.266,.851,.939,.818,.831,.901,0],
    [2.064,.276,.858,.927,.797,.811,.88,.008],
    [2.178,.294,.835,.885,.761,.739,.832,0],
  ],
}
// Both door stiles are upright. The two end panes take the rake into
// the glass. Match the opposite-side aperture in roadGlass to these.
export const estatePosts:Post[]=[
  [-2.103,-1.766,.694,1.532],[-1.258,-1.258,.741,1.566],
  [-.149,-.149,.741,1.566],[.949,.636,.725,1.566],[1.385,.763,.644,1.526],
]
const nickel=metal.turned(0xb2a589),satin=metal.satin(0x8f8475)

function lids(b:Car) {
  const {t,mid,fine}=b
  bonnet(b,[
    [1.264,.643,.046,.021,0,.92],[1.537,.716,.065,.042,0,.951],
    [1.921,.71,.061,.041,0,.923],[2.141,.638,.047,.033,0,.862],
    [2.267,.57,.033,.019,0,.842],[2.326,.52,.026,.017,0,.824],
  ])
  prow(b)
  // A short rain lip level with the upper end of the luggage roof. The return
  // clears the stop repeater and the cantilever lands on two steel
  // straps immediately above the bonded rear-screen header.
  roll(b,b.ink,[
    [-1.954,.621,.01,.006,0,1.623],[-1.921,.688,.017,.009,0,1.62],
    [-1.862,.713,.025,.014,0,1.612],[-1.784,.711,.032,.018,0,1.607],
    [-1.724,.679,.031,.018,0,1.614],[-1.658,.618,.017,.011,0,1.624],
  ],true)
  if(!mid)return
  t.loft(black,[
    [-1.948,.593,.009,.004,0,1.61],[-1.891,.66,.014,.007,0,1.599],
    [-1.796,.666,.023,.012,0,1.589],
  ],[0,0,0],[Z,X,Y])
  for(const q of sides){
    t.beam(iron,[q*.524,1.587,-1.843],[q*.519,1.564,-1.712],.043,.089,.008)
    if(!fine)continue
    for(const x of [.493,.541]){
      t.pipe(seal,[q*x,1.582,-1.851],[q*x,1.637,-1.851],.012,10)
      t.pipe(steel,[q*x,1.635,-1.851],[q*x,1.639,-1.851],.008,6)
    }
    t.beam(edge,[q*.123,1.608,-1.955],[q*.531,1.61,-1.954],.005,.016)
  }
}

// Short die split at each pillar. Roll the lower kick out into a thin
// nickel swage well clear of the grab recesses and door hardware. The
// sill, outer door and corner leave no long plank across the joint.
function leaves(b:Car,s:number){
  const {t,mid,fine}=b,posts=estatePosts
  const at=(x:number,h:number,z:number):V=>[s*x,h,z]
  // The edge of a door, its rubber gasket and the return of the
  // adjoining wing all come off the same die. Kick the leading seam
  // forward into the A post and hold the rear cut above the wheel.
  // At the centre post the two pressings share a single channel.
  const profile=(leaf:number,u:number)=>{
    const z=(rear:number,front:number)=>leaf===0?
      rear+(-.149-rear)*u:-.149+(front+.149)*u
    // A straight kick pressing takes the eye through both doors.
    // Draw the cut rearward around the wheel in one radius, ending
    // vertically under the C post so the door opens past the arch.
    const low=z(-.918,.866),flare=low*low
    const swell=.936+.009*flare-.004*low
    const y=.519-.004*low
    const swage=(x:number,h:number,run:number)=>at(x,y+h,z(-.918-.098*run,.866+.033*run))
    const cheek=(rear:number,front:number,relief:number,dy:number)=>{
      const v=z(rear,front),[,,,x,h]=rib(estateFrame,v)
      return at(x+relief,h+dy,v)
    }
    const last=z(-1.258,.949)
    const [,,,x,h,r,l]=rib(estateFrame,last)
    return [
      at(.822,.359,low),at(.916,.376,low),at(.928,.386,low),at(.935,.416+.014*flare,low),
      swage(swell-.006,-.022,.28),swage(swell,-.005,.31),
      swage(swell+.001,.001,.34),swage(swell-.003,.012,.39),
      swage(swell-.022-.005*flare,.073,.61),
      cheek(-1.083,.919,.004,-.153),cheek(-1.164,.927,.01,-.102),
      cheek(-1.212,.932,.012,-.077),cheek(-1.244,.944,.012,-.054),
      cheek(-1.256,.948,.013,-.033),at(x+.009,h-.008,last),at(x+.006,h+.002,last),
      at(x+.001,h+.014,last),at(x-.013,h+.027,last),at(r+.006,l,last),at(r-.015,l-.011,last),
    ]
  }
  const draws=[profile(0,0),profile(0,1),profile(1,1)]
  // Measure flange width normal to each cut. A pure offset in Z
  // would collapse the seam as it runs over the top of the arch.
  const offset=(edge:number,d:number,roll:number)=>draws[edge].map(([x,y,z],i):V=>{
    let a=0,c=1
    if(i>=9&&i<=13){
      const p=draws[edge][i-1],r=draws[edge][i+1]
      a=p[2]-r[2];c=r[1]-p[1]
      const k=1/Math.sqrt(a*a+c*c)
      a*=k;c*=k
    }
    return [x-s*roll,y+d*a,z+d*c]
  })
  const paint=(rows:V[][])=>{
    if(!mid){
      press(b,b.ink,rows.map(r=>[r[0],r[2],r[6],r[8],r[11],r[13],r[15],r[18]]),-s)
      return
    }
    press(b,black,rows,-s,0,2)
    press(b,b.ink,rows,-s,2,5)
    press(b,satin,rows,-s,5,6)
    press(b,b.ink,rows,-s,6,8)
    press(b,b.ink,rows,-s,8,15)
    press(b,b.ink,rows,-s,15,17)
    press(b,b.ink,rows,-s,17,19)
  }
  for(let leaf=0;leaf<2;leaf++){
    const list=(mid?[.054,.203,.493,.801,.955]:[.53]).map(k=>profile(leaf,k))
    const gap=mid?.005:0
    paint([offset(leaf,gap,0),...list,offset(leaf+1,-gap,0)])
  }
  for(const front of [false,true])latch(b,s,front)
  extractor(b,s)
  if(!mid)return
  for(const j of [0,1,2]){
    press(b,seal,[offset(j,-.005,0),offset(j,-.003,.0023),
      offset(j,.003,.0023),offset(j,.005,0)],-s)
    if(j===1)continue
    const hand=j-1
    // The hidden return is deep at the waist. Close to the window
    // draw it straight into the shoulder below the nickel reveal.
    const turn=(k:number,d:number)=>draws[j].map(([x,y,z],i):V=>{
      const u=i>=11&&i<=13?.32:i>=14?.47:1
      return [x-s*d*(i>=14?.029:.087),y,z+hand*k*u]
    })
    const lap=[offset(j,.005*hand,0),offset(j,.012*hand,.0009),turn(.055,.27),turn(.084,1)]
    paint(j===0?lap.reverse():lap)
  }
  mirror(b,s,at(.828,1.091,.887),.17)
  t.beam(iron,at(.811,.892,.897),at(.825,1.109,.888),.051,.061,.012)
  // Sweep from the bottom of each actual quarterlight. No stacked
  // black sail over the glass. The two skins share a continuous seat.
  for(let i=1;i<posts.length;i++){
    const l=posts[i-1][0],r=posts[i][0]
    const row=(u:number)=>{
      const z=l+.006+u*(r-l-.012),[, , , , ,x,h]=rib(estateFrame,z)
      const p=(v:number,y:number)=>at(x+v,h+y,z)
      return [p(-.033,-.014),p(.007,-.022),p(.019,-.016),p(.019,-.008),p(.012,.003),p(-.021,.006)]
    }
    const ring=(fine?[0,.227,.58,.812,1]:[0,.55,1]).map(row)
    press(b,black,ring,-s,0,2)
    press(b,nickel,ring,-s,2,4)
    press(b,iron,ring,-s,4,5)
  }
}

// The pivot and the thumb return use a single pressing. Its two
// end stations disappear into the same cheek that carries the jamb.
// The finger recess sits below a painted paddle and its milled edge.
// Neither handle has an extra, flat octagonal backing plate.
function latch(b:Car,s:number,front:boolean){
  const z=front?.073:-.698
  const line=[
    [-.132,-.013,.004],[-.117,-.002,.009],[-.107,.006,.018],
    [-.086,.011,.024],[-.057,.016,.026],[.051,.016,.025],
    [.084,.012,.021],[.102,.008,.014],[.114,.002,.008],[.124,-.01,.004],
  ]
  const rows=line.filter((_,j)=>b.fine||!(b.mid?[1,4,7]:[1,2,4,5,7]).includes(j)).map(([u,d,h])=>{
    const [,,,x,y]=rib(estateFrame,z+u)
    const p=(a:number,k:number):V=>[(x+d+a)*s,y-.035+h*k,z+u]
    return [p(-.029,-1.09),p(.001,-1.17),p(.004,-.983),
      p(.003,-.77),p(.001,-.43),p(.003,-.18),p(.009,-.12),
      p(.014,-.24),p(.016,-.14),p(.016,.014),p(.014,.13),
      p(.012,.52),p(.009,.74),p(.006,.92),p(.002,1.02),p(-.035,1.11)]
  })
  if(!b.fine){
    const short=rows.map(r=>b.mid?[r[0],r[2],r[5],r[7],r[9],r[12],r[14],r[15]]:
      [r[0],r[4],r[9],r[13],r[15]])
    press(b,black,short,-s,0,b.mid?3:1)
    press(b,satin,short,-s,b.mid?3:1,b.mid?4:2)
    press(b,b.ink,short,-s,b.mid?4:2)
    return
  }
  press(b,b.ink,rows,-s,0,2)
  press(b,black,rows,-s,2,4)
  press(b,obsidian,rows,-s,4,7)
  press(b,iron,rows,-s,7,8)
  press(b,nickel,rows,-s,8,9)
  press(b,b.ink,rows,-s,9,13)
  press(b,black,rows,-s,13,14)
  press(b,b.ink,rows,-s,14,15)
  if(front){
    const [,,,x,y]=rib(estateFrame,z+.063)
    const pt=(k:number):V=>[s*(x+k),y-.025,z+.063]
    b.t.pipe(iron,pt(.017),pt(.031),.0052,10)
    b.t.pipe(steel,pt(.028),pt(.0318),.0027,8)
  }
}

// The outside return of the wheel extractor is drawn into the high
// point of the wing. Both vanes key into the cheek at the front and
// rear ends of the slot. All guides follow the same pressure line.
function extractor(b:Car,s:number){
  const sections=[
    [1.006,.626,.004,.899],[1.03,.623,.029,.928],
    [1.05,.623,.056,.94],[1.084,.631,.084,.946],
    [1.131,.647,.096,.951],[1.196,.69,.09,.956],
    [1.261,.736,.063,.958],[1.307,.771,.035,.954],
    [1.331,.791,.014,.945],[1.339,.805,.006,.914],
  ]
  const route=sections.filter((_,j)=>b.fine||!(b.mid?[1,6]:[1,3,6,8]).includes(j))
  const slots=route.map(([z,y,h,x])=>{
    const p=(u:number,r:number):V=>[s*(x+u),y+h*r,z]
    return [p(-.083,0),p(-.011,-.067),p(-.002,-.033),
      p(.001,.043),p(.001,.115),p(-.005,.164),p(-.006,.805),
      p(.003,.868),p(.005,.903),p(.004,.952),p(0,1.01),
      p(-.018,1.15),p(-.096,1.086)]
  })
  if(!b.fine){
    const lip=slots.map(r=>[r[0],r[3],r[4],r[7],r[9],r[12]])
    press(b,b.ink,lip,-s,0,2)
    press(b,obsidian,lip,-s,2,3)
    press(b,satin,lip,-s,3,4)
    press(b,b.ink,lip,-s,4)
  }else{
    press(b,b.ink,slots,-s,0,3)
    press(b,satin,slots,-s,3,4)
    press(b,black,slots,-s,4,5)
    press(b,obsidian,slots,-s,5,6)
    press(b,iron,slots,-s,6,7)
    press(b,nickel,slots,-s,7,9)
    press(b,b.ink,slots,-s,9,12)
  }
  if(!b.mid)return
  for(const k of b.fine?[.34,.606]:[.48]){
    const edge=route.map(([z,y,h,x])=>{
      const p=(d:number,r:number):V=>[(x+d)*s,y+h*(k+r),z]
      return [p(-.022,-.053),p(.001,-.041),p(.004,.014),p(.003,.057),p(-.011,.109)]
    })
    press(b,iron,edge,-s,0,2)
    press(b,k>.51?satin:panel,edge,-s,2,3)
    press(b,black,edge,-s,3)
  }
}

export function estate(b:Car) {
  monocoque(b,estateFrame)
  glasshouse(b,estateFrame,estatePosts,-1,undefined,(car,s)=>landau(car,s,estatePosts))
  salon(b)
  lids(b)
  for(const s of sides){
    leaves(b,s)
    longroofEnd(b,s)
  }
  estateHardware(b)
}
