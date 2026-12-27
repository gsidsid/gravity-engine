// The B12 header belongs to rail-intake, with its underside at local
// 2.1605 m. Nothing projects up into the blind while changing a route.
import { metal } from '../../port/metalwork'
import { type Axes, type V, add, tau } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, cast, charcoal, clock, dark, die, gun, nickel, rivet, screw, shade, side, steel, top,
} from '../mobility/machining.ts'
import { skin } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, vertical } from './fabrication.ts'
import { bentRail, cord } from './joinery.ts'
import {
  ash, bearing, chalk, copper, cover, cylinder, fired, inclined, ochre, oldRed, pitch,
  plate, salt, slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const ink=metal.grit(0x2a2924), paper=metal.grit(0xc9bfa2), phosphor=metal.ceramic(0xb4c6bc)
const blue=metal.satin(0x506065), linen=metal.cord(0x72573d), wax=metal.grit(0x96724f)
const travel=[['A1','NORTH','01'],['B2','PORT','03'],['C1','WORKS','12']]

// Continuous thermal paper leaves the front slot and turns down over its
// guide. The barcode, hole and fare number sit on the vertical tail.
function stub(a:Yard,p:V) {
  const {g,fine,dust}=a,[x,y,z]=p
  const form=dust?paper:chalk
  cover(a,steel,p,nose,.259,.065,.053,.011)
  g.box(dark,[x,y,z+.002],[.212,.026,.011],.003)
  bentRail(g,form,paper,x,.116,[[y,z+.001],[y-.007,z+.056],[y-.016,z+.071],
    [y-.031,z+.079],[y-.162,z+.079]],.0022)
  if(!fine)return
  stamp(a,[x,y-.067,z+.079],nose,'B12',.022,ink)
  for(let i=0;i<14;i++)g.box(ink,[x+(i-6.5)*.0064,y-.123,z+.0793],[i%4?.002:.005,.033,.0011])
  for(const d of pair)rivet(a,[x+.115*d,y,z],nose,.006)
  for(let i=0;i<7;i++)g.box(steel,[x+.063+i*.005,y+.013,z+.008],[.003,.006,.004])
  g.box(oldRed,[x,y-.092,z+.0793],[.093,.005,.0016])
}

function keys(a:Yard,p:V,b:Axes) {
  const {g,fine}=a
  cover(a,shade,p,b,.157,.136,.033,.015)
  for(let k=0;k<3;k++)for(let j=0;j<4;j++) {
    const q=at(p,b,(j-1.5)*.033,.039-k*.039,.007)
    g.box(j===3?(k===1?oldRed:ochre):steel,q,[.019,.026,.029],.004,b)
    if(fine&&j<3)stamp(a,at(q,b,0,0,.0095),b,String(k*3+j+1),.013,chalk)
  }
}

function clockwork(a:Yard,p:V) {
  const {g,fine}=a
  const steps=fine?32:14
  g.band(gun,p,-.122,.018,.119,0,.014,steps,nose)
  g.band(zinc,p,.009,.033,.109,.092,.006,steps,nose)
  g.band(paper,p,.016,.024,.095,0,.002,steps,nose)
  for(let j=0;j<12;j++) {
    const b=clock(nose,tau*j/12)
    g.box(ink,at(p,b,0,.081,.0243),[.0015,j%3?.004:.006,j%3?.01:.015],0,b)
  }
  g.box(gun,at(p,clock(nose,.392),0,.018,.028),[.006,.008,.071],.001,clock(nose,.392))
  g.box(oldRed,at(p,clock(nose,-2.622),0,.029,.033),[.005,.004,.097],0,clock(nose,-2.622))
  g.band(steel,p,.022,.04,.011,0,.002,10,nose)
}

// A fascia above three independent rows of split flaps. Each character
// has its own pair of leaves, clip and piano wire, with an unlit legend.
function flips(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,ash,[0,.089,-.078],top,.743,.537,.089,.082)
  cover(a,gun,[-.069,.126,-.103],top,.504,.413,.067,.044)
  die(a,verdigris,[.069,0,0],side(1),[[-.037,.107],[.266,.109],[.311,1.093],[.056,1.197],[-.081,.817]],
    .301,.036,3)
  cover(a,gun,[-.077,.468,.088],nose,.267,.51,.115)
  vents(a,[-.077,.564,.088],nose,.209,.13,5)
  plate(a,[-.077,.343,.088],nose,.174,'RM 21',123)
  tube(cast,[[.137,.069,-.158],[.163,.307,-.158],[.187,.648,-.079],[.309,.919,-.079]],.034,.081)
  for(const y of [.176,.379,.59])g.pipe(steel,[.165,y,-.207],[.169,y,-.071],.054,n)
  // The wet side carries the control cable behind a bent drip guard.
  cord(g,pitch,[.202,.159,-.197],[.443,.281,-.233],[.211,.671,-.287],[.359,1.397,-.174],.019,fine?17:8)
  const edge=.077
  die(a,gun,[0,1.677,edge],nose,[[-.511,-.241],[-.384,-.366],[.501,-.366],[.501,.374],[-.452,.374],[-.511,.291]],
    .326,.031,3)
  cover(a,verdigris,[0,1.915,.106],nose,.989,.24,.078,.027)
  stamp(a,[-.052,1.939,.106],nose,'LOCAL',.103,paper)
  stamp(a,[-.369,1.939,.106],nose,'R1',.073,ochre)
  clockwork(a,[.328,1.926,.106])
  for(const [i,[line,station,time]] of travel.entries()) {
    const y=1.701-i*.141
    const row=(line+' '+station.padEnd(5)+' '+time).split('')
    g.box(i?shade:ink,[.009,y,.08],[.899,.133,.037],.01)
    g.pipe(nickel,[-.493,y,.101],[.493,y,.101],.009,n)
    for(const [j,c] of row.entries()) {
      if(c===' ')continue
      const x=(j-5)*.077+.012
      g.box(j===1&&i===2?charcoal:gun,[x,y,.113],[.073,.113,.033],.003)
      stamp(a,[x,y,.1295],nose,c,.069,j>8?ochre:j<2?phosphor:chalk)
      if(!fine)continue
      g.box(dark,[x,y,.1304],[.071,.002,.0022])
      for(const s of pair)g.box(steel,[x+s*.032,y,.133],[.006,.013,.008],.001)
    }
    if(fine)for(const j of pair)rivet(a,[j*.469,y,.077],nose,.012)
  }
  bentRail(g,verdigris,shade,0,1.116,[[2.032,-.294],[2.111,-.247],[2.121,-.194],
    [2.087,.247],[2.044,.307],[2.013,.307]],.026)
  for(const s of pair) {
    g.beam(cast,[.433*s,1.939,-.147],[.447*s,2.054,.261],.053,.037,.009)
    g.box(steel,[.358*s,2.039,.071],[.034,.071,.369],.009)
    g.pipe(zinc,[.448*s,2.119,-.173],[.448*s,2.074,.242],.008,9)
    if(fine)g.box(gun,[.448*s,2.07,.236],[.023,.022,.024],.004)
    g.box(steel,[.448*s,1.503,-.042],[.173,.382,.131],.027)
    bearing(a,[.53*s,1.604,-.044],side(s),.071)
  }
  die(a,cast,[0,1.039,.129],nose,[[-.359,-.226],[.251,-.226],[.379,-.083],[.379,.282],[-.359,.282]],.336,.029,2)
  cover(a,verdigris,[0,1.103,.157],nose,.657,.268,.066,.022)
  stub(a,[-.112,1.09,.19])
  keys(a,[.178,1.094,.171],nose)
  cylinder(a,[-.266,.894,.129],nose,.033)
  plate(a,[.084,.897,.129],nose,.154,'STUB',19)
  if(!fine)return
  for(const s of pair) {
    screw(a,[.288*s,.089,.091],top,.034)
    for(const y of [.847,1.202])screw(a,[s*(y>1?.298:.20),y,y>1?.157:.129],nose,.017)
  }
  cover(a,verdigris,[0,1.689,-.271],back,.831,.59,.047,.036)
  vents(a,[-.117,1.682,-.271],back,.424,.238,8)
  rust(a,[.219,1.189,.157],nose,.121,.034,326)
  fretting(a,[.114,1.839,.106],nose,.286,.022,11,247)
  chip(a,[.257,.089,-.066],top,.109,.054,264)
  bleed(a,[-.284,.93,.129],nose,.081,.087,193)
}

