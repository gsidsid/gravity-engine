import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { pair, seal, soot } from '../tenants/workbench'
import { nickel, steel, vertical } from '../merchants/diningRoom'
import { tradeStamp } from './kilnSlip'
import type { Bank } from './slipBanks'

// OSSA produces hollow terracotta rainscreen sections. Extrusion, cut and
// inspection run left to right, opposite the return hatches. A small vertical
// test furnace at the far end takes offcuts of each new batch.
const oil=metal.satin(0x383b39),tie=metal.satin(0x716457),scrape=metal.turned(0x99866f)
const iron=metal.carbon(0x292a2a),black=metal.grit(0x282121),grit=metal.grit(0x564943)
const die=metal.enamel(0x3d4a4b),stove=metal.enamel(0x4e3933),powder=metal.turned(0x936046)
const biscuit=metal.grit(0x99795c),bed=metal.grit(0x684337),clinker=metal.grit(0x483029)
const earthen=metal.grit(0x995d46),dry=metal.grit(0x845342),cream=metal.ceramic(0xad9e82)
const ink=metal.enamel(0x262c2e),porcelain=metal.ceramic(0x647275),burn=metal.enamel(0x823f2c)

// A pressed return clipped onto the front of a sheet. The first and last
// legs go inside it so the lip has a lit upper edge and casts a dark crease.
function welt(r:Bank,m:Coating,x:number,y:number,z:number,w:number,h:number,lift:number){
  const {t,at}=r
  const a=at(x-w/2,y+h/2,z-.003), b=at(x+w/2,y+h/2,z-.003)
  const c=at(x-w/2,y,z+lift), d=at(x+w/2,y,z+lift)
  const e=at(x-w/2,y-h/2,z-.002), f=at(x+w/2,y-h/2,z-.002)
  t.face([a,b,d,c],m,[0,1,1])
  t.face([c,d,f,e],oil,[0,-1,1])
}

function benchwork(r:Bank){
  const {box,t,at,lamp,wear,half}=r
  // A manganese fireboard splashback, intermittently clipped to a folded
  // steel channel. The horizon at the top of the work plate remains level.
  for(const x of [-2.57,-1.258,.025,1.307,2.617]){
    const y=1.923
    const a=at(x-.019,.842,.037), b=at(x+.019,.842,.058)
    const c=at(x-.019,3.015,.037), d=at(x+.019,3.015,.058)
    t.face([a,b,d,c],x<0?tie:iron,Z)
    box(oil,x+.025,y,.052,.018,2.168,.031)
  }
  box(oil,0,2.816,.064,half*2-.136,.109,.072)
  welt(r,tie,0,2.852,.1,half*2-.202,.022,.014)
  box(black,0,.639,.372,6.827,.396,.632)
  box(oil,.004,.852,.41,6.911,.145,.758)
  box(grit,0,.942,.42,6.936,.048,.786)
  box(tie,-.007,.946,.803,6.898,.029,.032)
  box(steel,-.004,.995,.076,6.811,.093,.103)
  for(const [x,w] of [[-2.286,2.158],[-.549,1.255],[.787,1.374],[2.449,1.868]]){
    box(x>1?stove:die,x,.646,.701,w,.329,.059)
    const u=x-.304*w
    box(soot,u,.718,.739,.397,.057,.039)
    welt(r,nickel,u,.734,.7585,.378,.017,.032)
  }
  wear(-1.945,.946,.819,.834,.012,8,39)
  // Flattened duct and air curtain over the feed throat. Attach the die
  // house mark to its leading fold at the original sightline.
  box(iron,-2.433,2.892,.218,.822,.832,.369)
  t.loft(oil,[[2.423,.995,.271,.025],[2.487,.995,.271,.025],
    [2.611,.851,.202,.024],[2.633,.845,.202,.023]],at(-2.331,0,.31),vertical)
  box(stove,-2.311,2.435,.58,1.971,.073,.064)
  welt(r,scrape,-2.311,2.425,.612,1.912,.024,.013)
  for(let i=0;i<5;i++)welt(r,tie,-2.432,2.686+i*.043,.402,.723,.031,.023)
  box(oil,-2.218,2.13,.392,1.514,.165,.723)
  box(ink,-2.218,2.12,.751,1.519,.203,.031)
  welt(r,scrape,-2.218,2.028,.7665,1.496,.011,.003)
  tradeStamp(r,-2.388,2.119,.7665,.848,.148,cream)
  for(const i of [-1,0,1])welt(r,powder,-1.759,2.121+i*.042,.7665,.238,.025,.004)
  lamp(-2.31,2.327,.397,1.497,1.396)
  for(const x of [-.731,.41]){
    box(iron,x,2.791,.091,.103,.401,.144)
    t.beam(oil,at(x,2.82,.11),at(x,2.506,.556),.051,.044)
  }
  lamp(-.162,2.439,.52,1.571,1.32)
  for(const x of [1.521,2.71])box(oil,x,3.022,.573,.036,.391,.051)
  lamp(2.116,2.746,.581,1.734,1.147)
}

