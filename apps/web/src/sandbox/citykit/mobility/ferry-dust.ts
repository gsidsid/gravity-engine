// Brine cut hauler. Split buoyancy tanks under a reinforced flat. A
// scrubber occupies an entire end, balanced by a fold-down freight screen.
// The raked sun blades sit above a web of salvaged jack arms.
import { type Axes,type V,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,charcoal,clock,dark,die,gun,ivory,mix,
  oxide,ram,rect,rivet,screw,shade,side,steel,top,type XY } from './machining.ts'
import { gauge,stamp } from './waybill.ts'
import { bleed,fretting,rand } from './yardwear.ts'
import { bitt,launchSeat } from './dockside.ts'
import { floatation } from './floatation.ts'

const baked=metal.enamel(0x78503a), reed=metal.grit(0x6a5b42)
const dull=metal.satin(0x68574b), manganese=metal.carbon(0x252427)
const shale=metal.grit(0x47413b)
const heat=metal.enamel(0xb07632), salt=metal.ceramic(0xaca48f)

function windward(a:Yard) {
  const {m,g,fine,tube}=a
  const b=side(-1), x=-1.772
  g.box(manganese,[x,1.229,-.008],[.383,1.423,2.824],fine?.04:.009)
  const casing:XY[]=[[-1.254,-.846],[1.193,-.853],[1.317,-.683],[1.198,.377],
    [.862,1.105],[-1.06,1.102],[-1.291,.764]]
  const p:V=[-1.961,1.745,-.071]
  if(fine)die(a,baked,p,b,casing,.361,.068,4)
  else g.box(baked,[-1.782,1.786,0],[.389,1.938,2.264],.063)
  const collar:V=[-1.988,1.786,-.241]
  g.turn(manganese,collar,[[-.15,.66],[-.031,.821],[.034,.812],[.085,.793],
    [.096,.724],[.022,.663],[.016,0]],fine?46:14,b)
  g.band(steel,collar,.074,.117,.784,.697,.011,fine?48:14,b)
  g.band(dull,collar,.039,.142,.244,0,.016,fine?22:8,b)
  for(let j=0;j<(fine?14:6);j++){
    const q=clock(b,j*tau/(fine?14:6))
    g.beam(j===4?ash:cast,at(collar,q,.198,0,.06),at(collar,q,.709,.149,.066),.038,.127,fine?.007:0)
    if(fine){
      screw(a,at(collar,q,.742,0,.117),b,.031)
      rivet(a,at(collar,q,.22,0,.142),b,.011)
    }
  }
  g.band(gun,collar,.127,.153,.169,.091,.006,fine?20:7,b)
  const shunt:V=[-1.705,1.413,1.238]
  g.turn(dull,shunt,[[-.783,0],[-.775,.266],[-.617,.322],[.283,.306],
    [.431,.259],[.468,.168],[.499,.147],[.499,0]],fine?30:8,top)
  g.box(manganese,[-1.685,1.917,1.269],[.396,.372,.336],.024)
  g.pipe(steel,[-1.677,2.014,1.281],[-1.678,2.714,1.281],.116,fine?18:6)
  g.pipe(m.frame,[-1.68,2.62,1.28],[-1.68,2.825,1.28],.148,fine?18:6,.198)
  if(!fine)return
  // Directional mesh across the inlet is held away from the blades.
  for(let j=-8;j<=8;j++){
    const v=.079*j,w=Math.sqrt(.725**2-v*v)
    g.pipe(charcoal,at(collar,b,v,-w,.119),at(collar,b,v,w,.119),.014,8)
    if(j%3===0)g.pipe(steel,at(collar,b,-w,v,.131),at(collar,b,w,v,.131),.017,9)
  }
  for(let j=0;j<9;j++){
    const z=1.115-j*.184
    const c:V=[-1.974,.829,z]
    die(a,j===3?dull:gun,c,b,rect(.161,.293),.053,.007,2)
    g.box(ash,at(c,b,0,-.026,.006),[.019,.124,.142],0,b)
    screw(a,at(c,b,0,.108),b,.018)
  }
  for(let j=0;j<24;j++){
    const q=clock(top,tau*j/24)
    g.beam(j%5?dull:ash,at(shunt,q,.298,0,.32),at(shunt,q,.322,0,-.621),.031,.037,.003)
  }
  for(const y of [-.569,-.348,.211,.304])g.band(steel,shunt,y-.041,y+.033,.356,.287,.005,26,top)
  const hatch:V=[-1.685,1.268,1.575]
  die(a,manganese,hatch,nose,rect(.391,.618),.113,.043,4)
  gauge(a,at(hatch,nose,0,.153,.027),nose,.126)
  stamp(a,at(hatch,nose,0,-.051),nose,'AIR',.067,salt)
  for(let j=0;j<4;j++)g.box(j===1?heat:cast,at(hatch,nose,0,-.134-j*.031),[.286,.012,.025],.003)
  g.box(shade,[-1.693,2.801,1.283],[.331,.103,.326],.014)
  for(let j=0;j<5;j++)g.band(oxideScale,[-1.678,2.31,1.281],.061*j,.061*j+.034,.166,.108,.003,18,top)
  tube(dark,[[-1.885,2.044,1.325],[-2.014,2.186,1.148],[-2.048,2.496,.795],
    [-1.948,2.664,.525],[-1.775,2.697,.342]],.036,.142)
  for(const d of pair) {
    g.pipe(steel,[-1.939,1.208+d*.754,-1.388],[-1.553,1.234+d*.754,-1.382],.063,14)
    screw(a,[-1.939,1.208+d*.754,-1.388],b,.044)
  }
  const marker:V=[-1.99,2.637,-.223]
  die(a,shale,marker,b,rect(1.277,.217),.062,.009,2)
  stamp(a,marker,b,'PURGE 6',.117,tape)
  fretting(a,at(marker,b,.035,.089),b,.961,.018,15,541)
}
const oxideScale=metal.satin(0x604334),ash=metal.grit(0x594e43),tape=metal.ceramic(0xb0a489)