// A sealed replacement for the relay tower, with one sloped glass strip
// instead of an active marquee. The top line is a physical enamel map.
function winter(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,gun,[0,.053,-.043],top,.873,.633,.053,.087)
  g.loft(slate,[[.04,.276,.411,.073],[.289,.234,.337,.054],[.839,.211,.318,.061,-.042],
    [1.201,.198,.373,.047,-.077],[1.891,.132,.333,.043,-.144]],[-.029,0,-.024],vertical)
  g.loft(blue,[[.074,.236,.094,.043],[.626,.163,.083,.027,-.02],[1.746,.112,.082,.031,-.161],
    [2.046,.123,.078,.044,-.141]],[.383,0,.014],vertical)
  cover(a,gun,[.389,1.007,.204],nose,.188,.671,.303,.041)
  cover(a,salt,[.389,1.041,.226],nose,.163,.524,.047,.036)
  vents(a,[.389,.899,.226],nose,.128,.156,6,slate)
  cylinder(a,[.389,1.203,.226],nose,.032,-.483)
  tube(cast,[[.45,.301,-.196],[.507,.533,-.166],[.507,.984,-.158],[.389,1.247,-.063]],.023,.107)
  // Maintenance door and snow-raking teeth stand away from the plinth.
  cover(a,gun,[-.077,.459,.191],nose,.527,.48,.131,.026)
  cover(a,slate,[-.077,.467,.197],nose,.483,.438,.029,.027)
  vents(a,[-.077,.511,.197],nose,.389,.149,6)
  plate(a,[-.161,.321,.197],nose,.204,'LINE 1',71)
  for(let i=0;i<8;i++)g.box(steel,[-.326+.073*i,.141,.198],[.032,.173,.129],.011)
  die(a,blue,[-.048,1.166,.229],nose,[[-.331,-.377],[.236,-.377],[.306,-.27],[.306,.154],[-.308,.213],[-.349,.149]],
    .329,.049,3)
  stub(a,[-.173,1.08,.274])
  keys(a,[.115,1.069,.249],nose)
  cover(a,gun,[.104,.92,.237],nose,.169,.072,.023)
  stamp(a,[.104,.92,.237],nose,'TAP',.034,phosphor)
  const b=inclined(.193)
  const datum:V=[-.047,1.627,.133]
  const q=(x:number,y:number,z=0)=>at(datum,b,x,y,z)
  const frame=(w:number,h:number,z:number,depth:number,stock:typeof blue)=>
    cover(a,stock,q(0,0,z),b,w,h,depth,.039)
  frame(.947,.742,0,.331,gun)
  frame(.909,.719,.031,.077,salt)
  frame(.826,.639,.049,.041,slate)
  frame(.78,.604,.06,.024,metal.enamel(0x192a31))
  g.box(ink,q(0,.193,.061),[.009,.743,.169],.006,b)
  stamp(a,q(-.262,.191,.0655),b,'R1',.084,chalk)
  for(const s of pair)g.box(s===1?phosphor:blue,q(.081,.188+.023*s,.066),[.002,.483,.006],0,b)
  for(let i=0;i<5;i++) {
    const x=-.145+i*.112
    g.band(i===2?ochre:salt,q(x,.211,.066),-.002,.003,.014,0,.001,n,b)
    if(fine)stamp(a,q(x,.141,.0655),b,'B'+(10+i),.018,i===2?ochre:phosphor)
  }
  for(const [i,[line,station,time]] of travel.entries()) {
    const y=.036-i*.121
    g.box(i===0?slate:shade,q(-.26,y,.061),[.006,.158,.096],.004,b)
    stamp(a,q(-.26,y,.064),b,line,.056,phosphor)
    stamp(a,q(-.019,y,.06),b,station,.048,i===1?chalk:phosphor)
    stamp(a,q(.276,y,.06),b,time,.076,phosphor)
    g.box(blue,q(.081,y-.057,.0602),[.0008,.477,.004],0,b)
  }
  // Projection forward follows the heater slots, well below the blind.
  g.loft(slate,[[-.321,.046,.453,.024],[.069,.059,.512,.026,.021],[.362,.042,.481,.022,-.021]],
    [-.028,2.036,0],[nose[0],nose[2],[-1,0,0]])
  for(const s of pair) {
    const x=-.019+.505*s
    die(a,cast,[x+s*.024,0,0],side(s),[[-.285*s,2.023],[-.091*s,1.634],[.174*s,1.602],[.131*s,2.056]],
      .06,.037,3)
    if(fine) {
      rivet(a,[x+s*.024,1.802,.08],side(s),.016)
      screw(a,[x+s*.024,1.951,.154],side(s),.023)
    }
  }
  // Leads feed the windscreen heater from the protected left wall.
  tube(steel,[[-.224,.313,.082],[-.386,.51,.126],[-.399,1.421,.146],[-.374,1.683,.126]],.023,.064)
  for(const y of [.724,1.083,1.256])g.box(blue,[-.395,y,.121],[.066,.046,.125],.008)
  cover(a,gun,[.025,2.094,.257],inclined(1.414),.796,.146,.043,.014)
  const hood=inclined(1.414)
  for(let i=0;i<4;i++)g.box(i===1?cast:blue,at([.025,2.094,.257],hood,0,.03*i-.046,.002),[.009,.702,.016],.003,hood)
  if(!fine)return
  for(const s of pair)for(const t of pair)screw(a,q(s*.431,t*.307,.031),b,.021)
  for(let j=0;j<9;j++)g.box(steel,[-.381+j*.088,2.016,.364],[.047,.014,.019],.003)
  for(const s of pair)g.box(nickel,[-.308,.467+s*.111,.184],[.069,.119,.066],.009)
  cover(a,slate,[.011,1.517,-.367],back,.546,.546,.109,.056)
  vents(a,[.011,1.574,-.367],back,.372,.163,7)
  rust(a,[-.17,.271,.197],nose,.071,.019,204)
  fretting(a,[-.104,1.309,.229],nose,.261,.014,9,132)
  bleed(a,[.411,1.15,.226],nose,.137,.049,174)
}

