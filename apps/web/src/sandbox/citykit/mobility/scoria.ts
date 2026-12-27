// Scoria • an open sand-road special. Spun steel hoops, springer front end,
// an offset dynamo lamp, a small water reserve and split paddle tyres.
// The coolant bottle and the salvaged filter use the same bayonet mount.
import { type V,type Axes, X,Y,Z,along,sub,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,pair,nose,tail } from './coachwork.ts'
import { at,brass,burnish,cast,charcoal,clock,dark,dull,gun,ivory,leather,
  nickel,oxide,rivet,screw,shade,shell,side,sienna,steel,top } from './machining.ts'
import { sector, skin } from './sectors.ts'
import { fretting } from './yardwear.ts'
import { shock } from './suspension.ts'

const patina=metal.satin(0x6d543e), cobalt=metal.enamel(0x35383b), canvas=metal.cord(0x776852)
const forged=metal.turned(0x514843), brick=metal.grit(0x65403b), cuff=metal.elastic(0x2b2625)
const brassWire=metal.turned(0xa97e53)
const center:V=[0,.361,-.048],axis:Axes=[X,Y,Z]

function organ(a:Yard,s:number) {
  const {g,m,fine}=a,b=side(s),n=fine?36:10
  const p:V=[s*.175,.361,-.048]
  // Axially mounted cyclone intake on the port side, ceramic exhaust bell
  // and a turned bronze starter ring opposite.
  g.turn(gun,p,[[-.063,0],[-.063,.073],[-.043,.091],[-.036,.116],[.016,.122],[.021,.115],[.021,0]],n,b)
  g.turn(patina,p,[[.018,.116],[.027,.119],[.037,.107],[.042,.081],[.066,.061],[.071,.032],[.071,0]],n,b)
  g.turn(forged,p,[[.044,.078],[.065,.102],[.08,.103],[.086,.092],[.085,.066],[.061,.054]],n,b)
  g.turn(shade,p,[[.057,.028],[.071,.071],[.077,.073],[.078,0]],n,b)
  g.turn(s<0?m.accent:brass,p,[[.066,.043],[.083,.042],[.097,.028],[.099,0]],n,b)
  if(!fine)return
  g.turn(nickel,p,[[.062,.1],[.067,.106],[.072,.106],[.073,.098]],n,b)
  g.turn(brassWire,p,[[.083,.085],[.089,.086],[.089,.081],[.083,.08]],n,b)
  for(let j=0;j<18;j++){
    const q=clock(b,tau*j/18)
    const root=at(p,q,.034,-.006,.077)
    g.beam(s<0?steel:brassWire,root,at(p,q,.07,.018,.08),.012,.005,.0011)
    if(j%2) {
      const c=at(p,q,.105,0,.035)
      screw(a,c,q,.0122,j%3?cast:nickel)
    }
    // Protective bars bridge a real open mouth.
    if(s<0&&j%3===1)g.pipe(cast,at(p,q,.012,0,.104),at(p,q,.09,0,.085),.004,8)
  }
  g.turn(forged,p,[[.093,.021],[.104,.031],[.107,.026],[.107,0]],12,b)
  g.band(nickel,p,.104,.114,.019,.01,.001,6,b)
  screw(a,at(p,b,0,0,.107),b,.016)
  for(const z of [-.101,-.074])g.pipe(brassWire,[s*.203,.464,z],[s*.204,.494,z],.01,10,.007)
}

