// Glass only. The steel doors latch independently, with a floor strike
// at the centre. All feed openings have actual rolled or folded returns.
// The dark object inside an opening is the anti-reach flap or roller.
import { metal } from '../../port/metalwork'
import { type Axes, type V, add, tau } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, cast, charcoal, clock, dark, die, gun, nickel, rivet, screw, shade, shell, side, steel, top,
} from '../mobility/machining.ts'
import { sector, skin } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rand, rust } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job } from './fabrication.ts'
import { cord } from './joinery.ts'
import {
  ash, bearing, chalk, copper, cover, cylinder, fired, inclined, kelp, ochre, oldRed, pitch,
  plate, salt, slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const darkGreen=metal.enamel(0x34423d), seam=metal.grit(0x383731)
const zincBlue=metal.satin(0x596569), wool=metal.cord(0x594a36), patina=metal.satin(0x78513a)
const white=metal.grit(0xb4b2a7), cork=metal.grit(0x785945), gum=metal.elastic(0x302c27)

function hatch(a:Yard,p:V,s:number,w:number,h:number) {
  const {g,n,fine,tube}=a
  const stock=s===1?darkGreen:steel
  const q=(u:number,v:number,z=0)=>add(p,[u*w,v*h,z])
  cover(a,shade,p,nose,w,h,.119,.046)
  cover(a,stock,q(0,0,.013),nose,w-.027,h-.031,.038,.027)
  cover(a,gun,q(0,.257,.024),nose,w*.679,h*.246,.019,.018)
  stamp(a,q(.004,.26,.024),nose,s<0?'CLEAR':'TINT',Math.min(w*.088,h*.112),s<0?chalk:ochre)
  const u=s*.447
  for(const t of pair) {
    const v=t*.267
    g.box(cast,q(u,v,.019),[.071,.117,.046],.009)
    g.band(nickel,q(u,v,.039),-.073,.073,.019,0,.004,n,top)
    if(fine) {
      g.band(steel,q(u,v,.039),-.039,.038,.022,0,.004,n,top)
      for(const i of pair)rivet(a,q(u-.038*s,v+.072*i,.042),nose,.006)
    }
  }
  const latch=q(-.317*s,-.069,.031)
  cover(a,steel,latch,nose,.085,.169,.032,.019)
  cylinder(a,add(latch,[0,.038,0]),nose,.027,.244*s)
  g.box(gun,add(latch,[.012*s,-.041,.011]),[.061,.046,.035],.007)
  tube(nickel,[q(-.317*s,-.148,.044),q(-.166*s,-.149,.081),q(-.089*s,-.148,.083)],.013,.024)
  plate(a,q(.127*s,-.259,.013),nose,.176,s<0?'B1':'B2',719+s)
  if(!fine)return
  for(const d of pair) {
    screw(a,q(d*.337,-.396,.013),nose,.018)
    screw(a,q(d*.367,.406,.013),nose,.018)
  }
  chip(a,q(-.1*s,-.102,.013),nose,.083,.043,123+s)
  fretting(a,q(-.007,-.401,.013),nose,.224,.023,9,712+s)
  bleed(a,q(.139,.113,.013),nose,.101,.046,227+s)
}

// A sprung flap behind a friction collar sized for bottles and jars.
// Split rubber tongues leave an irregular gap around the centre.
function throat(a:Yard,p:V,b:Axes,s:number) {
  const {g,fine}=a
  const count=fine?36:15
  g.turn(steel,p,[[-.201,.213],[-.146,.227],[-.06,.216],[-.017,.198],[-.003,.162],[-.11,.146]],count,b)
  g.turn(s===1?patina:cast,p,[[-.055,.199],[-.026,.211],[.013,.193],[.019,.152],[.015,.139],[-.066,.14]],count,b)
  g.band(nickel,p,.006,.021,.181,.169,.003,count,b)
  g.band(dark,p,-.08,.012,.143,.126,.006,count,b)
  g.band(shade,p,-.157,-.127,.172,0,.009,count,b)
  const roll=rand(471+s)
  for(let i=0;i<11;i++) {
    const k=clock(b,tau*i/11)
    const v=.029+.018*roll()
    const root:V=at(p,k,0,0,-.011)
    die(a,i%3?charcoal:gum,root,k,[[-.034,.131],[-.007,v],[.007,v+.008],[.033,.131]],.008,.003,1)
    if(fine)rivet(a,at(p,k,0,.159,.019),k,.007)
  }
}

function mill(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,ash,[0,.069,-.023],top,1.742,.937,.069,.093)
  g.box(steel,[0,.106,-.147],[1.604,.116,.351],.021)
  for(const s of pair) {
    const x=.398*s
    const p:V=[x,0,-.061]
    const stock=s<0?verdigris:darkGreen
    const count=fine?24:12
    // Cast cylinder with a double seam, sprung lid and replaceable feet.
    g.turn(stock,p,[[.12,0],[.12,.308],[.202,.343],[.781,.343],[.861,.376],
      [1.207,.376],[1.271,.338],[1.307,.31],[1.328,.251],[1.328,0]],count,top,0,tau,true)
    for(const h of [.217,.712,.927,1.207]) {
      const r=h<.8?.352:.389
      g.band(steel,p,h-.027,h+.022,r,r-.029,.007,count,top)
      if(fine)g.band(nickel,p,h+.011,h+.018,r+.002,r-.013,.001,count,top)
    }
    g.band(gun,p,1.29,1.359,.278,0,.007,count,top)
    g.band(cast,p,1.351,1.369,.235,0,.005,count,top)
    tube(steel,[[x-.113,1.359,-.084],[x-.113,1.438,-.084],[x+.113,1.438,-.084],[x+.113,1.359,-.084]],.016,.031)
    for(const j of pair) {
      g.box(gun,[x+.192*j,.121,.142],[.141,.143,.23],.024)
      g.pipe(steel,[x+.273*j,.223,.079],[x+.273*j,1.283,.138],.021,n)
      g.box(verdigris,[x+.225*j,.784,.225],[.089,.326,.233],.017)
      g.box(gun,[x+.271*j,.79,.247],[.066,.096,.156],.011)
    }
    cover(a,cast,[x,.471,.346],nose,.586,.557,.314,.049)
    hatch(a,[x,.463,.384],s,.549,.518)
    throat(a,[x,1.061,.428],inclined(.124),s)
    cover(a,cast,[x,.783,.352],nose,.197,.084,.096)
    plate(a,[x,.783,.352],nose,.168,s<0?'01':'02',790+s)
    // Rolled lip over the mouth excludes rain on a slant. A small pipe
    // directs it down to the hood's outside drain.
    sector(a,stock,[x,1.071,.343],nose,[[-.108,.221],[.126,.223],[.127,.24],[-.12,.248]],.227,2.88,23)
    tube(cast,[[x+.22*s,1.118,.371],[x+.332*s,.921,.218],[x+.329*s,.81,.091],[x+.311*s,.153,.089]],.016,.059)
    if(!fine)continue
    for(let k=0;k<10;k++) {
      const t=clock(top,k*tau/10)
      screw(a,at(p,t,.204,0,1.369),top,.019)
    }
    for(const y of [.271,.597])g.band(steel,[x+.321*s,y,.089],-.014,.019,.034,0,.004,n,top)
    rust(a,[x-.083,.262,.346],nose,.068,.041,634+s)
    fretting(a,[x,1.369,-.173],top,.216,.022,18,82+s)
    for(const j of pair)screw(a,[x+.272*j,.069,.354],top,.027)
  }
  g.box(cast,[0,.327,-.087],[.167,.461,.474],.017)
  cover(a,gun,[0,.828,.064],nose,.113,.659,.277,.019)
  g.pipe(steel,[0,.589,-.001],[0,1.292,-.067],.042,n)
}

