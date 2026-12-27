// Survey transfer at the heated edge of the polar district. The rear
// shelter sits between optical sightlines, open to the central mast.
import { type V,type Axes,type Coating,add,mul,tau,Y } from '../../vessel/geometry'
import { metal,formedTube } from '../../port/metalwork'
import { type Job,forward,place,radial,signs,slab,vertical } from './fabrication.ts'
import { transit } from './meridians.ts'
import { tint } from './joinery.ts'
import { legend } from './shiftPlates.ts'
import { noise,stepWear } from './wear.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,charcoal,clock,dark,die,gun,ivory,nickel,
  rect,rivet,screw,side,steel,top } from '../mobility/machining.ts'
import { gauge,stamp } from '../mobility/waybill.ts'
import { bleed,chip,fretting } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'

const hip=metal.satin(0x5e6969),seal=metal.elastic(0x273335),rime=metal.grit(0x787e78)
const primer=metal.enamel(0x43535a),steelBlue=metal.satin(0x3d484c),warm=metal.optic(0xc39057)
const fog=metal.ceramic(0x889393),enamel=metal.enamel(0x546873),cloth=metal.cord(0x505c5d)
const panel=metal.grit(0x545e61),phosphor=metal.optic(0xacd6cb),pilot=metal.enamel(0x866140)
const lens=metal.glass(0x203137),potting=metal.carbon(0x2d3538)
const pole:V=[0,0,-.241]

export function polar(job:Job) {
  antifreeze(job)
  transit(job)
  condenser(job)
  thermalWall(job)
  reader(job)
}

