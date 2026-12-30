import { formedTube, metal } from '../../port/metalwork'
import { brineCabinet, fibreFinish, shutterFinish } from './servicesBrine.ts'
import { X, Y, Z } from '../../vessel/geometry'
import { type Shop, bronze, chrome, ember, frame, gasket, hands, iron, paper,
  pilot, safety, zinc } from './servicesKit.ts'
import { badge, hatch, lamp, note, punches, scuffs, seal, station } from './servicesSurface.ts'

const anode=metal.satin(0x7e898e), oxide=metal.enamel(0x974720)
const lichen=metal.ceramic(0xb4bebc), frost=metal.grit(0x9ea5a6)
const blue=metal.enamel(0x264550), foil=metal.satin(0xb3ab8b)

export function exchanger(a:Shop){
  const {t,box,bolt}=a
  const f=station(a,-.392,1.432,.595)
  badge(f,.29,.658,0,'RC-09',.411)
  note(f,-.262,.358,0,'LOCK OUT',.461,.078,true)
  seal(f,-.444,-.265,0)
  lamp(f,.305,.455,0,.043,pilot)
  box(iron,-.642,1.181,.599,.242,.087,.028)
  for(const x of [-.707,-.578])bolt(x,1.188,.613,.014)
  note(station(a,.782,2.507,.6705),0,0,0,'HOT',.247,.074,true)
  // Vertical index next to the two switch stops. Coolant flow can
  // be read through a narrow protected slit beside the return.
  const hot=station(a,.782,2.428,.6705)
  for(const s of hands)hot.screw(.306*s,.079,0,.019)
  for(const x of [.596,.888]){
    box(iron,x,1.569,.705,.124,.557,.073)
    box(x>.74?oxide:blue,x,1.573,.741,.074,.48,.021)
    box(anode,x,1.566,.756,.026,.402,.017)
    for(let j=-2;j<=2;j++)box(paper,x-.027,1.568+.072*j,.754,j%2?.029:.044,.009,.009)
    for(const y of [.806,1.019,1.841]){
      t.pipe(gasket,[x,y-.037,.614],[x,y+.037,.614],.114,14)
      t.pipe(zinc,[x,y-.018,.614],[x,y+.018,.614],.119,14)
    }
    box(frame,x,.781,-.749,.155,.149,.094)
    box(anode,x,2.534,-.733,.154,.128,.121)
  }
  const left=station(a,-1.118,1.457,-.095,'left')
  hatch(left,1.034,1.731,lichen)
  punches(left,0,.506,.039,.829,.447,3,7,anode)
  punches(left,0,-.519,.039,.828,.319,3,4,anode)
  left.plate(blue,-.054,.002,.041,.483,.198,.053)
  left.plate(gasket,-.064,.019,.068,.364,.09,.016)
  left.plate(chrome,-.062,.043,.078,.298,.038,.018)
  seal(left,.287,.039,.039)
  const right=station(a,1.146,1.757,-.158,'right')
  hatch(right,.831,2.354,blue)
  for(const s of hands){
    right.plate(anode,.018,s*.798,.042,.612,.139,.028)
    for(const k of hands)right.screw(.238*k,s*.798,.056,.018)
    const z=-.184+s*.148
    formedTube(t,anode,[[1.173,1.157,z],[1.215,1.157,z],[1.215,2.343,z],[1.173,2.343,z]],.017,.032,8)
  }
  const hatchback=station(a,-.397,1.408,-.7905,'back')
  punches(hatchback,0,.357,0,.661,.289,2,5,frame)
  for(let i=-1;i<=1;i++)
    hatchback.plate(anode,.032,-.216+i*.079,.006,.604,.019,.033)
  scuffs(station(a,0,0,.7725),-.204,.233,0,1.192,449)
  scuffs(f,-.047,-.818,0,.993,723)
  brineCabinet(a)
}

