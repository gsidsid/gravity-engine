// The folding hinge is the exchange interface. The jaws bear on its two
// 34 mm bores, leaving both wheelsets clear to turn and drop out below.
import { type V, type Coating, along } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair, wire } from '../mobility/coachwork.ts'
import { docket, feet, fleet } from '../mobility/fleet.ts'
import { dustRig } from './liftGantry.ts'
import { recovery } from './liftThaw.ts'
import { pumpBench } from './liftBench.ts'
import { raisedCycle } from './raisedCycle.ts'
import { jackFoot } from './repairWear.ts'
import { at, back, brass, burnish, cast, charcoal, clock, dark, die, gun, nickel, oxide,
  ram, rivet, screw, shade, side, steel, top } from '../mobility/machining.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { coat, cover, crank, crocus, frame, grip, hose, journal, linen, oil, slideWear, winding } from './tooling.ts'

const hinge=1.216, line=-.099, rail=-.25
const lead=metal.cord(0x884332), rust=metal.grit(0x653f2e)

export function yoke(a:Yard) {
  const {g,fine,m}=a, y=hinge
  cover(a,frame(a),[0,y+.04,rail],top,.438,.086,.08,.018)
  for(const s of pair) {
    const b=side(s), p:V=[0,y,line], x=s*.182
    g.beam(coat(a),[x,y,rail],[x,y,line],.076,.058,fine?.009:0)
    // ISO taper and compression ring on the 30 mm journal pin. The
    // folding knuckle ends at 106 mm, with 15 mm of actual engagement.
    g.turn(burnish,p,[[.091,0],[.091,.008],[.094,.015],[.246,.015],[.247,.014],[.247,0]],fine?18:8,b)
    if(!fine)g.band(nickel,p,.103,.106,.029,.018,0,8,b)
    g.band(brass,p,.106,.113,.027,.0176,0,fine?22:8,b)
    g.band(steel,p,.107,.156,.03,.013,fine?.003:0,fine?24:8,b)
    g.turn(frame(a),p,[[.138,.012],[.138,.028],[.15,.043],[.209,.043],
      [.219,.033],[.219,.014],[.138,.012]],fine?24:8,b)
    g.band(m.trim,p,.212,.232,.027,.012,.002,fine?18:7,b)
    const q:V=[.243*s,y,line]
    // A fixed stop on the left and a spring-backed quick-release on the right.
    if(s<0) {
      journal(a,q,b,.024)
    } else {
      const l:V=[.238,y+.086,line-.053]
      g.beam(cast,q,l,.02,.017,fine?.003:0)
      grip(a,[.238,y+.069,line-.042],along(q,l),.094,.014,m.accent)
      if(fine) {
        screw(a,[.247,y,line],b,.018)
        winding(a,p,b,.119,.143,.03,.0026,3.6,brass)
      }
    }
    if(!fine)continue
    cover(a,shade,[x,y+.039,rail+.04],top,.038,.119,.01,.005)
    for(let i=0;i<6;i++){
      const c=[x,y+.04,rail+.01+.014*i] as V
      g.box(i%3?steel:m.trim,c,[i%3?.011:.025,.0026,.002])
    }
    for(const k of pair){
      screw(a,[s*(.126+k*.029),y+.04,rail],top,.017)
      screw(a,[s*.212,y+.019*k,rail+.021],b,.013)
    }
    chip(a,[s*.162,y+.04,rail-.011],top,.04,.018,31+s)
    fretting(a,[x,y-.027,rail+.043],nose,.054,.006,5,928+s)
    g.band(charcoal,p,.109,.116,.034,.027,.001,18,b)
  }
}

