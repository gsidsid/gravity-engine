// Aftermarket wire-laced carrier for the 722 mm monowheel. A bare rim
// clears the two indicators. Fit the tyre after dishing and tensioning.
import { type V, type Axes, tau, along, add, sub, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair, wire } from '../mobility/coachwork.ts'
import { docket, fleet } from '../mobility/fleet.ts'
import {
  at, back, brass, burnish, cast, charcoal, clock, dark, die, gun, mix, nickel,
  rivet, screw, shade, side, steel, top, type XY,
} from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, crocus, dial, frame, hose, journal, linen, shoe, slideWear, winding } from './tooling.ts'

const axle:V=[0,1.273,.032], deck=.876
const reach=(a:Yard)=>.91*(a.ice?.091:a.dust?.124:.073)
const od=.279, track=.269

function rim(a:Yard) {
  const {g,m,fine,dust,ice}=a, h=reach(a)
  const count=fine?64:24, spokes=dust?36:ice?32:28
  const rim=ice?metal.satin(0x869599):dust?metal.satin(0x88715b):cast
  // Double-wall drop centre with a flat side track for the axial indicator.
  const section:XY[]=[[-1,.266],[-1,od],[-.955,od],[-.915,.274],[-.857,.263],[-.63,.253],
    [.63,.253],[.857,.263],[.915,.274],[.955,od],[1,od],[1,.266],[.89,.256],[.51,.245],
    [.15,.241],[-.15,.241],[-.51,.245],[-.89,.256],[-1,.266]]
  if(fine)g.turn(rim,axle,section.map(([u,r])=>[h*u,r]),count,nose)
  else g.band(rim,axle,-h,h,od,.241,0,count,nose)
  const hub=ice?.092:dust?.081:.071
  g.band(shade,axle,-.061,.061,hub-.013,.021,fine?.005:0,fine?36:10,nose)
  for(const s of pair) {
    const b:Axes=s>0?nose:[[0,0,-1],[-1,0,0],[0,1,0]]
    g.band(nickel,axle,.042,.055,hub,.026,fine?.0016:0,fine?32:10,b)
    if(!fine)continue
    g.band(burnish,axle,h-.002,h+.001,.274,.266,.00056,count,b)
    g.band(m.trim,axle,h-.005,h+.0007,.278,.275,.0007,count,b)
    g.band(steel,axle,.053,.066,hub-.023,.03,.002,28,b)
    for(let j=0;j<6;j++){
      const q=clock(b,(j+.19)*tau/6)
      rivet(a,at(axle,q,hub-.031,0,.066),q,.0041)
    }
  }
  // Each flange has two opposed families of tangent spokes. Keep the
  // heads staggered through the flange to let the wires cross in pairs.
  for(let j=0;j<spokes;j++) {
    if(!fine && j%4>1)continue
    const s=j%2?-1:1, forward=j%4<2, t=(j+.41)*tau/spokes
    const q=clock(nose,t), u=clock(nose,t+(forward?1:-1)*tau*3.68/spokes)
    const start=at(axle,u,hub-.008,0,s*(forward?.052:.044))
    const end=at(axle,q,.245,0,s*.009)
    const toe=add(end,mul(sub(start,end),fine?.049:0))
    g.pipe(j%7===2?m.trim:burnish,start,toe,fine?.00218:.0035,fine?6:4)
    if(!fine)continue
    const tip=add(end,mul(sub(start,end),.139))
    g.pipe(j%5===1?steel:brass,tip,end,.0034,7,.0051)
    g.band(nickel,tip,-.0007,.006,.0044,.0027,.00031,7,along(tip,end))
    const b:Axes=s>0?nose:[[0,0,-1],[-1,0,0],[0,1,0]]
    rivet(a,at(axle,u,hub-.008,0,s*.055),b,.0039,j%4===2?brass:steel)
  }
  if(!fine)return
  // Opposite the valve bore, two pinch-on weights register the heavy spot.
  for(let i=0;i<2;i++){
    const q=clock(nose,.78+.074*i)
    g.box(i?m.accent:steel,at(axle,q,.272,0,h+.001),[.0067,.014,.016],.001,q)
    rivet(a,at(axle,q,.271,0,h+.004),q,.003)
  }
  const valve=clock(nose,.813+Math.PI)
  g.pipe(dark,at(axle,valve,.233,0),at(axle,valve,.258,0),.006,12)
  g.pipe(brass,at(axle,valve,.212,0),at(axle,valve,.237,0),.0043,10)
  for(const [lo,hi] of [[.26,.532],[1.481,1.66],[4.07,4.421],[5.59,5.72]]) {
    sector(a,mix(cast,steel,.71),axle,nose,[[h,.267],[h+.00139,.267],[h+.00139,.268],[h,.268]],lo,hi,6)
  }
}

