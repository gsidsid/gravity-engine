import { Z } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import { type Stall, cabinet, register, pair, tin, char, walnut, ash, gold,
  nickel, cream, cold, lead, glass, brick, skin, linen, forward } from './arcadeKit'
import { roller, holdall, porterCart } from './arcadeTravelBags'

const rubber=metal.elastic(0x292725),black=metal.glass(0x17232b)
const paper=metal.grit(0xe6dbbf),tape=metal.cord(0x935b37)

// The operator can unload straight through the gauge. The weighing
// platen stands clear of the side members on its own inset pedestal.
function weigh(b:Stall){
  const {t,box,at,detail,rod,field,ice}=b
  const x=-1.292
  if(!detail){
    box(char,x,.067,.051,1.759,.134,1.817)
    box(lead,x,.152,.047,1.713,.082,1.853)
    box(tin,x,.201,.112,1.372,.054,.834)
    box(rubber,x,.23,.11,1.337,.02,.819)
    for(const k of pair){
      const u=x+.808*k
      box(field,u,.211,.05,.196,.202,1.903)
      box(tin,u,.312,.059,.148,.043,1.842)
      box(lead,u,1.001,-.515,.103,1.407,.154)
    }
    box(lead,x,1.691,-.506,1.708,.096,.151)
    b.plate(field,x,1.681,-.406,1.046,.349,.173,.047)
    return
  }
  // Three loading rollers in front and five return rollers behind the
  // platform. Their axles enter the steel liners inside the side rails.
  for(const z of [.591,.711,.831,-.37,-.48,-.59,-.7,-.81]){
    rod(nickel,[x-.728,.19,z],[x+.728,.19,z],.046,10)
  }
  for(const k of pair){
    const u=x+.808*k
    box(char,u,.225,.997,.156,.151,.058,.016)
    box(gold,u,.248,1.026,.088,.028,.01)
    box(rubber,u,.324,.45,.06,.032,.668)
    box(ice?cream:cold,u,.341,.46,.02,.009,.529)
    box(char,u,.62,-.427,.096,.117,.044)
    box(glass,u-.047*k,.63,-.417,.011,.069,.036)
    box(tin,u,.795,-.434,.055,.804,.014)
    for(let j=0;j<7;j++)box(lead,u,.513+.096*j,-.424,j%3?.024:.047,.01,.009)
    b.beam(lead,[u,.315,-.793],[u,.635,-.533],.066)
    // Inner rub rail and a drive cover.
    box(lead,x+.704*k,.214,.12,.035,.076,.92)
    box(field,u,.478,-.583,.143,.261,.211,.008)
  }
  b.plate(nickel,x,1.684,-.319,.978,.308,.042,.026)
  b.plate(black,x,1.684,-.299,.919,.266,.026,.019)
  castText(t,b.m.theme,'18.6 KG',.734,.133,cold,Z,
    (u,v,d)=>at(x+u,1.686+v,-.283+d),.006,tin)
  box(char,x,1.862,-.361,1.122,.067,.332)
  box(cream,x,1.823,-.252,.977,.023,.067)
  b.g.lamp(at(x,1.794,-.25),cream[0],.951,-1)
}

function tagDesk(b:Stall){
  const {t,box,at,detail,rod,field}=b
  const x=-3.106
  cabinet(b,-3.477,.172,2.142,.916,1.465,field,nickel)
  register(b,-4.076,.914,.579)
  if(!detail){
    // Ticket printer left of the lane, with the stock feed kept well
    // away from the customer edge. A second roll is on its spindle.
    box(lead,x,.951,-.089,.607,.097,.546)
    b.plate(field,x,1.079,-.093,.529,.239,.385,.032)
    rod(tin,[x-.201,1.183,-.137],[x+.196,1.183,-.137],.082,15)
    box(walnut,-4.128,1.107,-.257,.536,.389,.325)
    return
  }
  box(rubber,x,1.076,.104,.416,.119,.056,.012)
  box(nickel,x,1.061,.131,.346,.021,.019)
  box(paper,x-.025,1.069,.157,.184,.007,.058)
  box(tin,x+.201,1.166,.101,.047,.023,.014)
  box(cold,x+.151,1.166,.103,.021,.012,.011)
  // Roll and return spindle. The strip folds over a small serrated lip.
  t.band(paper,at(x,1.217,-.137),-.111,.109,.107,.034,0,15)
  rod(char,[x-.026,1.147,.095],[x-.026,1.147,.16],.018,9)
  b.beam(paper,[x-.025,1.07,.183],[x-.023,.998,.211],.006,.18)
  box(paper,x-.023,.994,.209,.18,.041,.005)
  for(const j of [0,2,3,4,7,9,10,11])
    box(lead,x-.094+j*.012,.994,.212,j%3?.006:.003,.028,.003)
  box(ash,-4.129,1.287,-.246,.558,.043,.354,.009)
  b.plate(lead,-4.132,1.136,-.086,.412,.184,.039,.025)
  box(glass,-4.128,1.156,-.068,.351,.082,.023)
  box(cream,-4.179,1.16,-.056,.187,.011,.007)
  for(const s of pair)rod(tin,[-4.133+s*.144,1.087,-.073],[-4.133+s*.144,1.087,-.035],.021,8)
}

