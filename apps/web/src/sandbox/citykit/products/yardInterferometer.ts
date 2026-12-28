import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { brass, carbon, ceramic, fore, glass, joint, lip, pair, steel, type Vessel } from './exhibit'
import { blanket, graphite, nickel, oxide, seam, soot, tool } from './yardTooling'

const pearl=metal.ceramic(0xafa697)
const graphiteFoil=metal.satin(0x584c55)
const garnet=metal.glass(0x382c35)
const dark=metal.carbon(0x242227)
const plum=metal.enamel(0x4d3f4b)
const cage=metal.satin(0x817771)

/** Long Arc. A pressure-sealed optical path runs below the mirror bed.
 * Open transverse bays give access to the measuring heads. The light-tight
 * path is continuous into the tip article, with a flexible compensator
 * separating the two lengths of tube. */
export function delayLine(p:Vessel){
  const {t,detail}=p
  t.loft(dark,[
    [1.032,.69,1.891,.407,-.092,2.379],[4.663,.782,1.317,.448,-.264,1.445],
    [8.106,.531,.862,.314,-.331,.24],[12.292,.496,.814,.192,-.164,-1.311],
    [15.947,.653,1.067,.352,.068,-2.13]],[0,5.81,-6.936])
  t.loft(steel,[[1.47,.239,.391,.153,0,0],[5.184,.219,.371,.129,-.217,-1.063],
    [14.971,.193,.344,.141,.06,-4.521]],[0,5.298,-4.312])
  t.beam(p.hull,[2.89,5.224,-4.936],[9.199,5.248,-7.087],.233,.317,.061)
  t.beam(cage,[9.22,5.248,-7.094],[15.488,5.667,-9.243],.223,.374,.057)
  const stations=[[5.587,-2.161,-7.612],[9.552,-4.479,-8.567],[13.257,-6.882,-9.357]]
  for(const [i,[x,z,a]] of stations.entries()){
    // Each two-legged stay bears on the oblique tension member. The
    // box between the feet carries the interferometer service valves.
    t.beam(i===1?graphiteFoil:plum,[x-.714,5.388,a+.363],[x+.628,6.341,z+.801],.449,.713,.09)
    t.beam(steel,[x+.692,5.34,a+.237],[x-.703,6.185,z+.568],.276,.401,.068)
    if(!detail)continue
    t.pipe(lip,[x-.528,5.467,a+.487],[x+.659,6.306,z+.761],.086,8)
    t.box(carbon,[x,5.613,a+.916],[1.511,.881,1.143],.122)
    t.box(i===1?brass:p.hull,[x,5.788,a+1.442],[1.098,.471,.319],.077)
    t.box(joint,[x,5.831,a+1.589],[.831,.212,.147])
    for(const s of pair)t.box(nickel,[x+.338*s,5.823,a+1.672],[.124,.143,.079])
  }
  // Slit baffle at the open, outer end of the deployed baseline.
  const tip=tool(p,[17.231,6.952,-9.145],Z,Y,X)
  tip.pad(joint,0,-.257,8.17,.811,-.086,.107,.138)
  tip.pad(graphiteFoil,0,-.261,7.936,.696,.084,.153,.123)
  tip.pad(garnet,1.024,-.284,5.534,.354,.138,.207,.084)
  tip.pad(cage,-2.792,-.234,1.916,.536,.116,.19,.112)
  if(detail){
    tip.grille(-2.773,-.212,1.638,.389,.185,7,oxide)
    for(let j=0;j<7;j++){
      const z=-1.47+j*.812
      tip.pad(j===2?brass:nickel,z,-.273,.057,.582,.089,.233)
      if(j%3===0)tip.bolt(z,.0,.233,.028)
    }
    // Narrow silver knife edges follow the original slit shade.
    t.beam(steel,[16.877,7.424,-4.854],[16.682,7.387,-2.872],.193,.397)
    t.beam(oxide,[16.892,6.49,-4.982],[16.603,6.853,-2.688],.156,.408)
    const hinge=tool(p,[15.781,6.952,-15.91],X,Y,[0,0,-1])
    hinge.pad(soot,0,0,1.064,1.375,-.193,.094,.161)
    hinge.pad(p.hull,0,.021,.934,1.09,.068,.131,.102)
    hinge.pad(graphiteFoil,.012,.041,.694,.829,.119,.221,.082)
    hinge.grille(.011,.043,.554,.609,.213,4)
  }
  // Folded diffraction mirrors share a sloping drive rack. Their optical
  // side stays unobstructed from the measuring reference through the tip.
  t.beam(graphiteFoil,[4.338,8.697,-11.831],[13.899,8.824,-11.931],.529,.814,.119)
  if(!detail)return
  for(let i=0;i<4;i++){
    const x=4.4+(i+.5)*9.25/4,y=10.72+.341*i
    t.pipe(oxide,[x-.944,9.06,-11.474],[x+.912,9.06,-11.474],.313,12)
    for(const q of pair){
      const x0=x+q*.847
      t.pipe(steel,[x0,9.016,-11.561],[x0,y-.277,-12.507],.121,8)
      t.pipe(nickel,[x0,9.067,-11.538],[x0,9.405,-11.692],.184,10)
      t.box(dark,[x0,y-.146,-12.448],[.341,.379,.293],.051)
    }
    const rear=tool(p,[x,y-.029,-12.653],X,Y,[0,0,-1])
    rear.pad(soot,0,.083,1.429,.32,-.303,.069,.073)
    rear.pad(i===3?p.accent:lip,0,.07,1.18,.158,.057,.113)
    for(const q of pair)rear.bolt(.498*q,.069,.113,.063)
  }
}

