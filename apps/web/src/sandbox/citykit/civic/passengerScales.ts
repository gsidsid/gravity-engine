// The measuring surface passes through [0,.2185,.086] under the case.
// A load path connects the platform to the mains housing at z=-.47.
// These are separate designs for the three kinds of luggage traffic.
import { metal } from '../../port/metalwork'
import { type V, add } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, cast, charcoal, clock, dark, die, gun, mix, nickel, rivet, screw, shade, shell, side, steel, top,
} from '../mobility/machining.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job } from './fabrication.ts'
import { bentRail, cord } from './joinery.ts'
import {
  ash, bearing, chalk, copper, cover, cylinder, fired, inclined, kelp, ochre, oldRed,
  pitch, plate, salt, slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const baggage=metal.enamel(0x475652), wash=metal.grit(0x6c776f)
const hide=metal.grit(0x51382b), light=metal.grit(0x77604c), paper=metal.grit(0xd0c3a6)
const transit=metal.satin(0x5c6f76), ink=metal.grit(0x2d2d26)
const deck=.2185

function tag(a:Yard,p:V,id:string,angle:number) {
  const {g,fine}=a,b=clock(nose,angle)
  cover(a,paper,p,b,.094,.172,.008,.012)
  stamp(a,at(p,b,0,.022),b,id,.025,ink)
  if(!fine)return
  g.band(copper,at(p,b,0,.059),-.003,.002,.011,.005,.001,10,b)
  for(let i=0;i<12;i++)g.box(ink,at(p,b,(i-5)*.006,-.044,.0004),[.0014,i%4?.002:.004,.039],0,b)
  g.box(oldRed,at(p,b,0,-.01,.0003),[.0012,.072,.006],0,b)
}

// Travelling instrument case. The runners and wheel bearings project
// beyond the boot, with a pull grip in the retracted position.
function sample(a:Yard) {
  const {g,fine,n,tube}=a
  const x=.053,z=.137
  for(const s of pair) {
    const u=x+.177*s
    for(const j of pair) {
      const w=z+.087*j,y=deck+.037
      g.band(dark,[u,y,w],-.029,.029,.037,0,.006,n)
      g.band(zinc,[u,y,w],-.035,.035,.021,0,.003,n)
      g.box(steel,[u,y+.041,w],[.069,.087,.082],.017)
    }
    g.pipe(nickel,[x+.084*s,.811,z-.152],[x+.084*s,1.14,z-.152],.012,n)
    g.pipe(steel,[x+.084*s,.784,z-.152],[x+.084*s,.977,z-.152],.019,n)
    g.box(baggage,[x+.084*s,.935,z-.152],[.067,.043,.056],.009)
  }
  tube(dark,[[x-.084,1.087,z-.152],[x-.084,1.143,z-.152],[x+.084,1.143,z-.152],[x+.084,1.089,z-.152]],.019,.034)
  const y=.627
  cover(a,charcoal,[x,y,z+.102],nose,.468,.679,.255,.076)
  cover(a,baggage,[x,y,z+.159],nose,.459,.657,.136,.071)
  cover(a,gun,[x,y,z+.171],nose,.37,.563,.04,.052)
  for(let j=0;j<6;j++) {
    const u=x+.059*(j-2.5)
    cover(a,j===4?mix(baggage,ash,.421):baggage,[u,y,z+.18],nose,.051,j===0||j===5?.449:.523,.027,.023)
  }
  for(const s of pair) {
    const u=x+.192*s
    g.box(charcoal,[u,.352,z],[.098,.111,.311],.024)
    g.box(steel,[u,.844,z+.041],[.139,.119,.074],.011)
    g.box(zinc,[x+s*.234,.841,z+.035],[.028,.067,.041],.007)
  }
  g.box(kelp,[x,.711,z+.182],[.453,.064,.019],.004)
  for(const s of pair)g.box(kelp,[x+.231*s,.711,z+.017],[.015,.061,.335],.003)
  cover(a,cast,[x-.098,.711,z+.204],nose,.085,.076,.019,.009)
  tube(pitch,[[x+.195,.524,z-.019],[x+.272,.524,z-.018],[x+.272,.677,z-.018],[x+.187,.677,z-.019]],.015,.032)
  tag(a,[x+.075,.699,z+.197],'P14',.047)
  if(!fine)return
  for(let i=0;i<7;i++)g.box(zinc,[x-.123+.008*i,.709,z+.2045],[.003,.039,.002])
  rust(a,[x-.0295,.432,z+.18],nose,.021,.053,739)
  fretting(a,[x-.027,.826,z+.18],clock(nose,1.555),.143,.012,8,602)
  plate(a,[x-.024,.967,z-.037],top,.169,'CASE 7',811)
}

function data(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,ash,[0,.072,-.016],top,1.024,1.224,.072,.098)
  cover(a,gun,[0,.112,.072],top,.969,1.011,.054,.087)
  cover(a,steel,[0,.197,.071],top,.943,.958,.061,.041)
  cover(a,shade,[0,deck,.086],top,.859,.846,.031,.043)
  for(const s of pair) {
    const x=s*.373
    for(const t of pair) {
      g.band(steel,[x,0,.068+t*.387],.097,.152,.072,0,.007,n,top)
      g.band(zinc,[x,0,.068+t*.387],.116,.129,.077,.063,.002,n,top)
      if(fine)screw(a,[x,deck,.068+t*.387],top,.026)
    }
    for(let k=0;k<12;k++)g.box(steel,[x,deck,-.244+.059*k],[.071,.006,.022],.002)
  }
  for(const s of pair)g.box(nickel,[s*.225,.198,.549],[.341,.032,.046],.006)
  // Single-sided post with a swivel, receipt slot and louvred back.
  const x=-.302
  cover(a,verdigris,[x,.124,-.476],top,.271,.253,.072,.043)
  g.pipe(steel,[x,.089,-.496],[x,1.331,-.481],.081,n)
  g.pipe(cast,[x+.117,.092,-.492],[x+.117,1.324,-.491],.021,n)
  for(const y of [.26,.677,1.069]) {
    g.band(mix(cast,verdigris,.411),[x,y,-.49],-.084,.084,.094,0,.012,n,top)
    g.box(gun,[x+.083,y,-.489],[.141,.087,.131],.021)
  }
  tube(steel,[[x,.879,-.483],[.064,.872,-.494],[.214,.931,-.488]],.028,.067)
  g.box(gun,[.271,.941,-.486],[.271,.287,.234],.037)
  cover(a,verdigris,[.271,.941,-.352],nose,.239,.246,.037)
  g.box(dark,[.271,.948,-.349],[.153,.031,.013],.003)
  plate(a,[.271,1.017,-.352],nose,.151,'TICKET',586)
  cylinder(a,[.334,.874,-.352],nose,.022)
  // Clamped data lead and the calibration seal under the swivel.
  if(fine) {
    for(const h of [.26,.677,1.069]) {
      g.band(cast,[x,h,-.49],-.028,.029,.104,.088,.003,n,top)
      g.box(zinc,[x,h,-.395],[.048,.043,.032],.006)
      screw(a,[x,h,-.379],nose,.017)
    }
    cover(a,cast,[-.373,.961,-.491],side(-1),.141,.274,.052)
    vents(a,[-.373,.967,-.491],side(-1),.118,.197,7)
    fretting(a,[.192,.777,.317],clock(nose,1.523),.044,.012,5,966)
  }
  const b=inclined(.156),p:V=[-.041,1.289,-.288]
  cover(a,gun,p,b,.824,.351,.278,.061)
  cover(a,verdigris,at(p,b,0,0,.013),b,.753,.299,.039,.034)
  cover(a,dark,at(p,b,-.057,0,.021),b,.536,.217,.033,.02)
  stamp(a,at(p,b,-.117,.009,.021),b,'12',.137,chalk)
  stamp(a,at(p,b,.102,.019,.021),b,'KG',.046,wash)
  for(let i=0;i<3;i++)g.box(i===1?ochre:zinc,at(p,b,.29,.069-i*.07,.025),[.027,.069,.051],.007,b)
  sample(a)
  if(!fine)return
  for(let i=0;i<13;i++)g.box(i<6?chalk:cast,at(p,b,-.261+i*.031,-.079,.0212),[.001,.019,.007],0,b)
  for(const s of pair)for(const j of pair)screw(a,at(p,b,s*.345,j*.124,.013),b,.015)
  chip(a,[-.312,deck,.347],top,.112,.035,402)
  fretting(a,[.072,deck,.463],top,.488,.027,19,246)
  vents(a,[.217,.966,-.603],back,.117,.139,4)
  cord(g,pitch,[.195,.916,-.517],[.152,.625,-.639],[-.351,.483,-.663],[-.305,.14,-.487],.013,15)
}