function bench(b:Stall){
  const {box,t,at,rod,detail,field}=b
  const x=1.443
  if(!detail){
    // The packing bench has a genuinely open knee space and a lower
    // shelf. Its rear cheek carries the strapping reel and the cutter.
    for(const s of pair)for(const j of pair){
      const u=x+1.126*s,z=.071+.62*j
      box(char,u,.029,z,.164,.058,.136)
      box(field,u,.411,z,.111,.762,.097)
    }
    box(tin,x,.223,-.112,2.374,.066,.988)
    box(lead,x,.749,.058,2.443,.139,1.482)
    box(ash,x,.829,.064,2.526,.085,1.603)
    box(field,x,1.103,-.582,2.461,.53,.129)
    box(nickel,2.133,.972,.106,.645,.223,.732)
    rod(lead,[2.228,1.051,-.037],[2.228,1.573,-.037],.057,14)
    rod(tape,[2.228,1.389,-.098],[2.228,1.389,.048],.248,24)
    box(walnut,1.044,.343,-.099,1.274,.192,.721)
    return
  }
  box(gold,x,.803,.866,2.437,.029,.019)
  box(lead,x,1.365,-.576,2.525,.066,.181)
  box(ash,1.004,.398,.129,1.162,.111,.332)
  box(skin,1.027,.461,.114,1.078,.047,.32)
  for(const s of pair)box(tape,1.007+s*.319,.403,.293,.064,.141,.034)
  // Strapping drum with a real void between the outer guard ring and
  // the three spokes. The pulled end feeds the closing jaws below.
  const c=at(2.228,1.389,.044)
  t.band(char,c,-.006,.031,.261,.218,.004,19,forward)
  rod(tin,[2.228,1.389,.043],[2.228,1.389,.124],.052,13)
  for(let i=0;i<3;i++){
    const a=2*Math.PI*i/3
    const u=Math.cos(a),v=Math.sin(a)
    b.beam(tin,[2.228+.033*u,1.389+.033*v,.074],[2.228+.241*u,1.389+.241*v,.072],.026,.017)
  }
  b.beam(tape,[1.989,1.369,-.011],[1.899,1.068,.093],.019,.058)
  box(char,1.956,1.088,.147,.196,.064,.294)
  box(gold,1.975,1.116,.244,.205,.021,.054)
  box(rubber,2.153,.992,.477,.434,.098,.028)
  box(cream,2.036,.992,.493,.092,.017,.007)
  rod(brick,[2.275,.99,.483],[2.275,.99,.51],.027,9)
  // A waxed-paper roll is mounted clear of the bag handles.
  for(const k of pair)box(lead,1.053+.524*k,1.246,-.444,.044,.226,.173)
  rod(tin,[.509,1.269,-.394],[1.595,1.269,-.394],.024,10)
  t.band(linen,at(1.044,1.269,-.394),-.446,.384,.112,.022,0,15)
  formedTube(t,nickel,[at(.562,1.314,-.376),at(.558,1.194,-.228),at(1.564,1.194,-.228),
    at(1.557,1.314,-.376)],.014,.049,7)
}

export function porters(b:Stall){
  tagDesk(b)
  weigh(b)
  roller(b,-1.36,.24,.155)
  bench(b)
  holdall(b,1.062,.8715,.289)
  porterCart(b)
}