// Vacuum extruder. The broad feed enters behind the OSSA rail. The
// pressure shell and its strain bands sit in saddles clear of the drain
// tray. Only a short annulus is exposed between two castings.
function extruder(r:Bank){
  const {t,at,box,across,pan,wear}=r
  const y=1.337,z=.413,c=at(0,y,z)
  box(oil,-2.411,1.008,z,1.842,.105,.588)
  box(seal,-2.539,1.071,.41,1.637,.058,.531)
  for(const x of [-3.114,-2.407,-1.853]){
    box(die,x,1.181,.411,.141,.199,.542)
    box(steel,x,1.1,.672,.177,.036,.102)
  }
  // A low gearcase and a ventilated motor nose. A machined rebate runs
  // under the stamped louvres and into a replaceable end cheek.
  t.loft(die,[[-3.384,.216,.241,.043],[-3.363,.243,.262,.061],
    [-2.924,.243,.263,.061],[-2.897,.215,.249,.044]],c,across)
  box(soot,-3.155,y,.681,.294,.295,.039)
  for(let j=0;j<7;j++)welt(r,j===0?scrape:steel,-3.155,1.224+j*.038,.7005,.255,.031,.017)
  box(oil,-3.365,1.345,.665,.046,.316,.044)
  t.turn(steel,c,[[-2.93,.171],[-2.832,.171]],18,across)
  t.turn(die,c,[[-2.865,.205],[-2.85,.236],[-2.374,.236],[-2.331,.218]],24,across)
  t.turn(tie,c,[[-2.354,.212],[-1.906,.173]],22,across)
  for(const [x,u] of [[-2.839,.249],[-2.338,.24],[-1.939,.21]]){
    // The turned shoulder buries both of its inner edges in the barrel.
    t.turn(x<-2?oil:powder,c,[[x-.035,u-.051],[x-.021,u],
      [x+.026,u],[x+.038,u-.042]],21,across)
  }
  // Split pressure retainers run longitudinally between the heavy rims.
  for(const s of pair){
    t.pipe(scrape,at(-2.411,y+s*.131,.576),at(-1.897,y+s*.131,.576),.021,7)
    box(oil,-2.364,y+s*.131,.604,.061,.068,.064)
    box(oil,-1.926,y+s*.131,.586,.082,.071,.069)
  }
  // A short throat expands into a covered feed hopper, with a vertical
  // inspection cleat and the polished edge of a removable strainer.
  t.loft(die,[[1.51,.139,.114,.016],[1.607,.141,.116,.016],
    [1.861,.287,.216,.018],[2.047,.288,.217,.019]],at(-2.623,0,.421),vertical)
  box(steel,-2.621,1.868,.436,.642,.031,.517)
  box(oil,-2.641,1.948,.62,.414,.131,.068)
  welt(r,powder,-2.641,1.964,.654,.323,.036,.012)
  box(tie,-2.263,1.728,.394,.036,.363,.069)
  t.beam(steel,at(-2.25,1.559,.39),at(-2.459,1.501,.415),.026,.038)
  // A short vacuum sight in a seated die-cast shoulder. The lower seat
  // clocks directly to the shell. A telltale points into the calibrated
  // part of the window, below the production limit.
  pan(oil,-2.607,y,.626,.301,.186,.092,.023)
  box(tie,-2.607,y,.673,.249,.128,.033)
  box(ink,-2.607,y,.685,.218,.077,.021)
  for(let j=-4;j<=4;j++){
    const x=-2.607+j*.022,h=j%2?.012:.024
    t.face([at(x-.002,y+.032,.695),at(x+.002,y+.032,.697),
      at(x+.002,y+.032-h,.697),at(x-.002,y+.032-h,.695)],j>=3?burn:cream,Z)
  }
  box(scrape,-2.574,y-.014,.696,.015,.051,.007)
  // A drag handle for the hinged hopper lid. The two ears actually
  // bridge the sloping cheek to the polished rail.
  for(const s of pair)box(oil,-2.623+s*.146,1.764,.627,.042,.067,.106)
  t.turn(scrape,at(-2.623,1.77,.661),[[-.151,.018],[.151,.018]],9,across)
  // The profile die opens onto paired channel rails. The shearing bow
  // straddles the unsupported joint between the first two rollers.
  pan(oil,-1.77,y,.414,.341,.388,.434,.048)
  pan(steel,-1.681,y,.621,.156,.344,.047,.022)
  for(const s of pair){
    const u=y+s*.104
    t.turn(oil,at(-1.681,u,0),[[.642,.036],[.666,.036],[.666,0]],7,r.view)
    welt(r,steel,-1.681,u,.666,.041,.011,.003)
  }
  box(ink,-1.598,y,.422,.071,.247,.396)
  box(bed,-1.19,1.334,.426,.798,.187,.328)
  for(const s of pair){
    box(s>0?steel:oil,-1.073,1.164,z+s*.244,1.168,.104,.049)
    for(const x of [-1.448,-.584]){
      box(oil,x,1.064,z+s*.233,.073,.203,.074)
      box(scrape,x,1.005,z+s*.239,.13,.089,.101)
    }
    box(steel,-1.219,1.407,z+s*.202,.039,.413,.036)
  }
  for(let i=0;i<5;i++){
    const x=-1.478+i*.212
    t.turn(i===1?tie:steel,at(x,1.186,0),[[.161,.061],[.653,.061]],10,r.view)
  }
  box(oil,-1.219,1.615,z,.052,.036,.447)
  box(nickel,-1.221,1.547,z,.008,.007,.414)
  box(iron,-1.219,1.487,.642,.076,.092,.083)
  t.beam(tie,at(-1.212,1.513,.661),at(-1.049,1.757,.648),.018,.026)
  t.beam(stove,at(-1.085,1.701,.648),at(-.983,1.853,.643),.042,.053)
  welt(r,earthen,-1.173,1.371,.59,.714,.032,.008)
  welt(r,dry,-1.173,1.307,.59,.715,.024,.008)
  wear(-2.66,2.21,.7665,.521,.008,7,53)
}

