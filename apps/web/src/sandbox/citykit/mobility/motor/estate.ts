import { frontLid } from './ordoPress'
import { ordoSide, ordoLatch } from './ordoSide'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { type V, Z, X, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Frame, monocoque, rib } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { black, edge, obsidian, panel } from './die'
import { landau, estateHardware } from './pressworkEstate'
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
    [2.064,.276,.872,.937,.797,.824,.867,.002],
    [2.178,.294,.88,.937,.759,.816,.832,0],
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
  frontLid(b,estateFrame)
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

// Ordo's tall utility head folds around the mast already seated on
// the triangular quarter post. Its two planes serve different jobs.
// The upper pane looks into the next lane. The lower heel turns the
// near kerb and tow hitch ground back up into the same eye box.
const horizon=metal.glass(0x879ca5),kerb=metal.glass(0x4a5f68)
const relay=metal.amber(0xbf7b37),coldTrim=metal.satin(0x758389)
const mirrorDie=[
  [1,-.38],[1,-.25],[.993,.571],[.945,.801],[.793,.951],
  [.601,1],[-.643,.997],[-.826,.969],[-.951,.858],[-.999,.66],
  [-1,-.38],[-.985,-.732],[-.919,-.925],[-.703,-.996],
  [.179,-1],[.469,-.926],[.742,-.762],[.943,-.594],
]
const mirrorMid=[0,1,2,4,6,8,10,12,13,14,16].map(i=>mirrorDie[i])
const mirrorFar=[0,3,7,10,13,15].map(i=>mirrorDie[i])
function touring(b:Car,s:number){
  const {t,mid,fine,theme}=b
  const shape=fine?mirrorDie:mid?mirrorMid:mirrorFar
  const n=shape.length,seam=fine?10:mid?6:3
  const yaw=s<0?.366:.586,tilt=s<0?.079:.037
  const shell=theme==='ice'?coldTrim:theme==='badlands'?satin:panel
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const ring=(d:number,w:number,h:number,k:number,pitch=0)=>{
    const row=shape.map(([x,y])=>{
      const rise=h*(y+.38)
      const bend=rise*pitch*(tilt-(rise<0?.17:0))
      return at(.893+w*x,1.18+h*y,d-w*k*x+bend)
    })
    row.push(row[0])
    return row
  }
  const lens=ring(.628,.061,.064,yaw,1)
  t.face(lens.slice(0,seam+1),horizon,[-s*yaw,tilt,-1])
  t.face([...lens.slice(seam,n),lens[0]],kerb,[-s*yaw,tilt-.17,-1])
  const rim=ring(.619,.066,.07,yaw,1)
  press(b,seal,[lens,rim],-s)
  const retainer=ring(.625,.071,.078,yaw,.8)
  const belt=ring(.731,.074,.082,.164)
  const nose=ring(.823,.047,.043,.021)
  if(mid){
    press(b,black,[rim,retainer],-s)
    const joint=ring(.685,.073,.081,yaw*.76)
    const trim=ring(.694,.0737,.081,.735*yaw)
    press(b,iron,[retainer,joint],-s)
    press(b,theme==='ice'?nickel:edge,[joint,trim],-s)
    const cap=[trim,belt]
    if(fine)cap.push(ring(.776,.07,.074,.076))
    cap.push(ring(.808,.059,.057,.033),nose)
    // A continuous amber window occupies the outer split. Its lower
    // edge is shared with the salt guard, with no pasted-on stripe.
    press(b,relay,cap,-s,0,1)
    press(b,shell,cap,-s,1,seam)
    press(b,black,cap,-s,seam,n)
  }else{
    press(b,shell,[rim,belt,nose],-s,0,seam)
    press(b,black,[rim,belt,nose],-s,seam,n)
  }
  t.face(nose.slice(0,n),iron,[0,0,1])
  const pivot=at(.87,1.081,.73)
  if(!mid){
    t.beam(black,at(.831,.912,.886),at(.864,1.134,.725),.046,.052)
    return
  }
  // Split breakaway clevis on a restrained hinge, with a recess
  // behind the front ranging eye for its cable and heater return.
  t.beam(black,at(.829,1.082,.898),pivot,.053,.046,.009)
  t.beam(shell,at(.834,1.077,.85),at(.872,1.083,.732),.057,.029,.006)
  t.pipe(black,at(.87,1.054,.73),at(.87,1.123,.73),.032,fine?16:9)
  t.pipe(edge,at(.87,1.075,.73),at(.87,1.086,.73),.034,fine?16:9)
  t.pipe(black,at(.904,1.18,.813),at(.904,1.18,.828),.021,fine?18:8)
  t.pipe(obsidian,at(.904,1.18,.826),at(.904,1.18,.83),.014,fine?15:8)
  if(!fine)return
  t.pipe(iron,at(.87,1.059,.73),at(.87,1.05,.73),.016,12)
  t.pipe(satin,at(.87,1.053,.73),at(.87,1.048,.73),.009,6)
  if(theme==='badlands'){
    // A replaceable stone hood flanks the lens.
    for(const q of sides){
      const x=.904+q*.026
      t.beam(panel,at(x,1.179,.806),at(x,1.179,.836),.042,.008,.002)
    }
  }else if(theme==='ice'){
    // Heater collector occupies the lower rebate inside the shell.
    t.pipe(iron,at(.847,1.106,.705),at(.847,1.094,.706),.01,8)
    t.pipe(satin,at(.847,1.095,.706),at(.852,1.086,.728),.007,8)
  }else{
    // Short external drip rail follows the tilted glass rebate.
    const rail=(x:number)=>at(.893+x,1.252,.619-x*yaw)
    t.beam(iron,rail(-.049),rail(.047),.012,.027,.003)
  }
}