// The dropped wheel sits above an oil catch pan. The stiffening ribs run
// downhill into the sump. The wet trace is confined to the spoke drop line.
function catchPan(a:Yard,width:number,low:number,length:number,z:number,tone:Coating) {
  const {g,fine}=a
  cover(a,tone,[0,low+.017,z],top,width,length,.017,.046)
  for(const s of pair){
    g.box(cast,[s*(width/2-.014),low+.027,z],[.014,.043,length-.052],fine?.005:0)
    g.box(steel,[0,low+.023,z+s*(length/2-.017)],[width-.029,.036,.019],fine?.004:0)
  }
  if(!fine)return
  const n=11
  for(let i=0;i<n;i++){
    const x=(width-.102)*(i/(n-1)-.5)
    cover(a,i===6?steel:gun,[x,low+.026,z-.025],top,.016,length-.163,.015,.006)
  }
  const sump:V=[.161,low+.017,z+.5*length-.063]
  g.band(steel,sump,-.004,.002,.023,0,.001,16,top)
  screw(a,[sump[0],sump[1]+.002,sump[2]],top,.019,brass)
  const roll=rand(1214)
  for(let i=0;i<18;i++) {
    const x=-.121+roll()*.151, d=(roll()-.5)*.022
    const r=.0026+.004*roll()
    g.band(i%4?oil:rust,[x,low+.017,z+.5*length-.057+d],-.001-i*.000031,.0001+i*.000041,r,0,0,7,top)
  }
  for(const s of pair) {
    const p:V=[s*(width*.5-.014),low+.0485,z]
    fretting(a,p,clock(top,Math.PI/2),length*.76,.009,18,82+s)
    slideWear(a,[s*.142,low+.041,z+.5*length-.017],top,.171,.01,143+s)
  }
}

// Counterbalanced floor jack. The carriage slides between bright rails.
// The pump pedal and pressure return both feed the lower cylinder block.
function hydraulic(a:Yard) {
  const {g,m,tube,fine}=a
  const z=-.356
  pumpBench(a)
  catchPan(a,.476,0,.602,.127,shade)
  for(const s of pair){
    const x=.293*s
    feet(a,[x,.041,0],.102,.902,.041,.019)
    g.loft(coat(a),[[-.451,.043,.051,.011,0,.094],[-.341,.046,.063,.011,0,.103],
      [-.099,.042,.041,.009,0,.081],[.365,.041,.033,.011,0,.069],[.432,.035,.019,.009,0,.056]], [x,0,0],nose)
    g.beam(cast,[x,.111,z],[s*.101,.633,z],.068,.048,fine?.006:0)
    g.box(gun,[s*.128,.767,z],[.058,1.31,.105],.008)
    g.pipe(burnish,[s*.092,.133,z+.017],[s*.092,1.406,z+.017],.014,fine?18:7)
    g.band(steel,[s*.092,0,z+.017],1.124,1.31,.029,.011,.003,fine?16:7,top)
    if(!fine)continue
    for(const y of [.17,1.096,1.342]){
      g.band(nickel,[s*.092,y,z+.017],-.012,.012,.023,.011,.002,18,top)
    }
    for(let i=0;i<11;i++) {
      const p:V=[s*.128,.413+i*.067,z+.053]
      g.box(i===5?m.accent:steel,p,[.029,.006,.002])
    }
    g.box(nickel,[x,.106,.271],[.048,.023,.183],.005)
    for(let i=0;i<8;i++)g.box(charcoal,[x,.118,.202+i*.019],[.037,.005,.009],.001)
  }
  cover(a,frame(a),[0,.146,z],top,.668,.17,.084,.019)
  cover(a,coat(a),[0,1.449,z],top,.362,.157,.077,.015)
  cover(a,cast,[0,1.331,z+.075],nose,.205,.072,.14,.012)
  cover(a,coat(a),[0,1.21,-.275],nose,.217,.196,.105,.021)
  if(fine)ram(a,[0,.094,z],[0,1.202,z],.058,oxide,0)
  else {
    g.pipe(oxide,[0,.127,z],[0,.748,z],.059,10)
    g.pipe(nickel,[0,.727,z],[0,1.225,z],.034,8)
  }
  // Separate pressure cylinder and hinged treadle.
  const p:V=[-.316,.104,-.249]
  g.band(cast,p,-.023,.124,.061,0,.007,fine?18:8,top)
  g.band(steel,p,.12,.158,.039,0,.002,fine?18:8,top)
  g.beam(steel,[-.316,.248,-.31],[-.407,.174,.035],.031,.036,.004)
  g.pipe(nickel,[-.377,.247,-.31],[-.26,.247,-.31],.019,fine?16:7)
  g.beam(cast,[-.333,.119,-.318],[-.337,.241,-.31],.031,.038,.004)
  journal(a,[-.375,.247,-.31],side(-1),.03)
  cover(a,gun,[-.409,.211,.023],top,.143,.13,.039,.019)
  tube(lead,[[-.351,.154,-.25],[-.432,.168,-.294],[-.394,.258,-.427],[-.18,.268,-.461],
    [0,.204,-.422],[0,.218,z]],.009,.036)
  tube(hose,[[-.286,.156,-.241],[-.191,.328,-.213],[0,.368,-.225],[0,.332,z]],.011,.047)
  // Inspection gauge on a small elbow, at reading height above the carriage.
  g.pipe(steel,[0,1.436,z],[0,1.505,z],.016,fine?14:6)
  gauge(a,[0,1.529,z+.033],nose,.064)
  if(!fine)return
  for(let i=0;i<6;i++)g.box(i===4?crocus:cast,[-.409,.213,-.025+i*.018],[.121,.008,.008],.002)
  for(const s of pair) {
    screw(a,[s*.129,1.449,z],top,.023)
    chip(a,[s*.095,1.449,z],top,.036,.022,181+s)
    screw(a,[s*.265,.146,z],top,.022)
  }
  docket(a,[0,1.415,-.264],nose,.21,.051,'LIFT 3')
  cover(a,gun,[0,1.289,-.274],nose,.155,.029,.008,.004)
  stamp(a,[0,1.289,-.274],nose,'40 KG',.018,linen)
  for(let i=0;i<5;i++){
    const q=clock(nose,.671)
    g.box(i%2===0?m.accent:dark,[-.067+i*.031,.1,-.27],[.004,.017,.05],0,q)
  }
}

