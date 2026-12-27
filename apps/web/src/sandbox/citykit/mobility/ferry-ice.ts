// Municipal freeze-line car. A deep sill and polygonal end bulkheads
// carry the two-piece insulated roof. The canopy air plenum is above the
// crossing rather than occupying one of the wheelchair turning pockets.
import { type V,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,cast,charcoal,clock,dark,die,gun,ivory,nickel,oxide,
  rect,rivet,screw,shade,side,steel,top,type XY } from './machining.ts'
import { stamp,gauge } from './waybill.ts'
import { bleed,fretting } from './yardwear.ts'
import { floatation } from './floatation.ts'
import { launchSeat } from './dockside.ts'

const seal=metal.elastic(0x14181b),gray=metal.enamel(0x424c52)
const frost=metal.ceramic(0x818481)
const screen=metal.glass(0x243e4c),ash=metal.grit(0x3d3b36)
const enamelRepair=metal.enamel(0x605b4c),tell=metal.optic(0xe9ba7e)

function end(a:Yard,s:number) {
  const {g,m,fine}=a,b=side(s),x=s*1.923
  const atHeight=(u:number,h:number,d=0)=>at([x,0,0],b,u,h,d)
  // Back-raked break above the windscreen, doubled forward corner,
  // sacrificial rubbing strip on the opposite side of the sight line.
  const section:[number,number,number,number,number,number][]=[
    [.551,1.438,.124,.071,0,s*1.864],[.906,1.483,.125,.047,0,s*1.869],
    [1.327,1.502,.116,.032,0,s*1.901],[1.471,1.469,.093,.033,0,s*1.874],
    [2.421,1.361,.089,.048,-.018,s*1.84],[2.722,1.153,.127,.064,-.019,s*1.826],
    [2.868,1.017,.148,.072,-.044,s*1.798],
  ]
  g.loft(gray,section,[0,0,0],[[0,1,0],[0,0,1],[1,0,0]])
  const blister:XY[]=[[-1.463,.789],[-1.372,.608],[1.231,.577],[1.46,.947],
    [1.429,1.356],[-1.401,1.355]]
  if(fine)die(a,frost,[s*2.043,0,0],b,blister,.092,.028,3)
  else g.box(frost,[s*1.984,1.015,0],[.118,.666,2.763],.044)
  const rim:XY[]=[[-1.355,-.361],[-1.193,-.497],[1.188,-.497],[1.342,-.368],[1.254,.32],
    [.995,.522],[-1.133,.519],[-1.328,.318]]
  const c:V=[s*1.945,1.953,0]
  if(fine) {
    die(a,gun,c,b,rim,.136,.038,4)
    die(a,seal,at(c,b,0,0,.021),b,rim.map(([x,y])=>[x*.963,y*.911]),.041,.023,3)
    for(const d of pair) {
      const pane:XY[]=[[.049,-.393],[1.104,-.395],[1.207,-.311],[1.12,.258],[.974,.393],[.049,.392]]
      die(a,screen,at(c,b,0,0,.023),b,pane.map(([u,y])=>[u*d,y]),.011,.03,4)
      // Mechanical wiper parks against a primary post. The fixed shoe and
      // circumferential rail sit in the same plane as the glazing rebates.
      const hub=at(c,b,d*.138,-.34,.035)
      g.pipe(steel,hub,at(c,b,d*.138,-.34,.011),.057,18)
      g.beam(cast,hub,at(c,b,d*.603,-.093,.044),.021,.019,.003)
      g.beam(dark,at(c,b,d*.277,-.138,.04),at(c,b,d*.969,-.043,.032),.031,.017,.004)
      screw(a,hub,b,.031)
      const plate=at(c,b,.729*d,.473,.023)
      g.box(m.trim,plate,[.027,.228,.029],.003,b)
      for(const j of pair)rivet(a,at(plate,b,j*.083,0,.0135),b,.008)
    }
    g.box(steel,at(c,b,0,0,.031),[.027,.057,.941],.004,b)
    for(let i=-4;i<=4;i++)screw(a,at(c,b,0,.103*i,.0445),b,.015)
  } else {
    g.box(dark,c,[.119,2.61,1.023],.052,b)
    g.box(screen,at(c,b,0,0,.063),[.011,2.384,.846],0,b)
  }
  g.box(steel,atHeight(0,1.363,.107),[.133,2.878,.081],fine?.014:.005,b)
  g.box(gun,atHeight(0,.671,.109),[.134,2.697,.114],fine?.021:.005,b)
  if(!fine)return
  for(let j=0;j<3;j++){
    const u=(j-1)*.833
    const plate=atHeight(u,1.026,.146)
    die(a,j===2&&s<0?enamelRepair:j===1?m.inlay:gray,plate,b,rect(.772,.446),.051,.017,3)
    for(const k of pair)for(const d of pair)screw(a,at(plate,b,d*.346,k*.188),b,.026)
    for(const d of pair)bleed(a,at(plate,b,d*.346,.17),b,.202,.045,j*302+d)
    if(j!==1){
      for(let k=0;k<7;k++){
        const p=at(plate,b,0,.135-k*.044,.006)
        g.box(shade,p,[.027,.604,.019],.004,b)
        g.box(j===0&&k===4?m.trim:nickel,at(p,b,0,.009,.014),[.023,.561,.011],.002,b)
      }
    } else {
      stamp(a,at(plate,b,-.071,.056),b,'04',.201,ivory)
      g.box(m.accent,at(plate,b,0,-.109,.003),[.012,.423,.026],0,b)
      for(let j=0;j<5;j++)g.box(j===3?m.signal:cast,at(plate,b,.218,.124-.047*j,.007),[.019,.069,.023],0,b)
    }
    fretting(a,at(plate,b,-.018,-.193),b,.578,.019,21,238+j)
  }
  for(const d of pair){
    const bar=atHeight(d*1.308,.969,.141)
    g.box(gun,bar,[.111,.059,.673],.009,b)
    g.box(m.accent,at(bar,b,0,.209,.057),[.014,.044,.095],.002,b)
    g.beam(nickel,atHeight(d*1.21,2.383,.033),atHeight(d*1.025,2.685,-.037),.059,.057,.004)
  }
}