// The reader sill is divided from the two travelling shutter guides.
// The cassette behind the keypad can be lifted out through the return.
export function rollerTrim(a:Shop){
  const {t,box,bolt}=a
  const tag=station(a,.316,2.245,.716)
  badge(tag,.32,.009,0,'OR-12',.392)
  lamp(tag,-.583,.019,0,.059,ember)
  note(station(a,-.673,1.994,.6615),0,0,0,'TAP CARD',.367,.093)
  const drawer=station(a,.341,.795,.688)
  note(drawer,.004,-.069,0,'PULL',.258,.068)
  seal(drawer,.342,.077,0)
  const reader=station(a,-.659,1.389,.697)
  for(const s of hands)reader.screw(s*.173,-.325,0,.012)
  reader.plate(iron,0,.176,.02,.209,.079,.027)
  reader.plate(pilot,.003,.189,.034,.129,.017,.009)
  for(const s of hands){
    const x=.338+.456*s
    // End caps and scalloped guide bushes on the travelling slats.
    for(let j=0;j<6;j++){
      const y=1.459+(j+.5)*.089
      box(j?anode:oxide,x,y,.595,.077,.047,.025)
      bolt(x,y,.6075,.009)
    }
    box(iron,.338+s*.633,1.52,.693,.062,.294,.054)
    t.pipe(zinc,[x,2.022,.71],[x,2.022,.773],.027,8)
    box(frame,-.673+s*.179,2.295,.641,.073,.108,.038)
    bolt(-.673+s*.179,2.295,.66,.017)
  }
  const left=station(a,-.9765,1.483,-.031,'left')
  hatch(left,1.095,1.732,blue)
  punches(left,-.042,.488,.039,.756,.478,2,7,frame)
  punches(left,-.041,-.527,.039,.749,.333,2,5,metal.satin(0x7e8490))
  left.plate(iron,-.084,-.037,.043,.584,.166,.054)
  left.plate(zinc,-.083,-.023,.072,.463,.063,.036)
  seal(left,.342,-.097,.039)
  const right=station(a,1.0065,1.479,-.178,'right')
  hatch(right,.979,1.891,anode)
  for(const k of hands){
    right.plate(frame,k*.286,.004,.041,.053,1.368,.018)
    right.screw(k*.286,.578,.05,.013)
    right.screw(k*.286,-.597,.05,.013)
  }
  punches(right,0,.711,.039,.479,.197,2,3,iron)
  const back=station(a,.267,.927,-.7765,'back')
  hatch(back,.906,.573,blue)
  back.plate(gasket,.014,.043,.047,.478,.128,.029)
  back.plate(chrome,.012,.062,.06,.379,.038,.021)
  // Raised hinge cover on the heated roof and a separate condensate
  // gutter under the leading edge, draining down the insulated jamb.
  box(blue,-.027,2.591,.762,1.952,.094,.062)
  box(anode,-.028,2.624,.791,1.994,.043,.037)
  for(const x of [-.783,.642])box(iron,x,2.387,-.759,.21,.089,.167)
  scuffs(drawer,0,-.156,0,1.049,310)
  scuffs(station(a,0,0,.644),-.018,.335,0,1.097,901)
  shutterFinish(a)
}

// Pulp press, outdoor kit. A removable side jacket carries heat to
// the inlet through the double union on the exposed left-hand return.
export function jacket(a:Shop){
  const {t,box,bolt}=a
  const mouth=station(a,-.319,1.294,.682)
  note(mouth,0,.107,0,'DRY ONLY',.432,.071)
  seal(mouth,-.392,.258,0)
  lamp(mouth,.392,.262,0,.041,ember)
  badge(station(a,.729,1.167,.395),0,0,0,'P-41',.419)
  for(const k of hands){
    box(iron,.729+k*.181,1.444,.476,.052,.208,.043)
    for(const y of [1.376,1.524])bolt(.729+k*.181,y,.4975,.012)
  }
  // The steel clamp bands have separate locks front and rear.
  for(const y of [.589,1.847]){
    t.pipe(anode,[-.429,y,-.831],[-.429,y,-.872],.022,6)
    t.pipe(anode,[-.218,y,-.831],[-.218,y,-.872],.022,6)
    box(blue,-.316,y,.629,.408,.056,.032)
    for(const k of hands)bolt(-.31+k*.123,y,.645,.015)
  }
  for(const z of [-.213,.034]){
    formedTube(t,blue,[[-.952,.523,z],[-1.088,.523,z],[-1.088,1.956,z],[-.912,1.956,z]],.036,.087,10)
    for(const y of [.719,1.533]){
      t.pipe(zinc,[-1.088,y-.047,z],[-1.088,y+.047,z],.057,10)
      t.pipe(bronze,[-1.088,y-.018,z],[-1.088,y+.018,z],.061,8)
    }
    box(iron,-1.033,1.214,z,.166,.084,.12)
    t.pipe(foil,[-1.058,1.214,z],[-1.143,1.214,z],.035,6)
  }
  // Keeper studs and cap gasket on the removable upper plug.
  for(let j=0;j<12;j++){
    const angle=j*Math.PI/6,x=-.319+.304*Math.sin(angle),z=-.099+.304*Math.cos(angle)
    t.pipe(zinc,[x,2.423,z],[x,2.483,z],.019,6)
  }
  t.turn(frame,[-.319,2.46,-.099],[[-.013,.247],[.016,.247],[.026,.229],[.005,.221]],20,[Y,Z,X])
  const right=station(a,1.0255,1.066,-.138,'right')
  hatch(right,.881,1.584,anode)
  punches(right,-.012,.398,.039,.653,.514,2,8,frame)
  punches(right,-.012,-.431,.039,.649,.341,2,5,blue)
  right.plate(iron,.015,-.061,.043,.297,.119,.039)
  seal(right,.227,-.061,.039)
  const back=station(a,.746,1.492,-.7325,'back')
  punches(back,0,0,0,.328,.487,1,7,anode)
  box(gasket,.747,.597,-.667,.327,.412,.108)
  box(oxide,.745,.591,-.728,.278,.362,.049)
  for(let i=0;i<3;i++)box(paper,.742,.677-i*.074,-.751,.138,.031,.031)
  scuffs(station(a,0,0,.713),-.328,.082,0,1.071,18)
  box(safety,.737,.37,.391,.354,.059,.041)
  box(frost,.696,.139,.708,.423,.039,.038)
  fibreFinish(a)
}
