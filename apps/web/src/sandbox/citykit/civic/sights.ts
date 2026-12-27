// Public observation instruments. All views look down local -Z. Distinct
// optical paths share a 66 mm eye spacing and a 1.468 m axis at the visitor.
import { metal } from '../../port/metalwork'
import { type Axes,type V,add,tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard,nose,pair,yard } from '../mobility/coachwork.ts'
import {
  at,back,brass,cast,charcoal,clock,dark,die,gun,ivory,meter,nickel,
  oxide,rect,rivet,screw,shade,shell,side,steel,top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'
import { cord } from './joinery.ts'

const pitch=metal.carbon(0x242526),cuff=metal.elastic(0x22231f),blued=metal.turned(0x5e6969)
const green=metal.enamel(0x354747),iron=metal.satin(0x464b4b),basalt=metal.grit(0x52524c)
const glacier=metal.ceramic(0x8b9999),salt=metal.satin(0x4b5e67),tracer=metal.cord(0x3e494b)
const sand=metal.grit(0x77644d),auburn=metal.enamel(0x6f4536),ochre=metal.satin(0x826747)
const lens=metal.glass(0x0c191f),nitride=metal.glass(0x202e32),thermal=metal.glass(0x33454a)
const glint=metal.glass(0x46585d),smoke=metal.glass(0x463226)
const frost=metal.ceramic(0xb0b1a3),signal=metal.optic(0xe4b573)
export const ocular=1.468

export function viewer(job:Job){
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)iceScope(a)
  else if(a.dust)kiln(a)
  else ridge(a)
  cups(a)
}

// Recessed optical coatings behind laser-cut hoods. The polished dome is
// built from annular sections with a distinct turned retainer and gasket.
function glass(a:Yard,p:V,b:Axes,r:number) {
  const {g,fine,dust,ice}=a,n=fine?32:12
  g.turn(dust?smoke:ice?thermal:nitride,p,[
    [-.56*r,0],[-.56*r,1.03*r],[-.12*r,r],[-.058*r,.718*r],
    [-.013*r,.342*r],[0,0],
  ],n,b)
  g.turn(dark,p,[[-.479*r,.972*r],[-.03*r,.952*r],[.029*r,.857*r],
    [.081*r,.866*r],[.142*r,1.13*r],[-.437*r,1.16*r]],n,b)
  g.band(blued,p,-.227*r,.137*r,r*1.186,r*1.072,.039*r,n,b)
  g.band(pitch,p,.067*r,.19*r,1.125*r,1.014*r,.036*r,n,b)
  if(!fine)return
  sector(a,glint,p,b,[[-.096*r,.752*r],[-.051*r,.718*r],[-.021*r,.591*r],[-.062*r,.551*r]],.297,1.68,16)
  sector(a,lens,p,b,[[-.094*r,.786*r],[-.05*r,.697*r],[-.031*r,.641*r],[-.079*r,.601*r]],3.24,4.81,13)
}

// A turned binocular bridge and twin bellows. The rolled lips are open.
// Each rubber ring has a clear 32 mm aperture for a 30 mm lens barrel.
function cups(a:Yard) {
  const {g,n,fine,dust,ice}=a
  for(const s of pair){
    const p:V=[s*.033,ocular,0]
    g.band(gun,p,.246,.352,.031,0,.004,n,nose)
    g.band(nickel,p,.326,.36,.029,.017,.001,n,nose)
    glass(a,add(p,[0,0,.372]),nose,.015)
    g.band(dark,p,.347,.374,.028,.016,.002,n,nose)
    // Expanding rubber eye relief, with a crimped outer lip.
    g.turn(ice?charcoal:cuff,p,[
      [.352,.022],[.356,.029],[.376,.028],[.391,.025],[.407,.031],
      [.418,.031],[.422,.029],[.42,.025],[.396,.018],[.368,.016],[.352,.022],
    ],fine?28:10,nose)
    if(fine){
      for(let j=0;j<3;j++)
        g.band(ice?tracer:j===0?steel:dark,p,.301+j*.007,.305+j*.007,.032,.027,.001,16,nose)
      for(let i=0;i<16;i++){
        const d=clock(nose,i*tau/16)
        g.box(dust?ochre:blued,at(p,d,.029,0,.341),[.018,.003,.003],.0006,d)
      }
    }
  }
}