/** Outboard laboratory. Separate access beneath the optics, with a
 * short transfer drawer and an offset vacuum bottle. The advertising
 * fascia and the folded reference mark above it are left undisturbed. */
export function cleanRoom(p:Vessel){
  const {t,detail,theme}=p
  const outward:V=[-1,0,0]
  const aft=seam(p,[-15.244,5.52,-9.273],[-16.044,5.52,-5.711],Y,outward)
  aft.pad(dark,-.034,0,3.378,1.817,-.124,.177,.291)
  aft.pad(cage,.057,.036,3.037,1.593,.146,.226,.241)
  aft.pad(plum,.391,.041,2.208,1.395,.189,.32,.181)
  if(detail){
    blanket(aft,.397,.047,1.967,1.232,.314,6,4,true)
    aft.pad(soot,-1.054,.019,.412,1.379,.201,.278,.069)
    for(const q of pair){
      aft.pad(nickel,-1.053,q*.328,.234,.477,.263,.332)
      aft.bolt(-1.053,q*.37,.332,.066)
    }
  }
  // The black absorber is narrower than the return on the lower chine.
  // Its reference and measuring slits have independently indexed covers.
  const chine=seam(p,[-15.343,3.701,-5.711],[-15.343,3.701,7.609],[-1,1,0],[-1,-1,0])
  chine.pad(dark,0,.02,12.811,1.61,-.099,.161,.266)
  chine.pad(p.hull,-3.974,.067,4.298,1.378,.136,.251,.207)
  chine.pad(graphiteFoil,1.185,.06,5.789,1.396,.128,.234,.17)
  chine.pad(oxide,5.121,.069,1.806,1.442,.126,.261,.172)
  chine.pad(glass,1.126,.078,5.41,.852,.211,.344,.128)
  if(detail){
    chine.grille(5.118,.103,1.539,.983,.25,6,pearl)
    chine.pad(graphite,-4.017,.17,3.633,.768,.219,.296,.112)
    chine.pad(steel,-3.721,.184,2.56,.394,.272,.331,.052)
    chine.pad(oxide,-5.379,.134,.304,.531,.281,.371)
    for(let i=0;i<4;i++){
      const x=-.796+i*1.246
      chine.pad(i===0?plum:dark,x,.08,1.137,.82,.316,.373,.086)
      chine.pad(i%2?nickel:brass,x,.082,.897,.286,.341,.42)
      chine.pad(i===2?glass:garnet,x,.119,.769,.157,.398,.453)
      for(const q of pair)chine.bolt(x+.421*q,-.186,.373,.041)
    }
    for(const s of pair)chine.pad(s===1?nickel:carbon,.982,s*.61,5.13,.064,.204,.293)
  }

  const side=tool(p,[-16.044,5.52,0],Z,Y,outward)
  side.pad(soot,-4.493,.053,1.923,1.806,-.037,.201,.124)
  side.pad(steel,-4.551,.046,1.667,1.601,.174,.261,.102)
  side.pad(ceramic,-4.574,.044,1.311,1.414,.23,.358,.163)
  if(detail){
    side.pad(oxide,-4.568,.229,1.113,.57,.331,.416,.112)
    side.pad(joint,-4.58,.21,.942,.269,.386,.462)
    side.pad(nickel,-4.586,.218,.671,.106,.439,.494)
    side.pad(graphite,-4.599,-.373,.831,.107,.319,.395)
    for(const q of pair){
      side.bolt(-4.56+q*.517,-.461,.358,.046)
      side.bolt(-4.56+q*.517,.612,.358,.046)
    }
  }
  // The deflector returns across the angled upper flat above the nameplate.
  const roof=seam(p,[-15.343,7.339,-5.711],[-15.343,7.339,7.609],[-1,-1,0],[-1,1,0])
  roof.pad(plum,-.52,.213,10.308,.881,-.126,.198,.183)
  roof.pad(cage,-.34,.249,9.735,.432,.155,.287,.132)
  roof.pad(pearl,-.209,.295,9.077,.291,.221,.343,.073)
  for(const q of pair){
    roof.pad(graphite,-.124+q*3.838,.277,.329,.714,.19,.389)
    if(detail)roof.pad(p.accent,-.113+q*3.838,.23,.201,.395,.366,.417)
  }
  // The film cassette steps out from a climate-specific thermal hood.
  const z=theme==='ice'?-.21:theme==='alpine'?1.01:.74
  const station:V=[-14.856,8.417,z]
  t.loft(graphiteFoil,[[-4.243,.373,.212,.116,.031,-.154],[-3.672,.666,.527,.286],
    [2.99,.624,.644,.278],[4.481,.478,.241,.183,.156,-.167]],station,fore)
  t.loft(pearl,[[-3.781,.412,.187,.146,-.114,.467],[2.678,.49,.288,.152,-.103,.659],
    [3.819,.336,.132,.098,-.072,.296]],station,fore)
  if(detail){
    const cassette=tool(p,[-15.509,8.417,z],Z,Y,outward)
    cassette.pad(dark,-.291,.081,5.876,.676,-.246,.074,.121)
    cassette.pad(steel,-.329,.09,5.516,.566,.063,.122,.082)
    cassette.pad(garnet,-1.131,.079,3.451,.322,.106,.151)
    cassette.grille(1.526,.096,1.377,.468,.11,5,theme==='badlands'?oxide:lip)
    for(const s of pair){
      t.pipe(s===1?lip:brass,[-15.11+s*.175,8.979,z-3.471],[-15.01+s*.175,9.222,z+2.652],.063,9)
      if(detail>1)for(let j=0;j<4;j++){
        const t0=j/3
        t.box(s===1?plum:oxide,[-15.11+.1*t0+s*.175,8.924+.243*t0,z-3.12+t0*5.46],
          [.169,.232,.169],.028)
      }
    }
  }

  // Main service elbow on the forward taper of the outboard laboratory.
  const elbow=seam(p,[-16.044,5.52,7.609],[-15.693,5.52,11.722],Y,outward)
  elbow.pad(dark,.212,.051,3.387,1.251,-.122,.131,.186)
  elbow.pad(cage,.307,.032,3.029,.974,.104,.216,.142)
  elbow.pad(garnet,.475,.022,2.242,.472,.167,.281,.081)
  if(detail){
    elbow.pad(lip,.491,.071,1.891,.096,.271,.319)
    elbow.pad(oxide,-.976,.042,.194,.64,.184,.296)
    for(const q of pair)elbow.bolt(.412+q*.872,-.322,.216,.048)
  }
}

