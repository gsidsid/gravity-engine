import { estateRig } from './equipment'
import { brow } from './pressingNose'
import { noseRoll } from './pressingDie'
import { estateBlade, doorWaist, wingVent } from './pressingEstate'
import { landau, prow } from './pressworkEstate'
import { induction } from './induction'
import { bonnet } from './bonnet'
import { reversing } from './screenKit'
import { type Car, sides, iron, steel, seal } from '../../../urban/fleet/schedule'
import { Z, X, Y } from '../../../vessel/geometry'
import { label } from '../../../port/legends'
import { plate } from '../../../urban/fleet/bodyworkShell'
import { type Frame, monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { doorPress, returnWing } from './closures'
import { signature } from './signature'
import { black, casting, edge, hem, mirror, panel, red, rubber } from './die'

// Four-seat longroof. The swept rear pillars rise from a high haunch
// and the windscreen lands well behind the transverse front axle.
export const estateFrame:Frame={
  rear:-2.103,front:1.385,arch:.391,welt:.039,
  ribs:[
    [-2.177,.289,.854,.898,.888,.834,.976,0],
    [-2.072,.272,.872,.947,.913,.845,.989,.014],
    [-1.94,.268,.851,.943,.898,.841,.996,0],
    [-1.51,.268,.851,.948,.889,.841,.979,0],
    [-1.08,.268,.851,.921,.829,.841,.962,0],
    [-.934,.256,.891,.929,.803,.837,.94,.012],
    [-.746,.249,.904,.926,.796,.833,.926,.032],
    [-.149,.241,.902,.921,.783,.832,.902,.024],
    [.747,.249,.902,.924,.778,.837,.896,.025],
    [.915,.256,.898,.924,.801,.837,.915,.018],
    [1.06,.266,.851,.936,.809,.839,.933,0],
    [1.49,.266,.851,.949,.832,.837,.937,0],
    [1.92,.266,.851,.948,.792,.831,.894,0],
    [2.064,.276,.869,.947,.767,.802,.861,.014],
    [2.178,.294,.835,.861,.741,.721,.828,0],
  ],
}
const posts:Post[]=[
  [-2.103,-1.766,.694,1.562],[-1.258,-1.272,.742,1.643],
  [-.149,-.257,.747,1.661],[.949,.579,.706,1.641],[1.385,.763,.644,1.582],
]

function bow(b:Car) {
  brow(b,[
    [.398,1.643,.847,.147,.045],[.249,1.779,.823,.154,.053],
    [.138,1.701,.792,.105,.04],[.079,1.582,.778,.056,.024],
  ])
  induction(b)
  noseRoll(b,1,panel,[
    [.374,1.688,.377,.179,.052],[.137,1.786,.364,.148,.057],
    [.056,1.495,.354,.117,.044],
  ])
  for(const q of sides) {
    returnWing(b,1,q)
  }
  casting(b,1,edge,[
    [.439,1.193,.246,.078,.026],[.263,1.412,.253,.075,.029],
    [.121,1.378,.284,.043,.016],
  ])
  bonnet(b,[
    [1.264,.643,.046,.021,0,.92],[1.537,.716,.065,.042,0,.951],
    [1.921,.71,.061,.041,0,.923],[2.141,.638,.047,.033,0,.862],
    [2.267,.511,.031,.019,0,.839],
  ])
  prow(b)
}

function hatch(b:Car) {
  reversing(b,0,.789,-2.398)
  const {t,fine,mid}=b
  noseRoll(b,-1,b.ink,[
    [.369,1.657,.898,.221,.051],[.251,1.766,.919,.217,.061],
    [.099,1.554,.936,.141,.037],
  ])
  casting(b,-1,iron,[
    [.371,1.694,.396,.196,.058],[.169,1.819,.386,.173,.053],
    [.059,1.592,.358,.117,.044],
  ])
  casting(b,-1,black,[[.351,.711,.67,.314,.077],[.069,.629,.691,.292,.053]])
  casting(b,-1,b.ink,[[.087,.541,.565,.203,.029],[.042,.488,.56,.172,.022]])
  if(mid) {
    t.box(steel,[0,.768,-2.384],[.459,.045,.061],.011)
    t.box(seal,[0,.766,-2.412],[.311,.023,.012])
    plate(b,label.identity,[0,.558,-2.414],.384,.083,.15,[-1,0,0])
  }
  // Tailboard rolls down the lamp shoulders into a replaceable bridge
  // between the latch and the lower edge of the backlight.
  casting(b,-1,b.ink,[
    [.279,1.481,.918,.169,.047],[.193,1.623,.911,.172,.054],
    [.139,1.592,.906,.16,.046],[.067,1.448,.894,.126,.027],
  ])
  casting(b,-1,black,[
    [.219,1.546,.868,.086,.021],[.054,1.423,.867,.048,.019],
    [.039,1.39,.864,.027,.011],
  ])
  if(mid) {
    // Hinged spoiler over the stopped wiper. The arc of the high lamp
    // stays clear underneath the frame.
    t.loft(b.ink,[
      [-1.956,.611,.013,.009,0,1.624],[-1.886,.704,.033,.021,0,1.635],
      [-1.697,.716,.056,.031,0,1.614],[-1.59,.644,.032,.019,0,1.639],
    ],[0,0,0],[Z,X,Y])
    t.box(iron,[0,1.608,-1.878],[1.285,.029,.111],.011)
  }
  for(const q of sides) {
    returnWing(b,-1,q)
    hem(b,black,[[q*.811,.909,-2.189],[q*.794,1.009,-2.149],[q*.688,1.594,-1.816]],.114,.101)
    if(mid)t.beam(red,[q*.801,1.013,-2.199],[q*.709,1.458,-1.947],.034,.042,.009)
    if(!fine)continue
    t.beam(steel,[q*.109,.868,-2.406],[q*.653,.869,-2.411],.012,.014)
    t.pipe(black,[q*.685,.937,-2.319],[q*.685,.937,-2.393],.027,12)
    t.pipe(edge,[q*.685,.937,-2.388],[q*.685,.937,-2.4],.015,6)
    t.box(edge,[q*.544,.428,-2.356],[.316,.034,.149],.014)
    for(let i=0;i<4;i++)t.box(rubber,[q*(.427+.074*i),.443,-2.372],[.043,.014,.076])
    t.pipe(steel,[q*.732,.362,-2.369],[q*.732,.362,-2.399],.041,12)
    t.pipe(seal,[q*.732,.362,-2.388],[q*.732,.362,-2.407],.032,12)
  }
}

function flank(b:Car,s:number) {
  const {t,mid}=b
  if(!mid)return
  estateBlade(b,s)
  doorWaist(b,s)
  wingVent(b,s)
  mirror(b,s,[s*.828,1.091,.887],.17)
  t.beam(iron,[s*.811,.892,.897],[s*.825,1.109,.888],.051,.061,.012)
  doorPress(b,estateFrame,s)
}

export function estate(b:Car) {
  monocoque(b,estateFrame)
  glasshouse(b,estateFrame,posts,1)
  salon(b)
  for(const s of sides){
    signature(b,s)
    flank(b,s)
  }
  bow(b)
  hatch(b)
  landau(b)
  estateRig(b)
}