function fork(a:Yard,x:number,y:number,z:number,r:number){
  const {g,n,fine,dust,ice}=a
  for(const s of pair) {
    const b=side(s),p:V=[s*x,y,z]
    g.band(steel,p,-.076,.022,r,0,.008,n*2,b)
    g.band(dust?auburn:ice?salt:green,p,.007,.034,.872*r,.477*r,.004,n*2,b)
    g.band(pitch,p,.008,.043,.493*r,0,.007,n,b)
    g.band(nickel,p,.03,.051,.321*r,0,.004,fine?12:7,b)
    if(!fine)continue
    screw(a,at(p,b,0,0,.051),b,.037)
    for(let j=0;j<6;j++)screw(a,at(p,clock(b,j*tau/6),.692*r,0,.034),b,.016)
    for(let j=-5;j<=5;j++){
      const q=clock(b,j*.179)
      g.box(j===0?oxide:frost,at(p,q,0,r*.921,.022),[.002,.004,j%2?r*.066:r*.107],0,q)
    }
  }
}

function ridge(a:Yard) {
  const {g,fine,n,tube}=a,k=fine?4:1
  // Three levelling screws pass through a cast spider into the plinth.
  const foot:V=[0,0,-.039]
  g.band(basalt,foot,0,.077,.346,0,.016,n*2,top)
  g.band(iron,foot,.064,.108,.311,0,.007,n*2,top)
  g.band(gun,foot,.102,.158,.178,0,.008,n,top)
  for(let i=0;i<3;i++){
    const q=clock(top,(i+.75)*tau/3),p=at(foot,q,.249,0,0)
    g.band(pitch,p,.093,.157,.056,0,.005,n,top)
    g.band(nickel,p,.154,.184,.041,0,.004,n,top)
    g.pipe(iron,at(foot,q,.249,0,.16),at(foot,q,.091,0,1.017),.036,n,.03)
    for(const h of [.281,.809]){
      const c=at(foot,q,.249-(h-.16)*.184,0,h)
      g.band(blued,c,-.023,.024,.043,0,.004,n,top)
    }
    if(fine) {
      for(let j=0;j<12;j++){
        const t=clock(top,j*tau/12)
        g.pipe(steel,at(p,t,.054,0,.122),at(p,t,.054,0,.147),.003,6)
      }
      g.beam(cast,at(foot,q,.22,0,.246),at(foot,q,.081,0,.593),.042,.031,.005)
    }
  }
  g.turn(green,foot,[[.133,0],[.133,.106],[.207,.103],[.31,.066],[.725,.06],[.879,.079],
    [.915,.123],[.934,.131],[.962,.131],[.969,0]],n*2,top)
  g.band(steel,foot,.182,.235,.124,0,.009,n,top)
  g.band(iron,foot,.944,1.071,.183,0,.009,n*2,top)
  g.band(nickel,foot,.992,1.008,.189,.173,.002,n*2,top)
  g.band(green,foot,1.054,1.117,.204,0,.014,n*2,top)
  // Hollow elevation yoke with sloping forged saddles.
  for(const s of pair){
    die(a,iron,[.269*s,0,0],side(s),[[-.163,1.255],[-.075,1.099],[.107,1.093],
      [.185,1.359],[.114,1.522],[-.103,1.54],[-.166,1.493]],.063,.041,k)
    g.beam(green,[s*.066,1.084,-.042],[s*.237,1.157,-.029],.096,.176,.017)
    tube(steel,[[s*.22,1.18,-.019],[s*.281,1.172,.097],
      [s*.273,1.155,.249],[s*.212,1.183,.321],[s*.19,1.363,.157]],.017,.031)
    g.pipe(cuff,[s*.276,1.164,.127],[s*.273,1.155,.229],.023,n)
  }
  fork(a,.277,1.417,-.038,.103)
  die(a,gun,[0,1.45,.227],nose,rect(.46,.226),.391,.073,k)
  die(a,green,[0,1.461,.251],nose,rect(.418,.19),.054,.054,k)
  die(a,shade,[0,ocular,.295],nose,rect(.172,.108),.084,.038,k)
  die(a,cuff,[0,1.55,.349],nose,rect(.209,.043),.132,.021,k)
  for(const s of pair){
    const p:V=[s*.128,1.498,0]
    g.turn(green,p,[[-.359,0],[-.359,.091],[-.33,.116],[-.176,.103],[-.028,.086],
      [.092,.071],[.106,0]],n*2,nose)
    g.band(iron,p,-.438,-.328,.12,.093,.007,n*2,nose)
    g.band(steel,p,-.402,-.373,.123,.114,.003,n*2,nose)
    glass(a,add(p,[0,0,-.391]),back,.084)
    g.band(pitch,p,-.457,-.421,.119,.102,.004,n*2,nose)
    const dial:V=[.158*s,1.448,.256]
    g.band(steel,dial,-.023,.067,.042,0,.003,n,nose)
    g.band(cuff,dial,.024,.054,.049,.034,.003,n,nose)
    if(fine){
      for(let i=0;i<23;i++){
        const b=clock(nose,i*tau/23)
        g.box(iron,at(dial,b,.048,0,.04),[.021,.005,.005],.001,b)
      }
      screw(a,add(dial,[0,0,.067]),nose,.024)
      for(const t of pair)screw(a,[s*.121,1.467+t*.071,.251],nose,.016)
    }
  }
  die(a,iron,[0,.616,.121],nose,rect(.231,.347),.172,.032,k)
  die(a,green,[0,.616,.144],nose,rect(.203,.318),.033,.026,k)
  die(a,steel,[.002,.682,.158],nose,rect(.141,.061),.026,.014,k)
  die(a,dark,[.002,.682,.161],nose,rect(.106,.018),.017,.005,k)
  if(!fine)return
  stamp(a,[.002,.565,.144],nose,'10 MIN',.029,frost)
  for(const s of pair) {
    screw(a,[s*.066,.491,.144],nose,.022)
    screw(a,[s*.081,.727,.144],nose,.015)
  }
  for(let j=0;j<60;j++){
    const d=clock(top,tau*j/60)
    g.box(j%5?steel:ivory,at(foot,d,.186,0,1.028),[j%5?.024:.031,.009,.007],.001,d)
  }
  die(a,steel,[.273,1.234,-.023],side(1),rect(.204,.07),.014,.012,3)
  stamp(a,[.273,1.234,-.023],side(1),'OP 16',.029,shade)
  for(const s of pair){
    bleed(a,[.269*s,1.327,.01],side(s),.047,.031,762+s)
    chip(a,[.269*s,1.355,-.113],side(s),.047,.018,933+s)
    fretting(a,[.119*s,1.392,.251],nose,.06,.014,6,439+s)
  }
  // A fork of blackened steel rides the teeth of a small elevation rack.
  const rack:V=[.254,1.417,-.038]
  sector(a,cast,rack,side(1),[[.012,.11],[.024,.11],[.036,.147],[.019,.149]],3.53,5.62,24)
  for(let j=0;j<17;j++) {
    const b=clock(side(1),3.597+.119*j)
    g.box(j===3?brass:blued,at(rack,b,.143,0,.027),[.018,.023,.008],.001,b)
  }
  g.pipe(iron,[.269,1.321,.063],[.303,1.234,.142],.013,10)
  g.band(dark,[.297,1.235,.135],-.014,.039,.026,0,.006,14)
  g.band(brass,[.328,1.235,.135],-.003,.013,.02,0,.003,12)
  rust(a,[.144,.077,.253],top,.064,.024,9)
  chip(a,[-.033,.508,.144],nose,.083,.024,87)
  bleed(a,[.029,.648,.144],nose,.054,.041,67)
  cord(g,dark,[.045,.582,-.012],[.215,.687,-.123],[.113,.866,-.143],[0,.951,-.108],.009,16)
}
// The optical block and heater move together on the cantilever. Condensate
// leaves the casing through the low rail on the windward side.
function iceScope(a:Yard) {
  const {g,n,fine,tube}=a,k=fine?4:1
  die(a,basalt,[0,.104,-.022],top,[[-.304,-.261],[-.218,-.337],[.137,-.346],
    [.324,-.113],[.286,.275],[.047,.366],[-.315,.246]],.104,.061,k)
  die(a,gun,[-.067,.142,-.063],top,rect(.451,.553),.061,.049,k)
  // Sloping sandwich spine and return coolant reservoir.
  shell(a,salt,[-.071,0,-.083],top,[
    [.116,.197,.237,0,0,.634],[.201,.183,.216,-.01,0,.616],
    [.373,.141,.134,-.044,.046,.539],[.708,.106,.093,-.117,.092,.643],
    [1.054,.114,.136,-.143,.01,.691],[1.226,.122,.177,-.138,-.051,.692],
    [1.321,.114,.162,-.137,-.054,.584],
  ],fine?36:12)
  const bottle:V=[.132,0,-.042]
  g.band(iron,bottle,.151,.314,.117,0,.011,n*2,top)
  g.turn(nickel,bottle,[[.196,.071],[.241,.094],[.276,.103],[.642,.102],
    [.684,.089],[.712,.044],[.724,.036],[.724,0]],n*2,top)
  g.band(salt,bottle,.706,.756,.046,0,.004,n,top)
  for(const t of [.267,.547]){
    g.band(iron,bottle,t-.039,t+.026,.112,.088,.008,n,top)
    g.beam(gun,[-.181,t,-.186],[.142,t,-.13],.069,.047,.006)
  }
  tube(tracer,[[.132,.731,-.042],[.132,.842,-.059],[-.032,.902,-.129],[-.14,.882,-.143]],.022,.069)
  tube(charcoal,[[-.153,.159,.131],[-.051,.373,.164],[-.131,.696,.114],[-.053,1.144,.129],[-.106,1.271,.101]],.027,.084)
  // A worm box and heated bearing guard the cantilever against freeze-up.
  die(a,salt,[-.285,0,0],side(-1),[[-.209,1.269],[-.129,1.093],[.126,1.098],
    [.239,1.336],[.192,1.53],[.052,1.628],[-.136,1.559]],.142,.044,k)
  const bearing:V=[-.277,1.457,-.016]
  g.band(blued,bearing,-.041,.113,.116,0,.012,n*2)
  g.band(gun,bearing,-.064,-.018,.092,0,.008,n)
  g.band(iron,bearing,-.077,-.058,.053,0,.005,n)
  g.beam(pitch,[-.242,1.273,-.157],[-.093,1.432,-.045],.091,.151,.013)
  const p:V=[0,1.493,0]
  g.turn(iron,p,[[-.315,0],[-.315,.176],[-.298,.221],[-.18,.209],[-.14,.193],
    [.016,.171],[.191,.138],[.246,.104],[.246,0]],n*2,nose)
  g.turn(glacier,p,[[-.26,.192],[-.257,.215],[-.125,.22],[-.109,.212],
    [-.063,.197],[.083,.19],[.114,.164],[.141,.111]],fine?36:12,nose)
  glass(a,add(p,[0,0,-.358]),back,.151)
  g.band(iron,p,-.456,-.283,.211,.179,.009,n*2,nose)
  g.band(dark,p,-.437,-.371,.218,.206,.007,n*2,nose)
  g.band(salt,p,-.471,-.45,.212,.175,.004,n*2,nose)
  g.band(steel,p,.094,.135,.167,.119,.005,n*2,nose)
  g.band(cuff,p,.118,.198,.151,.128,.009,n*2,nose)
  die(a,salt,[0,1.47,.258],nose,rect(.327,.254),.088,.107,k)
  die(a,gun,[0,ocular,.289],nose,rect(.243,.196),.077,.062,k)
  die(a,cuff,[0,1.541,.374],nose,rect(.164,.044),.128,.019,k)
  die(a,blued,[0,1.358,.31],nose,rect(.208,.073),.069,.025,k)
  // Independent rubber loop for aiming with heavy gloves.
  tube(steel,[[.145,1.418,.09],[.27,1.442,.085],[.292,1.436,.237],
    [.301,1.173,.282],[.148,1.163,.265],[.079,1.361,.172]],.021,.074)
  g.pipe(charcoal,[.293,1.386,.246],[.299,1.208,.278],.029,n)
  const trim:V=[.148,1.463,.241]
  g.band(iron,trim,-.064,.033,.046,0,.005,n,nose)
  g.band(oxide,trim,.023,.043,.038,0,.004,n,nose)
  die(a,iron,[-.197,1.091,.179],nose,rect(.141,.226),.196,.037,k)
  die(a,meter,[-.196,1.094,.188],nose,rect(.11,.184),.031,.026,k)
  g.box(signal,[-.198,1.114,.191],[.061,.011,.012],.001)
  if(!fine)return
  for(let i=0;i<26;i++){
    const q=clock(nose,tau*i/26)
    g.box(i===4?steel:tracer,at(p,q,0,.153,.165),[.06,.018,.019],.002,q)
    g.box(i===9?iron:salt,at(p,q,0,.222,-.409),[.063,.022,.011],.003,q)
  }
  for(let j=0;j<8;j++) {
    const d=clock(side(-1),tau*j/8)
    screw(a,at(bearing,d,0,.072,.064),side(-1),.019)
  }
  for(const t of pair){
    screw(a,[t*.18-.067,.142,.142],top,.026)
    rivet(a,[t*.081,1.358,.31],nose,.009)
  }
  for(const s of pair) {
    const y=s<0?.267:.547
    die(a,iron,[.131,y,.072],nose,rect(.073,.059),.03,.008,3)
    screw(a,[.126,y,.072],nose,.026)
    g.box(steel,[.161,y,.065],[.01,.074,.029],.003)
    for(let j=0;j<6;j++){
      const q=clock(top,.23*j+3.89)
      g.box(s>0?blued:steel,at(bottle,q,.105,0,y+.017),[.011,.011,.019],.002,q)
    }
    rust(a,[.073*s,.104,.231],top,.076,.027,319+s)
  }
  die(a,salt,[.144,.414,.066],nose,rect(.112,.139),.031,.012,3)
  die(a,iron,[.144,.454,.069],nose,rect(.079,.029),.012,.004,2)
  for(let j=0;j<5;j++)g.box(j===0?oxide:nickel,[.122+j*.012,.453,.069],[.006,.018,.005],.001)
  stamp(a,[.147,.397,.066],nose,'N2',.042,ivory)
  fretting(a,[.141,.361,.066],nose,.071,.012,6,413)
  screw(a,add(trim,[0,0,.043]),nose,.028,shade)
  g.band(gun,[0,1.493,0],-.166,-.14,.222,.205,.002,n*2,nose)
  for(let i=0;i<13;i++){
    const b=clock(nose,tau*i/13)
    g.box(i===10?iron:blued,at(p,b,.22,0,-.149),[.049,.012,.023],.003,b)
  }
  stamp(a,[0,1.357,.31],nose,'HEATED',.026,frost)
  stamp(a,[-.194,1.052,.188],nose,'07',.034,signal)
  stamp(a,[-.285,1.231,.012],side(-1),'GL 19',.041,frost)
  bleed(a,[-.285,1.395,-.128],side(-1),.127,.043,931)
  chip(a,[-.285,1.201,.122],side(-1),.058,.021,701)
  fretting(a,[.004,1.339,.31],nose,.132,.012,8,42)
  cord(g,tracer,[.13,1.377,.133],[.182,.981,.184],[-.291,.877,.212],[-.224,1.172,.075],.012,24)
}
// Rebuilt survey periscope. The incoming image is picked up above the
// eyepiece axis by two hooded right-angle prisms. A geared jack raises
// the carriage along the pierced rack inside the oilcloth dust skirt.
function kiln(a:Yard){
  const {g,n,fine,tube}=a,k=fine?4:1
  die(a,sand,[0,.106,.044],top,[[-.33,-.306],[.346,-.307],[.312,.25],
    [.207,.431],[-.151,.434],[-.334,.295]],.106,.029,k)
  die(a,iron,[0,.139,.036],top,rect(.629,.536),.056,.031,k)
  // Slotted rack in a channel with opposed clamping shoes. Fasteners
  // and the oil-feed pipe are accessible without lifting the pier.
  g.loft(auburn,[[.117,.209,.214,.041],[.268,.174,.133,.022,0,.023],
    [.411,.126,.081,.012,0,.069],[1.006,.126,.077,.013,0,.068],
    [1.17,.164,.113,.018,0,.052]],[0,0,-.073],top)
  g.box(pitch,[0,.68,-.055],[.216,.679,.079],.015)
  g.box(ochre,[0,.693,-.015],[.101,.691,.029],.004)
  const qty=fine?28:13
  for(let i=0;i<qty;i++){
    const y=.384+i*.616/(qty-1)
    g.box(i===8?nickel:iron,[0,y,.001],[.106,(fine?.011:.024),.025],.001)
  }
  for(const s of pair){
    tube(steel,[[s*.226,.142,.17],[s*.226,.24,.213],[s*.123,.611,.162],
      [s*.146,.853,.106],[s*.149,1.039,.014]],.033,.072)
    g.band(iron,[s*.223,0,.173],.119,.224,.057,0,.008,n,top)
    g.beam(ochre,[s*.202,.123,-.129],[s*.147,.86,-.164],.061,.05,.006)
    g.beam(gun,[s*.108,.843,-.095],[s*.156,.753,.115],.042,.061,.011)
    g.box(iron,[s*.114,.896,.112],[.131,.183,.104],.013)
    if(fine) {
      screw(a,[s*.227,.139,-.155],top,.033)
      for(const t of pair)screw(a,[s*.138,.91+.039*t,.164],nose,.022)
      rust(a,[s*.214,.106,.287],top,.116,.039,714+s)
    }
  }
  const wheel:V=[0,.871,.232]
  g.band(gun,wheel,-.221,-.089,.143,0,.011,n,nose)
  g.band(steel,wheel,-.128,.014,.053,0,.004,n,nose)
  g.band(cuff,wheel,-.038,.011,.173,.139,.009,n*2,nose)
  for(let j=0;j<5;j++){
    const d=clock(nose,tau*j/5-.277)
    g.beam(ochre,at(wheel,d,.021,0,-.061),at(wheel,d,.154,0,-.011),.028,.033,.007)
    if(!j){
      const pin=at(wheel,d,.151,0,.003)
      g.band(nickel,pin,-.026,.092,.017,0,.002,n,nose)
      g.band(cuff,pin,.027,.116,.024,0,.005,n,nose)
    }
  }
  // Sealed, pleated elevator shoe underneath the dogleg head.
  const lift:V=[0,0,-.042]
  g.band(iron,lift,.994,1.124,.174,0,.01,n*2,top)
  for(let j=0;j<6;j++){
    const y=1.073+.027*j
    g.turn(j===5?steel:cuff,lift,[[y,.157],[y+.008,.184],
      [y+.016,.185],[y+.031,.154]],n*2,top)
  }
  g.band(steel,lift,1.216,1.277,.211,0,.009,n*2,top)
  g.beam(iron,[-.283,1.316,-.03],[.281,1.316,-.03],.153,.211,.031)
  fork(a,.279,1.37,-.043,.085)
  die(a,gun,[0,1.461,.163],nose,[[-.272,-.108],[-.188,-.186],[.232,-.114],
    [.287,.081],[.178,.19],[-.204,.193],[-.277,.082]],.461,.029,k)
  die(a,auburn,[0,1.479,.213],nose,rect(.434,.242),.081,.043,k)
  die(a,iron,[0,ocular,.253],nose,rect(.302,.199),.058,.023,k)
  die(a,pitch,[0,ocular,.286],nose,rect(.184,.111),.056,.038,k)
  g.box(cuff,[0,1.552,.294],[.237,.041,.167],.011)
// Tall-sided prism housings protect the cut ends of the glass.
  for(const s of pair){
    const x=.146*s
    const p:V=[x,1.548,-.341]
    die(a,auburn,p,back,rect(.23,.227),.193,.019,k)
    die(a,iron,[x,1.548,-.357],back,rect(.206,.204),.032,.019,k)
    glass(a,[x,1.548,-.371],back,.084)
    g.band(pitch,p,.004,.064,.106,.097,.003,n*2,back)
    sector(a,ochre,p,back,[[.029,.103],[.117,.112],[.121,.12],[.024,.118]],
      -.28,Math.PI+.28,24)
    const q:V=[.189*s,1.464,.223]
    g.band(gun,q,-.042,.032,.04,0,.005,n,nose)
    g.band(ochre,q,.022,.047,.033,0,.003,10,nose)
    if(fine){
      screw(a,at(q,nose,0,0,.047),nose,.024)
      die(a,iron,[s*.289,1.545,-.077],side(s),rect(.439,.061),.045,.012,3)
      for(const z of [.094,-.125,-.261])
        rivet(a,[s*.289,1.546,z],side(s),.011)
      stamp(a,[s*.289,1.546,-.022],side(s),s===1?'AZ 09':'DP 11',.022,frost)
      for(const t of pair)screw(a,[s*.124,1.469+.067*t,.253],nose,.016)
    }
  }
  die(a,ochre,[0,1.696,-.052],top,[[-.314,-.234],[-.161,-.311],[.235,-.291],
    [.331,-.154],[.332,.379],[.287,.39],[-.306,.384]],.055,.024,k)
  for(const s of pair){
    g.beam(pitch,[s*.224,1.59,.112],[s*.296,1.657,.083],.037,.04,.005)
    g.beam(iron,[s*.225,1.695,-.383],[s*.204,1.695,.173],.029,.04,.007)
  }
  if(!fine)return
  screw(a,at(wheel,nose,0,0,.014),nose,.057,brass)
  stamp(a,[0,1.395,.253],nose,'VECTOR',.024,frost)
  for(const s of pair){
    chip(a,[.12*s,1.603,.163],nose,.049,.035,17+s)
    screw(a,[s*.294,1.696,-.219],top,.023)
  }
  bleed(a,[.241,1.696,.148],top,.167,.052,823)
  fretting(a,[.021,1.696,.168],top,.367,.024,19,44)
  chip(a,[-.064,1.696,-.183],top,.156,.065,117)
  rust(a,[.232,1.696,-.319],top,.076,.044,311)
  cord(g,blackLead,[.091,1.011,-.125],[.231,1.044,-.311],[.146,1.21,-.354],
    [.155,1.39,-.237],.018,19)
}
const blackLead=metal.cord(0x302f2b)