function freightWing(a:Yard) {
  const {g,m,tube,fine}=a,b=side(1),x=1.861
  g.box(gun,[x,.774,-.041],[.113,.507,2.961],.023)
  for(const d of pair) {
    g.beam(baked,[x,.553,1.403*d],[x,1.759,1.361*d],.09,.117,fine?.009:0)
    g.pipe(steel,[x,1.047,d*.714],[x,1.528,d*.714],.038,fine?14:6)
  }
  g.pipe(steel,[x,1.692,-1.364],[x,1.692,1.377],.057,fine?16:6)
  g.pipe(charcoal,[x,1.192,-1.34],[x,1.192,1.365],.043,fine?16:6)
  // Broad hinge knuckles separate two lift-out sections of screen.
  for(const d of pair){
    const p:V=[x,1.149,d*.686]
    tube(m.trim,[at(p,b,-.62,.507,.057),at(p,b,-.62,-.11,.057),
      at(p,b,.62,-.11,.057),at(p,b,.62,.507,.057)],.027,.063)
    g.pipe(steel,at(p,b,-.604,.484,.057),at(p,b,.615,.484,.057),.024,fine?14:6)
    g.beam(m.frame,at(p,b,.061,.486,0),at(p,b,-.051,-.32,0),.064,.066,fine?.007:0)
    if(!fine)continue
    for(let j=-5;j<=5;j++) {
      const u=j*.103
      g.pipe(j%2?cast:wire,at(p,b,u,-.104,.057),at(p,b,u,.48,.057),.009,8)
    }
    for(let j=0;j<5;j++){
      const y=j*.101-.01
      g.pipe(steel,at(p,b,-.617,y,.065),at(p,b,.617,y,.065),.008,8)
    }
    for(const s of pair) {
      const c=at(p,b,s*.423,-.149,.095)
      die(a,dull,c,b,rect(.216,.229),.096,.017,3)
      g.band(steel,c,-.131,.128,.048,.027,.003,16,nose)
      screw(a,at(c,b,0,-.076),b,.022)
    }
    g.beam(heat,at(p,b,-.336,.52,-.018),at(p,b,.293,.52,-.018),.046,.056,.004)
  }
  if(!fine)return
  const c:V=[1.944,.753,.143]
  die(a,baked,c,b,rect(2.304,.267),.063,.014,3)
  stamp(a,at(c,b,-.4,.026),b,'FRT 6',.141,ivory)
  for(let j=0;j<13;j++){
    const point=at(c,b,.263+.059*j,0)
    g.box(j%3?shade:heat,point,[.022,.032,.146],.002,clock(b,.153))
  }
  bleed(a,at(c,b,-1.004,.061),b,.166,.084,932)
  fretting(a,at(c,b,-.33,-.106),b,1.351,.013,23,531)
  for(const d of pair) {
    g.band(steel,[x,1.692,d*1.281],-.073,.068,.073,.043,.005,18,nose)
    ram(a,[1.929,.678,d*1.385],[1.938,1.478,d*.62],.047,oxideScale,9)
  }
}
// Seven independent staggered slats. The windward leaves are narrow to
// spill pressure, and their trailing edges end short of the lifting jig.
function blinds(a:Yard) {
  const {g,m,fine,tube}=a
  for(const z of [-1.301,1.294]) {
    const atFloor:V=[1.713,.55,z],bend:V=[1.789,1.642,z],apex:V=[1.402,3.056,z*.815]
    g.beam(manganese,atFloor,bend,.137,.138,fine?.013:0)
    g.beam(baked,bend,apex,.116,.14,fine?.009:0)
    g.beam(steel,[1.772,.938,z],[1.418,2.848,z*.829],.06,.077,fine?.007:0)
    g.beam(manganese,[-1.668,2.713,z*.84],apex,.138,.121,fine?.018:0)
    g.pipe(forgedEdge,[1.412,3.054,z*.814],[1.968,3.103,z*.811],.039,fine?13:6)
    if(!fine)continue
    for(const p of [bend,apex]){
      const b=side(1)
      die(a,gun,at(p,b,0,0,.113),b,rect(.339,.223),.097,.023)
      for(const d of pair)screw(a,at(p,b,.104*d,0,.113),b,.031)
      g.pipe(steel,at(p,b,0,0,-.118),at(p,b,0,0,.149),.064,16)
      g.band(heat,p,.119,.158,.068,.039,.002,16,b)
    }
    ram(a,[1.823,1.909,z*.934],[1.714,2.667,z*.861],.046,m.frame,6)
    g.beam(steel,[1.761,2.65,z*.854],[1.436,2.721,z*.846],.074,.066,.004)
  }
  g.beam(steel,[-1.314,2.753,-1.476],[-1.314,2.753,1.439],.083,.112,fine?.009:0)
  g.beam(baked,[1.865,3.091,-1.429],[1.865,3.091,1.437],.084,.124,fine?.01:0)
  const noise=rand(346)
  for(let j=0;j<7;j++){
    const x=-.979+.431*j, y=2.99+.106*x
    const phi=.142+.029*noise(),q:Axes=[[Math.cos(phi),-Math.sin(phi),0],[Math.sin(phi),Math.cos(phi),0],[0,0,1]]
    // Express blade depth along z. Its stock has an offset downturned lip.
    const o:V=[x,y,-.138+j*.021]
    const coat=j===2?gun:mix(reed,dull,.22+noise()*.63)
    g.box(coat,o,[.409,.055,2.727],fine?.008:.004,q)
    g.beam(steel,[x-.166,y-.11,-1.26],[x-.166,y-.11,1.21],.148,.044,fine?.007:0)
    g.beam(manganese,[x-.175,y-.11,-1.125],[x-.19,y-.161,1.09],.053,.051,fine?.005:0)
    if(!fine)continue
    for(const d of pair){
      const z=o[2]+1.215*d
      const clip:V=[x+.036,y+.038,z], seating:Axes=[q[1],q[2],q[0]]
      g.box(cast,clip,[.263,.038,.086],.004,q)
      screw(a,at(clip,seating,0,.016,.019),seating,.024)
      g.pipe(steel,[x+.127,y-.022,z],[x+.127,y-.159,z],.026,14)
      g.box(gun,[x-.148,y-.063,z],[.109,.165,.153],.009)
    }
    const edge:Axes=[q[1],q[2],q[0]]
    fretting(a,at(o,edge,0,.153,.0275),edge,.758,.018,17,j+120)
  }
  g.box(ash,[-.202,2.821,1.138],[1.744,.203,.171],fine?.006:0)
  g.box(dark,[-.184,2.825,1.214],[1.613,.179,.084],fine?.007:0)
  if(fine) {
    stamp(a,[-.184,2.829,1.256],nose,'LOW WATER',.135,ivory)
    for(const s of pair){
      const x=-.186+.702*s
      tube(dark,[[x,2.831,1.178],[x,2.732,.964],[x-.131,2.763,.731],[x-.148,2.897,.638]],.017,.063)
    }
  } else g.box(heat,[-.186,2.822,1.254],[1.311,.053,.014])
}