// A heated feed drawer over each recovery bin. The left slot is open for
// a bottle, right slot partly closed by the ribbed safety curtain.
function feed(a:Yard,x:number,y:number,s:number) {
  const {g,fine,n}=a
  const q=(u:number,v:number,z=0):V=>[x+u,y+v,.28+z]
  const fill=s===1?5:2
  cover(a,gun,q(0,0),nose,.586,.342,.173,.043)
  cover(a,dark,q(0,0,.014),nose,.549,.272,.036,.024)
  for(const j of pair) {
    g.box(blue,q(.257*j,.001,.088),[.058,.296,.174],.021)
    die(a,zincBlue,q(.28*j,0),side(j),[[-.163*j,-.133],[.043*j,-.142],[.027*j,.142],[-.093*j,.138]],
      .04,.013,2)
    g.box(steel,q(0,.153*j,.067),[.543,.041,.174],.011)
    if(fine)for(const k of pair)screw(a,q(.257*j,k*.088,.175),nose,.018)
  }
  for(let i=0;i<4;i++) {
    const p=q(0,-.109,.03+i*.037)
    g.band(i===1?nickel:cast,p,-.229,.231,.018,0,.003,n)
    if(fine)for(let j=-2;j<=2;j++)g.band(charcoal,add(p,[.079*j,0,0]),-.018,.019,.0183,.014,0,n)
  }
  for(let i=0;i<fill;i++)g.box(i===fill-1?steel:charcoal,q(0,.116-i*.039,.064),[.489,.037,.06],.005)
  g.box(s===1?ochre:salt,q(0,.115-(fill-1)*.039,.094),[.156,.008,.004])
  if(fine)fretting(a,q(.022,-.153,.154),nose,.367,.014,12,937+s)
}
const blue=metal.satin(0x52616a)