// Sealed cold-chain trunk. A tamper loop runs through the over-centre
// latches. A replacement strip of insulation covers one damaged corner.
function trunk(a:Yard) {
  const {g,tube,fine,n}=a
  const p:V=[-.043,deck,.101]
  const q=(x:number,y:number,z:number)=>add(p,[x,y,z])
  cover(a,gun,q(0,.064,0),top,.671,.442,.065,.041)
  cover(a,transit,q(0,.357,0),top,.647,.424,.314,.041)
  cover(a,dark,q(0,.367,0),top,.684,.456,.034,.038)
  cover(a,salt,q(0,.452,0),top,.697,.468,.097,.044)
  for(const s of pair) {
    const x=.2*s
    g.box(steel,q(x,.332,.219),[.087,.186,.049],.011)
    cover(a,gun,q(x,.307,.25),nose,.067,.106,.021)
    tube(nickel,[q(x-.028,.308,.256),q(x-.029,.387,.258),q(x+.029,.387,.258),q(x+.029,.297,.249)],.006,.014)
    g.box(zinc,q(x,.298,.262),[.063,.043,.014],.004)
    g.band(charcoal,q(x,.28,.277),-.032,.034,.012,0,.003,n)
    cover(a,cast,q(.332*s,.207,0),side(s),.243,.157,.033,.029)
    tube(pitch,[q(.314*s,.216,-.091),q(.387*s,.209,-.091),q(.387*s,.209,.089),q(.316*s,.216,.089)],.016,.037)
    g.box(s<0?slate:transit,q(.284*s,.184,.207),[.061,.278,.047],.009)
    if(fine)for(const t of pair)screw(a,q(.284*s,.184+.092*t,.2305),nose,.02)
  }
  for(let j=0;j<5;j++) {
    const x=(j-2)*.119
    cover(a,j===3?wash:transit,q(x,.465,0),top,.093,.371,.018,.027)
  }
  plate(a,q(-.033,.19,.212),nose,.207,'COLD',518)
  cord(g,pitch,q(-.211,.276,.28),q(-.082,.183,.317),q(.141,.229,.315),q(.209,.281,.281),.006)
  tag(a,q(.113,.163,.218),'B21',.011)
  if(fine) {
    rust(a,q(-.223,.171,.212),nose,.057,.041,183)
    fretting(a,q(.119,.465,0),clock(top,1.602),.303,.022,9,961)
  }
}

