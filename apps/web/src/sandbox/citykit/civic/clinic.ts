// Street rescue cabinets. All retain one mechanically matched grab bar.
// A gloved hand has an unobstructed path above and below the grip.
import { metal } from '../../port/metalwork'
import { type V,type Axes,add,tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard,nose,pair,yard } from '../mobility/coachwork.ts'
import {
  at,brass,burnish,cast,charcoal,clock,dark,die,gun,ivory,meter,nickel,
  oxide,rect,rivet,screw,shade,shell,side,steel,top,
} from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'
import { coil } from '../mobility/reel.ts'
import { sector } from '../mobility/sectors.ts'
import { cord } from './joinery.ts'

const service=metal.enamel(0x4c5b56),backing=metal.satin(0x404949),casing=metal.enamel(0x354846)
const fir=metal.grit(0x5f635c),linen=metal.grit(0xc0bdac),strap=metal.cord(0x4a524b)
const ceramic=metal.ceramic(0x939e9c),fibre=metal.cord(0x4c5b61),ocean=metal.enamel(0x395466)
const tan=metal.grit(0x7e624c),red=metal.enamel(0x873d2b),shut=metal.satin(0x665244)
const mineral=metal.ceramic(0xb69d80),sepia=metal.glass(0x40291f)
const alert=metal.optic(0xea9d63),steady=metal.optic(0xb3cbc0)
const metalGrey=metal.satin(0x67716f),frost=metal.ceramic(0x91a1a2)

function pull(a:Yard) {
  const {g,fine,ice,dust,tube}=a
  const c:V=[0,.877,.276]
  for(const s of pair){
    const x=.143*s
    const p:V=[x,.877,.208]
    die(a,steel,p,nose,rect(.068,.126),.108,.017,fine?3:1)
    g.band(gun,p,-.015,.017,.032,0,.004,a.n,nose)
    if(fine)for(const t of pair)screw(a,add(p,[0,.046*t,0]),nose,.013)
  }
  tube(dust?brass:burnish,[[-.143,.877,.187],[-.143,.877,.276],[.143,.877,.276],[.143,.877,.187]],.013,.026)
  g.band(ice?fibre:charcoal,c,-.107,.107,.0185,0,.002,fine?20:8)
  for(const j of pair)g.band(dust?red:ice?steel:oxide,c,j*.108-.006,j*.108+.006,.022,0,.001,a.n)
  if(!fine)return
  for(let i=0;i<16;i++) {
    const x=(i-7.5)*.012
    g.band(ice?charcoal:dark,c,x-.002,x+.002,.019,.017,.0005,14)
  }
  // A breakaway seal hangs outside the right grip, below the clevis.
  g.box(dust?linen:red,[.151,.844,.234],[.012,.063,.009],.003)
  die(a,dust?strap:oxide,[.171,.801,.245],clock(nose,-.22),rect(.049,.071),.015,.004,3)
  stamp(a,[.171,.798,.245],clock(nose,-.22),'05',.017,ivory)
}

function mark(a:Yard,p:V,b:Axes,w:number){
  const tint=a.ice?steady:a.dust?linen:ivory
  die(a,tint,p,b,rect(w,w*.31),.007,w*.024,a.fine?3:1)
  for(const t of pair)die(a,tint,at(p,b,0,t*.323*w),b,rect(w*.31,w*.335),.007,w*.021,a.fine?3:1)
}