// The apertures and their hardware share the hard points of the outer
// pressing. The outer skin, including both door leaves, lives in ordoSide.
function leaves(b:Car,s:number){
  const {t,mid,fine}=b,posts=estatePosts
  const at=(x:number,h:number,z:number):V=>[s*x,h,z]
  for(const front of [false,true])latch(b,s,front)
  extractor(b,s)
  touring(b,s)
  if(!mid)return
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

// The release pivots against a fixed cap. Its two end stations turn
// into the door, and the centre rolls under to give the fingers a
// return on the back of the lever, above the recessed weather boot.
function latch(b:Car,s:number,front:boolean){
  const z=front?ordoLatch.front:ordoLatch.rear
  const {height}=ordoLatch
  const line=[
    [-.132,-.013,.004],[-.117,-.002,.011],[-.107,.006,.019],
    [-.086,.013,.026],[-.057,.016,.029],[.044,.016,.029],
    [.049,.0135,.028],[.052,.0135,.028],[.057,.016,.029],
    [.09,.012,.024],[.112,.004,.012],[.124,-.01,.004],
  ]
  const rows=line.filter((_,j)=>b.fine||(b.mid?[0,2,3,5,9,10,11]:[0,3,9,10,11]).includes(j)).map(([u,d,h])=>{
    // The utility paddle is long enough for a gloved hand. Give
    // both leaves a straight pivot, independent of the rolling wing.
    const x=front?.916:.931
    const p=(a:number,k:number):V=>[(x+d+a)*s,height+h*k,z+.815*u]
    return [p(-.029,-1.29),p(-.014,-1.16),p(-.009,-.93),
      p(-.011,-.72),p(-.013,-.42),p(-.011,-.19),p(.001,.008),
      p(.011,-.21),p(.016,-.13),p(.017,.004),p(.016,.159),
      p(.014,.52),p(.009,.78),p(.006,.92),p(.002,1.02),p(-.035,1.11)]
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
  press(b,seal,rows,-s,4,7)
  // Press the moving and fixed parts separately. A single 2.45 mm
  // shadow line continues through the lower reveal and the paint.
  const lever=rows.slice(0,7),cap=rows.slice(7)
  press(b,black,rows.slice(6,8),-s,7,13)
  for(const part of [lever,cap]){
    press(b,iron,part,-s,7,8)
    press(b,part===lever?nickel:satin,part,-s,8,9)
    press(b,b.ink,part,-s,9,13)
  }
  press(b,black,rows,-s,13,14)
  press(b,b.ink,rows,-s,14,15)
  if(front){
    const pt=(k:number):V=>[s*(.916+k),height+.01,z+.061]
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
  // Leave the foredeck open for the full-width bonnet. Its outer row
  // shares every station of the wheelhouse, including the coarse draw.
  monocoque(b,{...estateFrame,front:estateFrame.ribs.at(-1)![0],wing:ordoSide})
  // Register the uprights to the enamel of this car, including its
  // current fleet livery. The shared greenhouse fits one stay per
  // screen (right at the front and left at the rear). Close the
  // opposite edge at the same foot and head on this longroof.
  glasshouse({...b,accent:b.ink},estateFrame,estatePosts,-1,undefined,(car,s)=>landau(car,s,estatePosts))
  if(b.mid)for(const s of sides){
    const [z,head,x,y]=estatePosts[s<0?estatePosts.length-1:0]
    const [,,,,,foot,sill]=rib(estateFrame,z)
    b.t.beam(b.ink,[s*(x-.015),y,head],[s*(foot-.015),sill-.011,z],.047,.064,.011)
  }
  salon(b)
  lids(b)
  for(const s of sides){
    leaves(b,s)
    longroofEnd(b,s)
  }
  estateHardware(b)
}