function frame(a:Yard,s:number) {
  const {g,fine,tube,m}=a,b=side(s)
  const rear:V=[s*.184,.711,-.293], head:V=[s*.168,.771,-.066]
  const foot:V=[s*.178,.382,-.058],fork:V=[s*.193,.583,.278]
  tube(forged,[foot,[s*.165,.518,-.155],rear,head,[s*.199,.556,.09],foot],.021,.042)
  tube(m.trim,[[s*.181,.34,-.093],[s*.208,.449,-.239],rear],.013,.04)
  tube(cobalt,[[s*.177,.359,.012],[s*.193,.451,.183],fork,[s*.198,.583,.167],
    [s*.188,.546,.087]],.021,.031)
  g.pipe(patina,[s*.18,.449,.182],[s*.183,.752,-.17],.015,fine?14:6)
  const start:V=[s*.188,.487,-.195],end:V=[s*.183,.752,-.17]
  shock(a,start,end,.027,s===1?cobalt:brick,7)
  for(const p of [start,end,fork,head]) {
    g.pipe(forged,at(p,b,0,0,-.031),at(p,b,0,0,.033),.031,fine?16:7)
    if(fine){
      g.band(brass,p,.027,.039,.024,0,.001,16,b)
      screw(a,at(p,b,0,0,.039),b,.022)
    }
  }
  // Flat, lightly sprung sole over an open mesh. Sand passes the shoe
  // instead of getting trapped behind the foot guard.
  const u=s*.293
  tube(forged,[[s*.183,.331,.004],[s*.207,.199,.054],[s*.245,.171,.187],
    [s*.34,.165,.215],[s*.355,.174,-.047],[s*.259,.17,-.033],[s*.176,.333,-.076]],.016,.036)
  for(let j=0;j<8;j++){
    const z=-.023+j*.031
    const x=.221+Math.max(0,j-3)*.004
    g.pipe(j%2?nickel:patina,[s*x,.175,z],[s*.354,.175,z],fine?.008:j%2?.012:.008,fine?9:5)
    if(fine&&j%2)g.pipe(cuff,[s*.254,.175,z],[s*.326,.175,z],.012,12)
  }
  g.pipe(forged,[s*.23,.173,-.03],[s*.247,.173,.199],.012,fine?10:6)
  if(!fine)return
  g.pipe(brass,[s*.355,.179,-.012],[s*.345,.173,.151],.017,14)
  tube(dark,[[s*.196,.42,-.128],[s*.219,.538,-.142],[s*.22,.568,-.098],
    [s*.231,.539,.093],[s*.219,.601,.205]],.007,.023)
  for(let j=0;j<3;j++) {
    const z=.026+j*.033
    g.pipe(steel,[s*.205,.205,z],[s*.229,.163,z+.009],.005,7)
    g.box(dull,[u,.181,z-.022],[.009,.006,.03],.001)
  }
  // Leaf springs clamp the front lip of the skid when it folds up.
  g.beam(steel,[s*.167,.305,-.111],[s*.273,.183,-.039],.025,.009,.002)
  g.beam(burnish,[s*.163,.305,-.112],[s*.263,.179,-.041],.02,.007,.002)
}

function sandCaster(a:Yard,s:number) {
  const {g,tube,fine}=a,x=s*.313,b=side(s),c:V=[x,.073,-.338]
  const spring:V=[s*.228,.326,-.124], eye:V=[s*.299,.118,-.317]
  shock(a,spring,eye,.028,patina,8)
  const n=fine?28:10
  g.turn(cuff,c,[[-.047,.04],[-.045,.064],[-.029,.073],[.028,.073],[.045,.064],
    [.047,.04],[-.047,.04]],n,b)
  g.band(patina,c,-.051,.05,.046,0,.005,n,b)
  g.band(cobalt,c,.047,.056,.035,.019,.001,n,b)
  g.pipe(steel,[x-.063,.073,-.338],[x+.063,.073,-.338],.014,fine?14:6)
  for(const d of pair) {
    tube(forged,[[x+d*.055,.073,-.338],[x+d*.052,.143,-.261],
      [s*.225,.217,-.207],[s*.183,.335,-.121]],.012,.029)
    g.pipe(steel,[x+d*.055,.073,-.338],eye,.011,fine?12:6)
  }
  if(!fine)return
  for(let i=0;i<20;i++){
    const f=clock(b,tau*i/20+.091)
    g.box(charcoal,at(c,f,.071,0),[.078,.004,.009],.0018,f)
    if(i%4===0)rivet(a,at(c,f,.027,0,.056),b,.0045)
  }
  screw(a,at(c,b,0,0,.062),b,.021)
  g.pipe(patina,[s*.272,.118,-.317],[s*.332,.118,-.317],.017,14)
  screw(a,[s*.334,.118,-.317],b,.021)
}

function wedge(a:Yard) {
  // Split the short guard at a sprung lap so the two sections can fold
  // down independently. Long tails discharge sand behind the rear axle.
  sector(a,gun,center,axis,[[-.143,.379],[-.129,.39],[.129,.39],[.143,.379]],-1.91,-.373,26)
  sector(a,cobalt,center,axis,[[-.142,.388],[-.115,.401],[.115,.401],[.142,.388]],-.461,.599,20)
  for(const s of pair){
    const x=.111*s
    sector(a,brass,center,axis,[[x-.006,.385],[x-.005,.394],[x+.005,.394],[x+.005,.385]],-1.87,-.495,24)
    const q:V=[s*.157,.479,-.419]
    a.g.beam(forged,q,[s*.181,.505,-.193],.033,.021,a.fine?.004:0)
    a.g.pipe(nickel,q,[s*.094,.479,-.419],.015,a.fine?14:7)
    a.g.pipe(steel,[s*.098,.745,-.078],[s*.191,.77,-.069],.018,a.fine?14:7)
    if(a.fine)screw(a,q,side(s),.024)
  }
}