function arbor(a:Yard) {
  const {g,m,fine}=a
  // An overhung mandrel leaves the drive face and nipple seats accessible.
  cover(a,frame(a),[0,.903,-.181],top,.301,.193,.036,.02)
  const c:V=[0,0,-.122]
  die(a,coat(a),c,nose,[[-.123,.898],[.123,.898],[.062,1.318],[0,1.363],[-.062,1.318]],.118,.025,fine?4:1)
  g.band(steel,axle,-.242,.182,.0215,0,0,fine?22:8,nose)
  g.turn(cast,axle,[[-.307,0],[-.307,.043],[-.284,.062],[-.121,.077],[-.096,.071],
    [-.086,.039],[-.063,.036],[-.054,.027],[-.054,.019]],fine?32:9,nose)
  g.band(gun,axle,.058,.086,.046,.019,fine?.006:0,fine?26:9,nose)
  g.band(m.trim,axle,.082,.114,.037,.018,fine?.002:0,fine?20:9,nose)
  const bar=clock(nose,.431)
  g.pipe(nickel,at(axle,bar,-.087,0,.098),at(axle,bar,.094,0,.098),.006,fine?12:6)
  for(const s of pair)g.pipe(m.accent,at(axle,bar,.064*s,0,.098),at(axle,bar,.093*s,0,.098),.009,fine?12:6)
  if(!fine)return
  winding(a,axle,nose,.117,.173,.0218,.0019,10,nickel)
  g.band(steel,axle,-.311,-.288,.059,.028,.002,20,nose)
  g.band(nickel,axle,-.101,-.092,.076,.064,.002,28,nose)
  screw(a,at(axle,nose,0,0,.182),nose,.024)
  for(const s of pair) {
    for(const x of pair)screw(a,[.128*s,.903,-.18+x*.071],top,.019)
    g.beam(cast,[s*.093,.91,-.15],[s*.043,1.248,-.101],.039,.021,.004)
    g.box(gun,[s*.065,1.119,-.241],[.013,.314,.012],.002)
  }
}

