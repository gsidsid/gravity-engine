// Twin-cut brake lathe. The drive spindle points out into the working
// aisle. Both cutting edges advance radially from the right on one saddle.
import { type V, tau, along } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { docket, feet, fleet } from '../mobility/fleet.ts'
import {
  at, back, brass, burnish, cast, charcoal, clock, dark, die, gun, mix,
  nickel, oxide, rivet, screw, shade, side, steel, top, type XY,
} from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { coat, cover, crank, crocus, frame, hose, journal, oil, shoe, slideWear, winding } from './tooling.ts'

const p:V=[-.092,1.084,.124], R=.361, outside=.573*R
const tool=metal.turned(0xb5ad89)
const atHead=(x:number,y:number,z:number)=>at(p,nose,x,y,z)
const bed=.793

function disc(a:Yard) {
  const {g,fine,m}=a, n=fine?52:16
  // The original thirteen-web floating disc. Arcuate tracks are cut
  // independently. A 6.6 mm service thickness remains at the outer track.
  g.band(burnish,p,-.0033,.0033,outside,.531*R,fine?.0006:0,n,nose)
  g.band(nickel,p,-.003,.003,.49*R,.44*R,fine?.0005:0,n,nose)
  g.band(frame(a),p,-.006,.005,.348*R,.22*R,.001,fine?40:14,nose)
  for(let i=0;i<26;i++){
    const q=clock(nose,tau*(i+.25)/26)
    const k=i%2===0?-.006:.006
    g.beam(nickel,at(p,q,.479*R,k),at(p,q,.541*R,-k),.011,.0051,fine?.0007:0)
    if(i%2)continue
    g.beam(cast,at(p,q,.309*R,0),at(p,q,.457*R,.039*R),.021,.008,fine?.0014:0)
    if(!fine)continue
    rivet(a,at(p,q,.46*R,.039*R,.003),q,.0057,brass)
    g.band(steel,at(p,q,.312*R,0),-.007,.008,.008,.004,.001,10,nose)
    screw(a,at(p,q,.312*R,0,.008),q,.008)
  }
  // A dished adapter seats on the thick carrier. A threaded arbor and
  // hex locknut hold both faces with the spindle clear of the vent ring.
  g.band(steel,p,-.149,.112,.022,0,.002,fine?22:7,nose)
  g.band(cast,p,-.093,-.005,.1,.021,.009,fine?36:12,nose)
  g.turn(gun,p,[[.003,.019],[.003,.092],[.009,.101],[.021,.098],[.026,.083],
    [.027,.071],[.048,.054],[.052,.038],[.052,.021]],fine?32:10,nose)
  g.band(m.trim,p,.05,.063,.046,.018,.002,fine?24:8,nose)
  g.turn(nickel,p,[[.062,.02],[.062,.027],[.064,.034],[.082,.034],[.085,.03],[.085,.019]],6,nose,0,tau,true)
  if(!fine)return
  // Concentric hot spots stop at the cutter. Leave actual gaps and show
  // the two different surface finishes on each side of the fresh cut.
  for(let i=0;i<5;i++) {
    const r=.194+.0024*i
    sector(a,i%2?mix(steel,brass,.26):nickel,p,nose,[[.003,r],[.00357,r],[.00357,r+.00074],[.003,r+.00074]],
      .062+.117*i,6.126-.126*i,48)
  }
  g.band(nickel,p,.025,.032,.083,.077,.001,36,nose)
  for(let j=0;j<8;j++){
    const q=clock(nose,.142+j*tau/8)
    screw(a,at(p,q,.091,0,.024),q,.012)
  }
  winding(a,p,nose,.086,.111,.022,.0016,5.5,steel)
  screw(a,atHead(0,0,.112),nose,.019)
}