function gantry(a:Yard) {
  const {g,n,fine}=a
  die(a,gun,[0,.052,-.018],top,[[-.501,-.54],[-.303,-.676],[.362,-.676],[.494,-.501],[.494,.596],[-.5,.596]],
    .052,.048,3)
  for(const x of [-.408,.406]) {
    const s=Math.sign(x)
    cover(a,steel,[x,.119,.033],top,.163,1.112,.081,.041)
    die(a,slate,[x+s*.079,0,0],side(s),[[.023*s,.087],[.621*s,.066],[.562*s,1.43],[.286*s,1.43]],
      .162,.046,3)
    die(a,salt,[x+s*.091,0,0],side(s),[[.174*s,.313],[.53*s,.286],[.497*s,1.333],[.359*s,1.333]],
      .027,.036,3)
    g.pipe(steel,[x,.201,-.031],[x,1.03,-.251],.033,n)
    g.box(gun,[x,.415,-.093],[.191,.303,.153],.023)
    cover(a,cast,[x,.422,-.003],nose,.157,.237,.027,.026)
    vents(a,[x,.425,-.003],nose,.122,.166,5)
    if(fine) {
      cover(a,transit,[x+s*.102,.874,-.393],side(s),.14,.276,.017,.019)
      vents(a,[x+s*.102,.899,-.393],side(s),.119,.158,6)
      chip(a,[x+s*.091,.476,-.308],side(s),.053,.033,413+s)
      plate(a,[x+s*.091,.596,-.364],side(s),.144,'SCAN',353+s)
      for(const h of [.421,1.165])screw(a,[x+s*.091,h,-.398],side(s),.027)
      bleed(a,[x+s*.091,1.139,-.393],side(s),.167,.056,607+s)
    }
  }
  cover(a,cast,[0,.143,.087],top,.947,.961,.068,.076)
  for(let i=-4;i<=4;i++) {
    const x=.102*i
    g.box(i%2?wash:slate,[x,.174,.086],[.093,.089,.887],.011)
    if(fine)for(const s of pair)rivet(a,[x,deck,.086+s*.399],top,.011)
  }
  cover(a,slate,[0,.124,-.496],top,.807,.171,.073,.034)
  cover(a,transit,[0,1.489,-.367],top,.997,.489,.164,.041)
  cover(a,cast,[0,1.292,-.137],nose,.811,.287,.252,.046)
  cover(a,dark,[0,1.297,-.121],nose,.711,.181,.028,.021)
  stamp(a,[-.118,1.304,-.121],nose,'18 KG',.082,salt)
  stamp(a,[.201,1.296,-.121],nose,'OK',.049,chalk)
  for(const y of [1.179,1.413])g.box(zinc,[0,y,-.119],[.698,.024,.052],.006)
  // Scanner bar with replaceable gasket and amber exit telltales.
  cover(a,gun,[0,1.133,-.273],nose,.668,.078,.213,.018)
  for(let j=0;j<3;j++)g.box(j===1?ochre:steel,[-.202+j*.202,1.101,-.318],[.157,.042,.086],.009)
  trunk(a)
  if(fine) {
    for(let j=-3;j<=3;j++)g.box(steel,[j*.12,1.49,-.356],[.04,.022,.369],.005)
    for(const s of pair)for(const t of pair)screw(a,[s*.375,1.29+t*.079,-.137],nose,.021)
    fretting(a,[.102,deck,.457],clock(top,.073),.074,.043,9,487)
  }
}