export function scoria(a:Yard) {
  wedge(a)
  handlebars(a)
  hammock(a)
  provisions(a)
  cowling(a)
  for(const s of pair) {
    organ(a,s)
    frame(a,s)
    sandCaster(a,s)
  }
}
// The fork is raked back to a low cross-yoke. Looping the cables forward
// of the fork permits wheel travel. One off-centre lamp sits high, above
// both the sand plume and the shallow navigation spool.
function handlebars(a:Yard) {
  const {g,m,tube,fine}=a
  const mask:V=[-.103,.944,.383]
  g.turn(forged,mask,[[-.118,0],[-.116,.04],[-.076,.081],[-.028,.093],
    [.008,.093],[.017,.086],[.016,.073]],fine?32:10,nose)
  g.turn(brass,mask,[[.007,.087],[.012,.096],[.025,.095],[.031,.089],[.03,.078],[.019,.073]],fine?32:10,nose)
  g.turn(metal.optic(0xe4bf8c),mask,[[.011,.082],[.029,.075],[.039,.05],[.042,.011],[.042,0]],fine?28:10,nose)
  a.w.lamp([-.103,.944,.438],0xffc27a,.41,-.29)
  // Keep the working glare visor in profile at a distance.
  sector(a,forged,mask,nose,[[-.021,.091],[.073,.092],[.084,.099],[-.016,.103]],.44,2.715,24)
  if(fine){
    for(let i=-2;i<=2;i++){
      const y=i*.028,d=Math.sqrt(.081**2-y*y)
      tube(forged,[at(mask,nose,-d,y,.024),at(mask,nose,-d-.002,y,.05),at(mask,nose,d+.002,y,.05),
        at(mask,nose,d,y,.024)],.004,.009)
    }
    for(let i=0;i<6;i++){
      const q=clock(nose,tau*(i+.161)/6)
      rivet(a,at(mask,q,.085,0,.03),q,.0047)
    }
    g.pipe(carbonBlack,[-.131,.854,.339],[-.099,.9,.35],.014,14,.009)
    tube(dark,[[-.124,.86,.347],[-.169,.823,.356],[-.214,.825,.339],
      [-.239,.808,.31],[-.23,.726,.273]],.006,.026)
  }
  const bar:V=[0,1.039,.213]
  tube(brass,[[-.281,1.062,.131],[-.133,1.038,.219],[.147,1.038,.219],[.292,1.063,.134]],.015,.078)
  g.pipe(steel,[-.189,.88,.287],[.189,.88,.287],.018,fine?16:7)
  g.pipe(cobalt,[-.155,.646,.292],[.155,.646,.292],.02,fine?16:7)
  for(const s of pair) {
    const p:V=[s*.19,.581,.281], end:V=[s*.109,1.04,.212]
    const dir=along(p,end)
    g.pipe(nickel,p,end,.017,fine?18:7)
    g.turn(forged,p,[[.017,.014],[.024,.027],[.137,.025],[.15,.023],[.154,.016]],fine?18:7,dir)
    g.turn(cobalt,p,[[.265,.014],[.267,.024],[.381,.022],[.447,.019],[.45,.012]],fine?18:7,dir)
    const bridge:V=[s*.131,.879,.287]
    g.pipe(steel,bridge,[s*.136,.88,.217],.019,fine?13:7)
    g.pipe(patina,[s*.203,.605,.296],[s*.129,.617,.312],.015,fine?14:7)
    shock(a,[s*.175,.619,.308],bridge,.022,brassWire,8)
    const lock:V=[s*.212,1.05,.181],grip:V=[s*.331,1.068,.086]
    const b=along(lock,grip), l=Math.hypot(...sub(grip,lock))
    g.turn(s<0?leather:brick,lock,[[-.026,.009],[-.023,.026],[-.008,.026],
      [.008,.022],[l-.016,.021],[l-.01,.028],[l,.026],[l,0]],fine?20:7,b)
    tube(dark,[[s*.202,1.047,.197],[s*.195,1.008,.268],
      [s*.239,.878,.294],[s*.217,.638,.279],[s*.188,.568,.196]],fine?.006:.007,.048)
    const lever:V=[s*.19,1.05,.208]
    g.band(forged,lock,-.048,-.019,.03,.014,.003,fine?16:7,b)
    tube(burnish,[lever,[s*.219,1.017,.233],[s*.301,1.021,.194],[s*.348,1.033,.15]],.006,.025)
    if(!fine)continue
    g.band(steel,p,.028,.044,.029,.021,.002,16,dir)
    g.band(brass,p,.121,.14,.028,.019,.002,16,dir)
    for(let j=0;j<4;j++) {
      const d=.283+j*.017
      g.band(j===1?m.accent:brassWire,p,d,d+.005,.024,.02,.001,16,dir)
    }
    g.pipe(forged,[s*.137,.869,.282],[s*.16,.879,.287],.024,12)
    screw(a,[s*.189,.88,.287],side(s),.021)
    g.pipe(nickel,[s*.342,1.032,.155],[s*.356,1.032,.143],.009,10,.006)
    g.band(patina,lock,l-.002,l+.008,.023,0,.002,12,b)
    screw(a,at(lock,b,0,0,l+.008),b,.016)
    // Leather wrapping is laid as separate compression ridges.
    for(let j=0;j<11;j++) {
      const t=.009+.0113*j
      g.turn(j%4?leather:patina,lock,[[t,.019],[t+.002,.023],[t+.005,.023],[t+.008,.02]],16,b)
    }
    g.pipe(forged,[s*.118,1.01,.208],[s*.107,1.054,.221],.028,14)
    screw(a,[s*.107,1.054,.221],top,.019)
    g.pipe(steel,at(p,dir,.017,0,.297),[s*.167,.885,.291],.006,9)
  }
  // A mechanical route drum and range needle between the clamps.
  const c:V=[.044,1.075,.202],b:Axes=[[0,.824,-Math.sqrt(1-.824**2)],[-1,0,0],[0,Math.sqrt(1-.824**2),.824]]
  g.pipe(forged,bar,c,.025,fine?15:7)
  g.turn(gun,c,[[-.037,.025],[-.025,.052],[.005,.057],[.014,.054],[.014,.044],[.009,0]],fine?24:8,b)
  if(!fine)return
  g.turn(brassWire,c,[[.009,.056],[.016,.055],[.02,.05],[.02,.046],[.012,.046]],24,b)
  g.band(ivory,c,.009,.015,.046,0,.001,24,b)
  for(let j=0;j<13;j++){
    const f=clock(b,-2+j*.333)
    g.box(j===3?oxide:carbonBlack,at(c,f,0,.038,.0153),[.002,.002,j%3?.006:.012],0,f)
  }
  const f=clock(b,.756)
  g.box(oxide,at(c,f,0,.012,.0172),[.003,.004,.043],0,f)
  g.band(steel,c,.014,.02,.008,0,.001,12,b)
}
const carbonBlack=metal.carbon(0x141718)
// Slung hide on a pair of bows, rather than foam. The lower reverse curve
// leaves a clearance over the upper guard, including between frame loops.
function hammock(a:Yard) {
  const {g,fine,tube}=a
  const point=(u:number,t:number):V=>{
    const v=2*u-1
    const w=.11+.037*Math.sin(t*4.96+.38)-.023*t
    const y=.868+.048*Math.cos(4.784*t+.323)+.038*v*v*(1-.65*t)
    return [w*v,y,-.302+t*.428]
  }
  skin(a,sienna,leather,point,16,26,.012)
  for(const s of pair) {
    const x=Number(s>0),edge=Array.from({length:fine?17:6},(_,i)=>point(x,i/(fine?16:5)))
    tube(brass,edge,.009,.015)
    const f=point(x,.93),arm:V=[s*.179,.716,-.056]
    g.pipe(nickel,arm,f,.013,fine?14:7)
    g.pipe(cobalt,[s*.183,.736,-.266],point(x,.07),.026,fine?14:6,.019)
    g.pipe(patina,[s*.182,.69,-.307],[s*.178,.885,-.343],.012,fine?14:6)
    for(const t of [.103,.73]){
      const p=point(x,t)
      g.pipe(cast,p,[.193*s,.744,-.175],.009,fine?12:6)
      if(!fine)continue
      g.band(steel,p,-.01,.013,.016,0,.002,12,side(s))
      screw(a,at(p,side(s),0,0,.013),side(s),.015)
    }
    if(!fine)continue
    for(let j=0;j<15;j++){
      const t=.041+.063*j
      const ring=point(x,t)
      const end=point(x-s*.077,t+.014)
      g.pipe(j%2?canvas:patina,ring,end,.0032,6)
      if(j%3===0)rivet(a,end,top,.005)
    }
  }
  // Each rim of the leather has a sewn-in reinforcing bar.
  for(const t of [0,1]) {
    const pts=Array.from({length:9},(_,i)=>point(i/8,t))
    tube(leather,pts,.008,.011)
  }
  tube(brass,[[-.18,.87,-.341],[-.18,.965,-.353],[.18,.965,-.353],[.18,.87,-.341]],.016,.047)
  g.pipe(oxide,[-.112,.965,-.353],[.112,.965,-.353],.021,fine?15:7)
  const rear:Axes=[[0,0,-1],[-1,0,0],Y]
  const c:V=[0,.63,-.377]
  g.turn(cobalt,c,[[-.044,0],[-.04,.029],[-.012,.055],[.002,.055],[.008,.048],[.008,.038],[-.012,.035]],fine?26:8,rear)
  g.turn(tail,c,[[-.011,.041],[.011,.043],[.023,.038],[.027,.024],[.027,0]],fine?22:8,rear)
  for(const s of pair) {
    g.pipe(steel,[s*.172,.71,-.309],[s*.028,.637,-.368],.012,fine?12:6)
    if(!fine)continue
    g.pipe(forged,[s*.045,.6,-.375],[s*.045,.652,-.375],.006,10)
    g.pipe(cast,[s*.042,.644,-.403],[s*.047,.641,-.366],.004,9)
    if(s>0)g.pipe(cast,[-.045,.644,-.405],[.045,.644,-.405],.004,9)
  }
  if(fine) {
    g.band(brass,c,.001,.009,.055,.044,.001,24,rear)
    for(let j=0;j<5;j++)rivet(a,at(c,clock(rear,j*tau/5),.05,0,.009),rear,.0043)
  }
}