// Insulated return locker. The warm service chimney carries the motor,
// electrical isolation and a reversible air filter over the two drawers.
function drawer(a:Yard,x:number,y:number,h:number,s:number) {
  const {g,fine,tube}=a
  cover(a,gun,[x,y,.33],nose,.567,h,.13,.046)
  cover(a,slate,[x,y,.361],nose,.537,h-.049,.079,.031)
  const pull=y+h*.243
  cover(a,shade,[x,pull,.371],nose,.369,.098,.021,.018)
  for(const d of pair) {
    g.box(zincBlue,[x+d*.21,y,.379],[.058,h-.109,.052],.014)
    g.box(nickelSalt,[x+d*.21,y-.027,.398],[.034,h*.413,.037],.009)
    if(fine)for(const j of pair)screw(a,[x+d*.21,y+j*h*.281,.405],nose,.021)
  }
  tube(steel,[[x-.176,pull,.362],[x-.174,pull,.448],[x+.174,pull,.448],[x+.176,pull,.362]],.017,.038)
  g.band(charcoal,[x,pull,.448],-.124,.124,.021,0,.004,a.n)
  stamp(a,[x,y-.021,.361],nose,s===1?'TINT':'CLEAR',.055,s===1?ochre:salt)
  cylinder(a,[x-.093,y-h*.264,.361],nose,.036,-.412)
  plate(a,[x+.054,y-h*.267,.361],nose,.173,s===1?'B2':'B1',847+s)
  if(fine) {
    bleed(a,[x-.156,pull-.057,.361],nose,.081,.033,877+s)
    chip(a,[x+.164,y-h*.347,.361],nose,.023,.047,218+s)
    fretting(a,[x+.018,y-h*.379,.361],nose,.239,.021,11,316+s)
  }
}
const nickelSalt=metal.ceramic(0x717f83)

