// Last collection. A straight 344 x 30 mm gauge reaches 253 mm into all
// three boxes. All raised dressings, shoes and hinges close against real
// lands. The interior of each slot remains empty up to its back stop.
import { metal } from '../../port/metalwork'
import { type V, type Axes, type Coating, add, tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard, nose, yard, pair } from '../mobility/coachwork.ts'
import {
  at,back,brass,cast,charcoal,clock,dark,die,gun,ivory,mix,
  nickel,oxide,rect,rivet,screw,shade,shell,side,steel,top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed,chip,fretting,rand,rust } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'

const stone=metal.grit(0x65615a),coke=metal.grit(0x433f39),silt=metal.grit(0x624735)
const green=metal.enamel(0x36483e),oxideGreen=metal.enamel(0x476055),strip=metal.satin(0x73746a)
const putty=metal.ceramic(0x969c96),duck=metal.cord(0x5b5c4c),paper=metal.grit(0xc8bb9f)
const smoke=metal.glass(0x202828),cold=metal.enamel(0x435a67),cerulean=metal.enamel(0x3d5357)
const primer=metal.enamel(0x683e31),rough=metal.grit(0x5f4d40),sand=metal.grit(0x736051)
const white=metal.ceramic(0xb5b2a5),blued=metal.satin(0x4f5a5b),castIron=metal.satin(0x3c403d)

export const aperture=(ice:boolean,dry:boolean):V=>ice?[.04,1.078,.389]:dry?[-.075,1.016,.371]:[0,1.098,.402]

/** Induction shelf, light seal behind the drop, reinforced cheeks and
 * hand-worn nose. X is the channel centre, z the exposed lip. */
function mouth(a:Yard,w:number,h:number,d:number,paint:Coating) {
  const {g,n,fine,ice,dust}=a,k=fine?4:1
  const [x,y,z]=aperture(ice,dust)
  const gap=w*.5,m=h*.5
  die(a,charcoal,[x,y,z-d],nose,rect(w+.08,h+.113),.07,.016,k)
  die(a,dark,[x,y,z-d+.011],nose,rect(w+.036,h+.055),.016,.013,k)
  for(const t of pair) {
    const p:V=[x,y+t*(m+.022),z-(t>0?.022:.001)]
    const tone=t>0?paint:nickel
    die(a,tone,p,nose,rect(w+.094,.044),d,.012,k)
    if(fine&&t<0){
      fretting(a,[x,y-m-.013,p[2]],nose,w*.911,.008,21,73)
      fretting(a,[x,y-m,z-.035],top,w*.837,.015,11,115)
    }
    const tx=x+t*(gap+.022)
    g.box(gun,[tx,y,z-d/2-.016],[.044,h+.015,d+.005],.004)
    die(a,paint,[tx,y,z-.007],nose,rect(.045,h+.08),.042,.009,k)
    g.band(steel,[tx,y,0],z-.021,z-.001,.015,0,.003,n,nose)
    if(fine){
      screw(a,[tx,y,z-.001],nose,.019)
      chip(a,[x+t*gap*.734,y+m+.024,z-.022],nose,.061,.009,t+93)
    }
  }
  // Replaceable guide rails are let into both bearing surfaces.
  for(const s of pair)for(const t of pair) {
    g.box(cast,[x+s*(gap-.023),y+t*(m+.003),z-.159],[.014,.013,.144],.003)
  }
}

function hasp(a:Yard,p:V,b:Axes,w:number){
  const {g,fine,n}=a,r=w/2
  g.band(gun,p,-.022,.012,r,0,.12*r,n,b)
  g.band(steel,p,.006,.022,r*.88,0,.06*r,n,b)
  g.band(dark,p,.017,.023,r*.69,0,.03*r,n,b)
  g.band(a.ice?nickel:brass,p,.021,.026,r*.58,0,.001,n,b)
  g.box(gun,at(p,b,0,0,.026),[.002,.09*r,.634*r],0,b)
  if(fine) {
    for(const t of pair) {
      rivet(a,at(p,b,t*.768*r,0,.022),b,r*.073)
      g.box(shade,at(p,b,t*r*.058,t*.183*r,.0263),[.002,.095*r,.079*r],0,b)
    }
    fretting(a,at(p,b,.286*r,-r*.135,.026),clock(b,.742),r*.341,r*.116,5,731)
  }
}

