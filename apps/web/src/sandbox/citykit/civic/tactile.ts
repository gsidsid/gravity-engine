// Audible crossing controls. Each mechanism exposes the +Z datum of
// its raised direction mark at [0,1.123,.247]. The arrows point up the
// face, corresponding to onward travel along -Z past the call station.
import { metal } from '../../port/metalwork'
import { type V,type Axes,add,tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard,nose,pair,yard } from '../mobility/coachwork.ts'
import { at,back,brass,burnish,cast,charcoal,clock,dark,die,gun,meter,
  rect,rivet,screw,shell,side,steel,top } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { chip,bleed,fretting,rust } from '../mobility/yardwear.ts'
import { coil } from '../mobility/reel.ts'
import { cord } from './joinery.ts'

const iron=metal.satin(0x373e3f),white=metal.ceramic(0xbeb8a4),green=metal.enamel(0x4c5852)
const marble=metal.grit(0x66655c),salt=metal.grit(0x6a7372)
const reed=metal.enamel(0x445866),wire=metal.cord(0x414649),slate=metal.satin(0x566266)
const tan=metal.grit(0x7a6147),red=metal.enamel(0x743725),dust=metal.satin(0x715540)
const window=metal.glass(0x292724),led=metal.optic(0xddad6e),iceLight=metal.optic(0xabb9ae)
const foot:V=[0,0,-.039]
export const center:V=[0,1.123,0]

export function chime(job:Job){
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)iceCall(a)
  else if(a.dust)sandCall(a)
  else alpine(a)
  key(a)
}

function key(a:Yard){
  const {g,n,fine,ice,dust:dry}=a,k=fine?3:1
  const type=ice?slate:dry?ochre:green
  // Replaceable spring paddle, sealed bellows button or palm lever.
  if(ice){
    g.turn(charcoal,center,[[.169,0],[.169,.086],[.181,.096],[.191,.095],[.198,.081],
      [.205,.088],[.212,.087],[.217,.074],[.222,.08],[.231,.071],[.231,0]],n*2,nose)
    g.band(reed,center,.218,.242,.068,0,.007,n*2,nose)
    g.band(burnish,center,.229,.244,.058,.051,.001,n*2,nose)
  }else if(dry) {
    die(a,iron,[0,1.123,.234],nose,[[-.11,-.067],[-.085,-.103],[.079,-.106],
      [.113,-.061],[.094,.083],[-.096,.089]],.044,.021,k)
    die(a,ochre,[0,1.123,.242],nose,rect(.183,.132),.019,.021,k)
    for(const s of pair)for(let j=0;j<3;j++){
      const x=s*(.052+.011*j)
      g.box(iron,[x,1.12,.243],[.006,.084,.005],.002)
    }
  }else{
    die(a,gun,[0,1.123,.225],nose,rect(.171,.192),.052,.047,k)
    die(a,green,[0,1.123,.242],nose,rect(.149,.17),.026,.034,k)
    for(const t of pair)g.box(steel,[0,1.123+t*.062,.242],[.083,.006,.006],.002)
  }
  // The centre ridge of the pointer is also the interaction datum.
  die(a,dry?gun:white,[0,1.124,.247],nose,rect(.017,.069),.008,.004,k)
  for(const s of pair) {
    const p:V=[s*.0216,1.134,.2466]
    die(a,dry?gun:white,p,clock(nose,s*.75),rect(.014,.047),.008,.004,k)
  }
  if(fine){
    g.band(type,center,.146,.201,.045,0,.006,n,nose)
    fretting(a,[.016,1.094,.242],nose,.049,.013,6,241)
  }
}
const ochre=metal.satin(0x9c7545)