function alpine(a:Yard) {
  const {g,n,fine,tube,w}=a,k=fine?4:1
  const core:V=[-.049,0,-.089],mast:V=[-.226,0,-.238]
  die(a,fir,[0,.135,-.075],top,[[-.39,-.198],[-.19,-.419],[.31,-.38],[.38,-.29],
    [.357,.299],[.22,.356],[-.339,.34]],.135,.031,k)
  die(a,cast,[0,.158,-.113],top,rect(.676,.527),.035,.044,k)
  // Offset spine, separate battery box under the release latch.
  g.loft(casing,[[.147,.231,.198,.041],[.437,.181,.135,.035,-.041,.039],
    [.697,.208,.169,.041,-.051,.043],[.821,.263,.182,.033]],core,top)
  die(a,gun,[-.034,.455,.092],nose,rect(.428,.461),.186,.038,k)
  die(a,metalGrey,[-.034,.455,.106],nose,rect(.403,.434),.024,.032,k)
  die(a,shade,[-.034,.491,.118],nose,rect(.311,.241),.027,.019,k)
  for(let j=0;j<8;j++)g.box(j===6?steel:cast,[-.033,.409+j*.024,.12],[.262,.013,.016],.004)
  for(const s of pair){
    const x=.31*s
    tube(gun,[[x,.121,-.247],[x,.683,-.247],[x,.92,-.164],[x,1.625,-.164],[x*.807,1.737,-.028]],.042,.079)
    g.band(steel,[x,0,-.247],.122,.228,.066,0,.009,n,top)
    g.beam(cast,[x*.79,.189,-.148],[x,.79,.011],.048,.052,.006)
  }
  die(a,gun,[-.017,1.184,.117],nose,rect(.715,.859),.407,.069,k)
  die(a,service,[-.083,1.179,.156],nose,rect(.501,.808),.052,.046,k)
  die(a,steel,[-.083,1.181,.163],nose,rect(.46,.758),.018,.031,k)
  die(a,casing,[-.083,1.185,.17],nose,rect(.439,.721),.017,.026,k)
  die(a,dark,[-.086,1.282,.184],nose,rect(.361,.389),.028,.032,k)
  die(a,meter,[-.086,1.282,.194],nose,rect(.335,.366),.022,.019,k)
  mark(a,[-.086,1.32,.198],nose,.158)
  for(const s of pair) {
    const y=1.197+.278*s
    g.box(gun,[-.312,y,.159],[.108,.139,.048],.007)
    g.band(nickel,[-.323,y,.19],-.084,.084,.024,0,.004,n,top)
    g.band(iron,[-.323,y,.19],-.026,.026,.029,.018,.002,n,top)
  }
  // Coiled intercom handset at the right, clear of the pull-bar path.
  const c:V=[.245,1.229,.179]
  die(a,backing,c,nose,rect(.176,.663),.118,.021,k)
  die(a,dark,[.245,1.237,.198],nose,rect(.144,.529),.036,.043,k)
  tube(charcoal,[[.245,1.057,.183],[.245,1.137,.302],[.245,1.359,.302],[.245,1.416,.183]],.031,.053)
  for(const t of pair) {
    const p:V=[.245,1.243+.176*t,0]
    g.turn(gun,p,[[.178,0],[.181,.054],[.211,.066],[.256,.062],[.276,.052],[.293,.02],[.293,0]],n,nose)
    g.band(steel,p,.222,.237,.067,0,.002,n,nose)
  }
  const d:V=[.314,.526,.203]
  coil(a,d,top,.035,.0053,26,0,.365,dark)
  tube(charcoal,[[.349,.526,.203],[.351,.443,.203],[.231,.427,.206],[.186,.382,.027]],.012,.069)
  tube(charcoal,[[.35,.891,.203],[.349,1.009,.193],[.247,1.094,.231]],.011,.04)
  die(a,cast,[0,1.661,-.041],top,rect(.788,.571),.092,.069,k)
  die(a,casing,[0,1.729,-.047],top,rect(.774,.562),.082,.064,k)
  g.band(gun,mast,1.677,2.537,.073,0,.006,n,top)
  for(const h of [1.829,2.228,2.464])g.band(steel,mast,h-.046,h+.048,.096,0,.009,n,top)
  const head:V=[-.226,2.397,-.238]
  g.band(iron,head,-.111,.109,.155,0,.006,n,top)
  g.band(steady,head,-.095,.082,.159,0,.007,n,top)
  for(let j=0;j<8;j++) {
    const v=clock(top,j*Math.PI/4)
    g.pipe(cast,at(head,v,.158,0,-.11),at(head,v,.158,0,.116),.008,6)
  }
  g.turn(casing,head,[[.096,0],[.096,.179],[.123,.181],[.151,.161],[.164,.049],[.164,0]],n,top)
  w.lamp([-.226,2.393,-.075],steady[0],.502,-.579)
  g.box(blued,[.018,2.064,-.231],[.474,.157,.094],.015)
  die(a,iron,[.102,2.062,-.167],nose,rect(.474,.263),.11,.021,k)
  die(a,service,[.102,2.062,-.157],nose,rect(.458,.247),.018,.014,k)
  g.beam(cast,[.242,1.674,-.24],[.092,2.061,-.256],.055,.042,.007)
  if(!fine)return
  stamp(a,[.106,2.066,-.157],nose,'AID',.113,ivory)
  stamp(a,[-.086,1.156,.194],nose,'RESCUE',.031,steady)
  stamp(a,[-.026,1.012,.17],nose,'PULL',.036,linen)
  for(const s of pair) {
    screw(a,[s*.258,.158,.087],top,.032)
    for(const t of pair) {
      screw(a,[-.034+s*.176,.455+t*.181,.106],nose,.021)
      screw(a,[.102+s*.197,2.062+t*.096,-.157],nose,.019)
      rivet(a,[-.086+s*.162,1.282+t*.17,.185],nose,.009)
    }
    rust(a,[s*.143,.135,.207],top,.093,.047,s+72)
  }
  bleed(a,[-.171,1.079,.17],nose,.132,.039,160)
  chip(a,[-.138,.824,.17],nose,.097,.024,800)
  fretting(a,[.004,1.729,.149],top,.409,.033,14,91)
}
const iron=metal.satin(0x343836),blued=metal.satin(0x465253)

