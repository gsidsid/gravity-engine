import { hireRoof } from './rooftops'
import { reversing } from './screenKit'
import { type Car, sides, iron, steel } from '../../../urban/fleet/schedule'
import { type V, Z, X, Y } from '../../../vessel/geometry'
import { label } from '../../../port/legends'
import { plate } from '../../../urban/fleet/bodyworkShell'
import { type Frame, monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { doorPress, returnWing } from './closures'
import { signature } from './signature'
import { black, casting, cheek, cool, duct, edge, hem, mirror, obsidian, orange, panel, white } from './die'

// Low, rear-biased electric hire car. The fender tops are above the
// depressed hood and the glazing tucks into the shoulder behind the
// front axle. Dark rockers leave the rear wheels visually independent.
export const chariotFrame:Frame={
  rear:-1.992,front:1.213,arch:.376,welt:.031,
  ribs:[
    [-2.176,.266,.837,.871,.817,.725,.899,0],
    [-2.051,.239,.857,.936,.853,.778,.925,0],
    [-1.917,.219,.848,.944,.873,.817,.937,0],
    [-1.51,.219,.848,.953,.881,.812,.923,0],
    [-1.103,.214,.848,.926,.805,.804,.885,0],
    [-.954,.206,.884,.918,.766,.801,.873,.019],
    [-.726,.197,.905,.914,.748,.801,.855,.077],
    [-.169,.192,.906,.904,.743,.801,.833,.048],
    [.654,.195,.903,.907,.752,.807,.828,.029],
    [.938,.204,.887,.921,.753,.809,.829,.022],
    [1.083,.205,.848,.927,.774,.808,.832,0],
    [1.491,.212,.848,.948,.791,.794,.833,0],
    [1.897,.212,.848,.929,.72,.751,.792,0],
    [2.034,.244,.871,.917,.704,.706,.764,.012],
    [2.167,.266,.831,.851,.67,.671,.746,0],
  ],
}
const posts:Post[]=[
  [-1.992,-1.112,.617,1.269],[-1.312,-.814,.662,1.328],
  [-.169,-.137,.686,1.346],[1.213,.464,.624,1.288],
]

function nose(b:Car) {
  const {t,fine,mid}=b
  casting(b,1,b.ink,[
    [.377,1.565,.753,.122,.04],[.246,1.718,.735,.111,.039],
    [.112,1.622,.712,.072,.029],[.046,1.489,.697,.043,.017],
  ])
  // Projecting visor over asymmetric light blades, centre of the drive
  // pack recessed behind a dust trap and two separate brake ducts.
  casting(b,1,black,[[.339,.53,.591,.182,.041],[.062,.422,.598,.123,.035]])
  if(mid) {
    casting(b,1,obsidian,[[.074,.248,.61,.052,.015],[.039,.213,.61,.035,.013]])
    t.pipe(steel,[0,.607,2.406],[0,.607,2.424],.021,12)
    t.pipe(obsidian,[0,.607,2.42],[0,.607,2.43],.015,12)
  }
  duct(b,1,[[-.561,.302],[-.483,.224],[.483,.224],[.561,.302],[.421,.468],[-.421,.468]],b.accent,5,.018)
  for(const s of sides) {
    duct(b,1,[[s*.535,.46],[s*.674,.268],[s*.81,.268],[s*.866,.324],[s*.866,.468],[s*.548,.485]],black,3,.056)
    returnWing(b,1,s)
    if(mid) {
      t.beam(black,[s*.731,.272,2.404],[s*.912,.273,2.159],.052,.094,.009)
      t.beam(steel,[s*.483,.462,2.347],[s*.675,.257,2.361],.029,.034)
      t.beam(black,[s*.585,.353,2.352],[s*.585,.353,2.132],.052,.044)
    }
  }
  casting(b,1,iron,[
    [.348,1.622,.249,.069,.023],[.163,1.743,.228,.054,.019],
    [.027,1.461,.218,.039,.015],
  ])
  // A one-piece bonnet drops into a continuous pinch weld. The centre
  // pressing follows the wing rather than standing on the car like a
  // second plate. Water sheds into a recessed cowl ahead of the wipers.
  t.loft(iron,[
    [1.173,.646,.032,.019,0,.806],[1.326,.692,.035,.021,0,.816],
    [1.714,.653,.042,.023,0,.795],[2.013,.589,.041,.026,0,.758],
    [2.172,.47,.031,.017,0,.753],[2.277,.341,.026,.019,0,.732],
  ],[0,0,0],[Z,X,Y])
  t.loft(b.ink,[
    [1.247,.646,.021,.013,0,.837],[1.337,.674,.046,.027,0,.835],
    [1.707,.634,.052,.033,0,.814],[2.007,.567,.047,.031,0,.78],
    [2.183,.452,.032,.021,0,.766],[2.298,.314,.022,.016,0,.736],
  ],[0,0,0],[Z,X,Y])
  for(const s of sides) {
    t.loft(b.ink,[
      [1.169,.021,.014,.009,s*.643,.828],[1.34,.087,.044,.026,s*.589,.854],
      [1.676,.071,.043,.027,s*.567,.839],[1.989,.048,.037,.024,s*.507,.8],
      [2.23,.019,.018,.012,s*.397,.754],
    ],[0,0,0],[Z,X,Y])
    if(!mid)continue
    // Washer jets and demister at the cowl share the drain channel.
    t.box(black,[s*.298,.853,1.239],[.545,.042,.114],.012)
    t.box(edge,[s*.316,.871,1.268],[.047,.024,.043],.008)
    const x=s*.262
    casting(b,1,black,[[.249,.048,.341,.201,.013,x],[.047,.028,.341,.207,.009,x]])
    hem(b,iron,[[s*.442,.882,1.345],[s*.465,.867,1.701],[s*.426,.826,2.008],[s*.351,.796,2.176]],.009,.011)
    if(!fine)continue
    t.pipe(black,[s*.316,.872,1.271],[s*.316,.884,1.254],.007,8)
    for(let j=0;j<6;j++) {
      const x=s*(.043+j*.081)
      t.beam(panel,[x,.874,1.214],[x+.021*s,.875,1.28],.016,.021,.004)
    }
    // Two heat exits at the base of each fold with turned-down lips.
    for(let j=0;j<3;j++) {
      const z=1.437+j*.071,y=.878-j*.003
      t.beam(black,[s*.484,y,z],[s*.636,y+.004,z+.052],.029,.044,.004)
      t.beam(edge,[s*.497,y+.014,z+.009],[s*.62,y+.017,z+.051],.009,.012)
    }
    t.beam(edge,[s*.052,.221,2.42],[s*.362,.218,2.418],.013,.014)
    t.pipe(steel,[s*.522,.281,2.374],[s*.522,.281,2.407],.012,6)
  }
}

function tail(b:Car) {
  reversing(b,0,.677,-2.354)
  const {t,mid,fine}=b
  casting(b,-1,b.accent,[
    [.368,1.653,.806,.223,.067],[.223,1.811,.812,.191,.053],
    [.077,1.65,.817,.117,.04],
  ])
  casting(b,-1,black,[[.252,1.672,.866,.069,.022],[.043,1.578,.892,.048,.014]])
  casting(b,-1,iron,[[.336,.477,.651,.124,.042],[.094,.419,.637,.092,.028]])
  casting(b,-1,b.ink,[[.33,.536,.451,.211,.071],[.048,.469,.452,.163,.041]])
  if(mid) {
    t.box(obsidian,[0,.629,-2.361],[.223,.053,.044],.009)
    t.box(steel,[0,.633,-2.384],[.155,.016,.009])
    t.box(white,[0,.537,-2.389],[.117,.011,.032])
  }
  for(const s of sides) {
    duct(b,-1,[[.282*s,.473],[.323*s,.267],[.684*s,.267],[.814*s,.397],[.814*s,.49]],panel,3,.048)
    returnWing(b,-1,s)
  }
  casting(b,-1,black,[[.353,1.551,.279,.139,.051],[.137,1.426,.289,.097,.033]])
  if(fine)for(const x of [-.592,-.375,-.132,.132,.375,.592])
    t.beam(iron,[x,.257,-2.401],[x,.244,-1.981],.106,.025,.008)
}

function doors(b:Car,s:number) {
  const { t,fine,mid }=b
  // Double return at the leading edge of the rear passenger door. The
  // stamped skin finishes before the deep, rear-facing pressure vent.
  cheek(b,s,.917,black,[[-.994,.259],[-.817,.436],[.793,.436],[.97,.259],[.911,.217],[-.894,.217]],.097,.017)
  cheek(b,s,.931,b.ink,[[-.907,.276],[-.811,.372],[.738,.372],[.902,.263],[.76,.247],[-.832,.247]],.064)
  if(!mid)return
  cheek(b,s,.929,black,[[-1.011,.492],[-.91,.696],[-.728,.638],[-.808,.483]],.137,.008)
  for(const z of [-.696,-.409]) {
    t.box(b.accent,[s*.922,.579,z],[.031,.116,.241],.013)
  }
  plate(b,label.transit,[s*.95,.58,-.553],.443,.096,.24,[0,0,-s])
  doorPress(b,chariotFrame,s)
  mirror(b,s,[s*.747,.934,.934],.144)
  if(!fine)return
  for(let j=0;j<3;j++)t.beam(edge,[s*.931,.519+j*.041,-.945+j*.022],[s*.931,.524+j*.041,-.803+j*.015],.013,.014)
  t.beam(steel,[s*.931,.282,-.747],[s*.931,.282,.644],.014,.018)
}

export function chariot(b:Car) {
  monocoque(b,chariotFrame)
  glasshouse(b,chariotFrame,posts)
  salon(b)
  for(const s of sides) {
    doors(b,s)
    signature(b,s)
    const v=(z:number,h:number,x:number):V=>[s*x,h,z]
    hem(b,b.ink,[v(-2.074,.894,.755),v(-1.137,1.295,.626),v(-.803,1.337,.66)],.077,.087)
  }
  nose(b)
  tail(b)
  hireRoof(b)
  const {t,mid}=b
  t.loft(iron,[[-.612,.258,.026,.016,0,1.418],[-.432,.29,.051,.026,0,1.446],
    [-.279,.268,.054,.027,0,1.451],[-.158,.231,.034,.019,0,1.429]],[0,0,0],[Z,X,Y])
  t.box(white,[0,1.462,-.204],[.428,.053,.093],.014)
  if(mid) {
    for(const s of sides)t.box(orange,[s*.233,1.457,-.263],[.031,.044,.134],.009)
    t.box(cool,[0,1.473,-.536],[.282,.028,.059],.007)
    t.box(black,[0,1.487,-.201],[.458,.017,.113],.005)
    if(b.fine)for(const s of sides) {
      t.box(steel,[s*.121,1.429,-.329],[.046,.076,.271],.008)
      t.box(black,[s*.092,1.456,-.158],[.009,.036,.014])
      t.pipe(obsidian,[s*.185,1.454,-.165],[s*.185,1.454,-.145],.012,10)
    }
  }
}
