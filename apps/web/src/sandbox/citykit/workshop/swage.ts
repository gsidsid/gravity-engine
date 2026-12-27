// Eight opposed die segments close on a braided replacement line. The
// pull-back cone has a through hole for the tube, including the rear union.
import { type V, type Axes, tau, along } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { docket, feet, fleet } from '../mobility/fleet.ts'
import { at, back, brass, burnish, cast, charcoal, clock, dark, die, gun, nickel, oxide,
  ram, rivet, screw, shade, side, steel, top, type XY } from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, crank, dial, frame, grip, hose, journal, linen, shoe, slideWear, winding } from './tooling.ts'

const p:V=[-.033,.994,.119]
const braided=metal.cord(0x2f3335),bronze=metal.satin(0x996834),red=metal.enamel(0x963c2e)
const v=(x:number,y:number,z:number)=>at(p,nose,x,y,z)
const collar=.021

function head(a:Yard) {
  const {g,fine,m}=a
  // A continuous sleeve takes axial force. The annular hydraulic passage
  // never crosses the work. The nose ring has a split at every die guide.
  const body:XY[]=[[-.351,.056],[-.351,.109],[-.329,.136],[-.311,.142],[-.159,.142],
    [-.139,.174],[-.113,.188],[-.042,.199],[-.018,.183],[-.01,.134],
    [-.052,.102],[-.201,.044],[-.318,.044],[-.351,.056]]
  g.turn(coat(a),p,body,fine?40:14,nose)
  g.band(frame(a),p,-.084,.022,.193,.12,.007,fine?40:14,nose)
  g.band(nickel,p,-.011,.024,.153,.121,.002,fine?40:14,nose)
  g.band(steel,p,-.363,-.309,.156,.044,.006,fine?32:12,nose)
  g.band(gun,p,-.311,-.285,.149,.089,.004,fine?28:12,nose)
  g.band(dark,p,-.236,-.212,.146,.134,.002,fine?32:10,nose)
  for(let j=0;j<8;j++){
    const t=(j+.5)*tau/8,u=clock(nose,t)
    // A shallow conical outside matches the follower. The inner faces
    // are arcs of the ferrule, with a small operable gap between teeth.
    const jaw:XY[]=[[-.062,collar],[-.07,.073],[-.037,.127],[.026,.133],
      [.048,.112],[.06,.047],[.053,collar]]
    sector(a,j%2?cast:steel,p,u,jaw,-.365,.365,fine?7:4)
    if(!fine)continue
    sector(a,j===1?brass:burnish,p,u,[[.042,collar],[.056,collar],[.062,.024],[.06,.043],[.048,.049]],-.348,.348,7)
    sector(a,shade,p,u,[[.023,.161],[.029,.16],[.029,.183],[.019,.187],[-.004,.181],[.001,.165]],-.249,.249,8)
    screw(a,at(p,u,.171,0,.029),u,.023)
    const q=at(p,u,.092,0,.056)
    g.pipe(nickel,at(p,u,.092,0,.039),q,.017,12)
    screw(a,q,u,.015,gun)
    const slide=at(p,u,.077,0,.054)
    g.box(m.trim,slide,[.006,.038,.008],.001,u)
    for(let k=0;k<3;k++)g.box(k===1?brass:gun,at(p,u,.141,.009*(k-1),.0245),[.002,.011,.004],0,u)
    const c=at(p,u,.124,0,-.363)
    screw(a,c,back,.023)
    bleed(a,at(c,back,0,-.008),back,.018,.012,49+j)
  }
  if(!fine)return
  // Four external tie bolts bridge the two reaction flanges.
  for(let j=0;j<4;j++) {
    const u=clock(nose,(j+.5)*Math.PI*.5)
    g.pipe(steel,at(p,u,.151,0,-.326),at(p,u,.151,0,-.096),.009,12)
    g.band(brass,at(p,u,.151,0,-.302),-.018,.022,.014,0,.002,10,nose)
    for(let k=0;k<4;k++) {
      const q=clock(u,(k-1.5)*.046)
      g.box(k===2?m.accent:cast,at(p,q,.192,0,-.036),[.041,.008,.006],.001,q)
    }
  }
}