export function medBeacon(job:Job){
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)whiteout(a)
  else if(a.dust)mine(a)
  else alpine(a)
  pull(a)
}
// A heated cabinet under a continuous rolled arch. The return and lamp
// share one conduit chase. Its hinge is inside the warm face of the seal.
function whiteout(a:Yard) {
  const {w,g,n,fine,tube}=a,k=fine?4:1,cap:V=[0,1.644,-.081]
  const foot:V=[0,0,-.082]
  shell(a,frost,foot,top,[
    [0,.375,.334,0,0,.752],[.045,.391,.342,0,0,.721],[.164,.356,.293,0,0,.78],
    [.295,.299,.246,0,.068,.79],[.681,.288,.185,0,.082,.664],
    [1.414,.303,.211,0,.07,.53],[1.657,.304,.185,0,.059,.59],[1.817,.262,.161,0,.049,.79],
  ],fine?36:12)
  for(const s of pair){
    const x=s*.371
    g.beam(ocean,[s*.256,.121,-.115],[x,.761,-.114],.093,.129,.021)
    g.beam(cast,[s*.289,.144,-.094],[x,.789,.021],.053,.04,.008)
    g.box(ocean,[x,1.198,-.091],[.086,.978,.508],.023)
    g.box(iron,[s*.373,1.44,.162],[.068,.47,.021],.005)
    g.box(steady,[s*.368,1.434,.176],[.029,.388,.015],.004)
    g.pipe(steel,[x,.72,-.282],[x,1.688,-.282],.049,n)
    for(const y of [.843,1.254,1.622])g.band(backing,[x,y,-.282],-.027,.027,.064,.036,.004,n,top)
    // Trace heat pipe at the recessed leading edge, doubled back at the sump.
    tube(fibre,[[s*.082,.114,.121],[s*.214,.286,.066],
      [s*.364,.706,.137],[s*.366,1.105,.136]],.021,.089)
    g.band(nickel,[x,0,.144],.676,.828,.044,0,.008,n,top)
    if(fine){
      for(const y of [1.235,1.648])screw(a,[s*.37,y,.173],nose,.017)
      die(a,cast,[s*.417,1.269,-.083],side(s),rect(.373,.583),.018,.037,k)
      die(a,gun,[s*.421,1.269,-.083],side(s),rect(.32,.437),.011,.026,k)
      for(let j=0;j<10;j++){
        const y=1.104+.036*j
        g.box(j===4?blued:backing,[s*.426,y,-.083],[.021,.017,.273],.003)
      }
      for(const t of pair)screw(a,[s*.417,1.521,-.081+t*.097],side(s),.022)
    }
  }
  // Recess the anchor bolts on stepped boots outside the skirt.
  for(const s of pair){
    die(a,cast,[s*.267,.115,-.301],top,rect(.226,.237),.108,.029,k)
    g.band(charcoal,[s*.317,0,-.372],0,.021,.044,0,.003,n,top)
    die(a,iron,[s*.262,.148,-.306],top,rect(.178,.189),.049,.023,k)
    g.beam(steel,[s*.249,.115,-.36],[s*.354,.784,-.286],.085,.06,.008)
  }
  // Roll the shell all the way around to the underside of each eave.
  sector(a,ocean,cap,nose,[[-.267,.342],[.267,.342],[.279,.387],[.263,.419],[-.249,.423],[-.28,.391]],-.061,Math.PI+.061,44)
  sector(a,steel,cap,nose,[[.241,.4],[.294,.398],[.305,.414],[.284,.429],[.243,.428]],-.094,Math.PI+.094,44)
  sector(a,frost,cap,nose,[[-.263,.291],[.18,.292],[.181,.361],[-.25,.36]],-.052,Math.PI+.052,39)
  g.band(gun,cap,-.2,.169,.304,0,.021,n*2,nose)
  g.band(ceramic,cap,.153,.19,.273,0,.013,n*2,nose)
  const face:V=[0,1.179,.159]
  die(a,dark,face,nose,rect(.654,1.032),.276,.099,k)
  die(a,ceramic,[0,1.179,.178],nose,rect(.624,.998),.049,.094,k)
  die(a,gun,[0,1.387,.191],nose,rect(.448,.448),.033,.082,k)
  die(a,meter,[0,1.394,.199],nose,rect(.413,.404),.022,.076,k)
  mark(a,[0,1.421,.203],nose,.203)
  // Acoustic diaphragm mounted separately, so it can flex while the
  // insulated outer door is still latched.
  const mic:V=[0,1.763,.107]
  g.band(cast,mic,-.024,.036,.101,0,.011,n*2,nose)
  g.band(dark,mic,.025,.043,.082,0,.005,n*2,nose)
  for(let i=-3;i<=3;i++){
    const l=.147*Math.sqrt(1-i*i*.077)
    g.box(ocean,[0,1.763+.019*i,.153],[l,.009,.024],.003)
  }
  // A flat-topped riser protects the exposed rear of the beacon
  // against falling ice and carries the rescue-net antenna.
  g.loft(gun,[[1.295,.099,.091,.018],[1.975,.098,.091,.014],
    [2.124,.066,.075,.012,.026],[2.43,.066,.074,.011,.026]],[.162,0,-.286],top)
  die(a,steel,[.187,2.422,-.283],top,rect(.143,.168),.048,.019,k)
  g.band(cast,[.183,0,-.281],2.401,2.457,.049,0,.004,n,top)
  g.pipe(charcoal,[.183,2.438,-.281],[.183,2.637,-.281],.031,n,.018)
  tube(charcoal,[[.159,2.331,-.264],[.084,2.32,-.269],[.035,2.146,-.251],[-.121,2.197,-.23]],.016,.055)
  die(a,cast,[.186,2.262,-.198],nose,rect(.117,.256),.037,.012,k)
  if(fine){
    for(let j=0;j<3;j++){
      die(a,dark,[.183,2.179+.058*j,-.189],nose,rect(.079,.033),.014,.006,2)
      rivet(a,[.163,2.179+.058*j,-.188],nose,.011,j===2?steady:metalGrey)
    }
    stamp(a,[.184,2.344,-.198],nose,'RX',.027,linen)
    fretting(a,[.19,2.146,-.198],nose,.092,.009,7,327)
  }
  const fin:V=[-.152,0,-.248]
  g.beam(iron,[-.021,1.852,-.226],[-.183,2.415,-.229],.149,.151,.024)
  g.loft(ocean,[[1.907,.138,.118,.026,-.014],[2.496,.083,.086,.018,.025],
    [2.584,.074,.088,.016,.061]],fin,top)
  die(a,gun,[-.153,2.308,-.113],nose,[[.101,-.243],[.059,.252],[-.079,.207],[-.119,-.214]],.13,.036,k)
  die(a,steady,[-.159,2.309,-.096],nose,[[.079,-.217],[.043,.202],[-.058,.177],[-.093,-.192]],.036,.031,k)
  g.beam(cast,[-.148,2.025,-.182],[.132,1.949,-.243],.062,.06,.008)
  w.lamp([-.163,2.33,-.086],steady[0],.531,-.579)
  g.band(gun,foot,.18,.329,.218,0,.013,n,top)
  die(a,ocean,[0,.327,.173],nose,rect(.323,.25),.149,.041,k)
  die(a,iron,[0,.33,.179],nose,rect(.269,.185),.033,.033,k)
  g.band(gun,[0,.334,.192],-.022,.027,.073,0,.003,n,nose)
  g.band(nickel,[0,.334,.192],.018,.044,.055,.039,.002,n,nose)
  if(!fine)return
  for(let i=0;i<12;i++) {
    const t=.107+i*.266,b=clock(nose,t)
    screw(a,at(cap,b,.389,0,.281),nose,.026)
    g.pipe(steel,at(cap,b,.356,0,.247),at(cap,b,.423,0,.277),.008,8)
  }
  for(let j=0;j<5;j++){
    const y=2.121+.087*j
    g.box(blued,[-.16,y,-.094],[.185,.012,.022],.003)
  }
  for(const s of pair){
    const x=s*.286
    for(const y of [.806,1.302]) {
      die(a,ocean,[x,y,.184],nose,rect(.073,.176),.037,.014,3)
      g.band(burnish,[x,y,.191],-.042,.044,.023,0,.006,12,top)
      for(const t of pair)rivet(a,[x,y+t*.065,.184],nose,.012)
    }
    fretting(a,[s*.183,1.016,.178],nose,.086,.019,6,121+s)
    bleed(a,[s*.194,1.175,.178],nose,.139,.036,111+s)
    screw(a,[s*.27,.148,-.32],top,.049)
  }
  stamp(a,[0,1.253,.199],nose,'MED 81',.032,linen)
  stamp(a,[0,1.051,.178],nose,'LIFT',.047,steel)
  stamp(a,[0,.743,.178],nose,'THERMAL',.022,gun)
  chip(a,[-.134,1.092,.178],nose,.044,.02,75)
  cord(g,fibre,[-.123,.372,.106],[-.212,.334,.265],[-.162,.224,.237],[0,.302,.216],.007,18)
}
// Ration district. A dry chemical flush cabinet hangs between a filter
// bottle and an I-section salvage mast. The horn has an open flare and
// sealed diaphragm deep inside it. The roof lets the sand blow through.
function mine(a:Yard) {
  const {w,g,n,fine,tube}=a,k=fine?4:1
  const p:V=[-.261,0,-.19],can:V=[.265,0,-.264]
  die(a,tan,[0,.096,-.071],top,[[-.41,-.317],[-.269,-.444],[.31,-.401],[.395,-.26],
    [.399,.338],[-.368,.371]],.096,.024,k)
  die(a,steel,[0,.142,-.1],top,rect(.719,.573),.058,.033,k)
  g.box(iron,[-.245,1.263,-.18],[.077,2.298,.24],.011)
  for(const t of pair) {
    const z=-.18+.11*t
    g.box(shut,[-.245,1.259,z],[.253,2.288,.035],.007)
    die(a,steel,[.084,.168,z],top,rect(.115,.099),.046,.01,k)
    g.beam(iron,[.088,.153,z],[.054,.728,z],.053,.065,.009)
    g.beam(steel,[.047,.681,z],[-.179,.273,z],.033,.028,.004)
    if(fine){
      for(let i=0;i<4;i++)rivet(a,[-.345,.206+i*.144,z+.0175],nose,.011)
      fretting(a,[-.343,.424,z+.0175],clock(nose,Math.PI/2),.37,.014,11,19+t)
    }
  }
  // Captive portable pressure bottle. Web straps bridge the stand-offs.
  g.turn(mineral,can,[[.168,0],[.168,.121],[.196,.146],[.297,.148],[1.594,.145],
    [1.658,.138],[1.697,.117],[1.74,.053],[1.769,.042],[1.771,0]],n*2,top)
  g.band(iron,can,.132,.257,.167,.104,.009,n*2,top)
  for(const h of [.347,.574,1.441,1.581]){
    g.band(h===.574?strap:iron,can,h-.032,h+.033,.154,.136,.003,n*2,top)
    g.beam(steel,[-.211,h,-.281],[.245,h,-.374],.048,.068,.007)
    if(fine){
      die(a,steel,[.253,h,-.103],nose,rect(.069,.053),.028,.011,3)
      screw(a,[.26,h,-.103],nose,.019)
    }
  }
  g.band(cast,can,1.723,1.792,.069,.031,.004,n,top)
  g.band(brass,can,1.754,1.834,.048,0,.002,n,top)
  tube(dark,[[.265,1.81,-.264],[.265,1.961,-.241],[.044,1.979,-.098],
    [.012,1.605,-.104],[.008,1.406,.043]],.029,.066)
  g.pipe(nickel,[.229,1.797,-.259],[.37,1.797,-.259],.016,n)
  g.band(red,[.358,1.797,-.259],-.013,.018,.066,.043,.005,n)
  for(const s of pair)
    g.pipe(iron,[.358,1.797,-.259],[.358,1.797+s*.061,-.259],.009,7)
  // Cast door with a split hinge and sealing roundout on the latch side.
  // The dry-side service gap is clear of the folded return on the door.
  // Bottle front z=-.116, retaining band z=-.110, latch backing z=-.090.
  die(a,shut,[-.076,1.008,.124],nose,[[-.307,-.378],[-.236,-.461],[.228,-.466],
    [.336,-.363],[.334,.366],[.187,.48],[-.307,.413]],.214,.019,k)
  die(a,iron,[-.079,1.017,.141],nose,rect(.588,.838),.049,.039,k)
  die(a,red,[-.078,1.014,.161],nose,rect(.556,.802),.056,.032,k)
  for(const y of [.712,1.263]){
    die(a,gun,[-.34,y,.174],nose,rect(.142,.114),.036,.012,k)
    g.band(steel,[-.372,y,.184],-.081,.081,.026,0,.003,n,top)
    if(fine)for(const t of pair)screw(a,[-.287,y+.032*t,.174],nose,.016)
  }
  const lens:V=[-.099,1.202,.167]
  g.band(brass,lens,-.019,.022,.153,0,.009,n*2,nose)
  g.band(sepia,lens,.014,.029,.14,0,.006,n*2,nose)
  mark(a,[-.099,1.202,.201],nose,.167)
  g.box(iron,[-.035,1.514,.118],[.76,.063,.33],.011)
  for(let j=0;j<3;j++)g.beam(j===2?steel:tan,[-.405,1.545,.017+j*.103],[.342,1.545,.017+j*.103],.023,.086,.004)
  // Single bell mounted aft of the service code with a protective rod.
  const bell:V=[-.226,2.181,0]
  g.turn(iron,bell,[[-.351,0],[-.351,.075],[-.304,.132],[-.165,.134],[-.087,.079],
    [.144,.049],[.159,.065],[.236,.104],[.328,.198],[.351,.206],[.365,.197],
    [.35,.18],[.252,.093],[.165,.05],[.148,.04]],n*2,nose)
  g.band(tan,bell,.337,.369,.207,.196,.004,n*2,nose)
  g.band(gun,bell,.115,.191,.048,0,.004,n,nose)
  g.band(steel,bell,.174,.264,.024,0,.004,n,nose)
  g.band(brass,bell,.243,.282,.033,0,.004,n,nose)
  // Labyrinth flash beacon in a wire crown.
  g.band(cast,p,2.293,2.473,.08,0,.01,n,top)
  g.band(gun,p,2.382,2.428,.169,0,.006,n*2,top)
  g.band(alert,p,2.415,2.579,.136,0,.013,n*2,top)
  g.turn(shut,p,[[2.566,0],[2.566,.16],[2.59,.166],[2.613,.131],[2.622,.042],[2.622,0]],n*2,top)
  for(let i=0;i<10;i++){
    const b=clock(top,i*tau/10)
    g.pipe(iron,at(p,b,.153,0,2.399),at(p,b,.15,0,2.59),.007,6)
  }
  w.lamp([-.26,2.488,-.041],alert[0],.571,-.579)
  g.beam(shut,[-.255,2.311,-.278],[.209,2.288,-.28],.054,.091,.006)
  die(a,iron,[.179,2.233,-.153],nose,rect(.348,.232),.173,.018,k)
  die(a,tan,[.179,2.233,-.144],nose,rect(.315,.193),.024,.014,k)
  if(!fine)return
  stamp(a,[.179,2.231,-.144],nose,'SOS',.093,linen)
  stamp(a,[.12,1.198,.161],clock(nose,Math.PI/2),'EYE WASH',.031,mineral)
  stamp(a,[-.085,.701,.161],nose,'EMERGENCY  39',.028,linen)
  for(const s of pair){
    rivet(a,[.18+.137*s,2.305,-.144],nose,.009)
    screw(a,[.275*s,.142,.119],top,.036)
    rust(a,[.289*s,.096,.229],top,.142,.084,832+s)
  }
  for(let i=0;i<8;i++)screw(a,at(lens,clock(nose,i*tau/8),.146,0,.021),nose,.011)
  cord(g,dark,[-.26,1.518,-.238],[-.487,1.664,-.301],[-.406,1.927,-.292],[-.278,2.16,-.309],.012,16)
  fretting(a,[-.303,1.011,.161],clock(nose,1.608),.247,.031,11,646)
  bleed(a,[-.195,1.087,.161],nose,.148,.041,91)
  bleed(a,[-.086,1.055,.161],nose,.123,.037,93)
  chip(a,[.107,.757,.161],nose,.112,.042,817)
  chip(a,[-.187,1.338,.161],nose,.101,.018,627)
  chip(a,[-.146,.958,.161],nose,.072,.036,295)
  fretting(a,[-.064,.659,.161],nose,.343,.021,14,101)
  // Numbers on the exposed cheek survive when the hinged panel is open.
  die(a,cast,[-.39,1.04,.017],side(-1),rect(.179,.462),.026,.019,k)
  stamp(a,[-.39,1.04,.017],clock(side(-1),Math.PI/2),'WASH 09',.053,mineral)
}