function roof(a:Yard) {
  const {g,m,fine}=a
  g.loft(m.frame,[[-1.626,1.637,.051,.031,0,2.784],[-1.461,1.79,.094,.047,0,2.797],
    [-1.046,1.912,.146,.041,0,2.873],[.811,1.921,.148,.053,0,2.896],
    [1.416,1.879,.172,.039,0,2.867],[1.618,1.783,.078,.025,0,2.807]],[0,0,0],nose)
  g.loft(frost,[[-1.606,1.629,.04,.016,0,2.864],[-1.092,1.873,.074,.032,0,2.991],
    [.742,1.87,.077,.037,0,3.042],[1.448,1.79,.086,.039,0,2.972],
    [1.62,1.748,.047,.019,0,2.837]],[0,0,0],nose)
  for(const s of pair) {
    g.box(liner,[s*.839,2.718,-.04],[.101,.108,2.344],.007)
    g.box(m.glow,[s*.839,2.664,-.09],[.046,.012,2.032])
    g.loft(liner,[[-1.095,.077,.041,.018,0,3.051],[.741,.08,.043,.012,0,3.114],
      [1.442,.077,.033,.014,0,3.046]],[s*1.517,0,0],nose)
    const vent:V=[s*.706,3.087,-.041]
    g.band(shade,vent,-.091,.071,.524,0,.018,fine?36:10,top)
    g.band(steel,vent,.032,.088,.532,.481,.007,fine?42:12,top)
    if(!fine)continue
    for(let j=0;j<12;j++){
      const q=clock(top,tau*j/12)
      g.beam(j===1?cast:ash,at(vent,q,.114,0,.068),at(vent,q,.461,.126,.073),.042,.114,.008)
      screw(a,at(vent,q,.506,0,.088),q,.018)
    }
    g.band(m.frame,vent,.055,.113,.189,0,.014,24,top)
    g.band(oxide,vent,.101,.119,.098,.068,.003,18,top)
    for(let j=-5;j<=5;j++) {
      const u=.086*j,w=Math.sqrt(.514**2-u**2)
      g.pipe(steel,at(vent,top,-w,u,.092),at(vent,top,w,u,.092),.011,10)
    }
    for(let j=0;j<10;j++) {
      const x=-1.342+.306*j,z=s*1.197
      g.beam(steel,[x,3.007,z-.122],[x,3.037,z+.121],.028,.061,.003)
    }
  }
  a.w.lamp([0,2.657,0],0xabced0,1.48,-.22)
}
const liner=metal.carbon(0x242b2e)
// Sliding insulated leaves stow in the side pockets. Captive warm bars
// hold the jambs and feed the seals. Bars stop below the roof plenum.
function lock(a:Yard,s:number) {
  const {m,g,fine,tube}=a, x=s*1.242
  g.box(liner,[x,1.647,1.366],[1.153,2.217,.179],fine?.036:.01)
  g.box(m.inlay,[x,1.312,1.44],[1.071,1.494,.106],fine?.021:0)
  g.box(gray,[s*.701,1.624,1.538],[.094,2.149,.126],fine?.016:.003)
  g.box(steel,[s*1.752,1.608,1.493],[.114,2.104,.209],fine?.013:0)
  g.box(seal,[s*.663,1.607,1.526],[.053,2.09,.106],fine?.009:0)
  const c:V=[x,1.618,1.519]
  const pane:XY[]=[[-.429,-.916],[.383,-.916],[.452,-.842],[.451,.828],[.364,.936],[-.423,.935]]
  if(fine) {
    die(a,s<0?frost:enamelRepair,c,nose,pane.map(([x,y])=>[s*x,y]),.091,.022,3)
    die(a,gun,[x,2.017,1.547],nose,[[-.344,-.421],[.224,-.421],[.351,-.313],[.351,.423],[-.344,.423]],.063,.043)
    die(a,screen,[x,2.031,1.554],nose,[[-.307,-.388],[.204,-.388],[.313,-.279],[.313,.366],[-.307,.366]],.044,.032,4)
    g.box(gun,[x,1.981,1.559],[.692,.033,.019],.003)
    for(const d of pair) {
      const u=x+d*.369
      g.box(steel,[u,1.054,1.533],[.022,.601,.046],.004)
      g.box(nickel,[s*.763,1.483+d*.293,1.594],[.188,.046,.044],.003)
      if(d===1)g.pipe(frost,[s*.759,1.108,1.599],[s*.75,1.916,1.599],.019,14)
      g.box(cast,[x,1.028+.213*d,1.529],[.584,.044,.041],.005)
      g.box(seal,[u,2.503,1.52],[.112,.049,.029],.004)
      screw(a,[u,2.503,1.5345],nose,.021)
    }
    const h:V=[x,1.444,1.558]
    die(a,liner,h,nose,rect(.769,.191),.084,.012)
    stamp(a,at(h,nose,.052,.01),nose,s<0?'KEEP':'CLEAR',.096,ivory)
    for(let j=0;j<5;j++)g.box(j===1?m.accent:cast,[x-.316,1.505-j*.03,1.56],[.069,.014,.011])
    fretting(a,at(h,nose,.045,-.082),nose,.55,.01,14,658)
    fretting(a,[x,.732,1.519],nose,.547,.015,12,34)
    for(let j=0;j<6;j++) {
      const q=x-.246+.099*j
      g.box(j%2?m.trim:shade,[q,1.044,1.523],[.057,.207,.019],.002)
      bleed(a,[q,.932,1.519],nose,.084,.031,98+j)
    }
    for(const y of [.786,2.264]) {
      const u=s*1.773
      g.box(gun,[u,y,1.496],[.233,.198,.211],.009)
      const b=side(s)
      g.turn(steel,[u,y,1.495],[[.102,.042],[.114,.089],[.163,.091],[.179,.066],[.179,0]],17,b)
      screw(a,[s*1.952,y,1.495],b,.062)
    }
    tube(steel,[[s*.722,2.311,1.492],[s*.719,2.297,1.683],
      [s*.711,1.268,1.68],[s*.703,.841,1.614],[s*.716,.789,1.56]],.028,.071)
    tube(charcoal,[[s*1.788,1.347,1.52],[s*1.918,1.432,1.551],
      [s*1.944,1.933,1.557],[s*1.769,2.257,1.513]],.023,.073)
    const lamp:V=[s*1.759,1.733,1.629]
    die(a,shade,lamp,nose,rect(.136,.326),.106,.012,2)
    for(let j=0;j<6;j++)
      g.box(j===3?steel:s<0?tell:m.signal,at(lamp,nose,0,.107-.043*j,.001),[.081,.033,.011])
  } else {
    g.box(frost,c,[.872,1.824,.068],.02)
    g.box(screen,[x,2.011,1.559],[.659,.826,.019])
    g.box(steel,[x,1.437,1.556],[.706,.112,.012])
    g.box(m.signal,[s*1.758,1.73,1.591],[.085,.252,.039])
  }
}