function union(a:Yard,c:V,b:Axes) {
  const {g,fine}=a
  g.band(burnish,c,-.025,.022,.017,.01,.002,fine?14:6,b)
  g.turn(brass,c,[[.012,.013],[.014,.024],[.044,.024],[.047,.019],[.047,.014]],6,b,0,tau,true)
  g.band(steel,c,.041,.073,.016,.008,.001,fine?16:7,b)
  if(!fine)return
  for(let j=0;j<4;j++)g.band(j%2?dark:nickel,c,.049+j*.005,.052+j*.005,.017,.014,.0006,14,b)
  g.band(charcoal,c,.071,.076,.015,.009,.001,16,b)
}

function line(a:Yard) {
  const {g,fine,m,tube}=a
  // The ferrule bridges the split dies and the crimp is visible on the
  // forward end. Its other end reaches the union behind the pull collar.
  g.band(brass,p,-.094,.103,collar,.012,.001,fine?32:10,nose)
  g.pipe(steel,v(0,0,-.392),v(0,0,-.049),.014,fine?16:7)
  union(a,v(0,0,-.378),back)
  const end:V=[.304,.846,.241]
  tube(braided,[v(0,0,.069),v(0,0,.25),[-.033,.718,.372],
    [.018,.468,.353],[.163,.389,.326],[.289,.484,.265],[.304,.713,.241],end],.013,.082)
  union(a,end,top)
  g.band(gun,[.304,.794,.241],0,.047,.027,.011,.002,fine?16:7,top)
  tube(cast,[[.114,.943,.061],[.245,.907,.079],[.304,.81,.117],[.304,.812,.238]],.012,.036)
  if(!fine)return
  for(let j=0;j<4;j++)g.band(j===3?gun:bronze,p,.069+j*.008,.073+j*.008,.022,.019,.0007,22,nose)
  winding(a,p,nose,.109,.159,.013,.002,7,cast)
  g.band(m.accent,p,.157,.171,.014,.009,.002,14,nose)
  for(const s of pair) {
    const q:V=[.304+s*.026,.816,.241]
    g.pipe(brass,[.304+s*.018,.816,.241],q,.009,10)
    screw(a,q,side(s),.011)
  }
}

function rack(a:Yard) {
  const {g,fine,m}=a
  // Offcuts and replacement ferrules in the six raised pockets.
  const c:V=[-.256,.73,.129]
  cover(a,frame(a),c,top,.261,.222,.051,.016)
  g.beam(gun,[-.347,.696,.047],[-.094,.693,-.07],.036,.061,.004)
  g.beam(cast,[-.184,.719,.057],[-.092,.81,.018],.039,.028,.004)
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const q=at(c,top,(i-1)*.073,(j-.5)*.091)
    g.band(dark,q,-.009,.012,.031,.023,.002,fine?16:7,top)
    if(i===1&&j===0)continue
    const r=.016+.0028*i
    g.band(j?brass:nickel,q,-.006,.038+i*.011,r,r-.005,.001,fine?16:7,top)
    if(fine)for(let k=0;k<3;k++)g.band(j?bronze:cast,q,.017+.006*k,.02+.006*k,r+.001,r-.002,.0005,14,top)
  }
  if(!fine)return
  docket(a,[-.253,.705,.253],nose,.178,.039,'DIE 42')
  fretting(a,[-.241,.73,.21],top,.204,.008,8,673)
  for(const s of pair){
    const x=-.256+s*.107
    screw(a,[x,.73,.038],top,.015)
    chip(a,[x,.73,.137],top,.024,.031,s+281)
    g.box(m.accent,[x,.702,.239],[.017,.019,.005],.001)
  }
}