/** Replaceable pickup card in a sprung frame. The stamped figures and
 * folded tape tabs stand a fraction of a millimetre proud of the fibre. */
function docket(a:Yard,p:V,b:Axes,route:string){
  const {g,fine}=a
  die(a,castIron,p,b,rect(.273,.177),.024,.009,fine?3:1)
  die(a,paper,at(p,b,.002,-.004,.002),clock(b,.018),rect(.246,.143),.003,.003,2)
  const h=(x:number,y:number)=>at(p,b,x,y,.002)
  if(!fine)return
  stamp(a,h(-.013,.039),b,route,.036,coke)
  g.box(coke,h(.001,.012),[.0007,.216,.003],0,b)
  for(let i=0;i<4;i++) {
    const y=-.003-.014*i,w=.066+i%3*.023
    g.box(coke,h(w/2-.101,y),[.00081,w,.003],0,b)
    for(let j=0;j<6;j++)g.box(i===2?primer:cast,h(.05+.009*j,y),[.001,.005,.006],0,b)
  }
  for(const t of pair) {
    g.box(steel,at(p,b,t*.122,-.003,.003),[.009,.011,.126],.002,b)
    rivet(a,at(p,b,t*.101,.08,0),b,.005)
  }
  die(a,duck,at(p,b,-.097,-.051,.004),clock(b,-.187),rect(.031,.068),.003,.003,2)
}

/** High-capacity exchange on a basalt kerb. Two vertical stays bear a
 * rain hood. Worn cast panels follow the rolled sides of the steel barrel. */
