// The compressor elbow in the court meets the back of the manifold at
// [55,631,-113] mm. All three stands register a fork at [0,1369,343].
import { metal } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, cast, charcoal, clock, dark, die, gun, meter, nickel, ram, rivet, screw,
  shade, side, steel, top,
} from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { type Job, vertical } from './fabrication.ts'
import { cord } from './joinery.ts'
import {
  ash, bearing, chalk, copper, cover, cylinder, fired, inclined, kelp, ochre, oldRed,
  pitch, plate, salt, slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const graphite=metal.satin(0x393a3b), lacquer=metal.enamel(0x6e5741)
const valve=metal.cord(0x484135), blue=metal.satin(0x4e6167)

// Only the rubber at the bottom of the cradle coincides with the clamp
// datum. A separate hinged jaw closes across the cradle on the snow unit.
function crosshead(a:Yard) {
  const {g,n,fine,ice,dust}=a
  const stock=ice?salt:dust?copper:verdigris
  if(ice) {
    g.loft(slate,[[-.18,.186,.103,.034],[.124,.174,.1,.031],[.352,.096,.062,.023,-.023,-.027]],
      [0,1.331,0],nose)
    cover(a,gun,[0,1.303,.408],nose,.312,.113,.136,.032)
    plate(a,[0,1.305,.408],nose,.167,'CLAMP',42)
  } else if(dust) {
    for(const s of pair) {
      g.beam(steel,[.18*s,1.269,-.201],[.143*s,1.31,.367],.087,.044,.009)
      g.pipe(copper,[.158*s,1.008,-.103],[.123*s,1.3,.291],.017,n)
    }
    g.band(steel,[0,1.312,.345],-.214,.206,.039,0,.005,n)
    g.band(lacquer,[0,1.312,.345],-.109,.097,.044,0,.003,n)
  } else {
    g.beam(gun,[0,1.322,-.129],[0,1.311,.377],.103,.107,.016)
    for(const s of pair) {
      die(a,verdigris,[s*.073,0,0],side(s),[[.137*s,1.083],[-.298*s,1.293],[-.113*s,1.351],[.149*s,1.332]],.025,.017,2)
      if(fine)screw(a,[s*.073,1.277,.126],side(s),.027)
    }
    g.band(cast,[0,1.301,.343],-.223,.22,.036,0,.009,n)
  }
  const p:V=[0,1.343,.343]
  cover(a,charcoal,[0,1.369,.343],top,.282,.071,.044)
  for(const j of pair) {
    const x=.137*j
    const r=side(j)
    const q=add(p,[x,.11,0])
    sector(a,stock,q,r,[[-.053,.093],[.057,.094],[.051,.132],[-.049,.133]],-2.815,-.21,20)
    sector(a,dark,q,r,[[-.046,.083],[.046,.083],[.047,.099],[-.048,.099]],-2.941,-.118,20)
    bearing(a,[j*.196,1.312,.343],r,.048)
    g.box(gun,[x,1.311,.341],[.098,.106,.102],.017)
    if(ice) {
      g.pipe(steel,[x,1.407,.229],[x,1.5,.266],.019,n)
      g.box(salt,[x,1.493,.309],[.088,.055,.147],.013)
      g.box(charcoal,[x,1.461,.313],[.071,.034,.113],.012)
    } else if(dust) {
      g.pipe(zinc,[x,1.407,.234],[x,1.489,.154],.011,n)
      g.band(kelp,[x,1.481,.161],-.056,.046,.024,0,.004,n)
    }
    if(fine) {
      for(const e of pair)g.pipe(nickel,[x-.051,1.397,.343+e*.102],[x+.053,1.397,.343+e*.102],.008,8)
      for(let k=0;k<5;k++)g.box(steel,[x+.016*(k-2),1.371,.344],[.006,.007,.047])
    }
  }
}

// Tool tether ends in a crimp, a worn insulating grip, then a different
// working end on each cable. The socket wrench is missing the ratchet cap.
function leashes(a:Yard,x:number,y:number,z:number) {
  const {g,fine,n,ice}=a
  cover(a,gun,[x,y,z],nose,.224,.095,.138,.019)
  for(let i=0;i<3;i++) {
    const u=x+(i-1)*.068
    const h=y-(ice?.251:.329)-i*.077
    const v=z+.046+i*.033
    const end:V=[u,h,v]
    g.band(steel,[u,y,z],-.027,.017,.027,0,.004,n,nose)
    cord(g,pitch,[u,y,z+.016],[u-.088,y-.055,z+.139],[u+.072,h+.176,v-.038],end,.006,fine?14:7)
    g.pipe(zinc,end,[u,h-.216,v],.0086,n)
    g.band(cast,end,-.056,.008,.013,0,.004,n,top)
    g.turn(i===1?(ice?slate:oldRed):charcoal,end,
      [[-.182,.008],[-.181,.021],[-.154,.016],[-.062,.018],[-.051,.022],[-.047,.009]],n,top)
    if(i===0)g.band(cast,[u,h-.244,v],-.013,.013,.035,.019,.003,n,nose)
    else if(i===1) {
      g.pipe(nickel,[u,h-.211,v],[u+.046,h-.247,v],.012,6)
      g.pipe(steel,[u+.041,h-.244,v],[u+.101,h-.244,v],.014,6)
    } else {
      sector(a,nickel,[u,h-.236,v],nose,[[-.009,.018],[.011,.018],[.008,.033],[-.011,.036]],-1.086,3.981,15)
    }
    if(fine) {
      for(let j=0;j<7;j++)g.band(graphite,end,-.089-j*.01,-.086-j*.01,.0187,.015,0,10,top)
      rivet(a,[u,y+.036,z],nose,.007)
    }
  }
}

function airline(a:Yard,p:V,target:V) {
  const {g,fine,n,dust,ice}=a
  const [x,y,z]=p,[u,h,v]=target
  const rad=ice?.016:.013,coat=dust?valve:pitch
  const end:V=[u,h-.133,v]
  const low:V=[.317,ice?.258:.184,.321]
  g.band(steel,p,-.049,.04,.034,0,.004,n,nose)
  g.band(copper,p,.033,.073,.025,0,.003,6,nose)
  cord(g,coat,add(p,[0,0,.064]),[x+.037,y-.086,z+.197],[.147,low[1]+.007,.311],low,rad,fine?17:8)
  cord(g,coat,low,[.516,low[1]-.01,.324],[u+.038,h-.331,v+.049],end,rad,fine?21:9)
  g.band(nickel,target,-.161,.046,.021,0,.003,n,top)
  g.band(charcoal,target,-.119,-.026,.027,0,.007,n,top)
  g.pipe(steel,[u,h+.027,v],[u-.081,h+.061,v],.016,n)
  g.pipe(copper,[u-.073,h+.058,v],[u-.094,h+.029,v],.021,8)
  g.box(dust?oldRed:slate,[u,h-.013,v-.042],[.083,.086,.089],.013)
  g.beam(gun,[u,h-.013,v-.077],[.126,h-.017,-.121],.043,.037,.006)
  if(!fine)return
  g.beam(zinc,[u,h+.016,v+.018],[u+.044,h-.098,v+.011],.013,.011)
  for(let j=0;j<4;j++)g.band(steel,target,-.159+.009*j,-.155+.009*j,.023,.017,0,10,top)
}

function manifold(a:Yard) {
  const {g,dust,ice,fine,n}=a
  const x=dust?-.087:ice?.083:.034
  const y=dust?.777:ice?.935:.706,z=ice?.215:dust?.219:.157
  g.pipe(steel,[0,.079,-.147],[.056,.647,-.117],.044,n)
  g.box(gun,[.038,.636,-.093],[.164,.142,.16],.023)
  g.pipe(copper,[.055,.631,-.113],[x,y,z-.077],.041,n)
  if(ice) {
    cover(a,slate,[x,y,z],nose,.307,.188,.176,.019)
    cover(a,dark,[x,y,z+.009],nose,.237,.129,.022)
    cover(a,meter,[x,y,z+.012],nose,.213,.115,.012)
    stamp(a,[x-.027,y+.009,z+.012],nose,'36',.071,salt)
    if(fine) {
      stamp(a,[x+.064,y+.013,z+.012],nose,'PSI',.023,chalk)
      for(let i=0;i<11;i++)g.box(i<7?ochre:cast,[x-.081+i*.016,y-.038,z+.013],[.012,.006,.003])
    }
  } else {
    const r=dust?.114:.099
    g.band(cast,[x,y,z],-.152,-.047,.084,0,.007,n,nose)
    gauge(a,[x,y,z],nose,r)
    if(fine)for(const s of pair)g.pipe(copper,[x+.071*s,y-.069,z-.068],[.041+.111*s,.503,-.066],.009,8)
  }
}

// Linear rack and foot-operated bottle jack, with opposite slow-return
// spring and a hard stop below the moving yoke.
function jack(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,ash,[0,.048,-.066],top,.713,.756,.048,.103)
  die(a,gun,[0,.087,-.065],top,[[-.304,-.306],[.306,-.315],[.286,.279],[.176,.329],[-.193,.34],[-.302,.228]],.049,.034,2)
  g.loft(verdigris,[[.049,.177,.173,.043],[.24,.131,.134,.032],[.538,.081,.123,.017],[1.427,.081,.123,.017]],
    [0,0,-.133],vertical)
  for(const s of pair) {
    const x=s*.145
    g.pipe(steel,[x,.139,-.153],[x,1.392,-.153],.025,n)
    for(const y of [.19,.999,1.37])g.box(cast,[x,y,-.149],[.129,.091,.174],.019)
    g.beam(steel,[x*1.617,.073,-.208],[x,.504,-.146],.082,.036,.009)
    if(fine)for(const z of [-.269,.153])screw(a,[x*1.59,.087,z],top,.033)
  }
  g.box(gun,[0,1.253,-.139],[.421,.253,.263],.038)
  cover(a,verdigris,[0,1.247,.013],nose,.382,.214,.077,.019)
  ram(a,[0,.183,.016],[0,1.202,.006],.057,cast,fine?16:0)
  g.box(steel,[0,.193,.033],[.198,.174,.203],.023)
  plate(a,[0,.192,.1345],nose,.15,'JACK',33)
  // The travel indicator rides against a witness strip under a folded lip.
  cover(a,graphite,[-.129,.787,-.13],side(-1),.12,.443,.018,.017)
  for(const s of pair)g.pipe(zinc,[-.135,.586,-.13+s*.046],[-.135,.986,-.13+s*.046],.008,n)
  if(fine) {
    for(let j=0;j<16;j++)g.box(j===12?oldRed:zinc,[-.13,.602+j*.024,-.131],[.003,.006,j%4?.031:.059])
    screw(a,[-.128,.976,-.129],side(-1),.01)
  }
  plate(a,[0,1.427,-.133],top,.164,'H12',284)
  // Guard over the hose spool behind the dial.
  g.band(gun,[.167,.418,-.092],-.151,.167,.179,0,.021,n,nose)
  g.band(verdigris,[.167,.418,-.092],.146,.186,.202,0,.023,n,nose)
  g.band(charcoal,[.167,.418,-.092],.179,.189,.158,0,.003,n,nose)
  bearing(a,[.167,.418,.105],nose,.091)
  tube(zinc,[[-.103,1.331,-.147],[-.311,1.32,-.149],[-.311,1.163,.119]],.026,.071)
  leashes(a,-.31,1.166,.161)
  airline(a,[.266,.346,.094],[.298,1.158,.176])
  for(const s of pair) {
    const x=.128*s
    g.band(zinc,[x,.132,.106],-.059,.063,.034,0,.007,n)
    g.beam(cast,[x,.141,.099],[x,.236,.311],.046,.057,.007)
    const b=inclined(1.131)
    cover(a,s===1?oldRed:charcoal,[x,.263,.314],b,.183,.146,.049,.021)
    if(fine)for(let j=-2;j<=2;j++)g.box(zinc,at([x,.263,.314],b,0,j*.024,.001),[.007,.133,.008],0,b)
  }
  if(fine) {
    for(let j=0;j<21;j++)g.box(j===4?copper:cast,[0,.523+j*.038,-.218],[.089,.023,.029],.004)
    plate(a,[0,.396,-.237],back,.136,'R29',219)
    chip(a,[-.209,.087,.012],top,.092,.174,318)
    fretting(a,[.173,1.257,.013],clock(nose,1.578),.145,.009,8,625)
  }
}

