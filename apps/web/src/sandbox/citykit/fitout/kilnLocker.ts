import { metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, nickel, steel, coal, vertical } from '../merchants/diningRoom'
import { tradeStamp } from './kilnSlip'
import type { Bank } from './slipBanks'

const carmine=metal.enamel(0x6a302e),mulberry=metal.enamel(0x482a34)
const bone=metal.ceramic(0xc2bbab),coat=metal.enamel(0x8d9895),body=metal.enamel(0x3d5058)
const insert=metal.carbon(0x272930),stamp=metal.ceramic(0xeabe87)
const cord=metal.cord(0x8c633f),rail=metal.turned(0xa39f91),clasp=metal.enamel(0xcf803b)
const cork=metal.elastic(0x49342c)

// IVIK parcel line. Parcels slide through the deep roller bay while
// loose parts travel in the drawn steel carrier at the operator end.
// An unbroken insulated skirt returns beneath the counter.
function capsule(r:Bank){
  const {box,t,at,lamp}=r
  const x=2.326,z=.454
  box(body,x,1.813,.144,2.071,1.749,.247)
  box(insert,x-.201,1.782,.264,1.548,1.26,.116)
  // Cradle with an open sightline to the grounded carrier. The rear
  // socket and the receiving fender are separate, with a dark gap.
  const a=x-.306
  box(steel,a,1.11,.459,1.031,.209,.673)
  box(seal,a,1.095,.796,.951,.102,.056)
  // The carrier can only lift when both brass catches have withdrawn.
  // A mechanical flag in the keeper shows which clamp is engaged.
  box(rail,a-.131,1.091,.824,.473,.061,.015)
  box(insert,a-.129,1.096,.832,.379,.019,.01)
  box(clasp,a-.23,1.087,.834,.121,.049,.021)
  for(let j=0;j<3;j++)
    box(j===0?bone:cord,a+.149+.104*j,1.1,.823,.053,.028,.017)
  for(const s of pair){
    box(rail,a+s*.431,1.744,.335,.081,1.208,.235)
    box(carmine,a+s*.439,1.266,.491,.145,.134,.439)
    box(brass,a+s*.421,1.261,.717,.065,.09,.048)
  }
  t.pipe(seal,at(a,1.193,z),at(a,1.323,z),.312,16)
  t.turn(rail,at(a,1.308,z),[
    [0,.206],[.051,.237],[.078,.242],[.103,.226],[.656,.226],[.708,.244],[.745,.23],[.752,.187],
  ],18,vertical)
  t.pipe(bone,at(a,1.433,z),at(a,1.909,z),.228,18)
  for(const y of [1.391,1.984]){
    t.pipe(carmine,at(a,y-.039,z),at(a,y+.038,z),.263,18)
    box(mulberry,a,y,.719,.289,.097,.072)
    box(steel,a-.044,y+.011,.766,.146,.069,.035)
  }
  box(body,a+.028,1.682,.671,.259,.518,.068)
  // Quarter-turn detent ties the carrying bail into the drum. Its
  // keeper is machined deeper than the enamel facing the passenger.
  t.pipe(mulberry,at(a+.141,1.66,.652),at(a+.141,1.66,.71),.102,15)
  t.pipe(rail,at(a+.141,1.66,.706),at(a+.141,1.66,.724),.081,15)
  t.pipe(soot,at(a+.141,1.66,.717),at(a+.141,1.66,.739),.044,10)
  t.beam(clasp,at(a+.12,1.646,.741),at(a+.269,1.743,.741),.038,.036)
  box(coal,a+.224,1.702,.682,.048,.092,.118)
  for(const y of [1.468,1.891])
    box(coal,a+.015,y,.733,.113,.097,.134)
  t.pipe(rail,at(a,1.443,.792),at(a,1.927,.792),.037,9)
  t.pipe(coal,at(a,2.026,z),at(a,2.26,z),.261,16)
  t.pipe(nickel,at(a,2.112,z),at(a,2.211,z),.301,16)
  box(carmine,a,2.344,.428,1.278,.334,.647)
  box(mulberry,a,2.368,.74,1.131,.228,.058)
  tradeStamp(r,a-.128,2.372,.769,.628,.166,stamp)
  t.beam(brass,at(a+.264,2.406,.769),at(a+.381,2.339,.769),.023,.019)
  t.beam(brass,at(a+.372,2.34,.769),at(a+.476,2.407,.769),.022,.021)
  box(rail,a+.364,2.302,.766,.182,.013,.027)
  // Outbound riser runs out of sight above the service lamp.
  t.pipe(steel,at(a+.227,2.484,.28),at(a+.227,3.301,.28),.178,14)
  t.pipe(body,at(a+.227,2.836,.28),at(a+.227,3.034,.28),.209,14)
  // The lock and selector are an arm's reach from the silver latch.
  const u=x+.661
  box(mulberry,u,1.728,.366,.567,1.443,.443)
  r.pan(coat,u,1.969,.569,.462,.812,.137,.056)
  box(body,u,2.107,.644,.36,.352,.06)
  for(let j=0;j<6;j++){
    const y=1.978+.051*j
    box(j===3?clasp:rail,u,y,.684,.267,.021,.036)
  }
  t.pipe(coal,at(u,1.753,.623),at(u,1.753,.713),.127,12)
  t.pipe(nickel,at(u,1.753,.692),at(u,1.753,.744),.099,12)
  t.beam(carmine,at(u-.061,1.702,.737),at(u+.09,1.821,.737),.043,.069)
  box(insert,u,1.279,.568,.376,.239,.149)
  box(steel,u,1.212,.677,.385,.032,.153)
  box(seal,u,1.308,.637,.296,.043,.072)
  for(const p of [1.631,3.112])box(steel,p,2.812,.315,.075,.112,.589)
  lamp(2.323,2.665,.538,1.697,1.405)
}

