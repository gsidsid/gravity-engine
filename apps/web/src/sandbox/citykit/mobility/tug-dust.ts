// Six-wheel brine shuttle. Twin interchangeable water cells carry the
// payload low in the frame. A perforated thermal shield shades the fittings
// and feeds the high dust intake without closing the service walk.
import { type V,type Axes,X,Y,Z,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,clock,dark,die,gun,ram,rect,rivet,screw,side,steel,top } from './machining.ts'
import { amber,ash,chalk,docket,flake,primer,scale,tar,tin } from './fleet.ts'
import { gauge,stamp } from './waybill.ts'
import { bleed,fretting,rust } from './yardwear.ts'
import { sector } from './sectors.ts'
const salt=metal.ceramic(0x9d8d79),field=metal.satin(0x765442)
const paint=metal.enamel(0x774632),slate=metal.carbon(0x3d3835),wrap=metal.cord(0x5d4939)
const axle:Axes=[X,Y,Z]

function tanks(a:Yard){
  const {g,m,fine,tube}=a,n=fine?34:10
  for(const s of pair) {
    const x=s*.315,p:V=[x,1.188,-.318]
    const b=side(s)
    g.turn(s===1?salt:ash,p,[[-.774,0],[-.773,.096],[-.753,.175],[-.702,.236],
      [-.661,.273],[-.584,.289],[-.486,.297],[.501,.297],[.583,.284],[.655,.246],
      [.719,.183],[.751,.063],[.751,0]],n,nose)
    for(const d of pair) {
      const z=.407*d
      g.band(s===d?field:gun,p,z-.039,z+.041,.316,.28,.005,n,nose)
      g.box(cast,[x,.919,z-.318],[.555,.215,.146],.022)
      for(const k of pair){
        g.beam(scale,[x+.228*k,.874,z-.318],[x+.278*k,1.092,z-.318],.054,.066,fine?.005:0)
        if(fine)g.pipe(steel,[x+.212*k,.866,z-.318],[x+.292*k,1.237,z-.318],.014,12)
      }
      if(!fine)continue
      for(let i=0;i<9;i++) {
        const q=clock(nose,.091+i*.365)
        const u:Axes=[q[1],q[2],q[0]]
        screw(a,at(p,q,.315,0,z),u,.023)
      }
    }
    const cap:V=[x,1.188,-1.107]
    g.band(gun,cap,-.087,.03,.142,.021,.009,fine?23:7,back)
    g.band(tin,cap,.024,.052,.108,0,.006,fine?18:6,back)
    g.band(dark,cap,.046,.096,.078,0,.005,fine?19:6,back)
    g.pipe(steel,[x,1.141,-1.184],[x,.972,-1.219],.048,fine?18:6)
    const topValve:V=[x,1.467,-.531]
    g.turn(wrap,topValve,[[-.042,0],[-.042,.116],[.042,.118],[.068,.091],
      [.111,.084],[.114,0]],fine?19:8,top)
    g.band(steel,topValve,.095,.131,.128,.058,.006,fine?26:8,top)
    g.band(scale,topValve,.117,.147,.074,0,.006,fine?14:6,top)
    if(!fine)continue
    // The longer portion of the jacket has scars around the handhole.
    for(let j=0;j<10;j++){
      const q=clock(top,tau*j/10)
      screw(a,at(topValve,q,.104,0,.131),q,.021)
      const k=clock(back,tau*j/10)
      rivet(a,at(cap,k,.124,0,.03),k,.009)
    }
    const c:V=[s*.624,1.208,-.352]
    die(a,slate,c,b,rect(.497,.201),.066,.017)
    stamp(a,at(c,b,0,.023),b,s===1?'BRINE':'RINSE',.081,chalk)
    for(let i=0;i<7;i++)g.box(i===5?amber:tin,at(c,b,.04*i-.119,-.057,.001),[.004,.029,.011],0,b)
    rust(a,at(c,b,.19,-.033),b,.059,.091,s+141)
    g.pipe(primer,[s*.563,1.27,-.161],[s*.584,1.299,-.101],.041,14)
    for(const y of [1.091,1.277]) {
      tube(m.trim,[[s*.424,y,-.927],[s*.678,y,-.903],
        [s*.676,y,.257],[s*.52,y,.348]],.017,.082)
    }
    tube(dark,[[x,1.561,-.489],[x,1.61,-.172],[s*.386,1.553,.103],
      [s*.419,1.374,.252],[s*.412,1.189,.427]],.023,.087)
  }
  g.pipe(steel,[-.42,.976,-1.212],[.426,.976,-1.212],.043,fine?19:8)
  g.box(field,[0,.945,-1.211],[.484,.128,.117],.017)
  docket(a,[0,.952,-1.281],back,.39,.092,'PV 21')
}

