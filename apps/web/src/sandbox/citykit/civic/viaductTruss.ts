// The two rolled bow girders are built up around a lighter web. The
// hangers and centre portal meet the same parabola as the flange stock.
import { type Coating,type V } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,die,gun,nickel,oxide,rect,rivet,screw,side,sole,steel,top } from '../mobility/machining.ts'
import { bleed,chip,rust } from '../mobility/yardwear.ts'
import { legend } from './shiftPlates.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'
import { basalt,bronze,caution,fir,green,marker,pin,pitch,stripLight,verdigris,wire } from './viaductWorks.ts'

const spring=3.306, bay=spring/6
const crown=(z:number)=>5.917-2.814*(z/spring)**2

function abutment(job:Job,s:number,d:number) {
  const {g,fine}=job,b=side(s),a=yard(job.w,job.theme,fine)
  const z=d*3.115,x=s*1.024,p:V=[x,0,z]
  slab(g,basalt,[x,.108,z],.864,.216,1.21,.143)
  g.loft(basalt,[[.19,.52,.361,.087],[.339,.497,.355,.071],[.442,.456,.296,.068],
    [1.906,.287,.198,.044,.113*d],[2.333,.339,.225,.041,.079*d],
    [2.719,.747,.312,.072,-.172*d]],p,vertical)
  slab(g,gun,[x,.378,z],.693,.091,1.025,.086)
  slab(g,green,[x,2.736,z-.177*d],.713,.191,1.537,.111)
  // Load is collected at a pivot carried by a sliding shoe. Water
  // from the upper drip channel discharges below the bronze clamp.
  const cheek:V=[1.407*s,2.741,z-.177*d]
  die(job,verdigris,cheek,b,[[-.539,-.089],[-.231,-.228],[.259,-.228],[.527,-.09],[.573,.061],[-.555,.061]],.111,.034,2)
  for(const u of signs) {
    const v=z+d*(u>0?.353:-.388)
    g.beam(green,[1.193*s,.399,v],[1.162*s,2.581,v+.116*d],.103,.121,.012)
    g.beam(cast,[1.204*s,1.885,z+.116*d],[1.211*s,2.676,z+d*(u*.675-.171)],.106,.102,.012)
    if(fine){
      for(let j=0;j<3;j++)rivet(job,at(cheek,b,(.13+.135*j)*u,-.046),b,.026)
      screw(job,[x+.285*s,.424,z+u*.34],top,.057)
    }
  }
  formedTube(g,bronze,[[1.206*s,2.881,z-.767*d],[1.347*s,2.729,z-.562*d],
    [1.347*s,1.981,z-.252*d],[1.347*s,.754,z-.252*d],[1.206*s,.465,z-.252*d]],.058,.104,9)
  for(const h of [.735,1.364,1.94]){
    const v=z-.252*d
    g.box(gun,[1.25*s,h,v],[.307,.092,.19],.019)
    g.band(verdigris,[s*1.347,h,v],-.063,.062,.081,.046,.011,10,vertical)
  }
  // Cast standpipe access. A stained breaker cover and paired conduit
  // clips hang off the leeward pier, with a blanking plate opposite.
  const box:V=[s*1.369,1.327,z+.143*d]
  die(job,green,box,b,rect(.365,.83),.179,.051,2)
  const face=at(box,b,0,.024,.031)
  die(job,d>0?verdigris:gun,face,b,rect(.323,.686),.051,.029,2)
  for(let i=-2;i<=2;i++)g.box(i===2?caution:cast,at(face,b,0,-.103+.064*i,.018),[.059,.038,.234],.006)
  if(d===1){
    legend(job,at(face,b,0,.176,.012),'21',.251,.171,b,gun)
    for(const u of signs) {
      const v=z+.12*d+.053*u
      formedTube(g,wire,[[1.322*s,1.681,v],[1.322*s,1.926,v],[1.234*s,2.132,v],
        [1.234*s,2.481,v],[1.297*s,2.706,v]],.017,.093,7)
      g.box(steel,[1.226*s,2.174,v],[.109,.071,.081],.008)
    }
  }else g.box(bronze,at(face,b,0,.145,.009),[.038,.063,.196],.008)
  if(fine) {
    for(const u of signs)for(const v of signs)rivet(job,at(face,b,.123*u,.297*v),b,.014)
    bleed(a,at(face,b,-.113,.269),b,.21,.057,511)
    chip(a,at(face,b,.062,-.302),b,.099,.043,352)
    bleed(a,[s*1.456,.194,z-.217*d],b,.164,.382,712+d)
    chip(a,[s*1.456,.079,z+.274*d],b,.234,.071,836)
  }
  // Lapped timber facing on the sheltered side of the stone.
  for(let j=-1;j<=1;j++) {
    const q=z+.124*j
    g.beam(j===0?pitch:fir,[.729*s,.41,q],[.823*s,2.497,q+.114*d],.113,.118,.008)
  }
  if(!fine)return
  rust(a,at(cheek,b,-.136,-.091),b,.116,.068,317)
  bleed(a,at(cheek,b,.245,-.039),b,.106,.084,571)
  for(let j=0;j<4;j++)g.band(steel,[1.347*s,.824+j*.046,z-.252*d],-.009,.009,.066,.053,0,8,vertical)
}