// Dust makes a closed rail printer unreliable. A pair of drums holds the
// printed schedule taut. Push a blank stub into the manual embossing head.
function roller(a:Yard) {
  const {g,n,fine,tube}=a
  cover(a,fired,[0,.064,-.132],top,1.025,.459,.064,.039)
  cover(a,cast,[0,.098,-.101],top,.197,.228,.067,.024)
  g.pipe(copper,[0,.074,-.129],[-.272,1.033,-.164],.034,n)
  for(const s of pair) {
    const x=.416*s
    cover(a,gun,[x,.116,-.094],top,.173,.434,.067,.027)
    g.beam(copper,[x,.072,.047],[x,1.429,-.133],.082,.065,.009)
    g.beam(steel,[x,.079,-.273],[x,.827,-.061],.061,.069,.008)
    g.pipe(steel,[x,1.033,-.121],[x,2.061,-.173],.032,n)
    for(const j of [0,1,2])g.band(cast,[x,.336+j*.244,.013-j*.034],-.053,.057,.068,0,.008,n)
    g.pipe(cast,[x,1.341,-.122],[x*1.22,2.031,.273],.016,n)
    if(fine)for(const z of [-.224,.086])screw(a,[x,.116,z],top,.036)
  }
  g.pipe(steel,[-.42,.519,-.039],[.413,.519,-.039],.029,n)
  g.beam(oldRed,[.379,.229,-.126],[-.051,.925,-.129],.047,.026,.007)
  cover(a,gun,[.088,.525,-.006],nose,.287,.114,.057)
  plate(a,[.088,.525,-.006],nose,.201,'B12',411)
  if(fine)for(const s of pair)for(const j of [0,1,2]) {
    const x=.416*s,y=.336+j*.244,z=.013-j*.034
    g.band(zinc,[x,y,z],-.031,.028,.07,.057,.003,n)
    screw(a,[x,y,z+.07],nose,.022)
  }
  g.box(ink,[0,1.541,-.126],[.826,.752,.113],.029)
  g.box(wax,[0,1.538,-.025],[.688,.663,.097],.007)
  for(const s of pair) {
    g.box(copper,[s*.387,1.529,-.069],[.079,.868,.22],.027)
    for(const y of [1.191,1.863]) {
      const p:V=[s*.406,y,-.066]
      g.band(cast,p,-.046,.049,.083,0,.007,n)
      bearing(a,[s*.447,y,-.066],side(s),.062)
    }
  }
  for(const y of [1.191,1.863]) {
    g.band(linen,[0,y,-.067],-.357,.359,.094,0,.007,fine?28:10)
    for(const x of [-.277,-.261,.253])g.band(steel,[x,y,-.067],-.005,.006,.096,.085,0,n)
  }
  g.box(oldRed,[0,1.731,.023],[.627,.095,.013],.003)
  stamp(a,[-.14,1.731,.0295],nose,'DEPOT',.061,chalk)
  stamp(a,[.199,1.731,.0295],nose,'R1',.063,paper)
  for(const [i,[line,station,time]] of travel.entries()) {
    const y=1.601-i*.112
    const stock=i===1?oldRed:ink
    stamp(a,[-.236,y,.0235],nose,line,.064,stock)
    stamp(a,[-.018,y,.0235],nose,station,.049,ink)
    stamp(a,[.234,y,.0235],nose,time,.06,stock)
    g.box(ink,[0,y-.049,.0238],[.604,.003,.0013])
    if(fine)for(const s of pair)g.box(ink,[.166*s,y,.0237],[.002,.092,.001])
  }
  // Cross shafts, a tensioned weather hood, and its lashed edge.
  for(const j of pair)g.pipe(copper,[-.559,2.052,.316*j],[.557,2.052,.316*j],.024,n)
  for(const s of pair)tube(steel,[[s*.421,1.722,-.156],[s*.502,2.052,-.315],[s*.509,2.054,.319]],.021,.064)
  const cloth=(u:number,v:number):V=>[(u-.5)*1.089,2.069+.046*Math.sin(Math.PI*v)-.022*Math.sin(3*u)*Math.sin(4*v),
    (v-.5)*.64]
  skin(a,linen,ink,(u,v)=>cloth(u,1-v),17,12,.012)
  if(fine)for(const t of [.024,.136,.801,.958])skin(a,t<.2?pitch:oldRed,linen,(u,v)=>add(cloth(t+.021*u,1-v),[0,.004,0]),2,12,.007)
  // The ticket punch has a bench lever and a visible spindle.
  cover(a,copper,[-.067,1.027,.117],nose,.754,.187,.292,.026)
  cover(a,steel,[-.081,.904,.129],nose,.511,.107,.274,.021)
  cover(a,oldRed,[-.149,1.023,.184],nose,.354,.154,.105,.019)
  stub(a,[-.149,1.018,.199])
  g.pipe(steel,[.162,1.019,.071],[.176,1.017,.209],.038,n)
  bearing(a,[.176,1.017,.201],nose,.067)
  g.beam(cast,[.18,1.017,.21],[.41,.883,.211],.047,.029,.008)
  g.pipe(pitch,[.41,.883,.186],[.41,.883,.378],.026,n)
  plate(a,[-.072,.908,.129],nose,.161,'PUNCH',837)
  if(!fine)return
  g.box(gun,[0,1.529,-.185],[.711,.607,.033],.017)
  vents(a,[0,1.622,-.2015],back,.53,.184,7)
  for(const s of pair) {
    for(const h of [1.331,1.661])screw(a,[s*.387,h,.041],nose,.024)
    for(let j=0;j<6;j++)g.band(pitch,[s*.491,2.052,.316],j*.006,j*.006+.004,.03,.021,0,9)
  }
  chip(a,[.098,1.091,.117],nose,.106,.017,184)
  fretting(a,[-.202,1.082,.184],nose,.171,.009,9,395)
  bleed(a,[.387,1.602,.041],nose,.13,.018,819)
}

export function timetable(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)winter(a)
  else if(a.dust)roller(a)
  else flips(a)
}