function carriage(a:Yard){
  const {g,m,fine,tube}=a
  for(const s of pair){
    const x=s*.726,b=side(s)
    g.box(gun,[x,.788,.036],[.094,.122,2.311],.009)
    g.box(field,[x,.854,-.336],[.134,.087,1.598],.013)
    tube(steel,[[x,.808,-1.078],[x,1.362,-1.083],[x,1.49,-.918],
      [x,1.484,.206],[x,1.331,.337],[x,.787,.347]],.032,.077)
    for(const k of pair){
      const z=-.338+k*.524
      g.beam(flake,[x,.803,z],[x,1.477,z+.033],.041,.054,.005)
      g.beam(steel,[x,.827,z],[x,1.126,z+.148],.027,.032,.003)
      if(!fine)continue
      const c:V=[s*.789,.852,z]
      die(a,ash,c,b,rect(.156,.123),.043,.009)
      for(const d of pair)screw(a,at(c,b,.043*d,0),b,.023)
      bleed(a,at(c,b,.036,-.017),b,.038,.023,s+k+33)
    }
    // Wheel lips are concentric with the drums, with a clear service gap.
    for(const z of [-.862,-.112,.783]) {
      sector(a,paint,[s*.643,.327,z],axle,[[-.157,.348],[-.153,.369],[.151,.369],[.157,.348]],-.753,.814,19)
      for(const k of pair) {
        const y=.609
        g.beam(steel,[x,y,z+.213*k],[x,.8,z+.271*k],.043,.051,.004)
        if(fine) {
          const p:V=[s*.759,.761,z+.251*k]
          g.box(scale,p,[.073,.092,.112],.011,b)
          screw(a,at(p,b,0,0,.0365),b,.023)
        }
      }
    }
    if(!fine)continue
    g.pipe(m.trim,[x,.689,-.793],[x,.704,.963],.019,14)
    tube(wire,[[x,.853,-.836],[s*.792,.834,-.579],[s*.791,.818,-.023],[s*.797,.939,.376],
      [s*.617,1.122,.483]],.013,.072)
    fretting(a,[s*.793,.872,-.424],b,.387,.014,11,813+s)
  }
  // Wind deflector slats face the exhaust. The outer ribs remain open.
  for(const z of [-.968,.231]) {
    g.beam(slate,[-.734,1.384,z],[.121,1.715,z],.071,.081,.009)
    g.beam(slate,[.119,1.715,z],[.734,1.401,z],.074,.089,.009)
    g.beam(steel,[-.722,1.382,z],[-.441,1.703,z],.05,.066,.005)
  }
  for(let j=0;j<4;j++){
    const x=-.416+.233*j,y=1.707+.014*j
    g.box(j===2?ash:field,[x,y,-.385],[.208,.051,1.428],.011)
    if(!fine)continue
    for(const z of [-.938,.211]) {
      g.box(tin,[x,y+.026,z],[.127,.024,.094],.003)
      screw(a,[x,y+.038,z],top,.029)
    }
    rust(a,[x-.024,y+.0255,-.46],top,.11,.424,930+j)
  }
  g.beam(gun,[-.487,1.741,-.965],[.323,1.783,-.965],.053,.061,fine?.005:0)
  g.beam(gun,[-.487,1.741,.235],[.331,1.783,.235],.052,.063,fine?.005:0)
}

