import { type Car, sides, iron, steel, alloy, seal } from '../../../urban/fleet/schedule'
import { Z, X, Y } from '../../../vessel/geometry'
import { label } from '../../../port/legends'
import { plate } from '../../../urban/fleet/bodyworkShell'
import { type Frame, monocoque } from './monocoque'
import { glasshouse, type Post } from './glasshouse'
import { salon } from './salon'
import { signature } from './signature'
import { black, bronze, casting, ceramic, cheek, duct, edge, hem, mirror, orange, panel, red, rubber, white } from './die'

// Survey wagon. A very short utility bow and an upright clamshell put
// most of the available length behind the driver's seat. The load rail
// doubles as a branch guard over the inset backlight.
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
  const {t,fine,mid}=b
  // The winch drum is behind a slot in the double crash beam. Towing
  // loads bypass the power cell and terminate at the frame stringers.
  casting(b,1,b.ink,[
    [.398,1.643,.847,.147,.045],[.249,1.779,.823,.154,.053],
    [.138,1.701,.792,.105,.04],[.079,1.582,.778,.056,.024],
  ])
  duct(b,1,[[-.308,.698],[-.308,.548],[-.204,.444],[.204,.444],[.308,.548],[.308,.698]],steel,5)
  casting(b,1,panel,[
    [.374,1.688,.377,.179,.052],[.137,1.786,.364,.148,.057],
    [.056,1.495,.354,.117,.044],
  ])
  casting(b,1,black,[[.193,.698,.354,.127,.045],[.028,.584,.35,.107,.038]])
  if(mid) {
    t.box(seal,[0,.352,2.427],[.396,.045,.016],.006)
    for(const q of sides) {
      t.pipe(alloy,[-.193,.35+q*.031,2.42],[.193,.35+q*.031,2.42],.012,10)
      t.box(bronze,[q*.447,.352,2.387],[.096,.149,.102],.031)
      t.pipe(rubber,[q*.447,.354,2.402],[q*.447,.354,2.443],.031,10)
      t.pipe(steel,[q*.447,.354,2.439],[q*.447,.354,2.447],.017,6)
    }
  }
  for(const q of sides) {
    casting(b,1,iron,[
      [.358,.143,.578,.572,.049,q*.857],[.213,.149,.559,.536,.052,q*.874],
      [.061,.112,.531,.34,.042,q*.837],
    ])
    if(mid) t.pipe(orange,[q*.897,.737,2.18],[q*.898,.737,2.301],.027,10)
  }
  casting(b,1,edge,[
    [.439,1.193,.246,.078,.026],[.263,1.412,.253,.075,.029],
    [.121,1.378,.284,.043,.016],
  ])
  t.loft(b.ink,[
    [1.264,.643,.046,.021,0,.92],[1.537,.716,.065,.042,0,.951],
    [1.921,.71,.061,.041,0,.923],[2.141,.638,.047,.033,0,.862],
    [2.267,.511,.031,.019,0,.839],
  ],[0,0,0],[Z,X,Y])
  if(!mid)return
  // Interchangeable pre-cleaner. Badlands has a pair of raised dust
  // labyrinths. Frost seals the scoop and diverts water to an ice lip.
  const desert=b.theme==='badlands', ice=b.theme==='ice'
  for(const q of sides) {
    const u=q*.439, h=desert?1.041:ice?1.011:1.022
    t.loft(desert?b.accent:iron,[
      [1.482,.117,.019,.011,u,.996],[1.583,.138,(h-.972)*.5,.017,u,(h+.972)*.5],
      [1.922,.138,(h-.972)*.5,.017,u,(h+.972)*.5-.019],[2.02,.099,.019,.011,u,.943],
    ],[0,0,0],[Z,X,Y])
    if(fine)for(let i=0;i<(ice?2:6);i++){
      if(ice)t.beam(ceramic,[u-.072+.144*i,h,1.571],[u-.072+.144*i,h-.02,1.905],.027,.051,.007)
      else t.beam(desert?edge:steel,[u-.099,h+.001-i*.003,1.621+i*.048],
        [u+.099,h+.001-i*.003,1.621+i*.048],desert?.032:.019,.027,.004)
    }
  }
}