/** Split telescope yoke. The detector slides along the negative-Y land
 * for maintenance. The forward optic is never shadowed by the carriage. */
export function scanHead(p:Vessel){
  const {t,detail}=p
  const forward:V=[-2.166,6.08,20.407]
  t.loft(dark,[[10.746,1.813,.541,.211],[14.026,2.086,.672,.306,.194,-.029],
    [18.78,1.353,.407,.184,.393,.373],[19.598,.923,.213,.121,.46,.713]],
    [-2.62,4.391,0],fore)
  const trap=tool(p,[-2.411,3.692,14.018],Z,X,[0,-1,0])
  trap.pad(joint,.341,.013,5.939,2.484,-.526,.114,.277)
  trap.pad(cage,.378,.032,5.637,2.193,.092,.176,.202)
  trap.pad(graphite,.617,.04,4.647,1.239,.148,.234,.207)
  trap.pad(garnet,.817,.02,3.886,.809,.208,.282,.187)
  for(const k of pair){
    trap.pad(k>0?brass:lip,.341,.887*k,4.833,.192,.15,.249)
    if(detail)for(let i=0;i<3;i++)trap.pad(oxide,-1.291+i*1.731,.882*k,.199,.337,.138,.274)
    const port=seam(p,[-2.625+k*3.61,5.62,10.52],[-2.349+k*2.366,6.06,16.74],Y,[k,0,0])
    port.pad(graphite,.248,.011,5.161,.892,-.103,.149,.146)
    port.pad(pearl,-.695,.043,2.92,.641,.11,.216,.082)
    port.pad(graphiteFoil,1.742,-.01,1.732,.679,.108,.25,.128)
    if(detail){
      port.pad(soot,-.719,.032,2.632,.318,.187,.251)
      port.pad(steel,-.771,.017,2.173,.157,.229,.307)
      port.grille(1.781,.018,1.479,.403,.233,6,lip)
      t.box(p.accent,[forward[0]+k*1.276,6.13,20.427],[.27,.773,.168],.071)
      t.box(carbon,[forward[0]+k*1.273,6.17,20.51],[.156,.411,.114])
    }
    // Ceramic instrument harness on the main star-tracker barrel.
    const skin=seam(p,[-3+4.543*k,5.92,-13.81],[-3+4.62*k,5.92,-11],Y,[k,0,0])
    skin.pad(graphite,0,.079,2.47,2.471,-.182,.123,.314)
    skin.pad(cage,-.067,.069,2.221,2.18,.092,.197,.23)
    if(detail){
      blanket(skin,-.193,.192,1.487,1.601,.191,4,4)
      skin.pad(oxide,.771,.123,.226,1.731,.124,.29)
      for(const q of pair)skin.bolt(.77,.602*q,.29,.063)
    }
  }
}