// Frost-service cartridge. The leashes emerge behind a lip at the open
// side. A ribbed insulated accumulator uses the opposite wall as its cradle.
function cartridge(a:Yard) {
  const {g,fine,n,tube}=a
  const p:V=[.094,0,-.098]
  cover(a,gun,[0,.046,-.031],top,.746,.803,.046,.086)
  cover(a,blue,[.057,.093,-.079],top,.576,.623,.064,.089)
  g.loft(slate,[[.061,.239,.257,.062],[.394,.194,.193,.056],[1.064,.188,.197,.04],
    [1.302,.237,.226,.063],[1.43,.167,.197,.046,-.029]],p,vertical)
  die(a,gun,[.028,.686,.124],nose,[[-.193,-.357],[.179,-.357],[.186,.289],[.129,.341],[-.117,.345],[-.198,.23]],.213,.024,2)
  cover(a,salt,[0,.623,.147],nose,.306,.506,.058,.041)
  vents(a,[0,.593,.147],nose,.242,.189,7,blue)
  plate(a,[0,.774,.147],nose,.189,'AIR 07',643)
  cylinder(a,[.047,.431,.147],nose,.036,-.52)
  const r:V=[.307,0,-.146]
  g.turn(blue,r,[[.111,0],[.124,.058],[.172,.118],[.276,.123],[.763,.114],[.821,.085],[.842,.046],[.846,0]],n,top)
  for(const y of [.251,.654]) {
    g.band(charcoal,r,y-.034,y+.033,.129,.107,.01,n,top)
    g.band(zinc,r,y-.019,y+.017,.134,.117,.003,n,top)
    if(fine)screw(a,[.307,y,-.012],nose,.021)
  }
  tube(cast,[[.308,.803,-.146],[.311,.946,-.144],[.117,.951,-.089]],.027,.059)
  const x=-.281
  die(a,gun,[x,0,-.039],nose,[[-.103,.142],[.122,.142],[.191,1.419],[-.153,1.337]],.203,.034,3)
  g.box(blue,[x,1.293,.069],[.293,.237,.244],.039)
  g.box(salt,[x,1.36,.189],[.266,.082,.071],.021)
  cover(a,gun,[-.423,.827,-.131],side(-1),.176,.61,.069,.021)
  cover(a,slate,[-.432,.833,-.131],side(-1),.162,.556,.017,.018)
  vents(a,[-.432,.762,-.131],side(-1),.144,.206,8,cast)
  plate(a,[-.432,.994,-.131],side(-1),.109,'C12',551)
  if(fine) {
    for(const y of [.593,1.073])for(const s of pair)screw(a,[-.432,y,-.131+s*.051],side(-1),.012)
    fretting(a,[-.432,.849,-.189],clock(side(-1),1.574),.291,.011,9,721)
  }
  leashes(a,x,1.201,.186)
  for(const s of pair) {
    const u=x+s*.119
    g.pipe(steel,[u,.183,.049],[u,1.259,.084],.019,n)
    g.box(blue,[u,.268,.071],[.056,.171,.197],.011)
  }
  g.box(slate,[x,.254,.097],[.239,.071,.243],.016)
  g.box(gun,[.114,.179,.163],[.289,.177,.238],.04)
  cover(a,salt,[.111,.184,.294],nose,.192,.107,.038)
  stamp(a,[.108,.184,.294],nose,'LIFT',.034,slate)
  g.box(gun,[.27,.597,.001],[.142,.339,.236],.027)
  airline(a,[.287,.681,.116],[.314,1.224,.195])
  if(!fine)return
  for(const y of [.456,.629,.796]) {
    g.box(steel,[-.151,y,.122],[.044,.096,.071],.009)
    g.band(nickel,[-.159,y,.149],-.059,.058,.016,0,.004,n,top)
  }
  cover(a,shade,[.061,.102,.283],top,.253,.194,.067,.014)
  for(let j=0;j<5;j++)g.box(zinc,[.061,.103,.362-.019*j],[.18,.014,.009])
  cover(a,gun,[.091,.766,-.295],back,.301,.492,.043)
  vents(a,[.091,.741,-.295],back,.231,.204,6)
  rust(a,[.107,.398,.147],nose,.044,.014,748)
  bleed(a,[.003,.446,.147],nose,.075,.073,280)
  for(const s of pair)for(const z of [-.32,.247])screw(a,[s*.282,.046,z],top,.032)
}