function sorter(a:Yard) {
  const {g,tube,fine}=a
  cover(a,gun,[0,.057,-.031],top,1.737,.951,.057,.094)
  cover(a,slate,[.06,.109,-.081],top,1.534,.847,.073,.081)
  for(const s of pair) {
    const x=.332*s+.1,h=s<0?.934:1.113
    g.loft(s===1?slate:zincBlue,[[.088,.316,.284,.059],[.187,.357,.317,.031],
      [h+.066,.357,.318,.043],[h+.219,.283,.286,.046,-.074]],[x,0,-.073],[top[0],[0,0,1],[1,0,0]])
    drawer(a,x,h*.383+.073,h*.512,s)
    feed(a,x,h,s)
    die(a,salt,[x,h+.244,.207],nose,[[-.337,-.053],[.318,-.047],[.296,.068],[-.289,.069]],
      .622,.014,2)
    g.box(gun,[x,h+.246,.258],[.629,.107,.259],.024)
    stamp(a,[x,h+.25,.3875],nose,s<0?'B1':'B2',.066,chalk)
    for(const d of pair) {
      g.box(zincBlue,[x+d*.298,h+.236,.319],[.061,.151,.202],.011)
      if(fine)screw(a,[x+d*.298,h+.242,.42],nose,.017)
    }
    if(fine) {
      cover(a,slate,[x,h+.327,-.105],top,.454,.401,.027,.027)
      vents(a,[x,h+.327,-.105],top,.36,.21,6,zincBlue)
      fretting(a,[x-.168,h+.236,.3875],nose,.143,.008,6,993+s)
    }
  }
  g.box(gun,[-.65,.75,-.066],[.322,1.344,.681],.057)
  cover(a,slate,[-.667,.764,.317],nose,.291,1.151,.147,.029)
  cover(a,salt,[-.658,1.097,.339],nose,.244,.369,.048,.024)
  plate(a,[-.658,1.206,.339],nose,.179,'HEAT',827)
  cylinder(a,[-.634,1.003,.339],nose,.053,-.439)
  vents(a,[-.665,.546,.317],nose,.204,.416,11)
  tube(cast,[[-.636,1.339,.076],[-.638,1.524,-.006],[.427,1.524,-.006],[.503,1.388,-.076]],.039,.079)
  const b=side(-1)
  cover(a,blue,[-.829,.677,-.041],b,.557,.971,.067,.044)
  cover(a,slate,[-.842,.687,-.044],b,.503,.917,.026,.034)
  vents(a,[-.842,.899,-.096],b,.341,.234,7)
  plate(a,[-.842,.381,-.14],b,.197,'A36',366)
  for(const z of [-.218,.111]) {
    tube(steel,[[-.742,.127,z],[-.869,.305,z],[-.868,.521,z],[-.721,.612,z]],.014,.041)
    g.box(slate,[.765,.64,z],[.072,.887,.079],.017)
  }
  if(!fine)return
  for(let j=0;j<7;j++)g.band(steel,[-.477+.143*j,1.524,-.006],-.017,.021,.046,.032,.004,14)
  for(const j of pair)for(const h of [.284,1.104])screw(a,[-.842,h,-.047+j*.211],b,.018)
  cover(a,cast,[.166,.616,-.456],back,.872,.649,.077)
  vents(a,[.166,.716,-.456],back,.585,.238,8)
  chip(a,[-.637,.814,.317],nose,.107,.034,137)
  bleed(a,[-.606,.933,.339],nose,.032,.043,193)
}