function services(a:Yard) {
  const {g,m,fine}=a
  g.box(gray,[0,1.664,-1.353],[3.663,2.263,.184],.028)
  g.box(liner,[0,1.811,-1.473],[3.309,1.338,.126],.049)
  g.box(screen,[0,1.813,-1.558],[3.027,1.112,.103],.039)
  for(const x of [-1.314,-.652,0])launchSeat(a,[x,.5625,-.959])
  g.box(m.frame,[1.103,1.361,-1.001],[1.032,1.611,.443],fine?.026:.007)
  g.box(steel,[1.103,1.657,-.754],[.859,.761,.081],fine?.017:0)
  g.box(m.glass,[1.103,1.701,-.705],[.689,.439,.047],fine?.009:0)
  if(!fine)return
  for(const s of pair){
    g.beam(steel,[s*1.583,.82,-1.494],[s*1.551,2.47,-1.611],.099,.117,.004)
    g.box(m.frame,[s*.529,1.819,-1.601],[.082,1.166,.086],.012)
    g.box(gun,[s*.893,.91,-1.527],[1.321,.476,.207],.009)
    for(let j=-3;j<=3;j++)g.box(cast,[s*.893,.897+j*.048,-1.624],[1.128,.019,.061],.004)
    g.box(m.accent,[s*.893,.728,-1.633],[.796,.019,.021])
  }
  gauge(a,[.923,1.704,-.623],nose,.129)
  gauge(a,[1.265,1.704,-.623],nose,.129)
  stamp(a,[1.114,1.352,-.7135],nose,'CABIN 4',.066,dark)
  for(let j=0;j<5;j++) {
    const x=.863+.125*j
    g.pipe(j===3?m.accent:cast,[x,1.215,-.807],[x,1.215,-.706],.043,12)
    screw(a,[x,1.215,-.706],nose,.026)
    a.tube(wire,[[x,.676,-.782],[x,.677,-.613],[x,.976,-.676],[x,1.197,-.734]],.018,.037)
  }
}