function pillar(a:Yard){
  const {g,n,fine,tube}=a,k=fine?4:1,N=fine?40:16
  const foot:V=[0,0,-.057]
  g.band(stone,foot,0,.115,.405,0,.023,N,top)
  g.band(cast,foot,.089,.152,.357,0,.011,N,top)
  g.turn(green,foot,[[.134,0],[.134,.329],[.168,.338],[.214,.329],[.255,.297],
    [.922,.299],[.976,.314],[1.01,.314],[1.036,.301],[1.036,0]],N,top)
  // Rear half of the barrel carries the canopy. Its front stops 77 mm
  // behind the gauge, keeping a real recess under the cast beak.
  g.box(green,[0,1.104,-.164],[.546,.209,.351],.041)
  g.band(ridgeIron,foot,1.155,1.198,.328,0,.009,N,top)
  const hood=metal.satin(0x53594f)
  g.loft(green,[[1.168,.299,.283,.083],[1.219,.339,.327,.098],
    [1.318,.337,.311,.074],[1.354,.297,.279,.067]],foot,top)
  die(a,dark,[0,1.36,-.061],top,rect(.531,.477),.043,.04,k)
  die(a,castIron,[0,1.368,.047],top,rect(.51,.249),.033,.027,k)
  // Rain baffles face away from the slot. Captured rods at each end let
  // the complete assembly hinge up for de-icing or drain service.
  for(let i=0;i<7;i++) {
    const z=-.296+i*.05
    g.beam(i===1?hood:strip,[-.211,1.369,z],[.223,1.369,z],.029,.037,.004)
    g.box(ridgeIron,[0,1.384,z-.006],[.427,.009,.022],.003)
  }
  for(const s of pair){
    const x=s*.234
    die(a,hood,[x,1.39,-.151],top,rect(.046,.397),.076,.008,k)
    g.band(gun,[x,1.271,-.365],-.083,.067,.061,0,.006,n)
    g.band(steel,[x,1.271,-.365],.055,.098,.034,0,.007,n,side(s))
    tube(steel,[[x,1.342,-.325],[x,1.397,-.324],[x,1.399,-.171],[x,1.37,-.167]],.013,.021)
    if(fine) {
      screw(a,[x,1.39,-.044],top,.019)
      screw(a,[x,1.39,.025],top,.019)
    }
  }
  mouth(a,.426,.069,.334,green)
  for(const s of pair){
    const x=s*.287
    g.box(cast,[x,1.077,.144],[.05,.249,.483],.015)
    const f=side(s)
    g.beam(cast,[x,.851,.124],[x,1.071,.193],.053,.057,.006)
    g.band(gun,[s*.327,1.013,.104],-.043,.033,.037,0,.004,n,side(s))
    g.band(nickel,[s*.327,1.013,.104],.023,.046,.022,0,.003,8,side(s))
    tube(strip,[[s*.338,1.008,.1],[s*.352,1.209,.19],[s*.293,1.219,.336]],.022,.043)
    const v:V=[s*.323,1.06,.239]
    die(a,castIron,v,f,rect(.253,.159),.029,.024,k)
    if(fine) {
      for(let j=0;j<6;j++)g.box(hood,at(v,f,0,-.054+j*.022,.002),[.012,.194,.01],.002,f)
      for(const t of pair)screw(a,at(v,f,t*.112,.017),f,.013)
      bleed(a,at(v,f,-.072,-.041),f,.026,.031,17+s)
    }
    const center:V=[0,.558,-.057]
    for(let j=0;j<5;j++){
      const lo=-.715+j*.318
      const t=s<0?Math.PI+lo:lo
      sector(a,j===3?green:oxideGreen,center,top,[[-.292,.295],[-.284,.308],[.349,.308],[.359,.293]],t,t+.286,6)
      const q=clock(top,t+.144)
      if(fine)for(const d of pair) {
        const head=at(center,q,.3074,0,.269*d)
        screw(a,head,[q[1],q[2],q[0]],.018)
      }
    }
    g.band(steel,[s*.277,.971,.218],-.051,.033,.043,0,.009,n)
    g.band(gun,[s*.277,.971,.218],.018,.066,.027,0,.003,n,side(s))
  }
  for(const h of [.268,.935])g.band(castIron,foot,h-.029,h+.039,.318,.288,.007,N,top)
  die(a,gun,[0,.622,.283],nose,rect(.457,.733),.17,.054,k)
  die(a,nickel,[0,.622,.299],nose,rect(.446,.719),.022,.05,k)
  die(a,oxideGreen,[0,.622,.311],nose,rect(.424,.7),.016,.046,k)
  die(a,shade,[0,1.008,.324],nose,rect(.461,.103),.134,.014,k)
  die(a,green,[0,1.191,.42],nose,rect(.57,.088),.294,.029,k)
  die(a,cast,[0,1.218,.438],nose,rect(.606,.049),.332,.016,k)
  die(a,green,[0,1.254,.408],nose,rect(.557,.05),.29,.024,k)
  docket(a,[-.014,.776,.331],nose,'NORTH')
  hasp(a,[.119,.513,.311],nose,.103)
  tube(steel,[[-.13,.401,.297],[-.13,.401,.383],[.097,.401,.383],[.097,.401,.297]],.014,.029)
  g.band(steel,[-.208,0,.31],.354,.911,.018,0,.003,n,top)
  for(let j=0;j<3;j++){
    const y=.406+j*.217
    g.band(cast,[-.208,0,.31],y-.051,y+.052,.031,.014,.003,n,top)
    g.box(green,[-.176,y,.312],[.063,.073,.026],.006)
    if(fine)for(const s of pair)screw(a,[-.156,y+.021*s,.325],nose,.011)
  }
  if(!fine)return
  die(a,coke,[0,1.303,.27],nose,rect(.396,.087),.027,.009,3)
  stamp(a,[0,1.303,.27],nose,'DISTRICT 19',.029,white)
  for(const j of pair)rivet(a,[j*.18,1.305,.27],nose,.008)
  for(const t of pair) {
    tube(t<0?steel:charcoal,[[t*.167,.199,-.288],[t*.212,.429,-.331],[t*.211,1.013,-.336],[t*.171,1.173,-.218]],.022,.057)
    g.box(hood,[t*.196,.34,-.314],[.096,.074,.097],.01)
    g.box(hood,[t*.193,.792,-.314],[.113,.067,.088],.01)
    g.box(cast,[t*.241,1.145,-.082],[.176,.191,.183],.031)
    const b=side(t),plate:V=[t*.316,.493,.004]
    die(a,gun,plate,b,rect(.176,.267),.055,.023,3)
    die(a,green,at(plate,b,0,0,.009),b,rect(.168,.251),.017,.02,3)
    stamp(a,at(plate,b,0,.069,.009),b,'19',.061,paper)
    for(let i=0;i<5;i++)g.box(hood,at(plate,b,0,-.021-.017*i,.011),[.008,.111,.008],.002,b)
    for(const j of pair)screw(a,at(plate,b,.067*j,-.103,.009),b,.012)
    bleed(a,at(plate,b,.057,-.06,.009),b,.053,.015,219+t)
  }
  rust(a,[.137,.421,.311],nose,.073,.045,497)
  bleed(a,[.113,.457,.311],nose,.091,.034,398)
  fretting(a,[-.035,.375,.311],nose,.137,.011,6,726)
  fretting(a,[0,1.218,.438],nose,.552,.012,19,481)
  for(let j=0;j<12;j++){
    const v=clock(top,j*tau/12+.166)
    screw(a,at(foot,v,.372,0,.115),top,.025,steel)
  }
}
const ridgeIron=metal.satin(0x353b38)