function thermal(a:Yard) {
  const {g,m,tube,fine}=a
  recovery(a)
  catchPan(a,.542,.072,.608,.121,m.inlay)
  // The meltwater shoe carries an insulated screw tower. A pair of
  // ducted air knives warm the underside of the folded drive.
  cover(a,frame(a),[0,.078,-.018],top,.707,.851,.078,.091)
  for(const s of pair) {
    const x=s*.313
    die(a,coat(a),[x+s*.044,0,0],side(s),
      [[-.442*s,.033],[-s*.332,.013],[s*.397,.02],[s*.467,.087],
        [s*.447,.135],[-s*.249,.201],[-s*.43,.123]],.094,.032,fine?4:1)
    tube(steel,[[x,.105,.333],[x,.23,.337],[x,.271,-.126],[x,.176,-.246]],.016,.05)
    cover(a,frame(a),[x,.207,-.038],top,.102,.363,.13,.024)
    cover(a,shade,[x,.221,-.043],top,.074,.329,.036,.013)
    if(!fine)continue
    for(let i=0;i<14;i++){
      const z=-.181+i*.021
      g.box(i%3===1?m.glow:steel,[x,.223,z],[.061,.009,.01],.001)
    }
    for(const z of [-.349,.313]) {
      const q:V=[s*.357,.077,z]
      screw(a,q,side(s),.022)
      bleed(a,at(q,side(s),0,-.006),side(s),.042,.019,481+s)
    }
  }
  const c:V=[0,0,-.349]
  g.loft(frame(a),[[.06,.219,.109,.032],[.266,.214,.114,.041],
    [.562,.131,.083,.028],[1.423,.129,.079,.021],[1.581,.147,.096,.024]],c,top)
  for(const s of pair) {
    const x=.136*s
    g.pipe(nickel,[x,.376,-.312],[x,1.545,-.312],.017,fine?14:6)
    g.band(cast,[x,0,-.312],1.108,1.286,.034,.014,.004,fine?18:8,top)
    if(!fine)continue
    for(const y of [.417,.541,1.443])g.band(charcoal,[x,y,-.312],-.033,.033,.032,.013,.004,16,top)
    const p:V=[s*.137,.966,-.363],b=side(s)
    cover(a,coat(a),p,b,.117,.756,.041,.017)
    for(const k of pair) {
      const q=at(p,b,0,.341*k)
      screw(a,q,b,.018)
      bleed(a,q,b,.031,.011,k+s+319)
    }
    stamp(a,p,clock(b,Math.PI/2),'THAW',.056,frame(a))
  }
  cover(a,coat(a),[0,1.206,-.226],nose,.343,.144,.121,.024)
  cover(a,cast,[0,1.517,-.245],nose,.344,.119,.181,.031)
  const hood:V=[0,1.793,-.156]
  cover(a,frame(a),[0,1.779,-.34],top,.279,.146,.223,.024)
  g.loft(coat(a),[[-.279,.15,.043,.024,0,-.026],[-.207,.163,.067,.036,0,-.013],
    [.011,.179,.061,.023],[.296,.217,.047,.028],[.387,.21,.032,.022]],hood,nose)
  g.box(gun,[0,1.758,.032],[.367,.05,.316],.015)
  g.box(m.glow,[0,1.736,.049],[.317,.017,.244],.007)
  // Lockable boot and external flywheel for emergency manual lowering.
  const drive:V=[-.261,.305,-.346]
  crank(a,drive,side(-1),.121,-.43,oxide)
  g.pipe(cast,drive,[0,.305,-.346],.034,fine?20:7)
  tube(hose,[[.164,.174,-.36],[.219,.369,-.32],[.258,.777,-.303],[.227,1.366,-.329],
    [.161,1.557,-.35],[.136,1.633,-.321]],.017,.046)
  if(!fine)return
  // A narrow open maintenance channel exposes the lead screw, traveller
  // and end bearings. Slotted returns protect it from the recirculated air.
  const rail:V=[0,1.01,-.453]
  cover(a,gun,rail,back,.169,.754,.046,.022)
  g.pipe(steel,[0,.686,-.462],[0,1.347,-.462],.014,16)
  for(const y of [.683,1.207,1.346]) {
    const q:V=[0,y,-.482]
    cover(a,y===1.207?m.trim:cast,q,back,.124,.093,.064,.016)
    for(const s of pair)screw(a,[.046*s,y,-.482],back,.014)
  }
  winding(a,[0,.714,-.462],top,.003,.464,.014,.0035,31,nickel)
  winding(a,[0,1.228,-.462],top,0,.086,.014,.0035,6,nickel)
  for(const s of pair) {
    g.box(cast,[s*.074,1.001,-.458],[.012,.694,.013],.003)
    fretting(a,[s*.074,1.024,-.4645],clock(back,Math.PI/2),.561,.004,21,79+s)
    bleed(a,[s*.046,.678,-.482],back,.031,.012,312+s)
  }
  docket(a,[0,1.529,-.454],back,.228,.061,'THAW 2')
  // A gasketed service hatch carries the replaceable desiccant screen.
  cover(a,gun,[0,.778,-.26],nose,.186,.311,.028,.023)
  cover(a,coat(a),[0,.778,-.251],nose,.169,.296,.021,.017)
  for(let j=0;j<8;j++){
    const k=.689+.018*j
    g.box(shade,[0,k,-.25],[.103,.01,.005],.002)
    g.box(nickel,[0,k+.004,-.246],[.111,.005,.012],.001)
  }
  for(const s of pair)for(const t of pair)screw(a,[s*.062,.778+t*.128,-.251],nose,.016)
  stamp(a,[0,.872,-.251],nose,'DRY',.024,gun)
  slideWear(a,[.013,.668,-.251],nose,.095,.021,643)
  for(let i=0;i<8;i++) {
    const z=-.075+i*.034
    g.box(steel,[0,1.73,z],[.351,.009,.009],.002)
  }
  docket(a,[0,1.794,.241],nose,.231,.049,'HEAT 2')
  for(let j=0;j<9;j++) {
    const x=-.117+j*.029
    g.box(steel,[x,1.844,-.219],[.014,.018,.223],.004)
  }
  for(const s of pair) {
    cover(a,cast,[s*.161,.291,-.231],nose,.068,.139,.039,.011)
    for(let j=0;j<4;j++)g.box(shade,[s*.161,.248+j*.022,-.228],[.045,.009,.011],.002)
  }
  for(let j=0;j<6;j++){
    g.box(j<4?m.signal:gun,[-.056+j*.021,1.514,-.243],[.014,.033,.006],.002)
  }
}