function indicator(a:Yard,s:number) {
  const {g,fine,m,ice}=a
  const x=s*.419,z=s<0?.032:axle[2]+reach(a)+.062
  const p:V=[x,1.345,z+.067], pole:V=[x,deck,-.064]
  cover(a,cast,[x,.923,-.064],top,.138,.182,.056,.024)
  g.pipe(burnish,pole,[x,1.365,-.064],.014,fine?16:7)
  g.pipe(steel,[x,1.273,-.075],[x,1.273,z+.009],.015,fine?14:6)
  g.band(frame(a),pole,.362,.437,.034,.012,fine?.004:0,fine?22:8,top)
  g.pipe(steel,[x,1.273,z-.005],[x,1.273,z+.035],.011,fine?12:6)
  g.pipe(nickel,[x,1.263,z+.033],[x,1.314,z+.033],.009,fine?12:6)
  dial(a,p,nose,.061,s<0?'MM':'AX',s*.549,s>0)
  // Left plunger reads radial run-out at the raised bead. The second
  // stylus faces backward onto the outboard machined sidewall.
  if(s<0) {
    const y=1.273,w=.032+reach(a)*.969
    g.pipe(nickel,[x,y,.032],[x,y,w],.014,fine?14:6)
    g.pipe(steel,[x-.012,y,w],[-.315,y,w],.013,fine?16:6)
    g.pipe(burnish,[-.326,y,w],[-.2784,y,w],.0044,fine?12:6)
    if(fine) {
      g.pipe(crocus,[-.286,y,w],[-.2789,y,w],.0067,12,.0019)
      g.band(cast,[-.321,y,w],-.019,.004,.017,.01,.002,16)
    }
  } else {
    const u=.032+reach(a)+.001
    g.pipe(steel,[.424,1.273,z],[track,1.273,z],.012,fine?14:6)
    g.band(nickel,[track,1.273,z],-.028,.033,.017,0,.0015,fine?14:6,nose)
    g.pipe(burnish,[track,1.273,u-.0003],[track,1.273,z],.0048,fine?12:6)
    if(fine)g.pipe(brass,[track,1.273,u-.0002],[track,1.273,u+.011],.002,10,.006)
  }
  if(!fine)return
  g.band(charcoal,pole,.469,.496,.02,0,.002,16,top)
  const lock:V=[x+s*.046,1.273,-.064]
  g.pipe(nickel,[x,1.273,-.064],lock,.011,12)
  journal(a,lock,side(s),.021,m.trim)
  for(const j of pair)for(const k of pair)screw(a,[x+.05*j,.923,-.064+.068*k],top,.014)
  if(ice) {
    const folds:XY[]=[[.041,.013]]
    for(let i=0;i<=17;i++)folds.push([.048+.0178*i,i%2?.027:.017])
    folds.push([.369,.015])
    g.turn(charcoal,pole,folds,16,top)
  } else {
    for(let i=0;i<14;i++)g.box(i%4?steel:gun,[x,1.037+i*.011,-.05],[i%4?.006:.012,.0016,.002])
    g.band(m.accent,pole,.071,.09,.021,.012,.002,16,top)
  }
}

function plank(a:Yard) {
  const {g,fine,m}=a
  cover(a,frame(a),[0,.858,0],top,1.114,.567,.081,.047)
  cover(a,steel,[0,deck,0],top,1.091,.554,.024,.039)
  cover(a,shade,[0,.882,.191],top,.772,.126,.012,.015)
  if(!fine)return
  for(const s of pair) {
    chip(a,[.47*s,.817,.2835],nose,.069,.021,105+s)
    slideWear(a,[.481*s,deck,.155],top,.092,.18,973+s)
    screw(a,[s*.508,.821,.2835],nose,.017)
    bleed(a,[s*.508,.817,.2835],nose,.034,.014,56+s)
  }
  // Continuous bearing tracks under both probe feet. A narrow oil return,
  // rack teeth and chipped enamel pick out the short throw of the sled.
  for(const s of pair) {
    cover(a,gun,[s*.36,.879,-.074],top,.306,.124,.011,.013)
    for(const k of pair){
      const z=-.074+.042*k
      cover(a,nickel,[s*.36,.884,z],top,.277,.016,.009,.0037)
      fretting(a,[s*.281,.884,z],top,.102,.006,11,388+s+k)
      chip(a,[s*.513,deck,z],top,.028,.013,17+s*k)
    }
    for(let i=0;i<10;i++) {
      const x=s*(.235+.011*i)
      g.box(i%4?cast:brass,[x,.88,-.074],[.006,.006,.022],.001)
    }
    g.pipe(cast,[s*.32,.902,-.068],[s*.374,.902,-.068],.013,10)
    journal(a,[s*.32,.902,-.068],side(-s),.018)
    slideWear(a,[s*.242,deck,.074],top,.267,.067,712+s)
    chip(a,[s*.37,deck,.246],top,.084,.023,712-s)
  }
  // Folding spoke key, spare nipples and a brass rule on a ribbed bench mat.
  for(let i=0;i<4;i++){
    const x=-.237+.022*i
    g.turn(i>1?brass:nickel,[x,.882,.165+.008*i],[[0,0],[0,.006],[.018,.004],[.02,.006],[.025,.006],[.025,.0021],[.013,.0021],[.013,0]],10,top)
  }
  const q=clock(top,.149)
  cover(a,brass,[.109,.887,.189],q,.309,.031,.007,.003)
  for(let j=0;j<=28;j++) g.box(j%5===0?gun:steel,at([.109,.887,.189],q,-.14+.01*j,.006,.00022),
    [.00075,.001,j%5===0?.016:.008],0,q)
  const wrench:V=[-.317,.882,.192]
  g.band(nickel,wrench,0,.012,.035,.02,.001,18,top)
  for(let j=0;j<5;j++) {
    const b=clock(top,j*tau/5)
    g.box(gun,at(wrench,b,.031,0,.011),[.003,.009,.004],0,b)
  }
  docket(a,[.08,.819,.297],nose,.288,.06,'RIM 558')
  fretting(a,[-.177,.832,.2835],nose,.284,.009,12,95)
  g.box(m.accent,[-.369,.823,.284],[.067,.023,.004],.001)
}