function hatch(b:Car) {
  const {t,fine,mid}=b
  casting(b,-1,b.ink,[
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
  for(const q of sides) {
    casting(b,-1,iron,[
      [.39,.143,.651,.493,.061,q*.852],[.203,.137,.64,.481,.053,q*.865],
      [.103,.097,.583,.281,.031,q*.825],
    ])
    hem(b,black,[[q*.811,.909,-2.189],[q*.794,1.009,-2.149],[q*.688,1.594,-1.816]],.114,.101)
    if(mid)t.beam(red,[q*.801,1.013,-2.199],[q*.709,1.458,-1.947],.034,.042,.009)
    if(!fine)continue
    t.box(edge,[q*.544,.428,-2.356],[.316,.034,.149],.014)
    for(let i=0;i<4;i++)t.box(rubber,[q*(.427+.074*i),.443,-2.372],[.043,.014,.076])
    t.pipe(steel,[q*.732,.362,-2.369],[q*.732,.362,-2.399],.041,12)
    t.pipe(seal,[q*.732,.362,-2.388],[q*.732,.362,-2.407],.032,12)
  }
}

function module(b:Car) {
  const { t,mid,fine }=b
  // Load rails enter cast pedestals over the B and rear cargo pillars.
  // An insulated pack sits between the runners, never on glass.
  for(const s of sides) {
    const x=s*.563
    for(const [z,y] of [[-1.423,1.714],[-.374,1.763],[.403,1.728]])
      t.box(iron,[x,y,z],[.141,.156,.166],mid?.026:0)
    t.loft(panel,[
      [-1.667,.048,.035,.019,x,1.728],[-1.439,.057,.057,.031,x,1.811],
      [.407,.057,.057,.031,x,1.811],[.588,.049,.027,.014,x,1.735],
    ],[0,0,0],[Z,X,Y])
  }
  for(const z of [-1.278,.222]) t.box(steel,[0,1.814,z],[1.084,.054,.089],.011)
  t.box(b.accent,[0,1.797,-.556],[.881,.169,1.407],.062)
  t.box(black,[0,1.858,-.517],[.702,.05,1.221],.023)
  if(mid) {
    t.box(iron,[0,1.779,.524],[.791,.093,.146],.021)
    t.box(white,[0,1.781,.589],[.673,.039,.029],.009)
  }
  if(fine) for(let i=0;i<6;i++)t.box(panel,[0,1.882,-.956+i*.171],[.596,.009,.063])
}

function flank(b:Car,s:number) {
  const {t,mid,fine}=b
  cheek(b,s,.934,iron,[[-1.028,.312],[-.906,.434],[.854,.434],[.947,.341],[.947,.259],[-.977,.259]],.108,.014)
  t.box(panel,[s*.871,.242,-.052],[.172,.077,1.811],.023)
  if(!mid)return
  cheek(b,s,.932,b.ink,[[-.915,.546],[-.834,.627],[.788,.627],[.861,.551],[.752,.485],[-.915,.485]],.116,.015)
  mirror(b,s,[s*.828,1.091,.887],.17)
  t.beam(iron,[s*.811,.892,.897],[s*.825,1.109,.888],.051,.061,.012)
  for(const z of [-.872,-.149,.742])
    t.beam(seal,[s*.929,.394,z],[s*.923,.784,z],.012,.014)
  for(const z of [-.711,.062]){
    t.box(black,[s*.922,.746,z],[.041,.061,.241],.012)
    t.box(edge,[s*.94,.754,z],[.021,.027,.176],.007)
  }
  // Tall folded rear quarter, with a replaceable radiating panel and
  // protected shouldered hatch. No false window in the cargo locker.
  cheek(b,s,.823,panel,[[-1.974,1.076],[-1.721,1.506],[-1.418,1.506],[-1.402,1.072]],.142,.014)
  if(fine) {
    for(let j=0;j<4;j++){
      const y=1.124+.083*j
      t.beam(black,[s*.826,y,-1.866+.048*j],[s*.826,y,-1.462],.026,.033)
    }
    for(let j=0;j<9;j++)
      t.box(rubber,[s*.941,.257,-.787+.187*j],[.048,.037,.116])
    t.box(orange,[s*.939,.353,.756],[.021,.042,.139],.007)
  }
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
  module(b)
}