function deckhouse(a:Yard) {
  const {g,m,fine,tube}=a
  g.box(ash,[-.011,.807,-1.43],[3.739,.531,.169],.017)
  for(const x of [-1.088,-.366,.363,1.137])launchSeat(a,[x,.5625,-.948])
  for(const s of pair) {
    const x=s*1.417
    g.pipe(steel,[x,1.031,-1.397],[x,1.709,-1.39],.041,fine?12:7)
    g.box(gun,[s*1.201,.801,1.424],[1.052,.544,.141],.026)
    tube(steel,[[s*.721,.722,1.449],[s*.721,1.535,1.449],[s*1.797,1.535,1.449],
      [s*1.797,.591,1.391]],.042,.113)
    g.pipe(cast,[s*.724,1.277,1.452],[s*1.747,1.277,1.452],.029,fine?14:7)
    if(fine) {
      const u=s*1.074
      die(a,shale,[u,.823,1.497],nose,rect(.683,.359),.027,.013)
      for(let j=-2;j<=2;j++) {
        const x=u+.112*j
        g.box(j===-2?heat:dull,[x,.845,1.508],[.066,.255,.061],.006)
        screw(a,[x,.916,1.5385],nose,.018)
        bleed(a,[x,.887,1.5385],nose,.123,.026,j+190)
      }
      fretting(a,[u,.676,1.497],nose,.596,.013,13,410)
      tube(wire,[[s*.728,1.33,1.454],[s*1.279,1.154,1.426],[s*1.637,1.349,1.449]],.015,.094)
      g.box(m.frame,[s*.708,1.366,1.462],[.119,.224,.116],.016)
      g.box(m.glow,[s*.708,1.367,1.519],[.051,.093,.014],.003)
    }
  }
  g.pipe(steel,[-1.734,1.678,-1.384],[1.789,1.678,-1.384],.035,fine?14:6)
  g.box(manganese,[.114,1.365,-1.408],[2.807,.648,.087],.011)
  const b=back,p:V=[.099,1.463,-1.469]
  if(fine) {
    die(a,baked,p,b,rect(2.231,.292),.084,.009,2)
    stamp(a,p,b,'TOW 62',.17,salt)
    for(const s of pair) {
      g.box(m.trim,at(p,b,s*.979,0),[.011,.192,.186],0,b)
      screw(a,at(p,b,s*.979,0,.005),b,.033)
    }
    const noise=rand(28)
    for(let j=0;j<9;j++){
      const x=-1.23+.307*j
      tube(j===3?ash:gun,[[x,1.027,-1.324],[x,1.571+noise()*.099,-1.311],
        [x+.178,1.672,-1.388]],.017,.063)
    }
  }
  bitt(a,[1.496,.5625,.64])
  // Top-entry compact coin box in a deep dust hood.
  const reader:V=[-.917,1.654,1.443]
  g.box(m.frame,reader,[.351,.358,.217],fine?.014:.004)
  g.box(steel,at(reader,nose,0,.184,.086),[.382,.037,.292],.01)
  g.box(m.glass,at(reader,nose,0,.018,.11),[.246,.186,.024],.009)
  if(fine) {
    stamp(a,at(reader,nose,0,.056,.122),nose,'ZONE',.048,m.glow)
    g.box(oxide,at(reader,nose,.019,-.041,.126),[.159,.026,.017],.003)
    g.box(shade,at(reader,nose,0,-.121,.106),[.227,.021,.023])
    tube(steel,[[-1.022,1.594,1.419],[-1.113,1.275,1.369],
      [-1.234,1.101,1.323],[-1.294,.836,1.417]],.026,.062)
  }
  a.w.lamp([-.148,2.674,.966],0xffca8f,1.1,-.19)
}
const forgedEdge=metal.satin(0x806754)

export function ferryDust(a:Yard) {
  floatation(a)
  windward(a)
  freightWing(a)
  blinds(a)
  deckhouse(a)
}
