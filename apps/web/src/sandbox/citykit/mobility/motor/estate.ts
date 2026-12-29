import { bonnet } from './bonnet'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V, Z, X, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Frame, monocoque, rib } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { doorPress } from './closures'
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
    [-2.177,.289,.851,.904,.882,.824,.983,0],
    [-2.103,.278,.859,.929,.902,.841,.989,.002],
    [-2.024,.272,.855,.938,.905,.844,.995,.006],
    [-1.94,.268,.851,.941,.905,.842,.996,0],
    [-1.722,.263,.85,.945,.907,.841,.991,0],
    [-1.51,.26,.85,.946,.899,.841,.979,0],
    [-1.258,.256,.85,.94,.881,.841,.964,0],
    [-1.08,.253,.851,.931,.844,.841,.953,0],
    [-.934,.248,.886,.92,.824,.837,.94,.012],
    [-.746,.244,.892,.918,.811,.833,.926,.017],
    [-.149,.241,.896,.915,.803,.832,.902,.021],
    [.747,.247,.894,.921,.804,.837,.905,.022],
    [.949,.256,.888,.928,.819,.837,.92,.01],
    [1.06,.266,.851,.931,.831,.839,.933,0],
    [1.385,.266,.851,.944,.849,.837,.944,0],
    [1.49,.266,.851,.946,.853,.837,.947,0],
    [1.779,.266,.851,.944,.836,.839,.922,0],
    [1.92,.266,.851,.939,.818,.831,.901,0],
    [2.064,.276,.858,.927,.797,.811,.88,.008],
    [2.178,.294,.835,.885,.761,.739,.832,0],
  ],
}
const posts:Post[]=[
  [-2.103,-1.766,.694,1.481],[-1.258,-1.272,.742,1.543],
  [-.149,-.257,.747,1.566],[.949,.579,.706,1.538],[1.385,.763,.644,1.492],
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
  // A rising centre shelf and a black downturned lip. The return
  // clears the stop repeater and the cantilever lands on two steel
  // straps immediately above the bonded rear-screen header.
  roll(b,b.ink,[
    [-1.954,.621,.01,.006,0,1.57],[-1.921,.688,.017,.009,0,1.569],
    [-1.862,.713,.025,.014,0,1.559],[-1.784,.711,.032,.018,0,1.552],
    [-1.724,.679,.031,.018,0,1.554],[-1.658,.618,.017,.011,0,1.562],
  ],true)
  if(!mid)return
  t.loft(black,[
    [-1.948,.593,.009,.004,0,1.557],[-1.891,.66,.014,.007,0,1.546],
    [-1.796,.666,.023,.012,0,1.536],
  ],[0,0,0],[Z,X,Y])
  for(const q of sides){
    t.beam(iron,[q*.524,1.534,-1.843],[q*.519,1.511,-1.712],.043,.089,.008)
    if(!fine)continue
    for(const x of [.493,.541]){
      t.pipe(seal,[q*x,1.529,-1.851],[q*x,1.584,-1.851],.012,10)
      t.pipe(steel,[q*x,1.582,-1.851],[q*x,1.586,-1.851],.008,6)
    }
    t.beam(edge,[q*.123,1.555,-1.955],[q*.531,1.557,-1.954],.005,.016)
  }
}

// Short die split at each pillar. Roll the lower kick out into a thin
// nickel swage well clear of the grab recesses and door hardware. The
// sill, outer door and corner leave no long plank across the joint.
function leaves(b:Car,s:number){
  const {t,mid,fine}=b
  const at=(x:number,h:number,z:number):V=>[s*x,h,z]
  // The edge of a door, its rubber gasket and the return of the
  // adjoining wing all come off the same die. Kick the leading seam
  // forward into the A post and hold the rear cut above the wheel.
  // At the centre post the two pressings share a single channel.
  const profile=(leaf:number,u:number)=>{
    const z=(rear:number,front:number)=>leaf===0?
      rear+(-.149-rear)*u:-.149+(front+.149)*u
    const low=z(-.918,.866),swell=.934-.006*low*low
    const y=.511-.024*low+.019*low*low
    const swage=(x:number,h:number,run:number)=>at(x,y+h,z(-.918-.054*run,.866+.033*run))
    const cheek=(rear:number,front:number,relief:number,dy:number)=>{
      const v=z(rear,front),[,,,x,h]=rib(estateFrame,v)
      return at(x+relief,h+dy,v)
    }
    const last=z(-1.258,.949)
    const [,,,x,h,r,l]=rib(estateFrame,last)
    return [
      at(.822,.366,low),at(.923,.389,low),at(.934,.411,low),at(.932,.445,low),
      swage(swell-.007,-.014,.28),swage(swell,-.005,.31),
      swage(swell+.002,.006,.34),swage(swell-.002,.019,.39),swage(swell-.012,.082,.61),
      cheek(-.991,.919,.009,-.115),cheek(-1.005,.927,.011,-.085),
      cheek(-1.038,.932,.012,-.063),cheek(-1.211,.945,.012,-.049),
      cheek(-1.246,.948,.013,-.033),at(x+.009,h-.008,last),at(x+.006,h+.002,last),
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
    press(b,b.ink,rows,-s,6,15)
    press(b,b.ink,rows,-s,15,17)
    press(b,b.ink,rows,-s,17,19)
  }
  for(let leaf=0;leaf<2;leaf++){
    const list=(mid?[.054,.203,.493,.801,.955]:[.53]).map(k=>profile(leaf,k))
    const gap=mid?.005:0
    paint([offset(leaf,gap,0),...list,offset(leaf+1,-gap,0)])
  }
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
  doorPress(b,estateFrame,s)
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
  // The energy return and the low indicator at the hinge. This recess
  // opens aft, directly above the front tyre's outside swept envelope.
  const vent=[[1.024,.643,.01],[1.08,.625,.078],[1.156,.651,.106],
    [1.251,.704,.079],[1.327,.766,.023]]
  const throat=vent.map(([z,y,h])=>{
    const p=(x:number,k:number)=>at(x,y+k*h,z)
    return [p(.853,0),p(.929,.003),p(.945,.164),p(.947,.821),p(.938,.982),p(.874,.999)]
  })
  press(b,iron,throat,-s,0,2)
  press(b,obsidian,throat,-s,2,3)
  press(b,b.ink,throat,-s,3,5)
  if(!fine)return
  for(let i=0;i<3;i++){
    const y=.656+i*.027
    t.beam(i===2?satin:panel,at(.94,y,1.102),at(.949,y+.051,1.195+i*.032),.014,.028,.004)
  }
}

export function estate(b:Car) {
  monocoque(b,estateFrame)
  glasshouse(b,estateFrame,posts,-1,undefined,(car,s)=>landau(car,s,posts))
  salon(b)
  lids(b)
  for(const s of sides){
    leaves(b,s)
    longroofEnd(b,s)
  }
  estateHardware(b)
}