// A cut-through rainscreen section. Open cores run all the way through
// the extrusion. The skins tongue past the end webs. Lapped returns on
// the front face show the fired finish changing at the clay edge.
function section(r:Bank,x:number,y:number,z:number,w:number,h:number,n:number,coat:Coating){
  const {box}=r
  const q=.034
  box(earthen,x,y+.52*q,z-.154,w-.017,q+.002,.336)
  box(dry,x,y+h-.51*q,z-.155,w+.007,q+.004,.332)
  for(let j=0;j<=n;j++){
    const u=x+(j/n-.5)*(w-.071)
    box(j===n?biscuit:bed,u,y+h*.5,z-.142,j===0?.037:.032,h-.058,.309)
  }
  welt(r,coat,x,y+h-.019,z+.011,w-.025,.029,.014)
}

function sectionBay(r:Bank){
  const {t,at,box}=r
  // The unglazed runner is checked next to a shorter fired part.
  box(oil,.338,1.004,.461,1.22,.091,.491)
  box(tie,.336,1.043,.688,1.182,.025,.064)
  section(r,.321,1.047,.635,.703,.218,3,porcelain)
  section(r,.488,1.262,.6,.527,.172,2,cream)
  // This is a working sample comb. Heel clamps, elevated tips and the
  // open backs show how the slips fit, before and after firing.
  box(iron,-.085,1.514,.134,1.74,.072,.207)
  box(scrape,-.075,1.535,.23,1.743,.051,.041)
  for(const x of [-.833,.674]){
    box(oil,x,1.391,.061,.063,.245,.064)
    t.beam(steel,at(x,1.322,.075),at(x,1.493,.206),.024,.043)
    box(tie,x,1.573,.222,.071,.088,.061)
  }
  // Fluted blue rainscreen. Each rib returns into the large original
  // fired slab. Leave the tip of the bisque exposed for a glaze check.
  box(grit,-.655,1.862,.118,.365,.635,.141)
  for(let i=-1;i<=1;i++){
    const x=-.655+i*.111
    const p=at(x-.053,1.568,.187),b=at(x-.019,1.568,.217),c=at(x+.052,1.568,.187)
    const d=at(x-.053,2.114,.187),e=at(x-.019,2.114,.217),f=at(x+.052,2.114,.187)
    t.face([p,b,e,d],porcelain,Z)
    t.face([b,c,f,e],porcelain,Z)
    t.face([d,e,f],biscuit,[0,1,0])
  }
  // A slip joint cut across two lapped faces. Leave one panel short
  // so the actual undercut of the mounting channel can be inspected.
  box(clinker,-.216,1.909,.11,.351,.728,.132)
  box(bed,-.312,1.927,.189,.154,.678,.058)
  box(powder,-.218,1.921,.163,.053,.71,.054)
  box(dry,-.135,1.814,.183,.16,.539,.082)
  box(earthen,-.107,1.816,.236,.153,.491,.046)
  welt(r,biscuit,-.135,2.071,.224,.134,.018,.011)
  // Vent block. The chamotte web braces six open cells. Its fillets
  // stand proud at their tips, with clear air above a recessed bed.
  const c=.388
  box(black,c,1.844,.056,.484,.601,.049)
  box(bed,c,1.571,.142,.484,.053,.146)
  box(biscuit,c,2.133,.148,.486,.046,.137)
  for(const s of pair){
    const u=c+s*.216
    box(earthen,u,1.84,.143,.048,.581,.129)
    t.beam(dry,at(u,1.58,.151),at(c,1.852,.151),.051,s<0?.105:.111)
    t.beam(biscuit,at(c,1.847,.153),at(u,2.135,.153),.046,s<0?.118:.125)
  }
  box(earthen,c,1.85,.142,.425,.038,.134)
}