// Salvage district. A hand-cranked screw takes the lift load. The air
// cylinder has its own guard and a separate lever-operated pump.
function crank(a:Yard) {
  const {g,fine,n,tube}=a
  die(a,fired,[0,.062,-.042],top,[[-.444,-.29],[-.098,-.401],[.32,-.339],[.411,-.19],[.326,.328],[-.349,.366]],
    .062,.041,3)
  const p:V=[-.218,0,-.161]
  g.turn(lacquer,p,[[.071,.038],[.073,.114],[.136,.155],[.221,.161],[.851,.155],[.971,.119],[1.028,.054],[1.031,0]],n,top)
  g.band(gun,p,.046,.157,.17,.095,.023,n,top)
  for(const h of [.283,.801]) {
    g.band(copper,p,h-.042,h+.041,.176,.132,.008,n,top)
    g.box(steel,[-.113,h,-.198],[.497,.073,.057],.011)
    if(fine)screw(a,[-.218,h,.015],nose,.028)
  }
  // Split spring-steel guards and a re-certification tag on a repair band.
  const tank:V=[-.218,.564,-.161]
  sector(a,gun,tank,vertical,[[-.111,.145],[.127,.149],[.118,.166],[-.109,.168]],-2.547,.586,22)
  cover(a,cast,[-.218,.585,.009],nose,.166,.135,.034,.016)
  plate(a,[-.218,.608,.009],nose,.138,'P24',396)
  cover(a,oldRed,[-.385,.577,-.167],side(-1),.171,.129,.031,.012)
  stamp(a,[-.385,.59,-.167],side(-1),'AIR',.042,chalk)
  for(const s of pair) {
    tube(graphite,[[-.261,.097,-.161+s*.083],[-.361,.212,-.161+s*.086],[-.358,.888,-.161+s*.091],
      [-.274,1.086,-.161+s*.07],[-.195,1.086,-.161+s*.055]],.013,.052)
    g.box(gun,[-.221,.156,-.162+s*.178],[.143,.086,.061],.009)
    if(fine) {
      rivet(a,[-.218+s*.052,.549,.009],nose,.011)
      screw(a,[-.385,.545,-.167+s*.06],side(-1),.018)
      screw(a,[-.312,.062,-.147+s*.172],top,.035)
      screw(a,[.275,.062,-.071+s*.184],top,.031)
    }
  }
  if(fine) {
    rust(a,[-.06,.062,.183],top,.12,.064,480)
    fretting(a,[.09,.062,.248],top,.284,.013,11,881)
  }
  tube(gun,[[-.218,.973,-.161],[-.218,1.184,-.158],[.163,1.184,-.161]],.036,.083)
  for(const j of pair) {
    const z=-.147+j*.112
    g.beam(steel,[.243,.054,z],[.159,1.355,z],.047,.039,.009)
    g.beam(copper,[.018,.074,z],[.175,1.187,z],.056,.044,.007)
    g.box(oldRed,[.133,.102,z],[.381,.093,.101],.014)
  }
  g.pipe(steel,[.136,.092,-.147],[.138,1.438,-.147],.033,n)
  g.box(copper,[.104,1.287,-.153],[.273,.193,.321],.022)
  g.box(graphite,[.061,1.336,-.16],[.533,.117,.227],.021)
  g.box(gun,[.129,.63,-.143],[.317,.152,.329],.017)
  // The counterweight spool and flywheel are offset to clear the fork.
  const fly:V=[.191,.646,.113]
  g.band(steel,fly,-.131,.087,.046,0,.004,n,nose)
  g.band(copper,fly,-.029,.041,.211,.185,.008,fine?32:14,nose)
  g.band(oldRed,fly,-.022,.038,.216,.206,.003,fine?32:14,nose)
  for(let i=0;i<5;i++) {
    const t=clock(nose,(i+.39)*tau/5)
    g.beam(i===1?nickel:gun,at(fly,t,.004,.028),at(fly,t,.051,.192),.026+.001*i,.021,.004)
  }
  bearing(a,add(fly,[0,0,.086]),nose,.063)
  g.pipe(zinc,add(fly,[.154,-.116,.013]),add(fly,[.154,-.116,.146]),.015,n)
  g.band(kelp,add(fly,[.154,-.116,0]),.058,.144,.024,0,.004,n,nose)
  g.beam(cast,[-.138,.166,.306],[.082,.11,.004],.066,.064,.009)
  cover(a,oldRed,[-.136,.209,.306],inclined(1.373),.197,.167,.044,.019)
  tube(zinc,[[-.08,1.334,-.149],[-.307,1.341,-.149],[-.307,1.337,.281]],.023,.064)
  leashes(a,-.302,1.324,.307)
  airline(a,[.127,.572,.104],[.353,1.204,.097])
  if(!fine)return
  for(let i=0;i<37;i++) {
    const y=.1704+i*.029
    g.band(i===17?copper:zinc,[.136,0,-.147],y,y+.013,.044,.024,.003,10,top)
  }
  for(const j of pair)screw(a,[.126+j*.061,1.266,.0075],nose,.016+j*.002)
  rust(a,[.089,1.316,.0075],nose,.081,.064,418)
  for(let i=-2;i<=2;i++)g.box(zinc,at([-.136,.209,.306],inclined(1.373),0,i*.029,.001),[.007,.129,.008],0,inclined(1.373))
}

export function repair(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)cartridge(a)
  else if(a.dust)crank(a)
  else jack(a)
  manifold(a)
  crosshead(a)
}