export function postBox(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)airlock(a)
  else if(a.dust)dispatch(a)
  else pillar(a)
}
/** Ice tunnel. A detachable insulated bag caddy hangs clear of the melt
 * channel. The preheater lives on the left side of the post. The fixed
 * feed shelf and the lid actuator live on different sides of the seal. */
function airlock(a:Yard){
  const {g,n,fine,tube}=a,k=fine?4:1,N=fine?28:12
  const root:V=[.04,0,-.064]
  for(const s of pair){
    const x=.04+.299*s
    // Split runners leave a gap for slush to pass underneath.
    die(a,steel,[x,.057,-.037],top,rect(.206,.786),.057,.051,k)
    die(a,gun,[x,.101,-.034],top,rect(.178,.746),.062,.043,k)
    const a0:V=[x,0,-.211]
    shell(a,cold,a0,top,[[.093,.079,.193,0,.014,.6],[.128,.085,.184,0,.012,.61],
      [.263,.067,.103,0,.001,.67],[.74,.054,.092,0,0,.62],[.862,.081,.118,0,-.042,.57],
      [1.109,.082,.144,0,-.067,.55],[1.206,.052,.113,0,-.07,.5]],N)
    g.beam(cast,[x,.093,.201],[x,.812,-.146],.068,.104,.019)
    g.band(steel,[x,.801,-.143],-.078,.074,.071,0,.006,n)
    g.band(gun,[x,.801,-.143],.066,.095,.043,0,.005,8,side(s))
    const cover:V=[x+s*.069,.483,-.211],b=side(s)
    die(a,shade,cover,b,rect(.182,.339),.049,.029,k)
    die(a,putty,at(cover,b,0,0,.012),b,rect(.174,.33),.018,.021,k)
    if(fine) {
      for(const t of pair)for(const j of pair)screw(a,at(cover,b,t*.061,j*.134,.012),b,.016)
      for(let j=0;j<7;j++)g.box(blued,at(cover,b,0,.066-j*.021,.013),[.011,.127,.012],.003,b)
      chip(a,at(cover,b,0,-.114,.012),b,.063,.032,42+s)
      screw(a,[x+s*.095,.801,-.143],b,.024)
      for(const t of pair)for(const j of pair)screw(a,[x+.046*t,.101,-.037+j*.339],top,.022)
    }
  }
  g.pipe(blued,[-.269,.147,-.323],[.338,.147,-.323],.049,n)
  g.pipe(cerulean,[-.271,.812,-.119],[.347,.812,-.119],.071,n)
  // The compressed liner sits between a lipped base and two circumferential
  // seals. Collectors draw it forward along the runners on either side.
  shell(a,cerulean,root,top,[[.279,.159,.184,0,-.111,.5],[.313,.219,.219,0,-.094,.42],
    [.43,.24,.242,0,-.101,.39],[.754,.231,.247,0,-.091,.38],[.824,.226,.239,0,-.092,.46]],N)
  for(const y of [.396,.683]){
    const o:V=[.04,y,.031]
    shell(a,gun,o,top,[[-.024,.229,.24,0,0,.39],[-.022,.247,.254,0,0,.39],
      [.018,.247,.254,0,0,.39],[.022,.231,.246,0,0,.39]],N)
    die(a,steel,[.04,y,.294],nose,rect(.144,.062),.026,.011,k)
    if(fine)for(const t of pair)screw(a,[.04+.051*t,y,.294],nose,.014)
  }
  const front:V=[.04,.528,.29]
  die(a,dark,front,nose,rect(.273,.197),.047,.031,k)
  die(a,blued,[.04,.528,.301],nose,rect(.254,.181),.019,.019,k)
  hasp(a,[.103,.527,.301],nose,.091)
  tube(steel,[[-.134,.495,.231],[-.129,.594,.34],[.163,.593,.34],[.164,.495,.231]],.017,.041)
  g.band(charcoal,[.017,.594,.34],-.106,.106,.022,0,.003,n)
  // Upper intake and replaceable right-hand retaining jaw.
  die(a,shade,[.04,.876,.039],top,rect(.626,.61),.102,.083,k)
  die(a,putty,[.04,.985,.048],top,rect(.672,.621),.129,.067,k)
  die(a,cast,[.04,1.032,.091],top,rect(.571,.539),.076,.051,k)
  die(a,gun,[.04,1.229,-.205],top,rect(.661,.372),.279,.062,k)
  mouth(a,.398,.056,.321,cold)
  for(const t of pair) {
    const x=.04+t*.287
    g.box(putty,[x,1.099,.11],[.089,.253,.503],.024)
    g.band(leadCap,[x,1.198,-.163],-.092,.088,.109,0,.009,N)
    g.band(zincCap,[x,1.198,-.163],.069,.099,.066,0,.007,n,side(t))
    if(fine) {
      const p:V=[x+t*.099,1.198,-.163]
      for(let j=0;j<6;j++){
        const b=clock(side(t),tau*j/6)
        screw(a,at(p,b,.043,0),b,.014)
      }
      g.box(steel,[x,1.012,.332],[.082,.093,.034],.009)
    }
  }
  shell(a,putty,[.04,0,.067],top,[[1.127,.292,.314,0,0,.4],
    [1.167,.316,.342,0,0,.38],[1.278,.316,.333,0,.009,.42],[1.365,.27,.264,0,.051,.55]],N)
  die(a,cold,[.04,1.371,-.055],top,rect(.478,.333),.092,.081,k)
  die(a,leadCap,[.04,1.391,-.068],top,rect(.433,.287),.032,.044,k)
  // Atmospheric cutoff, return air and row of taped annunciator lenses.
  const panel:V=[.017,1.206,.404]
  die(a,shade,panel,nose,rect(.445,.112),.069,.021,k)
  die(a,smoke,[.019,1.206,.412],nose,rect(.42,.087),.012,.017,k)
  g.box(a.m.glow,[.149,1.207,.412],[.081,.013,.003])
  tube(blued,[[-.262,.235,-.219],[-.391,.258,-.206],[-.391,.81,.128],[-.389,.959,.216],[-.272,.959,.216]],.029,.076)
  g.band(leadCap,[-.344,.959,.216],-.044,.054,.054,0,.006,n)
  g.band(nickel,[-.344,.959,.216],-.018,.006,.059,0,.003,8)
  tube(cast,[[.348,.584,-.213],[.383,.882,.081],[.382,1.108,.123],[.298,1.238,.29]],.019,.065)
  g.band(zincCap,[.345,.88,.082],-.043,.058,.036,0,.005,n)
  if(!fine)return
  die(a,cast,[-.325,.917,.079],side(-1),rect(.368,.19),.065,.037,3)
  for(let i=0;i<8;i++)g.box(gun,[-.327,.917,-.043+.024*i],[.014,.119,.014],.004)
  stamp(a,[-.047,1.207,.412],nose,'DROP 7',.036,ivory)
  for(let i=0;i<9;i++)g.box(cast,[.04,1.391,-.176+i*.027],[.327,.019,.012],.004)
  for(const t of pair){
    g.box(ridgeIron,[.04+t*.233,.901,.349],[.165,.049,.023],.009)
    for(let i=0;i<4;i++)g.box(i===3?oxide:nickel,[.04+.232*t+(i-1.5)*.029,.901,.36],[.019,.017,.004])
    bleed(a,[.07+.168*t,.896,.3585],nose,.031,.016,272+t)
    screw(a,[.04+t*.161,1.391,.055],top,.018)
  }
  // Short skids protect the liner, with worn grip patches where the
  // collector places the boot during a changeover.
  for(const s of pair){
    const x=.04+.299*s
    for(let j=0;j<6;j++)g.box(cast,[x,.101,.217+.014*j],[.087,.003,.007],.001)
    fretting(a,[x,.101,.31],top,.127,.011,9,s+1632)
    chip(a,[x,.101,.135],top,.045,.026,s+276)
    const p:V=[x+s*.036,1.113,.18],b=side(s)
    die(a,blued,p,b,rect(.192,.102),.007,.01,2)
    for(const d of pair)rivet(a,at(p,b,d*.082,.022),b,.007)
    for(let j=0;j<11;j++)g.box(putty,at(p,b,(j-5)*.011,-.005,.00051),[.0017,j%4?.006:.003,j%3?.042:.036],0,b)
    bleed(a,at(p,b,.031,-.034),b,.011,.018,s+18)
    rust(a,[.04+.121*s,1.391,.052],top,.036,.014,518+s)
  }
  for(const j of pair)g.box(nickel,[-.02+j*.018,.515,.302],[.011,.064,.004])
  bleed(a,[.11,.48,.301],nose,.031,.011,731)
  rust(a,[.117,.892,.3585],nose,.043,.024,26)
  docket(a,[.053,1.131,-.408],back,'ICE 7')
  g.box(shade,[.035,1.133,-.373],[.324,.193,.062],.012)
}
const leadCap=metal.satin(0x464e4e),zincCap=metal.turned(0x788487)
/** The embankment branch uses the same dispatch tube as the parcel lift.
 * A cloth gaiter protects the plunge rod. Windward baffles stand off the
 * receiver. The forward bin is emptied through the large end door. */
