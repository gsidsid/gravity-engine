// Patch cart. Wet air enters the back of the regulator. Dry air feeds
// the hollow reel axle. The chuck is parked on the outboard spring clip.
import { type V, type Axes, type Coating, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { docket, fleet } from '../mobility/fleet.ts'
import { at, back, brass, cast, charcoal, clock, dark, die, gun, nickel, oxide,
  rivet, screw, shade, side, steel, top, type XY } from '../mobility/machining.ts'
import { beadLock, dryCart, dustGuard } from './cartDust.ts'
import { frostCart, thermalMeter, warmReel } from './cartFrost.ts'
import { rainCart } from './cartWet.ts'
import { cartWheel } from './cartWheel.ts'
import { patch } from './patchPress.ts'
import { jackFoot } from './repairWear.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, dial, frame, grip, hose, linen, slideWear, winding } from './tooling.ts'

const pipe=metal.cord(0xa44429), lagging=metal.elastic(0x342f28), copper=metal.satin(0xa06b43)
const spool:V=[-.158,.574,.125]
const inlet:V=[.092,.697,.023]

// A drawn cylinder with shallow elliptical ends, two formed welds, a
// tapped neck and an opposite drain boss. Datum at the centre of the tank.
function receiver(a:Yard,p:V,b:Axes,r:number,d:number,stock:Coating) {
  const {g,fine,m}=a
  const profile:XY[]=[[-1,0],[-1,.283],[-.976,.483],[-.929,.741],[-.867,.903],[-.749,.989],[-.664,1],
    [.664,1],[.749,.989],[.867,.903],[.929,.741],[.976,.483],[1,.283],[1,0]]
  const course=fine?profile:profile.filter((_,i)=>![2,4,6,7,9,11].includes(i))
  g.turn(stock,p,course.map(([u,v])=>[d*u,r*v]),fine?32:12,b)
  g.band(steel,p,.973*d,d+.025,r*.274,0,fine?.002:0,fine?16:7,b)
  g.band(brass,p,d+.018,d+.047,r*.168,0,fine?.001:0,fine?10:6,b)
  if(!fine)return
  const bands:XY[]=[[-.009,.982],[-.006,1.004],[0,1.021],[.007,1.01],[.009,.981]]
  for(const s of pair) {
    g.turn(cast,p,bands.map(([u,v])=>[u+s*.69*d,r*v]),32,b)
    g.band(charcoal,p,s*.46*d-.028,s*.46*d+.028,r*1.027,r*.981,.003,32,b)
    g.band(m.trim,p,s*.46*d-.018,s*.46*d+.018,r*1.045,r*.996,.003,32,b)
    for(let i=0;i<3;i++) {
      const q=clock(b,i*tau/3+.12)
      const c=at(p,q,r*1.05,0,s*.46*d),axis:Axes=[q[1],q[2],q[0]]
      g.box(steel,c,[.013,.026,.031],.002,axis)
      screw(a,at(c,axis,0,0,.0065),axis,.015,brass)
    }
  }
  g.band(cast,p,-d-.009,-d+.012,r*.196,0,.001,10,b)
}

function reel(a:Yard) {
  const {g,fine,m,tube}=a
  const red=a.ice?metal.cord(0x98542d):a.dust?metal.cord(0x9e7840):pipe
  const p=spool, r=.117
  g.pipe(steel,[-.158,.574,-.016],[-.158,.574,.257],.023,fine?18:8)
  g.band(frame(a),p,-.083,.082,r-.009,.022,fine?.008:0,fine?28:10,nose)
  for(const k of pair) {
    const c=at(p,nose,0,0,k*.082)
    g.band(cast,c,-.012,.013,.161,.132,fine?.004:0,fine?36:12,nose)
    g.band(gun,c,-.016,.016,.057,.021,fine?.003:0,fine?24:8,nose)
    const spokes=a.dust?7:a.ice?4:5
    for(let j=0;j<spokes;j++) {
      const q=clock(nose,j*tau/spokes+.154)
      g.beam(k<0?steel:coat(a),at(c,q,.042,0),at(c,q,.143,.018),a.ice?.058:a.dust?.025:.035,.0275,fine?.004:0)
      if(fine) {
        rivet(a,at(c,q,.143,.018,.013),q,.006)
        rivet(a,at(c,q,.048,.001,.016),q,.005,brass)
      }
    }
  }
  if(fine) {
    if(a.dust)beadLock(a,p)
    winding(a,p,nose,-.058,.055,r,.0107,5,red,Math.PI/2)
    g.band(m.trim,p,.105,.129,.032,.012,.003,16,nose)
    screw(a,at(p,nose,0,0,.129),nose,.023)
    g.band(steel,[-.158,.691,.067],-.017,.016,.014,.008,.002,12)
  } else g.band(red,p,-.067,.068,.129,.093,0,14,nose)
  if(a.ice)warmReel(a,p)
  else if(a.dust)dustGuard(a,p)
  // Flexible end declines under its own weight. An air chuck with a
  // lever lock drops into the fork on the left side of the reel bracket.
  tube(red,[[-.157,.691,.18],[-.28,.691,.179],[-.361,.627,.166],[-.374,.437,.15],
    [-.363,.366,.113],[-.341,.356,.011],[-.333,.442,-.004],[-.333,.571,-.004]],.01,.049)
  const chuck:V=[-.333,.545,-.004]
  g.pipe(steel,chuck,[-.333,.8,-.004],.012,fine?14:7)
  grip(a,[-.333,.596,-.004],top,.126,.018)
  const end:V=[-.333,.775,.067]
  g.pipe(brass,[-.333,.786,-.004],end,.015,fine?14:6)
  g.band(cast,end,-.021,.019,.019,.007,fine?.003:0,fine?16:7,nose)
  g.beam(frame(a),[-.32,.655,-.017],[-.153,.596,-.001],.032,.027,.003)
  g.band(gun,[-.333,.654,-.004],-.014,.013,.028,.016,fine?.002:0,fine?18:8,top)
  if(!fine) {
    g.beam(oxide,[-.332,.792,.053],[-.332,.822,-.016],.011,.009)
    if(a.ice)return
    const q=clock(nose,-.532)
    g.pipe(m.accent,at(p,q,.146,0,.077),at(p,q,.146,0,.188),.012,6)
    return
  }
  g.beam(oxide,[-.332,.792,.053],[-.332,.822,-.016],.011,.009,.001)
  for(let i=0;i<3;i++)g.band(brass,chuck,.008+.012*i,.015+.012*i,.016,.01,.001,10,top)
  // The insulated winding uses its own short rewind bell.
  if(a.ice)return
  const q=clock(nose,-.532)
  const latch=at(p,q,.146,0,.11)
  g.pipe(steel,at(p,q,.146,0,.08),at(p,q,.146,0,.188),.009,14)
  grip(a,latch,nose,.074,.012,m.accent)
}

function regulator(a:Yard) {
  const {g,m,fine,tube}=a
  const p=inlet
  g.pipe(cast,[.092,.457,.001],[.092,.764,.001],.032,fine?18:8)
  cover(a,frame(a),[.092,.723,.041],nose,.249,.091,.058,.021)
  if(a.ice) thermalMeter(a)
  else for(const s of pair) {
    const x=.092+s*.069
    g.pipe(cast,[x,.73,.006],[x,.841,.006],.014,fine?14:7)
    const small=a.dust&&s>0
    dial(a,[x,small?.808:.825,.043],nose,small?.044:.059,'BAR',s<0?-.812:.528,s>0)
  }
  const valve:V=[.092,.719,.084]
  g.band(brass,valve,-.058,.033,.034,0,fine?.004:0,fine?18:8,nose)
  g.band(oxide,valve,.014,.066,.038,0,fine?.005:0,fine?20:8,nose)
  g.band(steel,p,-.156,.005,.024,0,fine?.003:0,fine?18:8,top)
  g.band(m.glass,p,-.129,-.041,.032,.021,fine?.003:0,fine?20:9,top)
  tube(copper,[[.092,.565,.023],[.016,.583,.013],[-.043,.638,-.009],[-.147,.621,-.007],
    [-.158,.574,.001]],.009,.032)
  if(!fine)return
  for(let j=0;j<14;j++){
    const q=clock(nose,tau*j/14)
    g.box(j===3?linen:gun,at(valve,q,.038,0,.043),[.036,.004,.007],.001,q)
  }
  screw(a,at(valve,nose,0,0,.066),nose,.022)
  for(const d of [-.143,-.053])g.band(brass,p,d,d+.021,.037,.019,.003,14,top)
  for(let j=0;j<6;j++){
    const q=clock(top,tau*j/6)
    g.pipe(cast,at(p,q,.033,0,-.13),at(p,q,.033,0,-.042),.003,7)
  }
  g.band(m.accent,p,-.176,-.15,.013,0,.001,10,top)
  for(const s of pair) {
    screw(a,[.092+s*.101,.725,.041],nose,.017)
    stamp(a,[.092+s*.067,.709,.041],nose,s<0?'IN':'OUT',.015,linen)
  }
}

function trolley(a:Yard) {
  const {g,fine,m,tube}=a
  rainCart(a)
  // Two separate receivers, one for storage and one for dry delivery.
  for(const s of pair) {
    const z=.146*s
    if(s<0) receiver(a,[0,.249,-.102],side(-1),.093,.289,gun)
    else receiver(a,[0,.215,z],side(s),.121,.289,coat(a))
    g.beam(cast,[s*.267,.068,.205],[s*.123,.061,.163],.037,.041,fine?.005:0)
    jackFoot(a,s*.267,.205,.074,.053)
    cartWheel(a,s*.354,-.158,.118,.036)
    g.beam(frame(a),[s*.135,.079,-.182],[s*.135,.079,.207],.039,.047,.005)
    g.box(cast,[s*.135,.125,-.103],[.052,.083,.056],.005)
    g.beam(steel,[s*.241,.121,-.28],[s*.24,.118,-.154],.035,.041,.004)
    tube(frame(a),[[s*.241,.122,-.272],[s*.241,.381,-.271],[s*.221,.894,-.3],
      [s*.189,1.003,-.31],[s*.078,1.003,-.31]],.021,.051)
  }
  g.pipe(steel,[-.367,.118,-.158],[.368,.118,-.158],.023,fine?18:7)
  g.pipe(lagging,[-.134,1.003,-.31],[.134,1.003,-.31],.026,fine?16:7)
  cover(a,frame(a),[0,.367,-.012],top,.648,.489,.054,.042)
  tube(copper,[[.317,.215,.146],[.376,.215,.146],[.376,.325,-.077],
    [.19,.49,-.103],[.092,.541,-.1],[.092,.692,.001]],.012,.039)
  tube(hose,[[-.309,.249,-.102],[-.395,.263,-.102],[-.414,.328,.019],
    [-.293,.42,.024],[-.235,.365,.035]],.011,.045)
  if(!fine){
    cover(a,lagging,[0,.558,-.315],back,.409,.216,.092,.016)
    for(const s of pair) g.box(gun,[s*.191,.581,-.261],[.078,.064,.028])
    return
  }
  // The coupler is capped between fills. A split washer and a drip trail
  // beneath the fitting mark the frequently disconnected side of the tray.
  cover(a,gun,[-.183,.377,.152],top,.157,.124,.021,.016)
  g.band(brass,[-.183,.377,.152],-.012,.036,.024,0,.002,16,top)
  g.band(steel,[-.183,.377,.152],.006,.021,.027,.019,.002,12,top)
  g.band(dark,[-.183,.377,.152],.028,.042,.021,0,.003,16,top)
  tube(lagging,[[-.182,.412,.152],[-.218,.429,.173],[-.238,.409,.142],[-.217,.382,.139]],.004,.012)
  for(const s of pair) {
    slideWear(a,[s*.105,.367,.191],top,.183,.028,412+s)
    chip(a,[s*.223,.367,.034],top,.067,.024,82+s)
    g.box(gun,[s*.223,.608,-.268],[.049,.121,.054],.008)
    for(const j of pair)g.band(nickel,[s*.223,.608,-.268],j*.046-.006,j*.046+.006,.033,.019,.001,16,top)
  }
  docket(a,[0,.207,.278],nose,.21,.061,'DRY 12',gun,linen)
  for(const s of pair) {
    const p:V=[s*.135,.334,.146]
    g.box(cast,p,[.05,.052,.108],.004)
    for(const x of pair)g.box(m.trim,[s*.223+x*.017,.345,.233],[.009,.021,.004])
    const q:V=[s*.173,.346,.232]
    screw(a,q,nose,.016)
    bleed(a,q,nose,.024,.013,169+s)
  }
  // A hinged patch wallet straddles the two rising push rails. Three
  // snaps close the laminated flap, with the outer skins caught in hems.
  const pouch:V=[0,.558,-.295]
  cover(a,lagging,pouch,back,.408,.219,.079,.033)
  cover(a,metal.cord(0x675342),[0,.554,-.306],back,.379,.188,.041,.031)
  die(a,metal.cord(0x735b45),[0,.606,-.316],back,[[-.192,.053],[-.162,-.022],
    [-.121,-.054],[.115,-.054],[.171,-.013],[.185,.053]],.028,.018,3)
  for(const x of [-.117,0,.117])rivet(a,[x,.572,-.316],back,.009,brass)
  for(const s of pair) {
    g.box(gun,[s*.191,.581,-.261],[.078,.046,.028],.004)
    g.box(steel,[s*.191,.493,-.263],[.086,.023,.024],.003)
  }
  fretting(a,[.013,.566,-.316],back,.201,.013,9,330)
  for(let j=-6;j<=6;j++){
    g.band(j%3?gun:m.trim,[.018*j,1.003,-.31],-.004,.004,.027,.024,0,14)
  }
}

function skids(a:Yard) {
  const {g,m,tube,fine}=a
  frostCart(a)
  // Insulated low-pressure bottle. Twin runners curl above the slush line,
  // with a pull bar at the rear and a demister on the outboard return.
  for(const s of pair){
    const x=.263*s
    const path:XY[]=[[-.342,0],[.274,0],[.403,.068],[.413,.11],[.38,.126],[-.291,.081],[-.374,.036]]
    die(a,frame(a),[x+s*.059,0,0],side(s),path.map(([z,y])=>[-s*z,y]),.118,.012,fine?3:1)
    tube(brass,[[x,.048,.207],[x,.153,.37],[x,.188,.309],[x,.173,.229]],.012,.024)
    tube(cast,[[x,.056,-.273],[x,.456,-.278],[x,.646,-.337],[x*.66,.685,-.357]],.021,.043)
  }
  g.pipe(gun,[-.182,.685,-.357],[.181,.685,-.357],.024,fine?16:8)
  receiver(a,[0,.22,-.024],side(1),.141,.316,m.inlay)
  g.loft(coat(a),[[-.305,.152,.129,.039,0,.223],[-.203,.327,.164,.044,0,.217],
    [.184,.331,.149,.048,0,.223],[.312,.266,.113,.044,0,.224]], [0,0,0],nose)
  cover(a,frame(a),[0,.239,.316],nose,.414,.173,.046,.041)
  for(let j=0;j<(fine?8:4);j++){
    const x=(j-(fine?3.5:1.5))*(fine?.044:.086)
    g.box(j===1?m.accent:cast,[x,.239,.318],[.027,.121,.023],.004)
  }
  tube(copper,[[.333,.22,-.024],[.397,.22,-.024],[.397,.394,-.154],
    [.274,.512,-.197],[.088,.514,-.184],[.092,.662,-.006]],.013,.039)
  if(!fine)return
  for(const s of pair){
    const p:V=[s*.342,.221,-.012],b=side(s)
    cover(a,frame(a),p,b,.251,.226,.026,.034)
    for(const k of pair) {
      const q=at(p,b,k*.088,.081)
      screw(a,q,b,.016)
      bleed(a,q,b,.057,.018,57+k+s)
    }
    stamp(a,p,b,'WARM',.031,linen)
    fretting(a,at(p,b,0,-.087),b,.167,.014,9,11+s)
  }
  for(let i=0;i<3;i++)g.box(m.glow,[0,.201+.036*i,.317],[.37,.007,.004])
  for(const s of pair) {
    const x=.263*s
    cover(a,charcoal,[x,.401,-.094],top,.098,.188,.081,.019)
    for(let j=0;j<7;j++) {
      const z=-.16+.021*j
      g.box(j===1?m.trim:cast,[x,.401,z],[.083,.011,.01],.002)
    }
    // Stainless guards across the high wear returns of the ice shoe.
    tube(nickel,[[x,.071,.321],[x,.17,.334],[x,.355,.271],[x,.375,.164],[x,.346,.107]],.011,.036)
    const q:V=[x,.186,.308]
    g.box(gun,q,[.056,.035,.028],.005)
    rivet(a,[x,.186,.322],nose,.008)
  }
  // Desiccant cartridge behind the receiver. An iced filter can be
  // changed through this opening without removing the upper regulator.
  cover(a,frame(a),[0,.212,-.332],back,.303,.174,.073,.024)
  for(const s of pair) {
    const q:V=[s*.088,.213,-.337]
    g.band(steel,q,-.014,.018,.052,0,.005,18,back)
    g.band(shade,q,.009,.024,.044,0,.002,16,back)
    for(let i=-2;i<=2;i++)g.box(s<0?m.trim:nickel,[s*.088+.012*i,.213,-.363],[.006,.069-.009*Math.abs(i),.008],.001)
  }
  docket(a,[0,.256,.335],nose,.186,.052,'8 BAR')
}

function bottles(a:Yard) {
  const {g,tube,fine,m}=a
  dryCart(a)
  // Tall replaceable cylinders ride between a pair of large balloon wheels.
  g.pipe(steel,[-.385,.153,-.16],[.387,.153,-.16],.028,fine?18:7)
  cover(a,frame(a),[0,.217,-.059],top,.623,.457,.055,.039)
  for(const s of pair){
    const x=s*.167
    cartWheel(a,s*.382,-.16,.153,.052)
    jackFoot(a,s*.269,.187,.081,.055)
    g.beam(cast,[s*.269,.059,.187],[s*.229,.197,.079],.043,.039,.004)
    receiver(a,[x,.622,-.173],top,.134,.391,s<0?coat(a):metal.enamel(0x5c645b))
    g.band(gun,[x,.21,-.173],-.006,.077,.125,.068,.006,fine?24:9,top)
    g.pipe(brass,[x,1.046,-.173],[x*.37,1.046,-.173],.014,fine?14:7)
    g.band(m.accent,[x,1.046,-.173],-.007,.022,.031,0,.004,fine?18:8,top)
    tube(cast,[[s*.285,.182,-.285],[s*.289,.838,-.291],[s*.256,1.093,-.223],
      [s*.214,1.135,-.213],[s*.076,1.135,-.213]],.014,.041)
    if(!fine)continue
    for(const y of [.421,.827]) {
      g.box(gun,[x,y,-.047],[.144,.027,.032],.004)
      g.box(m.trim,[x,y,-.029],[.079,.041,.017],.003)
      for(const k of pair)rivet(a,[x+.027*k,y,-.0205],nose,.007,cast)
    }
  }
  g.pipe(lagging,[-.149,1.135,-.213],[.149,1.135,-.213],.022,fine?18:7)
  g.pipe(brass,[-.099,1.046,-.173],[.099,1.046,-.173],.016,fine?12:6)
  tube(copper,[[0,1.046,-.173],[0,1.023,.003],[-.018,.934,.006],[-.021,.76,.004]],.012,.036)
  // Washable pleated filter on the front outrigger.
  const p:V=[-.07,.238,.108]
  g.band(gun,p,-.047,.177,.087,0,.011,fine?24:8,top)
  g.band(m.trim,p,.034,.126,.094,.084,.004,fine?24:8,top)
  tube(hose,[[.012,.336,.108],[.086,.335,.112],[.117,.38,.034],[.092,.545,.007]],.016,.033)
  if(!fine)return
  for(const s of pair){
    slideWear(a,[s*.223,.217,.129],top,.14,.047,112+s)
    for(const z of [.004,.119])screw(a,[s*.295,.217,z],top,.018)
    const q:V=[s*.167,.744,-.036]
    cover(a,gun,q,nose,.114,.064,.019,.007)
    stamp(a,q,nose,s>0?'B2':'A1',.035,linen)
    fretting(a,at(q,nose,0,-.022),nose,.084,.007,6,681+s)
    for(const j of pair)rivet(a,at(q,nose,j*.047,0),nose,.0047)
  }
  for(let j=0;j<24;j++){
    const q=clock(top,tau*j/24)
    g.box(j%5===0?brass:shade,at(p,q,.096,0,.08),[.126,.011,.012],.002,q)
  }
  for(const y of [.26,.374])g.band(steel,[-.07,y,.108],-.011,.012,.104,.081,.003,26,top)
}

export const air=fleet('tyre-patch-cart',[.905,.852,1.175],{
  use:'Park the reel toward the service aisle. The left dial shows receiver pressure. The right dial shows delivery pressure to the wheel.',
  clearance:[.36,.42,.92,.21],
  sockets:[
    {name:'air-chuck',at:[-.333,.775,.086],normal:[0,0,1]},
    {name:'patch-shoe',at:[.256,.522,.154],normal:[0,1,0]},
  ],
},a=>{
  if(a.ice)skids(a)
  else if(a.dust)bottles(a)
  else trolley(a)
  const {g,fine}=a
  // One load path from the cross-beam to the frame of the regional cart.
  g.beam(frame(a),[-.204,.576,-.003],[.25,.458,.008],.053,.033,fine?.006:0)
  g.beam(steel,[-.158,.57,-.001],[-.17,a.dust?.207:.342,.003],.039,.049,fine?.005:0)
  g.beam(steel,[.22,.473,.005],[.227,a.dust?.196:.347,.006],.046,.038,fine?.003:0)
  reel(a)
  regulator(a)
  patch(a)
})