function feed(a:Yard) {
  const {g,m,fine}=a
  // Two square slides on a common lead screw, with a calibrated backlash
  // drum and a locking eccentric. The small bits meet opposite rotor faces.
  for(const s of pair) {
    const z=p[2]+.068*s
    cover(a,gun,[.323,.851,z],top,.452,.073,.071,.012)
    cover(a,steel,[.322,.866,z],top,.437,.042,.022,.004)
    g.box(frame(a),[.349,.887,z],[.229,.051,.079],.005)
    cover(a,cast,[.312,1.075,z],top,.134,.061,.177,.017)
    g.box(gun,[.277,1.076,z],[.154,.047,.058],.006)
    const tip:V=[p[0]+.201,p[1],p[2]+s*.0032]
    const seat:V=[.172,p[1],p[2]+s*.041]
    g.beam(steel,[.249,1.084,z],seat,.029,.036,.003)
    g.beam(tool,seat,[tip[0]+.009,tip[1],tip[2]+s*.009],.015,.023,.002)
    g.pipe(nickel,[.296,1.085,z],[.296,1.149,z],.018,fine?12:6)
    if(!fine)continue
    const path:XY[]=[[.0032*s,.109],[.019*s,.127],[.008*s,.132]]
    die(a,tool,[0,1.091,p[2]],top,path.map(([v,x])=>[x,-v]),.013,.001,2)
    screw(a,[.122,1.091,p[2]+s*.011],top,.006)
    g.band(m.trim,[.296,1.131,z],-.003,.017,.032,.015,.002,20,top)
    screw(a,[.296,1.148,z],top,.019)
    for(const x of [.131,.514])screw(a,[x,.866,z],top,.016)
    for(let i=0;i<9;i++) {
      const u=.148+i*.009
      g.box(i%4?shade:crocus,[u,.8664,z],[.0014,.0014,i%4?.01:.022],0)
    }
    fretting(a,[.183,.866,z-.013],top,.076,.004,8,981+s)
  }
  const q:V=[.571,.936,p[2]]
  g.pipe(burnish,[.21,.936,p[2]],q,.017,fine?16:7)
  g.box(steel,[.331,.942,p[2]],[.137,.099,.099],.007)
  cover(a,coat(a),[.541,.899,p[2]],side(1),.244,.181,.062,.021)
  crank(a,[.602,.936,p[2]],side(1),.098,2.721,m.accent)
  // The cross-feed stop is directly accessible, even with the guard down.
  cover(a,coat(a),[.329,.945,.254],nose,.213,.148,.068,.018)
  crank(a,[.331,.948,.293],nose,.065,-1.643)
  if(!fine)return
  winding(a,[.406,.936,p[2]],side(1),-.013,.079,.0165,.0032,10,steel)
  g.band(cast,q,-.036,.011,.048,.015,.003,26)
  for(let i=0;i<32;i++){
    const u=clock(side(1),tau*i/32)
    g.box(i%8===0?crocus:dark,at(q,u,.048,0,-.017),[i%4?.016:.025,.002,.003],0,u)
  }
  for(const s of pair) {
    screw(a,[.33+s*.082,.995,.254],nose,.014)
    bleed(a,[.33+.082*s,.987,.254],nose,.063,.014,916+s)
  }
  slideWear(a,[.335,.889,.254],nose,.155,.026,991)
  g.turn(oxide,[.432,.906,.217],[[-.016,0],[-.006,.012],[.026,.016],[.041,.012],[.042,0]],12,nose)
}

function headstock(a:Yard) {
  const {g,fine,m}=a
  // Bearing block on a split pedestal. A seal and bearing flange are
  // visible through the thirteen vent gaps in the workpiece.
  cover(a,frame(a),[-.092,.871,-.122],top,.339,.361,.099,.031)
  die(a,coat(a),[-.092,0,-.034],nose,[[-.147,.837],[.147,.837],[.131,1.109],[.071,1.211],[-.071,1.211],[-.131,1.109]],
    .205,.029,fine?4:1)
  g.band(cast,p,-.467,-.105,.121,.019,.012,fine?28:10,nose)
  g.band(steel,p,-.156,-.082,.101,.046,.006,fine?24:10,nose)
  g.band(dark,p,-.097,-.074,.087,.051,.003,fine?26:9,nose)
  g.band(nickel,p,-.459,-.423,.137,.081,.006,fine?30:10,nose)
  if(a.dust)g.band(steel,p,-.553,-.421,.027,0,.002,fine?20:8,nose)
  else g.band(frame(a),p,-.524,-.411,.104,0,.005,fine?26:10,nose)
  // The guard opens to the left. Its return clears the disc and both tools.
  const hood:XY[]=[[-.182,.232],[-.182,.251],[.063,.251],[.071,.244],[.071,.232]]
  sector(a,a.ice?m.frame:coat(a),p,nose,hood,.498,3.349,38)
  for(const s of pair) {
    const c=atHead(s*.151,.188,-.149)
    g.beam(frame(a),atHead(.083*s,.058,-.212),c,.04,.052,.005)
    journal(a,atHead(.151*s,.188,-.133),nose,.028,m.trim)
  }
  // An articulated oil feed from the rear of the spindle housing.
  const joint=atHead(-.17,.196,-.092)
  const nozzle=atHead(.212,.052,.013)
  a.tube(hose,[atHead(-.116,.019,-.178),joint,atHead(.018,.304,-.063),
    atHead(.152,.268,.014),atHead(.219,.142,.024),nozzle],.011,.037)
  g.pipe(brass,nozzle,atHead(.204,.033,.007),.012,fine?14:7,.005)
  if(!fine)return
  sector(a,m.trim,p,nose,[[.066,.239],[.073,.239],[.073,.245],[.068,.247]],.545,3.331,40)
  for(let j=0;j<9;j++){
    const q=clock(nose,.594+.323*j)
    g.box(j===4?m.accent:frame(a),at(p,q,.251,0,-.068),[.201,.012,.023],.002,q)
    rivet(a,at(p,q,.235,0,.071),q,.0047)
  }
  if(a.dust)return
  for(let j=0;j<14;j++){
    const q=clock(nose,tau*j/14)
    g.box(cast,at(p,q,.106,0,-.488),[.071,.014,.018],.003,q)
  }
  for(let j=0;j<8;j++){
    const q=clock(back,j*tau/8)
    g.box(shade,at(p,q,.061,0,.525),[.006,.047,.016],.002,q)
    screw(a,at(p,q,.115,0,.459),q,.012)
  }
}