function pump(a:Yard) {
  const {g,fine,m,tube}=a
  // Twin low feet, an open cast throat and an external manual pump.
  for(const s of pair) {
    feet(a,[s*.198,.051,0],.138,.659,.051,.024)
    g.beam(coat(a),[s*.198,.057,.187],[s*.074,.362,-.15],.065,.061,.006)
  }
  cover(a,frame(a),[0,.139,-.15],top,.483,.256,.096,.031)
  const b=side(-1)
  die(a,coat(a),[-.131,0,0],b,[[-.279,.101],[-.077,.101],[-.051,.643],[-.054,.848],[-.228,.884],[-.284,.686]],.221,.039,fine?4:1)
  g.beam(frame(a),[-.047,.578,-.15],[-.033,.851,.027],.111,.171,.013)
  cover(a,frame(a),[-.029,.875,-.046],top,.33,.323,.072,.035)
  const pivot:V=[.208,.944,-.123], end:V=[.432,1.384,-.177]
  g.pipe(steel,[.071,.944,-.123],[.249,.944,-.123],.029,fine?16:7)
  journal(a,[.248,.944,-.123],side(1),.052)
  g.beam(cast,pivot,end,.028,.033,.003)
  grip(a,[.399,1.319,-.169],along(pivot,end),.173,.022,red)
  g.beam(steel,pivot,[.226,.873,-.082],.039,.037,.004)
  if(fine)ram(a,[.163,.206,-.135],[.226,.873,-.082],.049,oxide,4)
  else g.pipe(red,[.163,.169,-.135],[.226,.873,-.082],.036,7)
  g.beam(gun,[.153,.082,-.136],[.163,.228,-.135],.081,.077,.004)
  tube(hose,[[.179,.263,-.129],[.277,.246,-.122],[.325,.514,-.172],[.274,.767,-.166],
    [.229,.856,-.121],[.094,.942,-.082]],.011,.067)
  const dialPoint:V=[-.184,1.274,.064]
  g.pipe(nickel,[-.116,1.135,.019],[-.184,1.263,.019],.015,fine?14:6)
  dial(a,dialPoint,nose,.079,'MPA',-.719)
  if(!fine)return
  for(const s of pair) {
    const q:V=[-.034+s*.073,.834,.1155]
    screw(a,q,nose,.024)
    bleed(a,q,nose,.027,.013,681+s)
    screw(a,[s*.196,.139,-.206],top,.027)
  }
  cover(a,shade,[-.137,.419,-.161],b,.132,.499,.029,.018)
  cover(a,cast,[-.142,.419,-.161],b,.103,.476,.012,.012)
  for(let j=0;j<8;j++){
    const y=.246+.031*j
    g.box(gun,[-.143,y,-.161],[.011,.017,.077],.003)
  }
  // Amber oil column trapped between connector blocks on the tank wall.
  const level:V=[-.017,.409,-.305]
  cover(a,cast,level,back,.146,.362,.043,.027)
  g.pipe(m.glass,[-.017,.281,-.317],[-.017,.549,-.317],.018,16)
  g.pipe(bronze,[-.017,.292,-.317],[-.017,.439,-.317],.019,16)
  for(const s of pair) {
    const q=at(level,back,0,.131*s,.013)
    cover(a,frame(a),q,back,.106,.048,.048,.008)
    for(const t of pair)screw(a,at(q,back,t*.037,0),back,.013)
  }
  for(let i=0;i<14;i++)g.box(i===1?red:linen,[.019,.309+.015*i,-.305],[i%3?.014:.025,.002,.003])
  stamp(a,[-.142,.547,-.161],clock(b,Math.PI*.5),'P9',.049,linen)
  g.pipe(m.accent,[.225,.874,-.081],[.255,.874,-.081],.017,14)
  screw(a,[.255,.874,-.081],side(1),.017)
  g.band(brass,[.163,.226,-.133],-.017,.011,.052,.018,.001,18,top)
}