function provisions(a:Yard) {
  const {g,m,tube,fine}=a,n=fine?24:8
  // A woven roll hangs behind the saddle. Darts under two buckled webbing
  // belts narrow the profile where it compresses over the carry sling.
  const p:V=[0,.796,-.389]
  shell(a,canvas,p,axis,[[-.204,.044,.061,0,0,.69],[-.189,.072,.074,0,0,.59],
    [-.154,.079,.071,0,0,.78],[-.132,.067,.066,0,-.003,.8],[-.106,.069,.068,0,-.003,.82],
    [-.067,.077,.077,0,0,.61],[.073,.074,.079,0,0,.72],[.114,.066,.066,0,-.002,.71],
    [.139,.067,.067,0,-.003,.7],[.161,.074,.076,0,0,.64],[.183,.069,.071,0,0,.79],
    [.192,.054,.062,0,0,.71]],n)
  for(const s of pair) {
    const x=s*.124
    g.band(leather,p,s*.124-.016,s*.124+.016,.075,.065,.002,fine?22:9)
    if(!fine)continue
    const b=side(s)
    g.band(sienna,p,.186,.206,.052,.037,.002,24,b)
    g.band(leather,p,.187,.208,.034,.009,.003,22,b)
    g.band(dull,p,.202,.214,.012,0,.001,12,b)
    const l:V=[x,.799,-.466]
    for(const d of pair){
      g.box(brass,[x+d*.017,l[1],l[2]],[.005,.041,.009],.001)
      g.box(brass,[x,l[1]+d*.018,l[2]],[.036,.004,.007],.001)
      g.box(oxide,[x,l[1]+d*.014,l[2]+.002],[.022,.009,.007],.002)
    }
    g.box(nickel,l,[.006,.033,.005],.001)
  }
  // Right: pressure-breathing reserve bottle and a plumbed drinking line.
  const tank:V=[.237,.509,-.163]
  g.turn(cobalt,tank,[[0,0],[.006,.036],[.021,.054],[.164,.052],[.178,.048],
    [.192,.033],[.199,.021],[.199,0]],n,top)
  g.band(forged,tank,.188,.218,.024,0,.003,fine?14:7,top)
  g.band(m.accent,tank,.213,.233,.029,0,.003,fine?12:6,top)
  tube(steel,[[.182,.529,-.129],[.274,.513,-.131],[.3,.556,-.173],
    [.274,.669,-.202],[.181,.681,-.18]],.009,.028)
  for(const t of [.037,.14]) {
    g.band(leather,tank,t-.009,t+.009,.057,.049,.002,fine?20:8,top)
    g.pipe(patina,[.169,tank[1]+t,-.136],[.211,tank[1]+t,-.16],.012,fine?12:6)
  }
  tube(cuff,[[.237,.736,-.163],[.238,.786,-.214],[.252,.783,-.261],[.221,.716,-.311],[.178,.711,-.293]],.006,.028)
  // Left: conical precleaner on an exposed, flexible return line.
  const f:V=[-.259,.633,-.174]
  g.turn(forged,f,[[-.13,0],[-.126,.034],[-.072,.065],[.041,.074],
    [.067,.058],[.081,.036],[.081,0]],n,top)
  g.band(patina,f,-.064,.046,.074,.065,.003,n,top)
  tube(cuff,[[-.259,.529,-.174],[-.269,.481,-.202],[-.26,.397,-.191],
    [-.184,.395,-.11]],.023,.053)
  g.pipe(cobalt,[-.259,.698,-.174],[-.184,.722,-.221],.018,fine?14:6)
  if(!fine)return
  for(let i=0;i<20;i++) {
    const b=clock(top,tau*i/20)
    g.beam(i%6===0?m.trim:brass,at(f,b,.074,0,-.071),at(f,b,.074,.014,.043),.008,.009,.0014)
  }
  for(const y of [-.064,.04])g.band(steel,f,y-.008,y+.008,.079,.068,.002,22,top)
  g.band(brassWire,f,.057,.071,.063,.044,.002,24,top)
  g.band(carbonBlack,f,.074,.085,.032,0,.002,18,top)
  screw(a,at(f,top,0,0,.085),top,.026)
  for(let i=0;i<5;i++)g.band(nickel,tank,.189+.005*i,.191+.005*i,.025,.017,0,14,top)
  for(let i=0;i<4;i++) {
    const y=.063+i*.013
    sector(a,i?ivory:oxide,tank,top,[[y,.051],[y,.054],[y+.004,.054],[y+.004,.051]],-.27,1.02,8)
  }
}
// Cut-down blast shield ahead of the wiring harness. The pressed steel
// part retains a torn end tab where a former number plate was riveted on.
function cowling(a:Yard) {
  const {g,fine}=a
  const plane:Axes=[[0,.356,Math.sqrt(1-.356*.356)],X,[0,Math.sqrt(1-.356*.356),-.356]]
  const origin:V=[.039,.757,.359]
  const pt=(x:number,y:number,z=0)=>at(origin,plane,x,y,z)
  const plate=metal.satin(0x494744),rod=metal.satin(0x514f4a)
  g.loft(plate,[[-.066,.069,.086,.012,-.017],[-.02,.078,.094,.014],
    [0,.072,.083,.009,.004]],origin,plane)
  for(const s of pair){
    g.beam(forged,[s*.158,.863,.281],pt(.05*s,.067,-.012),.019,.018,fine?.003:0)
    g.beam(forged,[s*.139,.644,.292],pt(.05*s,-.063,-.014),.025,.016,fine?.003:0)
  }
  g.box(gun,pt(-.01,-.004,.004),[.013,.093,.121],fine?.004:0,plane)
  if(!fine)return
  const b=clock(plane,.122)
  g.box(patina,pt(-.026,.015,.012),[.009,.037,.061],.002,b)
  for(let j=0;j<5;j++)
    g.box(shade,pt(-.016,-.043+.008*j,.012),[.004,.064,.004],0,plane)
  for(const s of pair) {
    for(const t of pair)screw(a,pt(s*.055,t*.07),plane,.011,steel)
    g.pipe(rod,pt(.047,s*.066,-.004),pt(.047,s*.066,.027),.009,9)
  }
  a.tube(rod,[pt(.041,-.069,.002),pt(.041,-.069,.027),pt(.041,.069,.027),pt(.041,.069,.002)],.006,.014)
  fretting(a,pt(.003,-.074),plane,.107,.004,9,116)
  fretting(a,pt(-.021,.029,.0165),b,.026,.002,4,947)
  // A cable tied off with two rubber drawbands.
  a.tube(cuff,[pt(-.045,-.053,-.016),[.086,.643,.368],[.153,.658,.322],[.177,.638,.296]],.008,.03)
  for(const s of pair) {
    const p:V=[s*.183,.753,-.172]
    g.pipe(rod,p,[s*.184,.765,-.303],.008,9)
    g.beam(cuff,[s*.174,.749,-.183],[s*.198,.761,-.183],.013,.009,.002)
  }
}