function leg(a:Yard) {
  const {g,m,fine,tube}=a
  // Two sprung folding trestles. Each cross-pin joins offset legs with
  // individual outside keeper plates. A basket catches the cut spoke ends.
  for(const s of pair) {
    const sideX=.406*s
    for(const k of pair){
      const x=sideX+.031*k
      shoe(a,x,.244*k)
      g.beam(coat(a),[x,.061,.244*k],[x,.804,-k*.191],.064,.054,fine?.006:0)
      g.box(cast,[x,.759,-.166*k],[.063,.08,.072],.004)
      if(fine) {
        const q:V=[x,.744,-.166*k]
        g.pipe(nickel,q,[x+.037*s,.744,-.166*k],.013,14)
        screw(a,[x+.037*s,.744,-.166*k],side(s),.019)
        g.beam(nickel,[x+.026*s,.09,.226*k],[x+.026*s,.698,-k*.13],.018,.009,.002)
      }
    }
    g.pipe(steel,[sideX-.081,.478,0],[sideX+.081,.478,0],.019,fine?16:7)
    journal(a,[sideX+.078*s,.478,0],side(s),.049)
    g.beam(cast,[sideX,.234,-.144],[sideX,.234,.142],.04,.033)
    tube(m.frame,[[sideX,.671,.12],[sideX,.699,.186],[sideX*.79,.75,.186],[sideX*.618,.79,.095]],.014,.032)
  }
  g.beam(gun,[-.408,.652,-.1],[.412,.652,-.1],.06,.05)
  cover(a,frame(a),[0,.264,0],top,.81,.281,.038,.018)
  for(const d of pair)g.box(cast,[0,.277,.127*d],[.79,.053,.013],.004)
  cover(a,coat(a),[-.113,.765,.049],top,.531,.418,.145,.031)
  cover(a,gun,[-.114,.692,.264],nose,.504,.106,.036,.014)
  tube(nickel,[[-.246,.704,.263],[-.246,.704,.301],[.018,.704,.301],[.018,.704,.263]],.009,.016)
  // A sheaf of spare spokes against the backstop.
  if(!fine) return
  for(let i=0;i<9;i++){
    const z=-.094+i*.012,x=.128+.017*Math.sin(i*4.8)
    g.pipe(i%3?nickel:steel,[x-.25,.267,z],[x,.267,z],.003,6)
    g.pipe(brass,[x-.011,.267,z],[x+.009,.267,z],.0046,7)
  }
  for(const x of [-.032,.033]){
    cover(a,charcoal,[x,.275,-.047],top,.017,.122,.011,.002)
    rivet(a,[x,.275,-.047],top,.004)
  }
  stamp(a,[-.113,.663,.264],nose,'SPOKES',.018,linen)
  for(const x of [-.336,.106]){
    screw(a,[x,.72,.264],nose,.016)
    bleed(a,[x,.714,.264],nose,.049,.011,Math.floor(x*221))
  }
  fretting(a,[-.106,.729,.264],nose,.283,.009,11,331)
  cover(a,steel,[.272,.33,.022],top,.156,.174,.068,.012)
  for(let i=0;i<5;i++)g.band(i===4?brass:cast,[.211+.031*i,.33,.036],0,.014,.013,.007,.0013,12,top)
}