// A sliding tray below the full sweep of the workpiece. Only the bottom
// of the tray collects swarf. Some chips still carry a film of cutting oil.
function pan(a:Yard) {
  const {g,fine}=a
  cover(a,frame(a),[0,bed,-.022],top,1.155,.668,.078,.057)
  cover(a,shade,[-.109,.812,.159],top,.474,.264,.033,.026)
  for(const s of pair)g.box(cast,[-.109+s*.224,.821,.159],[.018,.044,.222],.004)
  g.box(steel,[-.109,.819,.28],[.438,.041,.019],.004)
  if(!fine)return
  const random=rand(497)
  for(let j=0;j<36;j++) {
    const x=-.248+random()*.332,z=.093+random()*.165
    const u=clock(top,tau*random()),c:V=[x,.812,z]
    const n=j%7===0
    g.band(n?oil:steel,c,-.001-.000014*j,.00072+j*.000024,n?.012:.0034,0,0,7,u)
    if(!n)g.beam(j%5?nickel:tool,c,at(c,u,.018,.003,.002),.0027,.0017)
  }
  // A capped wick-feed reservoir is offset so the cover lifts out
  // without passing through either the feed screw or the splash shield.
  const tank:V=[.334,bed,-.193]
  g.turn(coat(a),tank,[[0,0],[0,.071],[.014,.076],[.163,.076],[.196,.061],[.205,.036],[.205,0]],22,top)
  g.band(brass,tank,.193,.217,.04,.021,.002,16,top)
  g.band(cast,tank,.208,.243,.031,0,.003,12,top)
  for(const y of [.029,.154])g.band(steel,tank,y,y+.021,.08,.068,.002,20,top)
  a.tube(hose,[[.334,1.029,-.192],[.304,1.076,-.222],[.138,1.074,-.234],
    [.029,1.121,-.204],[-.018,1.126,-.073]],.009,.032)
  for(const s of pair) {
    const c:V=[.334+.122*s,.785,-.243]
    g.pipe(cast,c,[c[0],.817,c[2]],.013,10)
    screw(a,[c[0],.817,c[2]],top,.017)
  }
  // A rack of interchangeable taper cones on the fixed side of the tray.
  // The cones fit the same 44 mm shaft as the clamped mandrel.
  cover(a,gun,[-.448,.806,.031],top,.167,.399,.023,.014)
  for(let i=0;i<3;i++) {
    const c:V=[-.448,.806,-.1+i*.132],r=.048+i*.006
    g.turn(i===1?nickel:cast,c,[[0,.022],[0,r],[.011,r],[.014,r-.005],
      [.05+i*.009,.031],[.052+i*.009,.026],[.052+i*.009,.022],[0,.022]],20,top)
    g.band(steel,c,-.001,.072+i*.01,.019,0,.002,14,top)
    g.band(i===1?brass:oxide,c,.004,.009,r+.001,r-.001,.0003,20,top)
  }
  for(const s of pair){
    fretting(a,[-.447+s*.069,.806,.024],clock(top,Math.PI/2),.33,.008,13,38+s)
    screw(a,[-.448+.061*s,.806,.199],top,.011)
    chip(a,[-.416+s*.053,.793,.251],top,.067,.026,711+s)
    slideWear(a,[.389,.793,-.016+s*.02],top,.216,.03,422+s)
  }
  for(const s of pair) {
    screw(a,[s*.517,.752,.312],nose,.021)
    bleed(a,[s*.517,.744,.312],nose,.026,.021,459+s)
    chip(a,[s*.398,.742,.312],nose,.064,.021,448+s)
  }
  fretting(a,[-.115,.8395,.28],top,.351,.011,16,432)
  docket(a,[-.14,.758,.325],nose,.362,.059,'TURN 414')
}

