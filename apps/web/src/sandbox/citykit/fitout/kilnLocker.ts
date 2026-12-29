import { metal } from '../../port/metalwork'
import { pair, seal, soot } from '../tenants/workbench'
import { brass, nickel, steel, coal } from '../merchants/diningRoom'
import { capsule } from './kilnBarrel'
import type { Bank } from './slipBanks'

const carmine=metal.enamel(0x6a302e),mulberry=metal.enamel(0x482a34)
const coat=metal.enamel(0x8d9895),body=metal.enamel(0x3d5058)
const insert=metal.carbon(0x272930)
const cord=metal.cord(0x8c633f),rail=metal.turned(0xa39f91),clasp=metal.enamel(0xcf803b)
const cork=metal.elastic(0x49342c)

// IVIK parcel line. Parcels slide through the deep roller bay while
// loose parts travel in the drawn steel carrier at the operator end.
// An unbroken insulated skirt returns beneath the counter.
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
    box(body,x,2.453,.64,.165,.488,.139)
    box(rail,x,2.603,.707,.13,.043,.048)
    box(s>0?clasp:mulberry,x,2.559,.712,.044,.067,.02)
    t.turn(coal,at(x,2.346,0),[[.685,.045],[.736,.045],[.736,0]],10,r.view)
  }
  pan(coat,.019,2.503,.381,1.817,1.11,.22,.139)
  pan(body,.026,2.479,.486,1.592,.913,.083,.117)
  box(insert,-.007,2.593,.525,1.386,.503,.062)
  // The drive cover lifts off in one piece from the right, while the
  // intake screen is withdrawn from the left without removing the cover.
  box(carmine,.247,2.591,.551,.786,.432,.066)
  box(soot,.249,2.447,.58,.502,.086,.024)
  box(rail,.231,2.471,.591,.423,.027,.044)
  box(steel,-.412,2.593,.542,.461,.415,.059)
  box(coal,-.412,2.59,.566,.389,.343,.025)
  for(let j=0;j<6;j++){
    const y=2.432+.053*j
    t.face([at(-.59,y,.61),at(-.236,y,.61),
      at(-.236,y+.046,.574),at(-.59,y+.046,.574)],j===0?brass:rail,[0,1,1])
  }
  for(const s of pair){
    box(steel,.623,2.595+s*.122,.574,.069,.08,.059)
    box(rail,.638,2.592+s*.122,.602,.026,.096,.021)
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
    box(rail,s*.842,1.211,.811,.086,.024,.061)
    box(s>0?seal:brass,s*.842,1.159,.816,.052,.038,.039)
  }
  for(let j=0;j<5;j++){
    const z=.358+j*.107
    t.turn(j===3?seal:nickel,at(0,1.179,z),[[-.829,.048],[.828,.048]],10,r.across)
  }
  // One retained dispatch case waits beside the clear section of
  // the lane. The handle folds down into the lid between steel feet.
  const u=-.365
  box(body,u,1.344,.555,.608,.252,.331)
  box(seal,u,1.424,.563,.619,.042,.366)
  box(steel,u,1.46,.564,.644,.078,.379)
  box(cord,u,1.327,.715,.58,.041,.044)
  for(const s of pair){
    box(carmine,u+s*.209,1.389,.749,.083,.148,.039)
    box(rail,u+s*.209,1.404,.767,.044,.086,.019)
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
    box(u===0?body:carmine,u,.661,.744,w-.084,.253,.062)
    const x=u+.071*w
    box(soot,x,.693,.77,.653,.091,.04)
    box(rail,x-.07,.716,.793,.45,.028,.038)
    box(steel,x+.259,.688,.795,.061,.054,.026)
    wear(x-.056,.725,.812,.361,.015,5,u)
  }
  box(rail,-.006,.989,.798,6.713,.026,.053)
  wear(1.951,.998,.8245,1.591,.02,10,56)
  baggage(r)
  lock(r)
  capsule(r)
}