export function ferryIce(a:Yard) {
  const {g,m,fine}=a
  floatation(a)
  for(const s of pair){end(a,s);lock(a,s)}
  roof(a)
  services(a)
  cabinet(a)
  g.box(liner,[0,2.758,1.503],[3.562,.206,.236],fine?.017:.005)
  g.box(gray,[0,2.802,1.629],[1.636,.231,.101],fine?.011:0)
  g.box(dark,[0,2.805,1.671],[1.488,.189,.084],fine?.007:0)
  if(fine){
    stamp(a,[.083,2.813,1.713],nose,'CABLE 04',.127,m.signal)
    g.box(oxide,[-.59,2.809,1.71],[.181,.148,.013])
    g.box(ivory,[-.59,2.811,1.721],[.119,.029,.016])
    for(const s of pair) {
      const x=s*1.175
      g.box(m.frame,[x,2.757,1.671],[.671,.184,.144],.008)
      for(let j=-2;j<=2;j++) {
        g.box(j===0?m.glow:steel,[x+j*.101,2.757,1.745],[.058,.092,.019],.003)
      }
      a.tube(cast,[[s*1.672,2.788,1.513],[s*1.612,2.95,1.581],
        [s*.312,2.977,1.598],[s*.281,2.818,1.592]],.033,.083)
    }
  } else g.box(m.signal,[0,2.807,1.716],[1.294,.044,.014])
}
// Recessed timetable and safety bar inside the cold-weather cabin. Only
// the aft edge of the handrail meets the fold-up seat sweep. A path over
// one metre wide stays clear in front of the interlocked doors.
function cabinet(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair) {
    const b=side(-s),x=1.728*s
    g.box(gray,[x,1.29,.261],[.116,1.107,1.544],fine?.021:.007)
    g.box(steel,[x,1.934,.242],[.094,.19,1.719],.007)
    tube(nickel,[[x,1.263,-.43],[s*1.563,1.263,-.413],[s*1.563,1.263,.961],
      [x,1.263,.961]],.028,.059)
    g.pipe(cast,[s*1.302,.55,.813],[s*1.302,2.796,.813],.033,fine?18:6)
    g.box(gray,[s*1.284,1.113,1.178],[.518,1.123,.242],.021)
    if(!fine)continue
    g.band(m.trim,[s*1.302,.561,.813],0,.103,.069,.026,.008,20,top)
    g.band(m.accent,[s*1.302,1.51,.813],0,.147,.041,.028,.002,14,top)
    const p:V=[s*1.646,1.641,.238]
    die(a,liner,p,b,rect(1.231,.716),.088,.018,3)
    die(a,screen,at(p,b,0,.062,.012),b,rect(1.111,.441),.037,.021)
    stamp(a,at(p,b,-.22,.172,.012),b,'TRANSIT',.081,m.signal)
    for(let j=-4;j<=4;j++){
      const y=-.029+.035*Math.sin(j)
      const v=at(p,b,j*.109,y,.015)
      g.turn(j===-2?tell:ivory,v,[[-.007,0],[-.007,.024],[.003,.024],[.003,0]],12,b)
      if(j<4)g.beam(nickel,at(p,b,j*.109+.011,y,.015),at(p,b,(j+1)*.109-.011,-.029+.035*Math.sin(j+1),.015),.011,.008)
      g.box(steel,at(p,b,j*.109,-.113,.013),[.004,.068,.011],0,b)
    }
    for(let j=0;j<3;j++){
      const z=-.24+.471*j
      g.box(gun,[s*1.648,.952,z],[.096,.431,.429],.01)
      g.box(steel,[s*1.591,1.063,z],[.028,.038,.169],.005)
      g.box(s<0?m.inlay:m.accent,[s*1.601,.854,z],[.009,.047,.303],.002)
    }
    // Bolt-on heat exchanger covers between the blade cages. One is a
    // mismatched replacement. Each locker has a dog lever and data strip.
    const u=1.384*s
    g.box(s<0?gray:enamelRepair,[u,3.116,-.051],[.412,.147,1.595],.023)
    for(let j=0;j<6;j++){
      const z=-.621+.221*j
      g.box(liner,[u,3.192,z],[.32,.034,.164],.003)
      for(let k=-1;k<=1;k++)g.box(steel,[u,3.206,z+k*.041],[.292,.013,.019],.002)
    }
    tube(steel,[[u,3.141,.634],[u,3.194,.83],[s*.913,3.18,.843],
      [s*.872,3.022,1.015]],.021,.061)
    for(const d of pair)screw(a,[u+.147*d,3.1895,-.739],top,.016)
  }
}