function arch(job:Job,s:number) {
  const {g,fine}=job,b=side(s),a=yard(job.w,job.theme,fine)
  const x=1.302*s
  function roll(stock:Coating,half:number,depth:number,offset:number) {
    const n=fine?48:24
    g.loft(stock,Array.from({length:n+1},(_,j)=>{
      const z=(spring+offset*.027)*(j*2/n-1)
      return [z,half,depth,.011,x,crown(z)+offset]
    }),[0,0,0],forward)
  }
  roll(green,.083,.158,0)
  roll(verdigris,.134,.032,.151)
  roll(gun,.128,.044,-.145)
  for(let j=-6;j<=6;j++) {
    const z=j*bay,h=crown(z),end=Math.abs(j)===6
    if(end) {
      const p:V=[1.444*s,3.117,z]
      die(job,green,p,b,[[-.357,-.046],[-.229,-.221],[.299,-.221],[.322,.067],[.106,.311],[-.207,.311]],.384,.032,2)
      pin(job,p,b,.148)
      if(fine)for(const t of signs)screw(job,at(p,b,.203*t,-.139),b,.045)
      continue
    }
    g.beam(cast,[x,3.095,z],[x,h,z],.068,.08,.009)
    if(j!==0){
      g.beam(j===-1?oxide:green,[x,3.174,z],[x,crown(z-Math.sign(j)*bay)-.082,z-Math.sign(j)*bay],.089,j<0?.092:.095,.009)
    }
    // The cheek overlaps both stem and flange at its station. The
    // lower fork is tapered to expose the pin from the service lane.
    const p:V=[1.447*s,h,z]
    die(job,j===-3?bronze:green,p,b,[[-.137,.124],[.137,.124],[.135,-.119],[.056,-.293],[-.056,-.293],[-.135,-.119]],
      .131,.017,fine?2:1)
    if(j%2===0)pin(job,at(p,b,0,-.111),b,.081)
    if(fine){
      for(const u of signs)for(const v of signs)rivet(job,at(p,b,.079*u,.083*v),b,.019,nickel)
      for(const t of [-.33,-.15,.15,.33]){
        const u=z+bay*t
        rivet(job,[1.385*s,crown(u),u],b,.021,steel)
      }
      if(j%3===0)chip(a,at(p,b,.022,.012),b,.113,.023,729+j)
    }
  }
  for(const d of signs) {
    abutment(job,s,d)
    g.beam(gun,[s*1.154,2.784,d*2.608],[s*1.332,3.109,d*3.317],.176,.172,.022)
  }
}

function parapet(job:Job,s:number) {
  const {g,fine}=job,b=side(s),a=yard(job.w,job.theme,fine)
  const x=s*1.058
  g.box(green,[1.183*s,3.072,0],[.338,.346,7.459],.041)
  for(const h of [2.933,3.199])g.box(gun,[1.197*s,h,0],[.388,.056,7.467],.009)
  for(const h of [3.011,3.102])g.pipe(h>3.1?bronze:steel,[1.379*s,h,-3.691],[1.379*s,h,3.695],.033,8)
  for(const h of [3.719,3.824,3.929,4.034,4.139])g.pipe(wire,[x,h,-3.657],[x,h,3.657],.011,6)
  g.pipe(gun,[x,4.271,-3.689],[x,4.271,3.689],.035,8)
  g.box(fir,[x,4.329,0],[.113,.093,7.417],.021)
  formedTube(g,fir,[[x,4.028,-3.655],[s*.95,4.028,-3.655],[s*.95,4.165,-3.655],
    [s*.95,4.165,3.655],[s*.95,4.028,3.655],[x,4.028,3.655]],.032,.053,fine?12:7)
  for(let j=-4;j<=4;j++){
    const z=.914*j
    g.box(verdigris,[x,3.771,z],[.099,1.189,.091],.016)
    g.box(gun,[x,3.264,z],[.16,.237,.164],.018)
    g.beam(cast,[x,4.027,z],[.95*s,4.165,z],.037,.036)
    g.box(steel,[1.358*s,3.056,z],[.153,.339,.071],.016)
    if(fine){
      for(const h of [2.937,3.181])rivet(job,[1.4345*s,h,z],b,.023)
      screw(job,[x,4.3755,z],top,.029)
    }
    if(j===4)continue
    const p:V=[1.104*s,3.468,z+.457]
    die(job,tint(green,.85+.21*noise(j+.397)),p,b,rect(.867,.412),.076,.034,2)
    for(const v of signs) {
      const q=at(p,b,0,v*.109,.014)
      die(job,j===-2&&v===1?bronze:verdigris,q,b,rect(.724,.121),.027,.031,1)
      if(fine){
        for(const t of signs)rivet(job,at(p,b,.393*t,v*.136),b,.017)
        if(j%2===v)bleed(a,at(q,b,.159,.049),b,.087,.134,j+205)
      }
    }
  }
}

export function truss(job:Job) {
  const {g,fine}=job
  for(const s of signs){
    arch(job,s)
    parapet(job,s)
    const z=s*bay
    g.box(green,[0,5.821,z],[2.637,.192,.168],.019)
    g.box(cast,[0,5.923,z],[2.541,.042,.217],.009)
    for(const d of signs)g.beam(verdigris,[d*1.239,5.307,z],[d*.718,5.824,z],.142,.151,.021)
    stripLight(job,[0,5.706,z],sole,1.271)
    g.box(steel,[0,2.798,s*3.051],[2.577,.207,.429],.033)
    if(fine)for(let j=-4;j<=4;j++)rivet(job,[j*.242,5.944,z],top,.018)
  }
  g.box(gun,[0,5.822,.667],[1.569,.397,.121],.044)
  legend(job,[0,5.831,.74],'C21',.799,.317,forward,green)
  for(const s of signs){
    for(let j=-1;j<=1;j++)g.box(j?bronze:marker,[s*.589,5.827+j*.076,.736],[.235,.033,.034],.006)
    g.beam(steel,[s*1.177,5.839,-bay],[-s*1.188,5.858,bay],.043,.081,.006)
  }
}