// A bench kiln in standby. The mullite floor is rolled clear for inspection,
// the grey door brick rises in two exposed guides, and the dark retaining
// grooves stay visible between the heater tapes, even in direct task light.
function furnace(r:Bank){
  const {t,box,at,pan,wear}=r,x=1.899
  box(soot,x,1.043,.402,1.733,.172,.68)
  box(stove,x,1.705,.206,1.741,1.203,.361)
  box(black,x,1.433,.394,1.326,.675,.105)
  box(clinker,x,1.433,.437,1.134,.526,.061)
  // The Ni-Cr tapes are cooled. Heat staining around the three slots
  // gives way to polished steel at the slide guides.
  for(let j=0;j<3;j++){
    const y=1.297+j*.145
    box(soot,x,y,.464,1.063,.071,.036)
    welt(r,powder,x,y,.482,.958,.036,.012)
    for(const s of pair)box(dry,x+s*.27,y+.067,.493,.537,.063,.069)
  }
  for(const s of pair){
    const u=x+s*.713
    box(stove,u,1.713,.44,.275,1.227,.491)
    box(oil,u,1.688,.664,.24,1.192,.076)
    for(let j=0;j<4;j++)
      box(j===0?bed:biscuit,x+s*.564,1.219+.142*j,.548,.143,.137,.263)
    box(iron,x+s*.659,1.811,.672,.087,1.381,.162)
    box(scrape,x+s*.657,1.833,.743,.043,1.346,.051)
    for(const y of [1.808,2.235]){
      box(steel,u-.024*s,y,.738,.164,.112,.109)
      t.pipe(oil,at(u+.017*s,y,.778),at(u+.017*s,y,.812),.034,6)
    }
    box(tie,u,2.301,.399,.101,.069,.73)
  }
  // The door apron is a lapped heat shield, backed by insulating brick.
  box(iron,x,1.942,.487,1.22,.611,.332)
  box(biscuit,x,1.723,.651,1.057,.126,.127)
  pan(die,x,2.038,.669,1.182,.584,.121,.03)
  box(oil,x,2.01,.735,.976,.399,.024)
  for(let i=0;i<5;i++)welt(r,i===0?scrape:tie,x,1.888+.062*i,.747,.864,.043,.026)
  box(oil,x,1.752,.739,1.158,.055,.061)
  for(const s of pair)box(tie,x+s*.323,1.791,.767,.097,.11,.102)
  t.pipe(steel,at(x-.341,1.808,.802),at(x+.341,1.808,.802),.022,11)
  t.turn(iron,at(x,1.808,.802),[[-.236,.02],[-.227,.032],[.227,.032],[.236,.02]],12,r.across)
  box(grit,x,1.136,.483,1.112,.127,.536)
  box(biscuit,x,1.194,.632,1.066,.068,.399)
  box(oil,x,1.105,.77,1.095,.099,.094)
  welt(r,powder,x,1.133,.817,1.03,.017,.009)
  section(r,x-.088,1.225,.781,.617,.194,3,ink)
  // The chain take-up and exhaust duct terminate under the upper rail.
  box(oil,x,2.355,.393,1.719,.115,.633)
  box(steel,x,2.324,.702,1.777,.061,.035)
  t.loft(iron,[[2.4,.51,.215,.027],[2.546,.329,.131,.029],[3.29,.329,.131,.029]],
     at(x-.043,0,.271),vertical)
  box(tie,x-.043,2.563,.261,.741,.042,.353)
  wear(x-.324,1.771,.7695,.339,.018,6,13)
}