// English uncontracted PUSH. 2.5 mm centres in each cell, 6.2 mm per
// cell. Raised, truncated hemispheres on the exposed edge of the panel.
export function braille(a:Yard,p:V,b:Axes){
  if(!a.fine)return
  const cells=[[1,2,3,4],[1,3,6],[2,3,4],[1,2,5]]
  for(const [i,dots] of cells.entries())for(const j of dots){
    const x=(i-1.5)*.0062+(j<4?-.00125:.00125),y=(1-(j-1)%3)*.0025
    a.g.turn(burnish,at(p,b,x,y),[[-.00022,.00076],[.00011,.00075],
      [.00043,.00058],[.000636,.00031],[.00068,0]],8,b)
  }
}
// Wet district. A spring paddle and service lock are sandwiched between
// cast shoulders on an offset plumb post. The lead conduit has a separate
// stone penetration and water trap.
function alpine(a:Yard){
  const {g,n,fine,tube}=a,k=fine?4:1
  const p:V=[-.038,0,-.064]
  g.band(marble,foot,0,.078,.214,0,.013,n*2,top)
  g.band(steel,foot,.064,.097,.177,0,.011,n*2,top)
  g.turn(green,p,[[.089,0],[.089,.121],[.117,.124],[.174,.109],[.182,.08],
    [.302,.071],[.313,.061],[.856,.061],[.896,.079],[.993,.078],[.994,0]],n*2,top)
  for(const h of [.179,.227,.289,.651,.835]){
    const r=h<.18?.102:h<.3?.084:.071
    g.band(iron,p,h-.013,h+.016,r,r-.024,.004,n,top)
  }
  tube(wire,[[.099,.083,-.116],[.099,.225,-.119],[.067,.328,-.074],
    [.066,.764,-.074],[.132,.914,.019],[.127,1.008,.033]],.021,.066)
  for(const h of [.337,.686]){
    g.box(iron,[.025,h,-.076],[.124,.04,.073],.008)
    if(fine)screw(a,[.064,h,-.0395],nose,.021)
  }
  die(a,iron,[-.019,1.124,.109],nose,rect(.323,.526),.287,.058,k)
  die(a,green,[0,1.135,.153],nose,rect(.303,.478),.073,.048,k)
  die(a,dark,[0,1.124,.17],nose,rect(.23,.276),.047,.044,k)
  g.band(steel,center,.142,.188,.102,0,.006,n,nose)
  for(const s of pair){
    const b=side(s),x=s*.136
    die(a,iron,[s*.165,1.123,.13],b,[[-.083,-.12],[.076,-.164],[.098,.073],
      [.061,.151],[-.085,.136]],.048,.021,k)
    g.band(blued,[x,1.223,.171],-.039,.051,.025,0,.003,n,b)
    if(fine){
      screw(a,[s*.187,1.223,.171],b,.027)
      for(const t of pair)screw(a,[s*.124,1.123+t*.153,.153],nose,.017)
      chip(a,[x,1.128,.153],nose,.021,.045,217+s)
    }
  }
  // Replaceable acoustic grille over the horn throat, above the release.
  const speaker:V=[0,1.351,.156]
  die(a,steel,speaker,nose,rect(.265,.123),.153,.033,k)
  die(a,pitch,[0,1.351,.162],nose,rect(.231,.1),.023,.02,k)
  for(let j=-2;j<=2;j++){
    const span=.177-.009*Math.abs(j)
    g.box(j===1?blued:iron,[0,1.352+.017*j,.165],[span,.008,.022],.002)
  }
  die(a,green,[0,1.436,-.023],top,rect(.38,.467),.046,.064,k)
  die(a,iron,[-.068,1.448,-.042],top,rect(.18,.206),.031,.028,k)
  g.box(led,[-.019,1.39,.192],[.159,.015,.017],.002)
  g.box(steel,[0,1.388,.176],[.224,.02,.036],.003)
  die(a,cast,[0,.946,.195],nose,rect(.219,.067),.072,.011,k)
  braille(a,[.063,.948,.195],nose)
  wGlow(a,[-.01,1.391,.206],led[0])
  if(!fine)return
  // Replaceable pulse relay with a piano hinge and captive tamper wire.
  const b=side(-1)
  die(a,steel,[-.19,1.124,-.067],b,rect(.177,.369),.044,.017,3)
  die(a,green,[-.193,1.125,-.067],b,rect(.154,.349),.019,.014,3)
  for(const t of pair){
    g.band(cast,[-.196,1.113+t*.117,.009],-.043,.044,.011,0,.002,12,top)
    screw(a,[-.193,1.125+t*.139,-.116],b,.012)
  }
  stamp(a,[-.193,1.194,-.067],b,'LOOP',.023,white)
  die(a,pitch,[-.2,1.101,-.056],b,rect(.093,.103),.02,.017,3)
  for(let i=0;i<5;i++){
    g.box(i===2?steel:slate,[-.2,1.069+.016*i,-.056],[.013,.008,.074],.002)
  }
  cord(g,wire,[-.195,1.015,-.106],[-.231,.902,-.082],[-.199,.985,.035],
    [-.193,1.004,.006],.003,18)
  chip(a,[-.193,1.247,-.044],b,.063,.019,63)
  fretting(a,[-.193,.989,-.064],b,.102,.009,8,81)
  stamp(a,[-.038,.948,.195],nose,'PUSH',.027,white)
  stamp(a,[-.068,1.448,-.042],top,'W 12',.036,white)
  for(const s of pair) {
    screw(a,[s*.092,.946,.195],nose,.014)
    screw(a,[s*.111,.097,.028],top,.029)
    fretting(a,[s*.079,1.436,.164],top,.124,.019,8,713+s)
  }
  g.band(steel,[-.036,.759,.008],-.041,.009,.044,0,.005,n,nose)
  g.band(dark,[-.036,.759,.008],.004,.013,.028,0,.004,n,nose)
  g.box(brass,[-.036,.759,.021],[.031,.009,.007],.002)
  bleed(a,[-.101,1.309,.153],nose,.052,.024,666)
  rust(a,[.014,.078,.147],top,.062,.012,675)
}
const pitch=metal.carbon(0x252828),blued=metal.satin(0x68736e)
function wGlow(a:Yard,p:V,c:number){
  a.w.lamp(p,c,.17,-.579)
}
// A formed thermal jacket with a separate hot-water line, an annular
// loudspeaker and an abrasion-resistant skirt around the diaphragm.
function iceCall(a:Yard) {
  const {g,fine,n,tube}=a,k=fine?4:1
  die(a,salt,[0,.093,-.023],top,rect(.397,.431),.093,.071,k)
  die(a,gun,[0,.138,-.041],top,rect(.331,.328),.063,.07,k)
  shell(a,reed,foot,top,[
    [.117,.159,.143,.003,0,.483],[.192,.141,.132,.018,0,.611],
    [.456,.093,.083,.071,.041,.865],[.781,.096,.126,.083,.059,.741],
    [.994,.141,.174,.052,.032,.608],[1.213,.113,.168,.032,.011,.457],
  ],fine?32:12)
  const bottle:V=[-.116,.266,-.082]
  g.band(slate,bottle,-.14,.501,.055,0,.011,n,top)
  g.band(steel,bottle,-.111,-.063,.066,.04,.006,n,top)
  coil(a,bottle,top,.059,.008,17,-.047,.3,tracer)
  g.band(iron,bottle,.287,.351,.071,.04,.004,n,top)
  tube(wire,[[-.117,.744,-.071],[-.113,.823,-.097],[.029,.924,-.034]],.026,.051)
  for(const y of [.331,.686]){
    g.box(iron,[-.048,y,-.084],[.217,.043,.062],.009)
    if(fine)rivet(a,[-.029,y,-.053],nose,.012)
  }
  const p:V=[0,1.123,0]
  g.band(pitch,p,-.146,.173,.189,0,.016,n*2,nose)
  g.band(steel,p,-.014,.123,.196,.116,.011,n*2,nose)
  g.band(slate,p,.108,.177,.204,.141,.011,n*2,nose)
  g.band(salt,p,.15,.195,.159,.11,.009,n*2,nose)
  g.band(gun,p,.132,.202,.122,.103,.005,n*2,nose)
  g.band(iceLight,p,.183,.197,.151,.145,.001,n*2,nose)
  for(let j=0;j<12;j++){
    const d=clock(nose,j*tau/12)
    g.box(reed,at(p,d,0,.189,.067),[.137,.044,.04],.007,d)
    if(fine)screw(a,at(p,d,0,.181,.177),nose,.016)
  }
  // Off-axis acoustic cowl, angled down to keep the throat dry.
  die(a,slate,[-.017,1.326,.122],nose,rect(.274,.229),.33,.072,k)
  die(a,iron,[-.029,1.37,.138],nose,rect(.213,.094),.052,.021,k)
  die(a,meter,[-.029,1.37,.149],nose,rect(.19,.067),.023,.018,k)
  for(let j=0;j<8;j++)
    g.box(j===4?blued:steel,[-.101+j*.021,1.37,.153],[.009,.057,.018],.002)
  die(a,reed,[-.016,1.476,-.017],top,rect(.308,.415),.049,.06,k)
  const plate:V=[.034,.876,.144]
  die(a,iron,plate,nose,rect(.204,.085),.127,.021,k)
  die(a,slate,[.034,.876,.152],nose,rect(.172,.058),.017,.017,k)
  braille(a,[.079,.876,.152],nose)
  wGlow(a,[.027,1.261,.199],iceLight[0])
  if(!fine)return
  stamp(a,[.005,.876,.152],nose,'PUSH',.021,white)
  for(const s of pair) {
    screw(a,[.034+s*.086,.876,.144],nose,.017)
    screw(a,[s*.128,.093,.159],top,.03)
    rivet(a,[-.014+s*.102,1.476,.03],top,.013)
  }
  stamp(a,[-.016,1.476,.011],top,'R44',.041,white)
  fretting(a,[.013,1.476,.122],top,.136,.039,12,15)
  chip(a,[-.053,1.476,-.106],top,.041,.018,67)
  cord(g,wire,[.082,.861,.043],[.17,.652,.042],[.102,.517,.109],[.108,.337,-.025],.009,14)
}
const tracer=metal.cord(0x616965)
// Dry quarter. The user can hit the palm lever with a closed fist. A
// sprung cam behind the shield returns it to its seat. The service bell
// hangs on a separate stand-off in the open channel below the lever.
function sandCall(a:Yard) {
  const {g,n,fine,tube}=a,k=fine?4:1
  die(a,tan,[0,.113,-.013],top,[[-.197,-.188],[-.124,-.219],[.183,-.193],
    [.22,.162],[.123,.217],[-.205,.211]],.113,.029,k)
  die(a,iron,[0,.143,-.018],top,rect(.337,.344),.053,.026,k)
  const pole:V=[.12,0,-.109]
  g.band(dust,pole,.123,1.39,.059,0,.008,n,top)
  g.band(steel,pole,.129,.229,.083,0,.009,n,top)
  g.beam(iron,[-.141,.121,-.107],[-.137,.991,-.073],.067,.047,.007)
  g.beam(dust,[-.129,.266,-.097],[.133,.818,-.097],.044,.029,.006)
  for(const y of [.361,.792,.987]){
    g.band(pitch,pole,y-.04,y+.042,.069,.042,.006,n,top)
    g.beam(iron,[.129,y,-.085],[-.136,y,-.062],.062,.089,.009)
    if(fine)for(const s of pair)rivet(a,[s*.102,y,-.034-.009*s],nose,.013)
  }
  const bell:V=[-.062,.628,.052]
  g.band(steel,bell,-.169,.058,.036,0,.006,n,nose)
  g.turn(dust,bell,[[-.073,.124],[-.042,.133],[-.034,.136],[-.024,.136],
    [.016,.125],[.04,.102],[.055,.057],[.057,.026],[.048,.023]],n*2,nose)
  g.band(ochre,bell,.052,.069,.038,0,.004,n,nose)
  g.pipe(iron,[.114,.431,-.104],[.093,.612,.062],.011,9)
  g.band(pitch,[.095,.619,.052],-.026,.024,.026,0,.003,n,top)
  tube(wire,[[.031,.142,.097],[.027,.35,.101],[-.093,.452,.039],[-.124,.503,.003]],.016,.039)
  die(a,iron,[0,1.127,.071],nose,rect(.367,.426),.241,.042,k)
  die(a,dust,[0,1.147,.112],nose,rect(.33,.361),.066,.029,k)
  die(a,dark,[0,1.121,.119],nose,rect(.231,.223),.033,.023,k)
  g.band(iron,center,.109,.204,.048,0,.005,n,nose)
  g.band(red,[0,1.224,.171],-.158,.157,.033,0,.003,n)
  g.band(steel,[0,1.224,.171],-.197,.197,.018,0,.004,n)
  for(const s of pair){
    const b=side(s)
    die(a,dust,[s*.186,1.204,.111],b,rect(.208,.179),.051,.019,k)
    g.band(gun,[s*.184,1.224,.171],-.027,.012,.039,0,.005,n,b)
    g.beam(red,[s*.074,1.218,.176],[s*.074,1.174,.219],.031,.027,.005)
    if(fine)screw(a,[s*.197,1.224,.171],b,.023)
  }
  die(a,red,[0,1.367,-.016],top,rect(.44,.437),.067,.021,k)
  // Segmented sunshade slopes forward from the strike lamp.
  g.box(pitch,[0,1.391,-.038],[.303,.109,.156],.014)
  g.box(window,[0,1.396,.046],[.248,.077,.024],.007)
  g.box(led,[-.019,1.395,.061],[.178,.019,.011],.003)
  g.beam(tan,[0,1.479,-.146],[0,1.43,.208],.023,.403,.005)
  g.box(blued,[0,1.465,-.089],[.312,.047,.057],.006)
  die(a,cast,[0,.952,.134],nose,rect(.232,.074),.074,.014,k)
  braille(a,[.063,.951,.134],nose)
  wGlow(a,[-.019,1.396,.071],led[0])
  if(!fine)return
  screw(a,add(bell,[0,0,.069]),nose,.026)
  // Wrap the torsion spring around the wrist pin and carry its ends
  // onto separate stops. It is visible between the two lever cheeks.
  coil(a,[0,1.224,.171],side(1),.038,.0039,8,-.049,.049,ochre)
  g.pipe(ochre,[-.049,1.224,.133],[-.049,1.249,.097],.004,8)
  g.pipe(ochre,[.049,1.224,.133],[.071,1.184,.196],.004,8)
  die(a,iron,[-.186,1.045,-.051],side(-1),rect(.155,.143),.023,.017,3)
  g.band(steel,[-.19,1.052,-.052],-.015,.022,.039,0,.003,n)
  g.band(red,[-.209,1.052,-.052],-.015,.017,.031,0,.003,n)
  screw(a,[-.224,1.052,-.052],side(-1),.025)
  chip(a,[-.186,1.001,-.05],side(-1),.079,.016,512)
  for(const s of pair){
    g.pipe(steel,[s*.161,1.424,.186],[s*.159,1.341,.137],.007,8)
    g.pipe(dust,[s*.177,1.472,-.113],[s*.177,1.422,.184],.018,9)
  }
  stamp(a,[-.036,.951,.134],nose,'PUSH',.027,white)
  stamp(a,[0,1.227,-.17],back,'AC 47',.047,frost)
  for(const t of pair){
    screw(a,[t*.117,.143,.097],top,.031)
    screw(a,[t*.091,.949,.134],nose,.014)
    rust(a,[t*.073,.113,.162],top,.058,.014,918+t)
    chip(a,[t*.157,1.367,.109],top,.044,.041,557+t)
  }
  fretting(a,[.031,1.367,.15],top,.226,.018,13,719)
  bleed(a,[.11,1.327,-.17],back,.161,.032,315)
  cord(g,wire,[.079,.736,-.087],[.204,.714,-.16],[.192,.843,-.174],[.139,1.03,-.124],.01,12)
}
const frost=metal.ceramic(0x9f9983)