// Dry terminals bolt reclaimed gravity chutes to a weigh frame. A pair
// of woven sacks sits in open-sided cages behind the removable kick plates.
function gravity(a:Yard) {
  const {g,n,tube,fine}=a
  cover(a,fired,[0,.058,-.036],top,1.713,.892,.058,.076)
  for(const s of pair) {
    const x=.391*s
    const q:V=[x,0,-.062],m=s<0?wool:kelp
    cover(a,steel,[x,.109,-.058],top,.719,.761,.077,.051)
    shell(a,m,q,top,[[.089,.248,.279,0,0,.47],[.136,.299,.313,0,-.016,.43],
      [.296,.323,.334,-.008,0,.42],[.617,.292,.315,.013,0,.44],[.781,.245,.226,0,.034,.63],[.863,.221,.196,0,.031,.58]],fine?32:16)
    for(const j of pair) {
      const u=x+.309*j
      g.box(copper,[u,.488,-.308],[.061,.864,.061],.009)
      g.beam(cast,[u,.112,.283],[u,.925,.188],.063,.057,.008)
      g.pipe(steel,[u,.243,.261],[u,.637,-.336],.016,n)
      g.box(gun,[u,.699,-.086],[.076,.053,.623],.014)
    }
    for(const y of [.204,.477])g.box(patina,[x,y,.282],[.683,.049,.052],.009)
    // Pull pin releases the chain keeper so the filled bag can be changed.
    for(const j of pair) {
      const u=x+.181*j
      g.box(s>0?kelp:gum,[u,.427,.286],[.064,.483,.029],.009)
      g.box(cast,[u,.428,.305],[.082,.144,.031],.012)
      g.box(gum,[u,.421,.323],[.043,.086,.013],.003)
      if(fine)for(const k of pair)rivet(a,[u+.025*k,.479,.3205],nose,.007)
      g.beam(cast,[u,.196,.278],[x+.28*j,.129,.239],.037,.031,.006)
    }
    cover(a,s===1?patina:steel,[x,.242,.324],nose,.283,.166,.057,.019)
    plate(a,[x,.282,.324],nose,.208,s<0?'CLEAR':'TINT',778+s)
    g.band(nickel,[x,.163,.337],-.011,.011,.067,.052,.004,n,nose)
    g.pipe(cast,[x,.226,.306],[x,.212,.349],.018,n)
    g.pipe(copper,[x-.321,.622,.248],[x+.321,.622,.248],.024,n)
    for(const j of pair)g.band(zinc,[x+.19*j,.622,.248],-.035,.029,.031,0,.007,n)
    if(fine) {
      cord(g,pitch,[x-.234,.627,.239],[x-.207,.561,.386],[x-.122,.437,.352],[x-.101,.208,.311],.008,13)
      cord(g,pitch,[x+.254,.617,.239],[x+.219,.478,.376],[x+.104,.383,.297],[x+.103,.212,.311],.008,13)
    }
    // Down-sloped sheet throat and separate hopper cheeks. Dark flap set
    // into the chute behind the moving roller.
    g.loft(ink,[[.75,.226,.263,.063],[.968,.267,.279,.049],[1.317,.21,.278,.036,-.081]],
      [x,0,-.079],[top[0],[0,0,1],[1,0,0]])
    for(const j of pair) {
      const u=x+.282*j
      const path:[number,number][]=[[-.424*j,1.15],[-.199*j,.819],[.331*j,.801],[.389*j,1.427],[-.135*j,1.304]]
      die(a,s<0?patina:oldRed,[u+j*.024,0,0],side(j),path,.051,.023,3)
      g.pipe(steel,[u,1.286,.131],[u,1.154,.402],.019,n)
      g.box(cast,[u,.846,-.142],[.087,.106,.263],.013)
      bearing(a,[u+.034*j,1.112,.305],side(j),.048)
      if(fine) {
        const r=side(j)
        plate(a,[u+j*.024,1.044,-.117],r,.281,s<0?'A31':'A32',371+j)
        for(const y of [1.012,1.277])screw(a,[u+j*.024,y,-.298],r,.024)
        bleed(a,[u+j*.024,1.244,-.224],r,.162,.069,468+j)
      }
    }
    g.beam(copper,[x,.886,.089],[x,1.094,.397],.037,.573,.007)
    g.band(steel,[x,1.115,.313],-.284,.282,.036,0,.006,n)
    g.band(gum,[x,1.115,.313],-.227,.227,.042,.029,.004,n)
    g.box(pitch,[x,1.173,.125],[.514,.291,.057],.019)
    for(let j=-4;j<=4;j++)g.box(j===3?seam:gum,[x+j*.055,1.191,.173],[.049,.226,.048],.004)
    g.box(patina,[x,1.331,.021],[.564,.126,.251],.021)
    plate(a,[x,1.327,.1465],nose,.249,s<0?'B1':'B2',888+s)
    const b=inclined(.098)
    const p:V=[x,.973,.339]
    cover(a,s<0?cast:cork,p,b,.469,.128,.104,.013)
    stamp(a,p,b,s<0?'CLEAR':'TINT',.068,white)
    if(!fine)continue
    fretting(a,at(p,b,.01,-.047),b,.355,.019,11,901+s)
    rust(a,[x+.092,.206,.324],nose,.057,.016,166+s)
    for(const u of [-.27,.27])screw(a,[x+u,.109,.249],top,.031)
  }
  for(const s of pair) {
    const x=s*.806
    tube(copper,[[x,.069,-.352],[x,1.532,-.321],[x,1.452,.281]],.037,.068)
    g.pipe(steel,[x,.772,-.349],[x,1.452,.175],.019,n)
    g.box(cast,[x,.113,-.312],[.106,.136,.177],.017)
  }
  for(const z of [-.294,.23])g.pipe(patina,[-.847,1.477-z*.124,z],[.85,1.477-z*.124,z],.022,n)
  const roof=(u:number,v:number):V=>[(u-.5)*1.623,1.468+.066*v-.058*Math.sin(3.142*u)*Math.sin(3.142*v)
    +.008*Math.cos(23.67*u)*Math.sin(3*v),.249-.559*v]
  skin(a,wool,ink,roof,26,12,.017)
  if(fine)for(const x of [.032,.404,.533,.926])skin(a,x<.1?gun:seam,ink,
    (u,v)=>add(roof(x+u*.023,v),[0,.004,0]),2,12,.01)
  for(const s of pair)cord(g,pitch,[s*.773,1.467,.23],[s*.757,1.271,.263],[s*.764,1.113,.248],[s*.669,.923,.107],.009)
}
const ink=metal.grit(0x382e27)

export function glassReturn(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)sorter(a)
  else if(a.dust)gravity(a)
  else mill(a)
}
