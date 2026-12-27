// Alpine court. Former shipyard survey instrument adapted to municipal
// time. The drive and the brake share the old inspection walk.
import { type V,add,tau } from '../../vessel/geometry'
import { metal,formedTube } from '../../port/metalwork'
import { type Job,forward,radial,signs,slab,vertical } from './fabrication.ts'
import { sweep } from './seating.ts'
import { legend } from './shiftPlates.ts'
import { handwheel } from './millwork.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,charcoal,clock,die,gun,ivory,nickel,
  rect,screw,shade,side,steel,top } from '../mobility/machining.ts'
import { gauge,stamp } from '../mobility/waybill.ts'
import { coil } from '../mobility/reel.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'

const coat=metal.enamel(0x32413e),red=metal.enamel(0x824835),iron=metal.satin(0x48504f)
const cord=metal.cord(0x3e3b35),copper=metal.satin(0x845739)
const timber=metal.grit(0x5c4935),pitch=metal.grit(0x3d3a32)
const shell=metal.enamel(0x4f5650),lead=metal.satin(0x505755),amber=metal.optic(0xd69953)
const centre:V=[0,2.857,-.241]

export function expedition(job:Job) {
  const {fine}=job,y=yard(job.w,job.theme,fine)
  pinion(job)
  retarder(job)
  rainScreen(job)
  // Inspection lip, chipped quadrant markers and return-roller blocks
  // are fixed to the front half of the outer azimuth casting.
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12,b=clock(forward,a),p=at(centre,b,2.022,0,.225)
    die(y,i===2?red:iron,p,b,rect(.167,.278),.075,.027,3)
    stamp(y,p,clock(b,-tau/4),String((i*2+6)%24).padStart(2,'0'),.091,ivory)
    if(fine){
      for(const s of signs)screw(job,at(p,b,0,.11*s),b,.018)
      chip(y,at(p,b,.059,.029),b,.049,.071,i+17)
    }
  }
}
// West motor with independent worm reducer. A felt-edged return cover
// hides the lower bevel drive but leaves the graduated rim accessible.
function pinion(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?24:12
  const v=(x:number,h:number,z:number):V=>[-2.284+x,h,-.241+z]
  const p=v(0,2.864,.089)
  const shaft=v(-.147,2.316,.023)
  g.band(iron,p,-.513,.462,.362,0,.027,n,forward)
  g.band(lead,p,.406,.503,.389,.281,.016,n,forward)
  g.band(coat,p,.429,.551,.247,0,.016,n,forward)
  const bearing=side(-1)
  g.band(gun,p,.031,.441,.267,0,.021,n,bearing)
  g.band(steel,p,.402,.518,.251,0,.033,n,bearing)
  g.band(lead,shaft,-.288,.259,.283,0,.027,n,forward)
  g.band(steel,shaft,.211,.288,.293,.223,.013,n,forward)
  // Induction motor parallel to the bearing axis.
  g.band(gun,shaft,.182,.477,.228,0,.013,n,bearing)
  g.band(coat,shaft,.336,.874,.272,0,.042,n,bearing)
  g.band(iron,shaft,.773,.851,.304,.133,.019,n,bearing)
  for(let j=0;j<(fine?18:9);j++){
    const b=clock(bearing,j*tau/(fine?18:9))
    g.box(j===3?shell:lead,at(shaft,b,.261,0,.573),[.427,.069,.029],.007,b)
  }
  const n0=at(shaft,bearing,0,0,.889)
  g.band(steel,n0,-.073,.009,.201,0,.009,n,bearing)
  g.band(charcoal,n0,.006,.013,.157,0,.003,n,bearing)
  for(let j=-3;j<=3;j++){
    const h=j*.039,l=.15*Math.sqrt(1-(h/.162)**2)
    g.pipe(iron,at(n0,bearing,-l,h,.01),at(n0,bearing,l,h,.013),.011,7)
  }
  const bracket=v(-.431,1.661,.028)
  g.beam(black,v(-.894,2.067,.032),v(-.356,2.068,.032),.091,.317,.014)
  g.beam(iron,v(-.863,2.038,.072),bracket,.076,.083,.01)
  g.beam(steel,v(-.119,1.546,.009),bracket,.107,.133,.022)
  g.beam(gun,bracket,v(-.341,2.114,.017),.113,.134,.012)
  // The two bevels share a vented scroll casting. Each lobe retains
  // a clamping screw carrying the wire-locked guard.
  die(y,coat,v(-.111,2.531,.429),forward,[[-.281,-.301],[.109,-.391],[.267,-.238],
    [.212,.269],[-.137,.314],[-.301,.129]],.286,.041,4)
  const q=v(-.127,2.369,.443)
  die(y,steel,q,forward,rect(.294,.224),.071,.029,3)
  for(let j=0;j<4;j++)g.box(shade,add(q,[0,-.064+.041*j,.003]),[.233,.026,.013],.004)
  handwheel(job,v(0,2.864,.761),.316)
  for(let i=0;i<12;i++){
    const b=clock(forward,i*tau/12)
    g.band(cast,at(p,b,.329,0,.491),-.017,.033,.036,0,.007,7,forward)
    if(fine)screw(job,at(p,b,.329,0,.524),forward,.026)
  }
  formedTube(g,cord,[v(-.661,2.321,-.124),v(-.662,2.143,-.341),v(-.662,1.791,-.548),
    v(-.463,.948,-.514),v(-.201,.321,-.524)],.042,.109,n/2)
  const panel=v(-.119,1.018,.462)
  die(y,lead,panel,forward,rect(.426,.863),.321,.073,4)
  die(y,coat,add(panel,[0,0,.021]),forward,rect(.36,.792),.096,.037,3)
  gauge(y,add(panel,[0,.194,.071]),forward,.119)
  legend(job,at(panel,forward,0,-.053,.026),'DRIVE',.279,.101)
  for(const s of signs)g.band(s<0?red:iron,add(panel,[s*.068,-.218,.014]),-.012,.054,.044,0,.007,9,forward)
  if(fine) {
    for(const s of signs)for(const k of signs)screw(job,at(panel,forward,.143*s,.349*k,.021),forward,.031)
    bleed(y,at(panel,forward,-.126,.283,.021),forward,.28,.05,324)
    rust(y,at(panel,forward,.018,-.338,.021),forward,.161,.046,521)
  }
}
const black=metal.carbon(0x292e30)
// A bolted quadrant brake mounted at the east journal. The brake jaw
// is held away from the swept ring by a twin screw and a return spring.
function retarder(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?20:10
  const q=(x:number,h:number,z:number):V=>[2.287+x,h,z-.241]
  const shaft=side(1),p=q(.178,2.857,0)
  g.band(iron,p,-.207,.156,.329,0,.024,n,shaft)
  g.band(lead,p,.117,.176,.353,.264,.016,n,shaft)
  g.band(nickel,p,.151,.181,.196,.139,.011,n,shaft)
  g.band(red,p,.154,.219,.118,0,.014,10,shaft)
  for(let j=0;j<8;j++){
    const b=clock(shaft,tau*j/8)
    g.band(cast,at(p,b,.289,0,.157),-.047,.049,.041,0,.007,9,shaft)
    if(fine)screw(job,at(p,b,.289,0,.206),shaft,.035)
  }
  const start=q(.149,1.916,.231)
  die(y,iron,start,forward,rect(.451,.702),.56,.084,4)
  die(y,coat,add(start,[.043,0,.019]),forward,rect(.293,.592),.078,.036,3)
  for(const s of signs){
    const a=q(.091+s*.088,2.376,.127)
    g.pipe(steel,add(a,[0,-.249,0]),add(a,[0,.35,0]),.029,n)
    g.band(iron,a,-.167,-.081,.071,0,.009,9,vertical)
    g.band(lead,a,.156,.27,.081,0,.009,9,vertical)
    coil(y,a,vertical,.052,.008,7,-.116,.184,s>0?steel:copper)
    g.pipe(nickel,q(.256,1.769,s*.159),q(.609,1.143,s*.26),.041,n)
  }
  const motor=q(.459,.679,.066)
  g.band(black,motor,-.393,.211,.342,0,.02,10,forward)
  g.band(cast,motor,.183,.263,.309,0,.024,n,forward)
  g.band(coat,motor,.227,.297,.231,.137,.014,n,forward)
  g.band(iron,motor,.206,.278,.114,0,.009,9,forward)
  for(let k=0;k<8;k++){
    const b=clock(forward,tau*k/8)
    g.beam(steel,at(motor,b,.091,0,.253),at(motor,b,.141,.043,.263),.031,.025,.003)
  }
  slab(g,pitch,q(.431,.149,.016),.963,.241,.831,.122)
  g.box(lead,q(.413,.343,.049),[.681,.173,.712],.043)
  g.box(iron,q(.463,1.066,.049),[.433,.173,.681],.029)
  if(fine){
    legend(job,q(.157,1.931,.257),'HOLD',.247,.109)
    for(let i=0;i<4;i++)g.box(steel,q(.181,1.687+i*.039,.253),[.19,.017,.022])
    for(const s of signs)for(const k of signs)screw(job,q(.442+s*.31,.269,.264*k),top,.036)
  }
  // Rear dust cover over the lowest quadrant of the wheel. The
  // pinions are accessible behind independently replaceable doors.
  for(let i=0;i<4;i++) {
    const a=3.41+i*.272
    sector(y,i===2?lead:coat,centre,forward,[[-.276,1.987],[-.277,2.151],[-.206,2.204],[-.037,2.211],
      [.093,2.181],[.131,2.078]],a,a+.268,10)
    if(fine){
      const b=clock(forward,a+.123)
      g.pipe(iron,at(centre,b,2.172,0,-.308),at(centre,b,2.193,0,.124),.022,8)
      g.band(steel,at(centre,b,2.183,0,.102),-.021,.044,.039,0,.006,9,forward)
    }
  }
}
// A short bank of repaired corrugated panels shelters the west seats.
// A datum mast occupies the remaining anchor of the missing east bay.
function rainScreen(job:Job){
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const origin:V=[0,0,0]
  const a=3.233,span=1.010
  const near=(t:number,r:number,h:number)=>radial(a+span*t,r,h)
  const legs=[0,.4,.7,1]
  const rail=(m:typeof iron,r:number,h:number,w:number,d:number,t=0,u=1)=>
    sweep(g,m,origin,[[r-w/2,h-d/2],[r+w/2,h-d/2],[r+w/2,h+d/2],[r-w/2,h+d/2]],
      a+t*span,a+u*span,fine?24:11)
  for(const t of legs){
    const p=near(t,4.183,0)
    g.band(pitch,p,.021,.146,.216,0,.017,12,vertical)
    g.band(iron,p,.126,.237,.157,0,.013,12,vertical)
    g.pipe(coat,near(t,4.183,.211),near(t,4.183,2.719),.083,9,.071)
    g.beam(iron,near(t,4.466,2.235),near(t,2.954,2.516),.104,.121,.011)
    g.beam(lead,near(t,4.182,1.704),near(t,3.547,2.426),.068,.073,.009)
    g.pipe(steel,near(t,4.177,2.685),near(t,3.016,2.499),.017,7)
    if(fine){
      for(const h of [.541,1.827,2.433])
        g.band(nickel,p,h-.034,h+.039,.096,.071,.004,10,vertical)
      for(let j=0;j<5;j++)screw(job,add(p,radial(tau*j/5,.119,.237)),top,.026)
    }
  }
  for(let i=0;i<10;i++){
    const x=a+span*(i+.018)/10,z=a+span*(i+.982)/10
    const mat=i===3||i===7?coat:tint(shell,.787+.201*noise(i+.531))
    sweep(g,mat,origin,[[2.971,2.529],[4.429,2.251],[4.476,2.271],[4.48,2.319],
      [3.052,2.597],[2.971,2.586]],x,z,fine?6:2)
    g.beam(iron,radial(x,4.444,2.29),radial(x,2.998,2.599),.072,.042,.011)
    if(fine){
      for(const s of signs){
        const t=(x+z)/2+(z-x)*.272*s
        g.beam(i===2?nickel:lead,radial(t,4.418,2.333),radial(t,3.017,2.602),.034,.039,.004)
      }
    }
  }
  rail(lead,4.401,2.273,.164,.162)
  rail(iron,3.117,2.486,.135,.178,.025,.983)
  rail(black,3.146,2.389,.071,.051,.129,.823)
  rail(amber,3.147,2.364,.051,.027,.132,.762)
  for(const h of [.75,1.091,1.447,1.79,2.077]){
    rail(timber,4.146,h,.093,h>2?.247:.31,.011,.697)
    rail(steel,4.092,h-.109,.032,.041,.019,.689)
  }
  // Lead downpipe, shoe and a short diversion to the outer drain.
  const t=a+span
  formedTube(g,lead,[radial(t,4.392,2.322),radial(t,4.474,2.016),
    radial(t,4.475,.369),radial(t,4.29,.143),radial(t,4.294,.052)],.069,.083,fine?10:6)
  g.band(gun,radial(t,4.296),.029,.166,.139,0,.016,10,vertical)
  const base=radial(2.031,4.144)
  g.band(pitch,base,.025,.225,.267,0,.023,14,vertical)
  g.band(iron,base,.201,.383,.202,0,.013,10,vertical)
  g.pipe(coat,add(base,[0,.327,0]),add(base,[0,3.013,0]),.109,10,.062)
  const q=add(base,[0,2.843,0])
  g.box(gun,q,[.311,.337,.398],.037)
  for(const k of signs) {
    const p=add(q,[k*.237,.04,.043])
    die(y,iron,p,forward,rect(.193,.283),.179,.036,4)
    g.band(steel,p,-.069,.038,.088,0,.009,12,forward)
    g.band(k<0?amber:charcoal,p,.031,.057,.07,0,.009,11,forward)
    g.box(lead,add(p,[0,.116,.021]),[.209,.021,.171],.006)
  }
  g.pipe(steel,add(q,[0,.118,0]),add(q,[0,.841,0]),.024,7,.013)
  g.band(iron,q,.194,.344,.043,0,.006,8,vertical)
  const p=add(base,[0,1.438,.17])
  die(y,lead,p,forward,rect(.41,.673),.144,.041,3)
  legend(job,add(p,[0,.177,.01]),'N 39',.326,.147)
  if(fine){
    for(const k of signs)screw(job,add(p,[k*.151,-.279,0]),forward,.033)
    for(let i=0;i<6;i++)g.box(i===3?nickel:gun,add(p,[0,.004-.041*i,.007]),[.287,.022,.023],.004)
    fretting(y,add(p,[0,.297,0]),forward,.231,.043,13,516)
  }
}