function pedestal(a:Yard) {
  const {g,fine,m,tube}=a
  // Cast bell foot with a removable front transmission cover. Oil sight
  // glass and drain sit on the low side of the casting.
  feet(a,[0,.058,-.06],.881,.565,.058,.025)
  const c:V=[0,0,-.06]
  g.loft(coat(a),[[.051,.414,.25,.063],[.108,.401,.241,.067],
    [.223,.279,.201,.046],[.568,.214,.151,.029],[.704,.33,.218,.044],[.736,.351,.223,.041]],c,top)
  cover(a,shade,[0,.409,.163],nose,.331,.411,.122,.061)
  cover(a,cast,[0,.409,.172],nose,.314,.389,.041,.053)
  g.band(frame(a),[0,.471,.17],-.023,.039,.124,0,.014,fine?32:10,nose)
  g.band(m.trim,[0,.471,.17],.023,.047,.074,.041,.006,fine?26:8,nose)
  g.band(steel,[0,.471,.17],.02,.065,.051,0,.005,fine?18:8,nose)
  tube(cast,[[-.247,.164,.042],[-.367,.282,.047],[-.324,.559,.106],[-.268,.716,.108]],.025,.057)
  const s:V=[.36,.639,.062]
  cover(a,frame(a),s,nose,.243,.21,.221,.032)
  g.beam(steel,[.346,.69,.026],[.346,.734,.026],.087,.091,.005)
  if(!fine)return
  for(let j=0;j<10;j++){
    const q=clock(nose,j*tau/10)
    screw(a,at([0,.471,.209],q,.101,0),q,.017)
  }
  for(let j=0;j<4;j++){
    const y=.254+j*.025
    g.box(gun,[0,y,.174],[.198,.013,.009],.002)
    g.box(steel,[0,y+.008,.176],[.211,.009,.019],.001)
  }
  for(const d of pair) {
    tube(nickel,[[.369,.63,.049],[.369+d*.052,.626,.111],[.369+d*.071,.661,.046]],.009,.019)
    screw(a,[d*.103,.261,.172],nose,.014)
    bleed(a,[d*.103,.256,.172],nose,.029,.012,21+d)
  }
  g.band(m.glass,[.305,.586,.062],-.012,.011,.022,0,.002,16,nose)
  g.band(oxide,[.416,.586,.062],-.012,.043,.026,0,.005,16,nose)
  // An oil separator on the rear wall returns clean fluid to the lance.
  const filter:V=[.025,.412,-.316]
  cover(a,shade,filter,back,.303,.237,.123,.026)
  for(const s of pair){
    const x=.025+.069*s, q:V=[x,.28,-.342]
    g.turn(s<0?m.glass:cast,q,[[0,0],[.008,.032],[.019,.046],[.189,.046],[.193,.042],[.193,0]],20,top)
    for(const y of [.312,.443])g.band(brass,[x,y,-.342],-.014,.014,.052,.041,.002,18,top)
    g.band(steel,[x,.468,-.342],-.018,.016,.058,0,.004,22,top)
    g.pipe(gun,[x,.461,-.34],[x,.483,-.279],.017,12)
    tube(hose,[[x,.482,-.346],[x,.563,-.36],[x*.97,.631,-.231],[x,.717,-.217]],.011,.034)
    const c=at(filter,back,s*.122,.094)
    screw(a,c,back,.019)
    bleed(a,c,back,.046,.017,536+s)
  }
  chip(a,[.208,.058,.191],top,.12,.02,841)
  slideWear(a,[.079,.058,.184],top,.163,.022,427)
}