function warm(a:Yard){
  const {g,fine,m,tube}=a
  // Recirculating seal preheater. Two tall gas accumulators above the
  // reaction head support rapid crimping at low fluid temperature.
  for(const s of pair)for(const t of pair)shoe(a,s*.249,t*.223,.071,.062)
  cover(a,frame(a),[0,.127,-.031],top,.649,.561,.077,.055)
  g.loft(coat(a),[[.098,.293,.231,.046],[.187,.294,.237,.048],[.445,.216,.173,.032,0,.043],
    [.681,.238,.179,.041,0,.048],[.832,.265,.198,.053,0,.043]], [0,0,-.047],top)
  const keys:V=[-.031,.483,.103]
  cover(a,frame(a),keys,nose,.326,.379,.082,.053)
  cover(a,shade,[-.031,.473,.117],nose,.238,.238,.041,.026)
  for(let j=0;j<(fine?8:4);j++) {
    const x=-.127+j*(fine?.027:.061)
    g.box(j===1?m.trim:cast,[x,.47,.122],[.014,.188,.023],.003)
  }
  cover(a,frame(a),[-.033,.864,-.08],top,.531,.369,.072,.046)
  for(const s of pair){
    const x=-.033+s*.204
    g.pipe(cast,[x,.818,-.134],[x,1.326,-.134],.033,fine?18:7)
    const c:V=[x,1.224,-.134]
    g.turn(frame(a),c,[[-.204,.024],[-.177,.062],[-.154,.075],
      [.131,.075],[.153,.064],[.176,.041],[.187,0]],fine?20:9,top)
    g.band(coat(a),c,-.091,.076,.078,.066,.004,fine?22:10,top)
    tube(m.trim,[[x,1.392,-.134],[x,1.424,-.134],[x*.61,1.445,-.144],
      [x*.41,1.342,-.162],[x*.47,1.121,-.142]],.012,.023)
    if(!fine)continue
    for(const j of [-.121,.104])g.band(brass,c,j-.014,j+.014,.081,.068,.002,20,top)
    for(let k=0;k<5;k++){
      g.band(dark,c,-.3+.022*k,-.28+.022*k,.052,.031,.006,18,top)
    }
    tube(hose,[[x,.803,-.069],[s*.308,.723,-.147],[s*.297,.475,-.18],[s*.288,.176,-.14],[s*.224,.129,-.141]],.014,.055)
    const q:V=[-.031+.131*s,.634,.103]
    screw(a,q,nose,.019)
    bleed(a,q,nose,.062,.019,s+322)
  }
  g.pipe(steel,[-.231,1.263,-.134],[.168,1.263,-.134],.027,fine?16:7)
  g.pipe(cast,[-.035,1.263,-.134],[-.035,1.263,.028],.026,fine?18:7)
  dial(a,[-.035,1.263,.066],nose,.074,'MPA',.648,true)
  if(!fine)return
  for(let i=0;i<4;i++)g.box(m.glow,[-.03,.393+.041*i,.117],[.192,.008,.009])
  // The return runs down the back through a removable fin bank.
  const block:V=[0,.422,-.304]
  cover(a,frame(a),block,back,.354,.454,.075,.033)
  for(let j=0;j<13;j++){
    const x=-.137+j*.023
    g.box(j===0?m.trim:steel,[x,.42,-.312],[.014,.311,.037],.003)
  }
  for(const s of pair){
    const x=s*.138
    tube(bronze,[[x,.579,-.314],[x,.579,-.35],[s*.172,.263,-.35],[s*.157,.21,-.292]],.011,.024)
    screw(a,[x,.622,-.304],back,.019)
    bleed(a,[x,.613,-.304],back,.037,.012,49+s)
    // Detachable line couplers on the two exposed returns.
    const q:V=[s*.254,.547,-.104],b=side(s)
    cover(a,frame(a),q,b,.144,.192,.061,.024)
    g.band(steel,q,-.01,.027,.048,.014,.005,20,b)
    g.band(gun,q,.011,.037,.032,0,.003,18,b)
    screw(a,at(q,b,0,0,.037),b,.023)
    for(const k of pair)screw(a,at(q,b,.046*k,.071),b,.013)
  }
  docket(a,[-.034,.624,.119],nose,.179,.049,'PURGE')
  cover(a,steel,[.181,.137,.162],top,.16,.119,.028,.009)
  for(let i=0;i<5;i++)g.box(i===2?m.accent:gun,[.181,.137,.122+.019*i],[.13,.011,.012],.002)
  slideWear(a,[-.148,.127,.196],top,.206,.052,822)
}