function dispatch(a:Yard) {
  const {g,fine,n,tube}=a,N=fine?32:16,k=fine?4:2
  const x=-.075,p:V=[x,.614,-.035],o:V=[.277,0,-.214]
  die(a,coke,[0,.094,-.046],top,[[-.426,-.309],[.081,-.349],[.407,-.146],
    [.411,.328],[-.212,.376],[-.434,.141]],.094,.061,k)
  const arm=metal.satin(0x735744)
  for(const t of pair){
    const z=.149*t-.034
    g.beam(t>0?rough:arm,[-.364,.068,z],[x-.138,.41,z],.113,.122,.013)
    g.beam(leadCap,[-.314,.244,z],[.135,.203,z],.044,.061,.008)
    g.beam(arm,[-.037,.214,z],[.14,.357,z],.031,.047,.004)
    g.band(steel,[-.284,.238,z],-.087,.068,.044,0,.005,n)
    if(fine){
      screw(a,[-.371,.238,z],side(-1),.025)
      g.band(ironShell,[-.298,.293,z],-.08,.067,.014,0,.002,n)
    }
    g.beam(arm,[.191,.075,z],[x+.156,.397,z],.079,.098,.011)
    g.box(gun,[-.344,.116,z],[.148,.089,.139],.013)
    g.box(cast,[.18,.121,z],[.116,.093,.126],.013)
    if(fine){
      for(const d of pair){
        screw(a,[.18+.039*d,.1675,z],top,.024)
        screw(a,[-.344+.048*d,.1605,z],top,.023)
      }
      rust(a,[-.163,.094,z],top,.103,.059,t+941)
    }
  }
  // A sand-scarred rolled receiver. Stays pass behind the knurled ring.
  g.turn(mix(silt,blued,.22),p,[[-.286,0],[-.286,.139],[-.247,.208],[-.186,.269],[-.138,.293],
    [.129,.293],[.194,.282],[.287,.254],[.305,0]],N,nose)
  for(const z of [-.166,.119]){
    g.band(ironShell,p,z-.034,z+.031,.31,.245,.007,N,nose)
    g.band(arm,p,z-.017,z+.018,.314,.304,.003,N,nose)
  }
  g.band(gun,p,.268,.334,.29,0,.011,N,nose)
  g.band(nickel,p,.322,.356,.271,0,.005,N,nose)
  g.band(ironShell,p,.339,.365,.243,0,.01,N,nose)
  g.band(primer,p,.354,.38,.217,0,.009,N,nose)
  g.band(silt,p,.373,.383,.135,0,.003,N,nose)
  hasp(a,add(p,[.089,0,.383]),nose,.079)
  tube(steel,[[-.199,.57,.322],[-.21,.575,.436],[-.207,.711,.436],[-.182,.716,.325]],.017,.038)
  for(let i=0;i<8;i++){
    const q=clock(nose,tau*(i+.5)/8)
    const c=at(p,q,.253,0,.367)
    g.box(i===5?beige:cast,c,[.047,.115,.048],.007,q)
    if(fine){
      screw(a,at(c,q,.022,0,.0235),q,.025)
      g.box(steel,at(c,q,-.038,.004,.02),[.027,.029,.035],.003,q)
    }
  }
  // A separate vertical transfer riser and its three sliding couplings.
  g.band(cast,o,.081,.208,.155,0,.007,N,top)
  g.band(sand,o,.17,1.379,.122,0,.014,N,top)
  for(const [y,h] of [[.263,.088],[.649,.139],[1.08,.119],[1.331,.114]]) {
    g.band(gun,o,y-.5*h,y+.5*h,.144,0,.006,N,top)
    g.band(steel,o,y-.33*h,y+.33*h,.15,0,.005,N,top)
    g.box(arm,[o[0],y,-.065],[.111,.069,.046],.009)
    for(const j of pair)g.band(steel,[o[0]+.031*j,y,-.065],.02,.036,.015,0,.002,6,nose)
  }
  g.band(ironShell,o,1.376,1.416,.132,0,.01,N,top)
  g.band(zincCap,o,1.406,1.427,.089,0,.007,N,top)
  g.pipe(cast,[.047,.691,-.118],[.274,.691,-.217],.122,N)
  tube(blued,[[.114,1.125,-.023],[.308,1.122,-.021],[.306,.822,.031],[.174,.765,.101]],.033,.069)
  g.band(dark,[.307,0,.016],.871,1.014,.046,0,.004,n,top)
  if(fine)for(let j=0;j<9;j++)g.band(duck,[.307,0,.016],.875+j*.016,.883+j*.016,.049,.04,.001,n,top)
  // Angled sand shield over the posting slot.
  die(a,shade,[x,.95,.035],top,rect(.511,.477),.129,.028,k)
  die(a,arm,[x,1.085,-.157],top,rect(.489,.271),.235,.037,k)
  mouth(a,.418,.069,.351,arm)
  for(const s of pair){
    const v:V=[x+s*.259,1.036,.012],b=side(s)
    die(a,rough,v,b,[[-.292*s,-.124],[.154*s,-.206],[.281*s,.203],[-.051*s,.243],[-.317*s,.084]],.061,.027,k)
    g.box(blued,[x+s*.245,1.137,.137],[.067,.112,.423],.01)
    if(fine){
      for(let i=0;i<6;i++){
        const z=-.126+i*.059
        g.beam(arm,[x+s*.256,.95,z+.053],[x+s*.272,1.128,z],.024,.016,.003)
        screw(a,[x+s*.279,1.118,z+.004],b,.013)
      }
      fretting(a,[x+s*.259,1.031,.021],b,.251,.008,14,179+s)
    }
  }
  // Overlapping cast leaves slope forward from the tall end.
  g.loft(sand,[[-.262,.279,.042,.016,0,.122],[.094,.281,.048,.019,0,.034],
    [.36,.277,.039,.013,0,.008]], [x,1.149,0],nose)
  for(let j=0;j<7;j++) {
    const z=j*.084-.211
    const h=1.329-.196*(z+.211)
    die(a,j===5?rough:silt,[x,h,z],top,rect(.598-j*.007,.116),.075,.011,k)
  }
  if(!fine)return
  docket(a,[x,1.1,-.3],back,'WEST')
  g.box(ironShell,[x,1.097,-.278],[.319,.236,.037],.008)
  for(const s of pair) {
    g.box(cast,[x+.217*s,1.291,-.001],[.029,.035,.271],.005)
    for(let i=0;i<3;i++)screw(a,[x+.217*s,1.3085,-.11+.099*i],top,.015)
  }
  const r=rand(712)
  for(let j=0;j<6;j++){
    const z=.084*j-.211
    const h=1.329-.196*(z+.211)
    chip(a,[x+.29*(r()-.5),h,z-.017],top,.139,.023,918+j)
    fretting(a,[x,h,z+.013],top,.338,.012,12,j+812)
  }
  stamp(a,[x+.001,.78,.345],nose,'BOND',.032,white)
  bleed(a,[.013,.57,.348],nose,.044,.019,443)
  for(const j of [1,2,4,6]){
    const q=clock(nose,tau*(j+.5)/8)
    chip(a,at(p,q,.179,0,.38),q,.022,.078,116+j)
    fretting(a,at(p,q,.213,0,.365),clock(q,1.571),.092,.009,11,5721+j)
  }
  rust(a,[x-.043,.523,.348],nose,.114,.021,1317)
  tube(charcoal,[[-.208,.313,-.166],[-.232,.194,.036],[-.04,.145,.159],[.108,.189,.234],[.079,.386,.167]],.017,.058)
  tube(cast,[[-.219,.312,-.193],[-.241,.183,.029],[-.056,.137,.196],[.127,.179,.258],[.119,.429,.152]],.012,.044)
  for(let i=0;i<7;i++){
    const q=clock(top,.5+i*.45)
    g.box(arm,at(o,q,.119,0,.911),[.153,.014,.019],.003,q)
  }
}
const beige=metal.enamel(0x956339),ironShell=metal.satin(0x473d36)