function controller(r:Bank){
  const {t,at,box,wear}=r,x=3.068
  box(soot,x,1.111,.37,.557,.309,.636)
  box(oil,x,1.719,.359,.549,1.124,.542)
  box(stove,x,1.754,.636,.518,.963,.051)
  box(iron,x,1.947,.665,.427,.232,.042)
  box(seal,x,1.972,.684,.347,.101,.02)
  // Calibrated thermal stand-off scale behind a small armoured aperture.
  for(let i=0;i<13;i++){
    const u=x+(i-6)*.024
    const h=i%3?.021:.036
    t.face([at(u-.003,2.009,.693),at(u+.003,2.009,.696),at(u+.003,2.009-h,.696),at(u-.003,2.009-h,.693)],i>9?burn:cream,Z)
  }
  box(powder,x+.065,1.957,.694,.012,.057,.007)
  box(steel,x,2.083,.703,.493,.062,.167)
  // Batch regulator and sprung cutout. The recessed trip does not
  // share the bright dial face or the position key of the regulator.
  t.turn(tie,at(x-.097,1.667,0),[[.65,.078],[.691,.078],[.707,.071],[.707,0]],21,r.view)
  t.beam(ink,at(x-.102,1.681,.709),at(x-.141,1.714,.709),.012,.02)
  for(let i=-4;i<=4;i++){
    const u=x-.097,q=i*.466
    const tip=(d:number,w:number,z:number)=>at(u+d*Math.sin(q)+w*Math.cos(q),1.667+d*Math.cos(q)-w*Math.sin(q),z)
    t.face([tip(.092,-.003,.663),tip(.092,.003,.663),tip(.106,.003,.661),tip(.106,-.003,.661)],i===4?burn:cream,Z)
  }
  t.turn(iron,at(x+.108,1.667,0),[[.654,.075],[.699,.075],[.699,.051]],16,r.view)
  t.turn(burn,at(x+.108,1.667,0),[[.656,.054],[.696,.054],[.696,0]],16,r.view)
  for(let j=0;j<4;j++)welt(r,tie,x,1.349+j*.043,.6615,.39,.036,.021)
  wear(x,2.102,.7865,.341,.024,6,2)
}

export function architecturalClay(r:Bank){
  benchwork(r)
  extruder(r)
  sectionBay(r)
  furnace(r)
  controller(r)
}