function dry(a:Yard) {
  const {g,fine,m,tube}=a
  // Warm return plenum with two arched ducts, one behind each probe. The
  // slotted radiant hood covers only the upper third of the wheel.
  for(const s of pair)for(const k of pair)shoe(a,s*.338,k*.207)
  cover(a,frame(a),[0,.123,0],top,.892,.521,.067,.038)
  g.loft(coat(a),[[.108,.41,.239,.043],[.189,.423,.241,.036],
    [.65,.36,.204,.042],[.734,.433,.232,.041],[.786,.43,.236,.051]], [0,0,0],top)
  cover(a,frame(a),[0,.401,.249],nose,.658,.442,.073,.069)
  cover(a,gun,[0,.423,.256],nose,.548,.293,.027,.043)
  for(let i=0;i<(fine?11:5);i++) {
    const y=.31+i*(fine?.023:.054)
    g.box(i===2?m.trim:cast,[0,y,.259],[.47,fine?.012:.026,.023],fine?.002:0)
    if(fine)g.box(i===3?m.glow:dark,[0,y+.008,.257],[.447,.003,.004])
  }
  const c:V=[0,axle[1],0]
  sector(a,frame(a),c,nose,[[-.229,.332],[-.224,.369],[.064,.369],[.085,.348],[.085,.332]],.521,2.621,34)
  for(const s of pair) {
    tube(cast,[[.289*s,.662,-.153],[s*.352,.925,-.215],[s*.352,1.352,-.215],[s*.269,1.489,-.172]],.034,.061)
    tube(m.trim,[[s*.255,.736,-.22],[s*.3,.936,-.245],[s*.294,1.38,-.245],[s*.216,1.5,-.201]],.014,.047)
    if(!fine)continue
    g.box(gun,[s*.282,.412,.25],[.014,.301,.008],.003)
    for(const y of [.217,.587]){
      const q:V=[s*.286,y,.249]
      screw(a,q,nose,.022)
      bleed(a,q,nose,.021,.017,s+39)
    }
    for(const y of [.983,1.337])g.band(steel,[s*.352,y,-.215],0,.031,.04,.031,.002,16,top)
  }
  if(!fine)return
  for(let i=0;i<11;i++){
    const q=clock(nose,.609+.19*i)
    g.box(i===3||i===8?m.accent:coat(a),at(c,q,.369,0,-.076),[.276,.009,.032],.003,q)
    g.box(m.glow,at(c,q,.332,0,.019),[.116,.007,.026],.002,q)
    rivet(a,at(c,q,.344,0,.085),q,.005)
  }
  sector(a,m.trim,c,nose,[[.074,.336],[.089,.337],[.089,.341],[.076,.344]],.533,2.598,36)
  // A removable intake screen feeds the two upright ducts. The vanes
  // rotate behind a wire guard, inside the recessed return flange.
  const fan:V=[-.081,.418,-.261]
  cover(a,frame(a),[-.081,.419,-.243],back,.396,.381,.081,.046)
  g.band(dark,fan,-.024,0,.166,0,.002,32,back)
  g.band(cast,fan,-.025,.027,.181,.157,.006,32,back)
  for(let i=0;i<7;i++){
    const q=clock(back,tau*i/7)
    const blade:XY[]=[[.016,-.013],[.062,-.028],[.142,-.027],[.147,.022],[.123,.053],[.066,.034]]
    die(a,i===2?steel:nickel,at(fan,q,0,0,.009),q,blade,.015,.008,2)
  }
  g.band(gun,fan,-.011,.016,.053,0,.004,20,back)
  journal(a,at(fan,back,0,0,.015),back,.03)
  for(const r of [.071,.106,.142])g.band(steel,fan,.019,.025,r+.002,r-.002,.0008,32,back)
  for(let j=0;j<6;j++){
    const b=clock(back,tau*j/6)
    g.beam(steel,at(fan,b,.021,0,.024),at(fan,b,.169,0,.024),.006,.008,.001)
  }
  cover(a,frame(a),[.224,.431,-.246],back,.141,.231,.06,.014)
  tube(hose,[[.212,.467,-.233],[.23,.447,-.28],[.299,.568,-.28],[.296,.668,-.224],[.28,.782,-.224]],.012,.028)
  for(const s of pair){
    screw(a,[.224+.046*s,.343,-.246],back,.018)
    bleed(a,[.224+.046*s,.336,-.246],back,.014,.009,417+s)
  }
  docket(a,[0,.242,.266],nose,.317,.057,'DEICE')
  slideWear(a,[-.071,.091,.2605],nose,.391,.032,199)
  for(const s of pair) {
    cover(a,cast,[s*.397,.319,0],side(s),.319,.213,.047,.029)
    for(let i=0;i<4;i++)g.box(steel,[s*.401,.258+.044*i,.001],[.011,.019,.22],.002)
  }
}