function valise(a:Yard) {
  const {g,tube,fine}=a
  const p:V=[-.044,deck,.092]
  shell(a,hide,p,top,[[-.001,.239,.127,0,0,.38],[.075,.287,.166,0,0,.38],[.232,.293,.163,0,0,.45],
    [.366,.257,.142,0,.013,.34],[.409,.192,.089,0,.028,.45]],fine?36:16)
  shell(a,light,p,top,[[.269,.291,.169,0,.002,.41],[.303,.302,.187,0,.002,.41],
    [.394,.247,.133,.01,.01,.47],[.428,.194,.077,.019,.02,.45]],fine?36:16)
  for(const s of pair) {
    const x=.157*s-.031
    bentRail(g,kelp,pitch,x,.049,[[.402,-.065],[.527,-.094],[.577,-.069],[.635,-.012],[.651,.023],
      [.65,.131],[.619,.199],[.531,.277],[.497,.275],[.427,.263],[.331,.253],[.251,.227]],.016)
    g.box(pitch,[x,.415,.255],[.044,.327,.027],.006)
    cover(a,copper,[x,.429,.276],nose,.067,.078,.021,.009)
    g.box(kelp,[x,.413,.279],[.039,.113,.017],.004)
    g.box(nickel,[x,.431,.284],[.052,.008,.009])
    if(fine)for(let j=0;j<5;j++)rivet(a,[x,.392+j*.019,.2875],nose,.004)
  }
  tube(oiled,[[-.135,.621,.061],[-.125,.716,.058],[.051,.721,.058],[.077,.611,.061]],.018,.041)
  g.box(oiled,[-.061,.397,.258],[.211,.194,.074],.029)
  cover(a,light,[-.061,.458,.313],nose,.217,.098,.041,.014)
  cylinder(a,[-.063,.424,.313],nose,.024)
  tag(a,[-.232,.446,.273],'R1',-.112)
  if(fine) {
    g.pipe(kelp,[-.189,.533,.258],[-.244,.508,.277],.005,6)
    fretting(a,[-.048,.491,.313],nose,.147,.011,8,580)
  }
}
const oiled=metal.grit(0x674838)