function cold(a:Yard) {
  const {g,fine,m,tube}=a
  // Heated dry sump under the left casting. A strainer runs from the pan
  // to the removable lower pot. The smaller leg carries de-icer controls.
  for(const s of pair) {
    const x=s>0?.358:-.217, w=s>0?.246:.616
    for(const k of pair)shoe(a,x,k*.226,.082,.067)
    cover(a,frame(a),[x,.141,0],top,w,.593,.086,.051)
    cover(a,coat(a),[x,.749,-.017],top,w-.03,.54,.622,.053)
    cover(a,frame(a),[x,.425,.261],nose,w-.074,.497,.054,.031)
  }
  cover(a,gun,[-.224,.422,.275],nose,.412,.33,.042,.031)
  for(let i=0;i<(fine?13:6);i++) {
    const x=-.389+i*(fine?.028:.066)
    g.box(i===4?m.trim:steel,[x,.422,.278],[.017,.25,.026],.003)
  }
  cover(a,cast,[.358,.441,.274],nose,.122,.353,.033,.021)
  tube(hose,[[.26,.753,-.182],[.186,.621,-.163],[.153,.246,-.113],[.093,.136,-.116],[.017,.139,-.174]],.029,.047)
  // An independent stand-off lamp wraps round the left and faces in.
  tube(steel,[[-.481,.746,-.216],[-.505,1.304,-.225],[-.448,1.442,-.113],[-.286,1.446,-.023]],.022,.072)
  cover(a,coat(a),[-.17,1.487,-.029],top,.429,.138,.087,.042)
  cover(a,m.glow,[-.168,1.409,-.024],top,.334,.088,.021,.02)
  if(!fine)return
  for(let i=0;i<7;i++){
    const y=.573-.044*i
    g.box(i<3?m.glow:shade,[.358,y,.277],[.061,.017,.012],.003)
  }
  for(let i=0;i<4;i++) {
    const y=.309+.07*i
    g.box(m.glow,[-.222,y,.274],[.369,.01,.011],.002)
  }
  for(const s of pair){
    const q:V=[-.217+.234*s,.425,.261]
    for(const k of pair)screw(a,at(q,nose,0,.211*k),nose,.017)
    bleed(a,at(q,nose,0,.211),nose,.127,.014,743+s)
    chip(a,at(q,nose,0,-.17),nose,.036,.045,67+s)
  }
  // The sump slides out rearward. Two latches and a transverse handle
  // sit low enough to clear the tail of the bearing housing.
  const door:V=[-.217,.399,-.308]
  cover(a,frame(a),door,back,.476,.393,.048,.029)
  cover(a,cast,[-.217,.407,-.319],back,.414,.339,.029,.021)
  tube(nickel,[[-.338,.492,-.303],[-.338,.492,-.374],[-.096,.492,-.374],[-.096,.492,-.303]],.014,.032)
  for(const s of pair){
    journal(a,at(door,back,.182*s,.094,.012),back,.024)
    g.beam(gun,[s*.177-.217,.503,-.327],[s*.177-.217,.389,-.331],.02,.019,.003)
    screw(a,at(door,back,.178*s,-.114,.011),back,.018)
  }
  for(let k=0;k<5;k++){
    g.box(steel,[-.217,.301+k*.023,-.325],[.275,.013,.018],.002)
    g.box(gun,[-.217,.309+k*.023,-.321],[.266,.006,.007])
  }
  docket(a,[.364,.444,-.298],back,.174,.053,'240 V')
  g.pipe(gun,[.356,.378,-.248],[.356,.378,-.347],.045,16)
  g.band(steel,[.356,.378,-.338],-.019,.007,.051,.036,.002,18,nose)
  screw(a,[.356,.378,-.347],back,.028)
  for(const s of pair)screw(a,[.466,.468,s*.12],side(1),.018)
  docket(a,[-.217,.621,.276],nose,.257,.05,'HOLD TEMP')
  for(let i=0;i<8;i++){
    g.box(steel,[-.317+.042*i,1.487,-.037],[.018,.014,.096],.003)
  }
}