function field(a:Yard) {
  const {g,fine,tube,m}=a
  dustRig(a)
  // The shackle pins pivot on a folding bipod. Two stays prevent the
  // suspended yoke pitching under the eccentric folded load.
  const z=(line+rail)*.5
  for(const s of pair){
    const x=s*.361
    for(const k of pair){
      const q:V=[s*.413,.069,k*.424]
      jackFoot(a,q[0],q[2],.095,.064)
      const end:V=[x+k*.021,1.759,z]
      g.pipe(frame(a),q,end,.031,fine?18:12)
      const b=along(q,end)
      g.band(coat(a),q,.041,.48,.042,.026,fine?.004:0,fine?18:10,b)
      if(!fine){
        for(const d of [.496,1.436])g.band(nickel,q,d,d+.028,.046,0,0,8,b)
        continue
      }
      for(const d of [.049,.421,.496,1.436])g.band(nickel,q,d,d+.028,.046,.029,.003,16,b)
      for(let i=0;i<4;i++)g.band(i===2?m.accent:gun,q,.13+.041*i,.154+.041*i,.043,.037,0,14,b)
    }
    g.beam(cast,[s*.402,.226,-.4],[s*.4,.226,.393],.029,.04,fine?.004:0)
    g.pipe(nickel,[x-.072,1.743,z],[x+.078,1.743,z],.028,fine?16:7)
    journal(a,[x+s*.069,1.743,z],side(s),.061)
    // Both lines leave the forward tangent so the shared shaft pays out
    // equally. A short bridle leads aft to keep the crossbar level.
    const drum:V=[s*.19,1.738,z], eye:V=[s*.207,1.455,line]
    g.band(gun,drum,-.026,.026,.071,.022,fine?.003:0,fine?24:10)
    for(const d of pair)g.band(m.trim,drum,.026*d-.004,.026*d+.004,.091,.031,fine?.002:0,fine?24:10)
    g.pipe(wire,eye,[s*.207,1.739,line],.006,fine?10:5)
    for(const zz of [rail,line]) {
      const u:V=[s*.189,hinge+.025,zz],b=along(u,eye)
      g.pipe(wire,u,eye,.0058,fine?10:5)
      if(!fine)continue
      g.band(steel,u,.002,.039,.014,.003,.0015,10,b)
      g.band(brass,u,.031,.059,.009,.005,.001,10,b)
    }
    journal(a,eye,side(s),.021)
    if(fine){
      winding(a,drum,side(s),-.017,.017,line-z,.0055,2.5,wire,s<0?Math.PI:0)
      g.band(cast,drum,-.036,.036,.036,.018,.002,18)
    }
    tube(lead,[[s*.204,1.251,rail],[s*.277,1.366,-.323],[s*.366,1.324,-.258],
      [s*.389,1.033,-.27]],.008,.031)
  }
  g.pipe(steel,[-.407,1.738,z],[.428,1.738,z],.031,fine?22:8)
  const c:V=[-.303,1.738,z]
  g.band(coat(a),c,-.045,.046,.113,.026,fine?.012:0,fine?30:12)
  g.band(cast,c,-.051,.05,.09,.022,fine?.006:0,fine?26:10)
  g.pipe(cast,c,[-.466,1.738,z],.019,fine?16:7)
  g.beam(coat(a),[-.388,.253,-.391],[.39,.253,-.391],.075,.076,fine?.005:0)
  // Pan on a removable canvas roll. The two bars on the gantry can fold
  // once the roll has been lifted away.
  cover(a,metal.cord(0x665143),[0,.017,.051],top,.68,.681,.017,.056)
  catchPan(a,.499,.017,.584,.07,gun)
  for(const s of pair)g.pipe(rust,[s*.297,.048,-.246],[s*.297,.048,.342],.039,fine?16:8)
  if(!fine){
    g.pipe(cast,[-.312,1.676,z+.094],[-.37,1.63,z+.086],.025,7)
    return
  }
  // A ratchet and sprung pawl hold the drive against the suspended weight.
  for(let j=0;j<20;j++){
    const q=clock(side(-1),j*Math.PI/10)
    g.box(j%5===0?brass:steel,at(c,q,.114,0,.009),[.024,.012,.021],.001,q)
  }
  const pawl:V=[-.304,1.634,z+.086]
  g.beam(brass,pawl,[-.312,1.676,z+.094],.029,.02,.003)
  g.pipe(steel,pawl,[-.362,1.634,z+.086],.018,12)
  journal(a,[-.362,1.634,z+.086],side(-1),.031)
  for(const s of pair) {
    for(const zz of [-.183,.28]){
      g.band(charcoal,[s*.297,.048,zz],-.016,.016,.043,.034,.002,14,nose)
      rivet(a,[s*.297,.09,zz],top,.009,brass)
    }
    screw(a,[s*.329,.252,-.353],nose,.021)
  }
  docket(a,[0,.251,-.342],nose,.287,.058,'JACK 17')
}

export function stand(a:Yard) {
  if(a.ice)thermal(a)
  else if(a.dust)field(a)
  else hydraulic(a)
}

export const lift=fleet('foldcycle-lift',[1.19,.994,1.87],{
  use:'Carry one folded cycle by its exchange journals. Leave the right cam and the left hoist control clear. Lower the load before releasing the jaws.',
  clearance:[.51,.35,1.12,.39],
  sockets:[
    {name:'journal-left',at:[-.106,hinge,line],normal:[-1,0,0]},
    {name:'journal-right',at:[.106,hinge,line],normal:[1,0,0]},
    {name:'drop-line',at:[0,hinge-.491,line+.241],normal:[0,-1,0]},
  ],
},a=>{
  stand(a)
  yoke(a)
  raisedCycle(a)
})