// A low 12-sided plate field divided into alternate modular ducts and
// insulated walkable covers. Recessed strips trace the service loops.
function antifreeze(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const grade:V=[0,0,0]
  g.band(steelBlue,grade,0,.033,4.892,0,.015,12,vertical)
  g.band(seal,grade,.021,.037,4.79,0,.009,12,vertical)
  const n=12
  const cap=(r:number,a:number,h:number)=>radial(a,r,h)
  for(let i=0;i<n;i++){
    const a=(i+.5)*tau/n
    const longitudinal=radial(a),across=radial(a+Math.PI/2)
    const b:Axes=[longitudinal,across,Y]
    const v=(u:number,d:number,h:number):V=>at(grade,b,u,h,d)
    const slope=Math.tan(tau/(2*n))
    const bands=fine?[.437,1.206,1.876,2.649,3.388,4.016,4.391,4.628]:[.411,1.876,2.649,3.388,4.391,4.628]
    for(let j=1;j<bands.length;j++) {
      const from=bands[j-1]+.006,to=bands[j]-.005
      const ink=to>4.52?primer:to<1.91?panel:to<3?hip:rime
      const finish=tint(ink,.768+.192*noise(i*5+j))
      const row=(z:number):[number,number,number,number,number,number]=>[z,slope*z-.006,.01,.003,0,.033]
      g.loft(finish,[row(from),row(to)],grade,b)
      if(fine&&j>3) {
        for(const d of signs)rivet(job,v((from*slope-.054)*d,from+.043,.043),top,.011)
        if(j===5&&i%4===1)stepWear(job,v(.12,from+.363,.043),.381,.176,i)
      }
    }
    const q=radial(i*tau/n)
    const frame:Axes=[Y,radial(i*tau/n+Math.PI/2),mul(q,-1)]
    const seam=cap(3.014,i*tau/n,.036)
    g.box(iron,seam,[.017,.094,3.344],.006,frame)
    for(const s of signs)g.box(steel,at(seam,frame,s*.037,0,.009),[.007,.011,3.311],.002,frame)
    for(let j=0;j<(fine?24:8);j++){
      const d=j*(fine?.13:.389)-1.524
      g.box(j%5!==0?cast:pilot,at(seam,frame,0,d,.007),[.009,.075,.059],.002,frame)
    }
    // A discrete entry threshold, interrupted at each maintenance seam.
    g.box(lead,v(0,4.517,.043),[.014,2.178,.083],.003,[Y,across,mul(longitudinal,-1)])
    if(i%3===0){
      const port=v(0,3.974,.048)
      g.band(gun,port,-.018,.004,.229,0,.004,12,vertical)
      g.band(steel,port,.001,.008,.207,0,.002,10,vertical)
      if(fine){
        for(const s of signs)g.box(dark,add(port,[.147*s,.007,0]),[.031,.006,.113],.002)
        stamp(y,add(port,[0,.008,0]),top,'H'+(i/3+1),.078,seal)
      }
    }
  }
  g.band(lead,grade,.011,.039,.478,0,.009,18,vertical)
}
const iron=metal.satin(0x41484a),lead=metal.satin(0x505654)
// The two transfer shelters face the time mast. Each hood is rolled to
// one radius and supported on separate compression frames. Broken-back
// seats are open below, so a blower can clear accumulated powder.
function thermalWall(job:Job){
  for(const s of signs){
    const a=2.39*s
    shelter(place(job,radial(a,3.833),a+Math.PI),s)
  }
}
function shelter(job:Job,s:number){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const origin:V=[0,1.918,.149],axis=side(1)
  const c=(r:number,t:number,x:number)=>at(origin,clock(axis,t),r,0,x)
  const p=(d:number,h:number,z:number):V=>[d,h,z]
  const foot=(v:number):V=>p(v,.108,-.221)
  for(const d of signs) {
    const x=1.423*d
    slab(g,panel,foot(x),.499,.171,.838,.073)
    slab(g,iron,p(x,.196,-.206),.368,.079,.671,.069)
    g.loft(enamel,[[.212,.223,.106,.051,-.17],[.654,.167,.078,.042,-.303],
      [1.664,.094,.069,.021,-.481],[1.995,.136,.119,.021,-.49]],[x,0,0],vertical)
    g.beam(steel,p(x,.239,.037),p(x,.887,-.266),.09,.093,.012)
    for(const t of signs) {
      g.pipe(lead,p(x+t*.101,.187,-.302),p(x+t*.102,1.981,-.48),.041,8)
      if(fine)screw(job,p(x+t*.124,.235,-.011),top,.036)
    }
    // Raised rails are tied into the feet. Both ends enter a ferrule.
    formedTube(g,hip,[p(x,.376,-.133),p(x,.372,.371),p(x,.793,.371),p(x,.793,-.312)],
      .039,.102,nF(fine))
    g.pipe(dark,p(x,.793,.046),p(x,.793,.271),.048,nF(fine))
  }
  const strip=(m:Coating,x:number,w:number,r:number,h:number,lo:number,hi:number)=>{
    const h2=w/2
    sector(y,m,origin,axis,[[x-h2,r],[x-h2,r+h*.72],[x-h2+.014,r+h],
      [x+h2-.013,r+h],[x+h2,r+h*.66],[x+h2,r]],lo,hi,16)
  }
  strip(iron,0,3.218,.609,.077,-.025,1.788)
  for(let j=0;j<5;j++){
    const x=(j-2)*.631
    strip(j===1&&s<0?hip:fog,x,.614,.664,.052,.018,1.711)
    if(fine)for(const u of [.158,.793,1.541]){
      const q=clock(axis,u)
      const b:Axes=[q[1],q[2],q[0]]
      screw(job,c(.716,u,x+.198),b,.031)
      screw(job,c(.716,u,x-.199),b,.031)
    }
  }
  for(const d of signs){
    strip(steelBlue,1.44*d,.113,.541,.193,-.024,1.844)
    strip(primer,1.574*d,.089,.607,.129,-.097,1.854)
    const z=-.498
    if(d>0)g.box(iron,p(0,1.919,z),[3.114,.123,.143],.018)
    if(fine){
      const b=side(d)
      const p0:V=[d*1.563,1.562,-.487]
      die(y,steelBlue,p0,b,rect(.236,.488),.126,.041,3)
      for(const t of signs)screw(job,at(p0,b,0,.188*t),b,.032)
      g.band(lead,p0,-.018,.043,.083,0,.008,9,b)
      g.band(fog,p0,.026,.051,.054,0,.006,10,b)
    }
  }
  g.box(iron,p(0,2.535,.282),[3.308,.171,.162],.026)
  g.box(lead,p(0,2.471,.361),[3.254,.067,.123],.019)
  g.box(phosphor,p(.217,2.443,.329),[2.131,.033,.054],.009)
  g.box(iron,p(0,1.142,-.462),[2.876,1.482,.091],.023)
  g.box(lens,p(0,1.499,-.391),[2.743,.706,.072],.027)
  for(const x of [-.541,.554])g.box(hip,p(x,1.47,-.363),[.046,.813,.069],.006)
  g.box(lead,p(0,.391,.021),[3.019,.146,.473],.016)
  g.box(steelBlue,p(0,.123,-.326),[2.706,.181,.307],.041)
  for(let j=0;j<3;j++){
    const x=.89*(j-1)
    g.box(j===1&&s<0?primer:enamel,p(x,.476,.039),[.841,.097,.617],.031)
    die(y,cloth,p(x,.534,.078),top,rect(.783,.486),.054,.051,3)
    g.beam(iron,p(x,.444,-.138),p(x,1.036,-.368),.113,.812,.021)
    g.beam(dark,p(x,.609,-.141),p(x,.952,-.276),.063,.747,.016)
    g.box(steel,p(x,1.043,-.291),[.844,.064,.168],.019)
    const joint=p(x,.883,-.439)
    if(fine){
      for(const d of signs){
        screw(job,p(x+d*.31,.485,.3475),forward,.026)
        chip(y,p(x+d*.231,.534,.117),top,.066,.041,221+j+d)
      }
      g.pipe(steel,add(joint,[.049,.191,0]),p(x,.217,-.421),.03,9)
    }
  }
  if(s===1){
    const p0=p(-.929,2.504,.417)
    die(y,primer,p0,forward,rect(1.048,.218),.146,.026,4)
    stamp(y,p0,forward,'SURVEY',.112,ivory)
    if(fine){
      for(const t of signs)screw(job,add(p0,[.478*t,0,0]),forward,.033)
      bleed(y,add(p0,[.401,.039,0]),forward,.096,.069,291)
    }
  }
}
const nF=(fine:boolean)=>fine?12:7
// The instrument socket is a datum in the desk surface between the
// selector and the three cell status windows. A capillary tube from the
// tower carries the reference pressure to a separate dial.
function reader(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const v=(x:number,h:number,d:number):V=>[x,h,1.664+d]
  slab(g,steelBlue,v(0,.098,0),1.306,.128,.619,.133)
  g.box(primer,v(.149,.39,.072),[.371,.614,.221],.039)
  for(const s of signs){
    g.pipe(nickel,v(.514*s,.137,-.048),v(.269*s,.747,.031),.061,10)
    g.band(iron,v(.514*s,0,-.048),.153,.278,.093,0,.014,9,vertical)
  }
  g.loft(enamel,[[.552,.243,.482,.065],[.691,.342,.73,.109],[.811,.397,.769,.067]],v(0,0,0),vertical)
  slab(g,seal,v(0,.823,0),1.562,.066,.812,.106)
  for(let i=0;i<3;i++){
    const x=-.547+i*.206
    g.box(nickel,v(x,.853,-.002),[.194,.043,.468],.017)
    g.box(i===1?hip:primer,v(x,.878,-.004),[.184,.039,.372],.014)
    const p=v(x,.901,.038)
    die(y,lens,p,top,rect(.142,.192),.022,.014,3)
    stamp(y,p,top,'T'+(i+1),.056,i===1?warm:phosphor)
    if(fine) {
      for(let j=0;j<4;j++)g.band(j===1?phosphor:gun,v(x+.031*(j-1.5),0,-.093),.887,.904,.01,0,.002,8,vertical)
    }
  }
  const read=v(.391,.851,-.07)
  g.band(steel,read,-.064,.017,.249,0,.019,18,vertical)
  g.band(lens,read,.009,.027,.212,0,.006,20,vertical)
  for(let j=0;j<18;j++) {
    const b=clock(top,(j-9)*.23)
    g.box(j%6===0?pilot:ivory,at(read,b,0,.163,.026),[.007,.011,.063],0,b)
  }
  g.pipe(nickel,v(.391,.877,-.06),v(.239,.887,-.141),.012,6)
  g.band(fog,read,.019,.036,.034,0,.003,9,vertical)
  for(const s of signs){
    const p=v(s*.683,1.011,-.224)
    g.band(primer,p,-.272,.059,.064,0,.019,12,vertical)
    g.box(steelBlue,v(s*.685,.988,-.229),[.123,.261,.207],.017)
  }
  const p=v(0,1.128,-.272)
  die(y,primer,p,forward,rect(1.601,.227),.144,.035,3)
  die(y,potting,add(p,[0,0,.017]),forward,rect(1.468,.154),.039,.024,4)
  stamp(y,add(p,[0,.004,.017]),forward,'TRANSIT 03',.089,ivory)
  formedTube(g,dark,[v(0,.571,.116),v(0,.188,.129),v(-.171,.147,-.198),
    v(-.202,.087,-.557),v(-.286,.173,-.983)],.043,.092,8)
  if(fine) {
    legend(job,v(0,.823,.409),'BEARING',.316,.057)
    fretting(y,v(.371,.856,.307),top,.421,.067,19,712)
    for(const s of signs)screw(job,v(.693*s,.856,.236),top,.019)
  }
}
// Antifog supply sits astride the lower yoke stops. The lift-off
// shrouds are split around the service unions and the capillary gauge.
function condenser(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?20:10
  const a=-2.124,b:Axes=[radial(a),radial(a+Math.PI/2),Y]
  const p=(t:number,h:number,d:number)=>at(pole,b,t,h,d)
  const o=p(0,.097,1.512)
  die(y,gun,o,[Y,b[1],mul(b[0],-1)],rect(1.063,.972),.071,.152,3)
  g.box(primer,p(0,.342,1.494),[.739,.894,.529],.084,b)
  for(const s of signs){
    const x=.211*s,base=p(x,0,1.533)
    const h=s<0?2.084:1.731
    g.turn(s<0?enamel:hip,base,[[.363,0],[.373,.133],[.472,.187],[h-.246,.185],
      [h-.147,.159],[h-.085,.091],[h-.051,.089],[h-.047,0]],n,vertical)
    for(const h0 of [.566,h-.381]){
      g.band(steel,base,h0-.059,h0+.024,.197,.171,.014,n,vertical)
      g.band(lead,base,h0-.031,h0+.042,.207,.179,.021,n,vertical)
    }
    g.band(potting,base,h-.092,h+.043,.112,0,.016,n,vertical)
    g.band(nickel,base,h+.032,h+.105,.071,0,.008,n,vertical)
    formedTube(g,steel,[p(x,h+.087,1.533),p(x,h+.235,1.533),p(x,h+.266,.676),
      p(x,h+.161,.336),p(x,h+.159,.087)],.041,.071,fine?10:6)
    formedTube(g,charcoal,[p(x,.514,1.482),p(x,.376,1.191),p(x,.326,.811),p(.171*s,.586,.367)],.052,.112,10)
    const q=p(x,1.031,1.751)
    die(y,seal,q,b,rect(.237,.357),.132,.026,3)
    if(s<0)gauge(y,at(q,b,0,.041,.042),b,.092)
    else {
      die(y,hip,at(q,b,0,0,.011),b,rect(.146,.241),.036,.024,3)
      for(let k=0;k<5;k++)g.box(k===2?warm:steelBlue,at(q,b,0,-.075+k*.034,.014),[.021,.105,.021],.006,b)
    }
    if(fine){
      for(const t of signs)screw(job,at(q,b,.077*t,-.127),b,.031)
      chip(y,at(q,b,.016,-.149),b,.091,.033,67+s)
    }
  }
  for(let j=0;j<7;j++) {
    const p1=add(pole,[0,1.421+j*.309,0])
    g.band(j%2===0?primer:cast,p1,-.052,.036,.312,.217,.014,n,vertical)
    if(fine)for(let k=0;k<5;k++){
      const q=add(p1,radial((k+.46)*tau/5,.271,.036))
      rivet(job,q,top,.018)
    }
  }
  const vane=p(.016,.444,1.897)
  die(y,gun,vane,b,rect(.691,.219),.123,.026,4)
  stamp(y,vane,b,'COLD',.101,ivory)
  if(fine){
    for(const s of signs)screw(job,at(vane,b,.286*s,0),b,.034)
    bleed(y,at(vane,b,.271,.006),b,.092,.043,471)
  }
}