function pump(a:Yard) {
  const {g,m,tube,fine}=a,n=fine?22:8
  const p:V=[-.32,1.132,.754]
  g.box(ash,[-.028,.922,.758],[1.166,.28,.637],.043)
  g.turn(field,p,[[-.316,0],[-.303,.237],[-.116,.246],[.358,.244],
    [.472,.191],[.539,.126],[.609,.088],[.609,0]],n,top)
  g.band(gun,p,.257,.369,.268,.194,.009,n,top)
  g.band(steel,p,.546,.636,.134,.083,.011,n,top)
  g.band(tar,p,.596,.692,.171,0,.021,n,top)
  g.box(slate,[.232,1.099,.74],[.421,.493,.546],.028)
  g.box(flake,[.252,1.214,.916],[.501,.439,.332],.019)
  const o:V=[.262,1.233,1.116]
  die(a,gun,o,nose,rect(.427,.341),.076,.024,fine?3:1)
  gauge(a,at(o,nose,-.079,.056,.044),nose,.087)
  docket(a,at(o,nose,.108,.058,.011),nose,.161,.101,'PSI',field)
  tube(cast,[[.348,1.343,.723],[.351,1.621,.633],[-.193,1.617,.539],[-.29,1.496,.682]],.052,.104)
  tube(steel,[[.43,1.079,.632],[.602,1.118,.733],[.6,.937,1.101],[.274,.818,1.138]],.054,.132)
  g.box(tar,[0,.769,1.204],[.782,.246,.163],.024)
  g.box(amber,[-.133,.822,1.273],[.349,.032,.042],.006)
  g.box(dark,[-.114,.746,1.29],[.412,.084,.047],.009)
  g.box(m.glow,[-.118,.742,1.313],[.366,.027,.016],.003)
  if(!fine)return
  for(let j=0;j<21;j++){
    const q=clock(top,j*tau/21)
    g.beam(j%4?ash:steel,at(p,q,.248,0,-.028),at(p,q,.243,.026,.298),.026,.037,.003)
  }
  // Pressure bleed and a battered access hatch ahead of the intake.
  const exhaust:V=[-.32,1.769,.754]
  g.band(steel,exhaust,.031,.064,.108,.065,.005,21,top)
  g.band(ash,exhaust,.017,.058,.071,0,.004,8,top)
  for(let i=0;i<6;i++) {
    const b=clock(top,tau*i/6)
    screw(a,at(exhaust,b,.084,0,.064),b,.019)
  }
  const hatch:V=[.263,1.438,.91]
  die(a,scale,hatch,top,rect(.323,.234),.053,.009)
  for(const d of pair)for(const s of pair)rivet(a,at(hatch,top,d*.139,s*.094),top,.011)
  tube(steel,[at(hatch,top,-.072,0),at(hatch,top,-.073,0,.068),
    at(hatch,top,.08,0,.068),at(hatch,top,.08,0)],.014,.025)
  rust(a,at(hatch,top,.03,.084),top,.158,.039,96)
  for(const d of pair){
    const p:V=[d*.639,.927,.804]
    die(a,field,p,side(d),rect(.511,.143),.052,.009)
    for(let i=0;i<9;i++){
      g.box(i===6?amber:gun,at(p,side(d),-.174+.043*i,0,.007),[.027,.017,.079],.002,side(d))
    }
  }
  for(let i=0;i<6;i++) {
    const q=at(o,nose,-.152+.061*i,-.088,.003)
    g.box(i===3?primer:cast,q,[.028,.071,.026],.004)
    rivet(a,at(q,nose,0,.016,.013),nose,.009)
  }
  tube(wire,[[.529,1.144,.968],[.617,1.24,.766],[.622,1.291,.43],[.512,.927,.266]],.028,.077)
  tube(m.trim,[[-.382,1.487,.913],[-.509,1.398,1.146],
    [-.53,.963,1.174],[-.282,.938,1.023]],.027,.075)
  for(const s of pair){
    ram(a,[s*.558,.537,1.219],[s*.547,.887,1.02],.04,scale,6)
    g.pipe(steel,[s*.561,.655,1.144],[s*.639,.986,1.037],.043,15)
    g.box(gun,[s*.646,.978,1.041],[.136,.081,.105],.011)
    g.box(amber,[s*.653,.977,1.097],[.083,.038,.019],.004)
  }
  stamp(a,[.214,.788,1.2855],nose,'92',.068,chalk)
  rust(a,[.211,.719,1.2855],nose,.141,.037,49)
  const f:V=[.466,1.112,.729]
  die(a,paint,f,side(1),rect(.42,.29),.093,.019)
  for(let j=0;j<5;j++)g.box(tar,at(f,side(1),.024,.093-j*.043,.006),[.022,.281,.018],.003,side(1))
}
export function tugDust(a:Yard) {
  tanks(a)
  carriage(a)
  pump(a)
}