// Field drive with equal-pitch sheaves and two V-belts. Pulley centres,
// straight returns and the guards all share one slope and offset.
function field(a:Yard) {
  const {g,fine,m,tube}=a
  for(const d of pair){
    const x=d*.453
    for(const k of pair)shoe(a,x,k*.313,.084,.066)
    g.beam(frame(a),[x,.071,-.313],[x,.071,.313],.066,.084,.005)
    for(const k of pair) {
      const q:V=[x,.076,k*.286],r:V=[d*.322,.74,k*.176]
      g.pipe(cast,q,r,.033,fine?16:7)
      const b=along(q,r)
      g.band(coat(a),q,.076,.319,.041,.026,.005,fine?18:7,b)
      if(fine)for(const u of [.103,.271])g.band(m.trim,q,u,u+.019,.044,.038,.002,16,b)
    }
    tube(steel,[[x,.073,.279],[x*.669,.329,.298],[x*.664,.471,.26],[x*.574,.736,.103]],.016,.044)
  }
  g.beam(gun,[-.416,.362,.222],[.417,.362,.222],.082,.074,.005)
  g.beam(steel,[-.448,.361,-.237],[.445,.361,-.237],.075,.071,.004)
  const motor:V=[.187,.428,-.162]
  cover(a,frame(a),[.169,.339,-.016],top,.326,.514,.063,.031)
  g.band(coat(a),motor,-.102,.343,.129,0,.024,fine?32:10,nose)
  g.band(gun,motor,.311,.382,.117,0,.014,fine?24:8,nose)
  g.band(cast,motor,-.197,-.08,.041,0,.003,fine?16:7,nose)
  // Cross-connected cyclone prefilter with a detachable bag.
  const q:V=[-.21,.352,.011]
  g.turn(hose,q,[[-.244,0],[-.238,.071],[-.222,.121],[-.155,.132],[.011,.117],[.038,.102],[.069,.097],[.069,0]],fine?28:10,top)
  g.band(cast,q,.046,.153,.114,0,.009,fine?24:8,top)
  g.band(m.trim,q,.057,.077,.123,.097,.003,fine?22:9,top)
  tube(charcoal,[[-.212,.497,.011],[-.224,.578,.011],[-.112,.621,.058],[-.069,.735,.076]],.033,.054)
  const dx=motor[0]-p[0],dy=motor[1]-p[1],span=Math.hypot(dx,dy)
  const theta=Math.atan2(dy,dx),ax=clock(nose,theta)
  for(const z of [-.376,-.405]){
    const upper:V=[p[0],p[1],z],lower:V=[motor[0],motor[1],z]
    for(const v of [upper,lower]) {
      g.band(steel,v,-.012,.012,.079,.029,.003,fine?26:9,nose)
      g.band(cast,v,-.01,.01,.038,0,.002,fine?16:7,nose)
    }
    for(const s of pair) {
      g.box(lagging,at(upper,ax,.5*span,s*.083),[.016,span,.011],0,ax)
      sector(a,lagging,s>0?lower:upper,ax,[[-.008,.077],[.008,.077],[.008,.088],[-.008,.088]],
        s>0?-Math.PI/2:Math.PI/2,s>0?Math.PI/2:3*Math.PI/2,16)
    }
  }
  g.pipe(nickel,[motor[0],motor[1],-.349],[motor[0],motor[1],-.427],.024,fine?18:8)
  if(!fine)return
  for(let i=0;i<16;i++){
    const b=clock(nose,i*tau/16)
    g.box(cast,at(motor,b,.13,0,.126),[.328,.012,.016],.003,b)
    g.box(steel,at(motor,b,.069,0,.384),[.013,.077,.014],.002,b)
  }
  journal(a,at(motor,nose,0,0,.388),nose,.044)
  docket(a,[0,.363,.274],nose,.219,.053,'DRV 60')
  for(const d of pair){
    screw(a,[d*.279,.389,.259],nose,.021)
    bleed(a,[d*.279,.385,.259],nose,.053,.017,d+15)
  }
}
const lagging=metal.elastic(0x342f28)

export const lathe=fleet('rotor-lathe',[1.435,.91,1.51],{
  use:'Dress both faces of a removed 414 mm monowheel rotor. The mounting nut and slide controls face the aisle. Reserve the back for spindle drive service.',
  clearance:[.41,.52,1.04,.34],
  sockets:[
    {name:'rotor-centre',at:p,normal:[0,0,1]},
    {name:'lead-screw',at:[.602,.936,.124],normal:[1,0,0]},
  ],
},a=>{
  if(a.ice)cold(a)
  else if(a.dust)field(a)
  else pedestal(a)
  pan(a)
  headstock(a)
  disc(a)
  feed(a)
})