function lock(r:Bank){
  const {t,pan,box,at,lamp}=r
  // Vertical sliding door hanging on two independent roller guides.
  // The bottom of the shutter is the head of the lamp's shield.
  box(coal,0,1.815,.153,2.199,1.693,.241)
  box(soot,0,1.48,.26,1.934,.767,.113)
  for(const s of pair){
    const x=s*.992
    box(steel,x,1.915,.412,.178,1.863,.438)
    box(seal,x,1.95,.632,.089,1.821,.058)
    box(rail,x-s*.064,1.912,.656,.039,1.695,.061)
    box(carmine,x,2.453,.64,.188,.514,.152)
    box(clasp,x,2.573,.72,.122,.139,.029)
    t.pipe(coal,at(x,2.314,.69),at(x,2.314,.757),.052,9)
  }
  pan(coat,.019,2.503,.381,1.817,1.11,.22,.139)
  pan(body,.026,2.479,.486,1.592,.913,.083,.117)
  box(insert,-.007,2.593,.525,1.386,.503,.062)
  for(const i of [-1,0,1]){
    const x=.444*i
    box(carmine,x,2.608,.558,.421,.461,.071)
    box(i===0?brass:seal,x-.034,2.468,.599,.296,.043,.036)
  }
  box(steel,-.003,2.174,.528,1.611,.108,.133)
  box(mulberry,.015,2.004,.411,1.831,.097,.421)
  lamp(-.012,1.902,.454,1.869,1.236)
  // Recess the interior stop to keep a full 455 mm clear in front.
  box(body,.017,1.467,.296,1.682,.453,.096)
  box(seal,.014,1.469,.348,1.476,.287,.061)
  box(rail,.009,1.362,.371,1.526,.046,.076)
  box(steel,0,1.079,.505,1.987,.159,.592)
  for(const s of pair){
    box(insert,s*.841,1.169,.557,.118,.17,.537)
    box(clasp,s*.842,1.173,.812,.081,.097,.057)
  }
  for(let j=0;j<5;j++){
    const z=.358+j*.107
    t.pipe(j===3?carmine:nickel,at(-.829,1.179,z),at(.828,1.179,z),.048,9)
  }
  // One retained dispatch case waits beside the clear section of
  // the lane. The handle folds down into the lid between steel feet.
  const u=-.365
  box(body,u,1.344,.555,.608,.252,.331)
  box(carmine,u,1.466,.563,.644,.087,.379)
  box(cord,u,1.327,.715,.58,.041,.044)
  for(const s of pair){
    box(steel,u+s*.209,1.393,.747,.055,.142,.044)
    box(coal,u+s*.139,1.496,.556,.053,.056,.151)
  }
  t.pipe(rail,at(u-.147,1.519,.612),at(u+.143,1.519,.612),.019,8)
}

function baggage(r:Bank){
  const {at,box,t,lamp}=r
  const x=-2.359
  // One serviceable fixed drawer and a shallow return configured
  // to accept the empty sealed carriers from the capsule end.
  box(coal,x,1.766,.226,2.044,1.542,.392)
  for(const s of pair){
    const u=x+s*.496
    box(body,u,1.784,.472,.953,1.474,.282)
    r.pan(s<0?carmine:coat,u,1.847,.611,.816,1.288,.118,.065)
    box(insert,u,1.602,.659,.71,.537,.122)
    box(s<0?mulberry:steel,u,1.626,.713,.631,.441,.073)
    box(rail,u,1.727,.747,.559,.065,.097)
    box(soot,u,2.193,.67,.531,.14,.049)
    box(clasp,u-.187*s,2.191,.693,.078,.075,.038)
    box(rail,u+.076*s,2.19,.698,.229,.031,.023)
    box(seal,u,1.117,.565,.797,.129,.399)
    t.pipe(nickel,at(u-.386,1.125,.751),at(u+.385,1.125,.751),.04,9)
  }
  box(steel,x,2.751,.331,1.954,.103,.638)
  for(const s of pair)box(coat,x+s*.812,2.614,.243,.093,.281,.238)
  lamp(x,2.628,.549,1.79,.867)
}

export function parcels(r:Bank){
  const {box,wear}=r
  box(body,0,.673,.36,6.842,.471,.664)
  box(steel,0,.953,.423,6.905,.122,.749)
  box(cork,0,.872,.675,6.821,.048,.166)
  for(const [u,w] of [[-2.351,1.958],[0,2.193],[2.314,1.972]]){
    box(mulberry,u,.646,.713,w,.324,.097)
    box(carmine,u,.702,.757,w-.148,.161,.053)
    for(const s of pair)box(coat,u+s*w*.343,.674,.777,.108,.198,.042)
  }
  box(rail,-.006,.989,.798,6.713,.026,.053)
  wear(1.951,.998,.8245,1.591,.02,10,56)
  baggage(r)
  lock(r)
  capsule(r)
}