function field(a:Yard) {
  const {g,fine,tube,m}=a
  // Portable screw intensifier on folding skids. A large dished wheel
  // winds the plunger. A spare braid coil rides below the drive housing.
  const c:V=[.279,.773,-.097]
  for(const s of pair) {
    const x=s*.337
    g.box(frame(a),[x,.038,-.031],[.084,.076,.674],.009)
    tube(cast,[[x,.036,.243],[x,.127,.326],[x,.26,.132],[x*.44,.694,-.097],[x*.38,.857,-.166]],.026,.045)
    tube(coat(a),[[x,.065,-.306],[x*.967,.198,-.233],[x*.683,.316,-.201],[x*.31,.792,-.119]],.028,.048)
    g.beam(steel,[x,.198,.173],[x*.931,.195,-.241],.041,.039,.004)
    if(!fine)continue
    const q:V=[x,.077,-.251]
    screw(a,q,top,.024)
    fretting(a,[x,.076,.034],clock(top,Math.PI/2),.391,.051,12,s+41)
    chip(a,[x,.076,.114],top,.021,.048,s+242)
  }
  g.beam(gun,[-.324,.198,-.178],[.337,.198,-.178],.066,.058,.004)
  cover(a,cast,[0,.838,-.091],top,.472,.303,.134,.041)
  g.band(gun,c,-.204,.053,.094,0,.008,fine?24:10)
  crank(a,[.361,.773,-.097],side(1),.184,.296,bronze)
  g.band(m.trim,c,-.103,-.065,.112,.078,.003,fine?24:10)
  g.pipe(cast,[.079,.91,-.115],[.133,.776,-.098],.04,fine?16:7)
  const drum:V=[-.069,.438,-.144]
  g.pipe(cast,[-.067,.195,-.194],[-.067,.735,-.171],.034,fine?14:7)
  g.band(frame(a),drum,-.074,.113,.117,0,.011,fine?22:9,nose)
  for(const d of pair)g.band(steel,drum,d*.086-.009,d*.086+.009,.181,.076,.003,fine?26:10,nose)
  if(fine)winding(a,drum,nose,-.066,.066,.129,.013,4.5,metal.cord(0x896049))
  else g.band(bronze,drum,-.065,.065,.14,.11,0,12,nose)
  journal(a,[-.069,.438,-.032],nose,.061,m.trim)
  g.pipe(steel,[-.167,.991,-.133],[-.237,1.176,-.106],.018,fine?14:7)
  dial(a,[-.237,1.188,-.068],nose,.073,'MPA',.404)
  if(!fine)return
  tube(hose,[[.187,.731,-.131],[.162,.618,-.217],[.041,.716,-.251],
    [-.012,.846,-.251],[-.015,.923,-.19]],.012,.045)
  for(let i=0;i<12;i++) {
    const b=clock(side(1),tau*i/12)
    g.box(cast,at(c,b,.096,0,-.013),[.089,.014,.023],.002,b)
  }
  for(let i=0;i<5;i++){
    const q=clock(nose,tau*i/5)
    rivet(a,at(drum,q,.144,0,.095),q,.009,brass)
  }
  g.band(gun,drum,-.097,-.074,.081,0,.003,22,nose)
  journal(a,at(drum,back,0,0,.096),back,.038)
  for(let i=0;i<6;i++){
    const q=clock(back,tau*i/6)
    rivet(a,at(drum,q,.153,0,.095),q,.009)
    g.beam(bronze,at(drum,q,.061,0,.097),at(drum,q,.134,0,.096),.018,.012,.001)
  }
  docket(a,[-.036,.762,.072],nose,.203,.065,'42 MM')
}

export const swage=fleet('hose-swager',[1.145,.81,1.499],{
  use:'Swage the 42 mm sleeve on a replacement pressure hose. Keep the front loop loose and route the union through the rear bore.',
  clearance:[.54,.61,.94,.32],
  sockets:[
    {name:'die-centre',at:p,normal:[0,0,1]},
    {name:'receiver',at:[-.033,.994,-.335],normal:[0,0,-1]},
  ],
},a=>{
  if(a.ice)warm(a)
  else if(a.dust)field(a)
  else pump(a)
  head(a)
  line(a)
  rack(a)
})