function extract(a:Yard) {
  const {g,fine,m,tube}=a
  // Portable field head. The fines fall into a cyclone and a clamped
  // sediment jar. Twin rear braces keep the cantilever from twisting.
  for(const s of pair) {
    for(const k of pair)shoe(a,.456*s,.249*k,.08,.058)
    tube(frame(a),[[s*.454,.067,.25],[s*.327,.274,.134],[s*.247,.313,-.063],[s*.451,.055,-.25]],.033,.041)
    g.beam(cast,[s*.253,.287,-.073],[s*.383,.806,-.112],.065,.074,fine?.008:0)
    g.beam(cast,[s*.456,.071,.247],[s*.454,.071,-.246],.063,.056,.005)
    g.beam(coat(a),[s*.232,.287,-.083],[s*.219,.791,.16],.074,.071,fine?.007:0)
    journal(a,[s*.301,.312,-.07],side(s),.044,m.trim)
  }
  g.beam(gun,[-.301,.292,-.071],[.301,.292,-.071],.091,.114,.007)
  const p:V=[-.026,0,.079]
  g.band(steel,p,.734,.798,.119,0,.009,fine?24:10,top)
  g.turn(coat(a),p,[[.107,0],[.107,.077],[.129,.092],[.28,.091],[.507,.164],[.611,.178],
    [.706,.178],[.748,.138],[.749,0]],fine?32:10,top)
  g.band(steel,p,.657,.711,.192,.141,.006,fine?32:10,top)
  g.band(m.inlay,p,.112,.227,.094,.079,.005,fine?26:10,top)
  tube(hose,[[.033,.711,.09],[.084,.724,-.183],[.198,.884,-.228],[.29,1.064,-.213],[.226,1.174,-.156]],.041,.064)
  g.pipe(gun,[.227,1.17,-.156],[.214,1.164,-.096],.049,fine?14:6,.064)
  if(!fine)return
  for(let i=0;i<3;i++)g.band(i===1?m.accent:cast,p,.241+.019*i,.254+.019*i,.102,.08,.002,18,top)
  for(let i=0;i<14;i++) {
    const q=clock(top,(i+.343)*tau/14)
    g.beam(i%5?brass:cast,at(p,q,.096,0,.294),at(p,q,.173,0,.593),.012,.018,.002)
    rivet(a,at(p,q,.183,0,.711),q,.0056)
  }
  for(const s of pair){
    tube(steel,[[s*.434,.096,.204],[s*.483,.214,.19],[s*.413,.617,.123],[s*.285,.778,.105]],.013,.047)
    tube(wire,[[s*.266,.32,-.055],[s*.263,.418,.071],[s*.25,.754,.164]],.009,.031)
  }
  docket(a,[-.024,.641,.268],nose,.177,.05,'SIFT')
  g.band(crocus,p,.091,.132,.061,0,.003,18,top)
}

export const truing=fleet('truing-stand',[1.13,.64,1.66],{
  use:'True a bare 558 mm service rim on the cantilever. Back off both indicators before removing the arbor nut toward the aisle.',
  clearance:[.26,.23,.91,.33],
  sockets:[
    {name:'spindle',at:axle,normal:[0,0,1]},
    {name:'radial-post',at:[-.419,deck,-.064],normal:[0,1,0]},
    {name:'axial-post',at:[.419,deck,-.064],normal:[0,1,0]},
  ],
},a=>{
  if(a.ice)dry(a)
  else if(a.dust)extract(a)
  else leg(a)
  plank(a)
  arbor(a)
  rim(a)
  for(const s of pair)indicator(a,s)
})