// A springless lever weighbridge. Two sliding counterweights engage the
// coarse and fine intervals of the brass scale. The pointer is at zero.
function beamScale(a:Yard) {
  const {g,n,fine}=a
  cover(a,fired,[0,.067,-.071],top,.989,1.178,.067,.072)
  cover(a,gun,[0,.101,.021],top,.916,.976,.064,.061)
  for(const s of pair) {
    g.beam(cast,[s*.372,.094,-.423],[s*.193,.151,.507],.061,.051,.009)
    g.pipe(steel,[s*.324,.061,-.489],[s*.092,.75,-.484],.03,n)
  }
  g.band(copper,[0,0,-.483],.061,1.181,.093,0,.011,n,top)
  for(const h of [.178,.717,1.086])g.band(steel,[0,h,-.483],-.036,.041,.107,0,.008,n,top)
  cover(a,copper,[0,.186,.086],top,.911,.923,.047,.052)
  for(let k=-3;k<=3;k++) {
    const z=.086+.127*k
    g.box(k===2?light:ash,[0,.196,z],[.874,.045,.114],.009)
    if(fine)for(const s of pair)screw(a,[s*.397,deck,z],top,.022)
  }
  const x=-.213
  g.beam(copper,[0,.924,-.482],[x,1.183,-.485],.054,.081,.009)
  g.box(gun,[.026,1.159,-.474],[.747,.213,.147],.023)
  g.box(oldRed,[.023,1.174,-.389],[.792,.159,.046],.01)
  bearing(a,[x,1.17,-.37],nose,.081)
  for(const s of pair) {
    const u=x+.345+s*.186,y=1.338+.097*s
    g.box(copper,[.055,y,-.437],[.764,.054,.044],.008)
    g.pipe(nickel,[-.352,y-.044,-.425],[.404,y-.044,-.425],.012,n)
    g.box(cast,[u,y,-.431],[.093,.113,.09],.016)
    g.box(gun,[u,y-.004,-.377],[.033,.071,.034],.004)
    if(fine)for(let j=0;j<38;j++)g.box(ink,[-.287+j*.018,y+.007,-.4142],[.004,j%5?.018:.034,.003])
  }
  for(const j of [-.341,.417])g.box(cast,[j,1.316,-.446],[.052,.346,.093],.012)
  // Transverse knife edge, a hanging damping rod and the counterpoise
  // keeper below the coarse weight.
  g.band(steel,[0,.435,-.483],-.057,.064,.114,0,.01,n,top)
  g.pipe(cast,[-.124,.124,-.483],[-.124,1.08,-.483],.016,n)
  g.box(copper,[-.075,.438,-.479],[.172,.061,.104],.011)
  g.box(gun,[-.185,.167,-.476],[.274,.083,.094],.01)
  g.box(steel,[-.201,.583,-.439],[.094,.348,.061],.014)
  g.box(copper,[-.146,.435,-.479],[.101,.114,.071],.009)
  plate(a,[.094,.161,.548],nose,.176,'TARE',180)
  g.pipe(zinc,[.426,1.413,-.442],[.426,1.532,-.442],.017,n)
  g.band(oiled,[-.347,1.142,-.453],-.142,.054,.074,0,.01,n,top)
  stamp(a,[.094,1.15,-.366],nose,'40 KG',.046,chalk)
  valise(a)
  if(!fine)return
  for(let j=0;j<10;j++)g.box(ink,[-.198,.474+.028*j,-.408],[j%3?.041:.063,.007,.004])
  for(const h of [1.024,1.112])g.band(zinc,[-.347,h,-.453],-.009,.011,.077,.063,.002,n,top)
  for(const s of pair)screw(a,[s*.401,.067,-.532],top,.03)
  fretting(a,[.152,deck,.468],top,.389,.031,13,553)
  rust(a,[.276,1.151,-.366],nose,.076,.034,402)
}

export function scale(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)gantry(a)
  else if(a.dust)beamScale(a)
  else data(a)
}
