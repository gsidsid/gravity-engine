// One revolution between mixed-level district walks. Three incompatible
// support systems meet at a common open grade and a +X landing.
import { type V,type Coating,X,Y,Z,add,mul,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Job,radial,vertical,signs,slab } from './fabrication.ts'
import { sweep } from './seating.ts'
import { tint } from './joinery.ts'
import { legend } from './shiftPlates.ts'
import { noise } from './wear.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,charcoal,clock,dark,die,gun,nickel,
  oxide,rect,rivet,screw,side,steel,top } from '../mobility/machining.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'
import { skin } from '../mobility/sectors.ts'
import { angle,high,outside,pitch,point,ray,ribbon,rise,spiral,steps,zero } from './winding.ts'

const frame=metal.satin(0x454947),iron=metal.satin(0x3b4140),press=metal.enamel(0x394747)
const tread=metal.grit(0x695845),pine=metal.grit(0x69523e),patch=metal.grit(0x5b5a51)
const glazing=metal.glass(0x293b43),enamel=metal.enamel(0x465864),ceramic=metal.ceramic(0x8c9690)
const ore=metal.grit(0x684e41),sand=metal.grit(0x806148),loam=metal.satin(0x785844)
const cool=metal.optic(0xb2c4c0),rope=metal.cord(0x4a463e)
const darkOak=metal.grit(0x493b31)

export function spiralStair(job:Job) {
  landing(job)
  if(job.ice)frozen(job)
  else if(job.dry)scoria(job)
  else wet(job)
}

function landing(job:Job) {
  const {g,fine,ice,dry}=job
  const y=yard(job.w,job.theme,fine),stock=ice?enamel:dry?loam:press
  const end=1.683
  const edge=(z:number)=>z*Math.tan(angle(0))
  const section=(z:number):[number,number,number,number,number,number]=>
    [z,(end-edge(z))/2,.057,0,(end+edge(z))/2,high-.057]
  g.loft(stock,[section(.415),section(1.577)],zero,[Z,X,Y])
  for(const z of [.458,1.542]){
    const x=z<1?.135:.263
    g.box(gun,[(x+1.656)*.5,3.108,z],[1.656-x,.119,.118],.014)
    g.beam(iron,[x+.043,3.116,z],[1.045,3.046,z],.058,.074,.006)
    for(const u of [x,.863,1.582]){
      g.band(iron,[u,high,z],-.084,.078,.054,0,.008,10,vertical)
      g.pipe(steel,[u,high,z],[u,4.344,z],.03,9)
      if(fine){
        for(const v of [.221,.75,1.014])
          g.band(stock,[u,high,z],v-.026,v+.021,.039,.021,.003,9,vertical)
        screw(job,[u,high+.078,z+.037],top,.012)
      }
    }
    const rail=ice?charcoal:dry?loam:darkOak
    for(const [h,r] of [[.171,.026],[.578,.02],[.943,.029],[1.101,.038]]){
      g.pipe(h>.8?rail:stock,[x,high+h,z],[1.633,high+h,z],r,fine?12:7)
    }
    if(ice)g.box(glazing,[.889,high+.56,z],[1.408,.808,.022],.009)
    else if(dry) {
      for(let j=0;j<7;j++)g.pipe(rope,[x,high+.269+.093*j,z],[1.582,high+.269+.093*j,z],.009,6)
    }else for(let j=0;j<9;j++){
      const u=x+(1.582-x)*(j+.5)/9
      g.pipe(frame,[u,high+.16,z],[u,high+.963,z],.015,7)
    }
  }
  for(const s of signs) {
    const z=s===1?1.542:.458
    g.pipe(stock,ray(20,s===1?1.577:.467,high+1.101),[s===1?.312:.206,high+1.101,z],.038,9)
    g.pipe(steel,ray(20,s===1?1.577:.467,high+.945),[s===1?.328:.194,high+.943,z],.026,9)
  }
  const bar=ice?steel:dry?patch:darkOak
  for(let j=0;j<(fine?11:5);j++){
    const x=.32+j*(fine?.124:.303)
    g.box(bar,[x,high,.994],[fine?.018:.028,.004,.881],.001)
    if(fine) for(const s of signs)rivet(job,[x+.037,high,.992+.421*s],top,.009)
  }
  g.box(iron,[1.635,3.159,1.02],[.07,.113,.947],.008)
  if(fine) {
    chip(y,[1.67,3.143,1.214],side(1),.217,.027,406)
    fretting(y,[1.605,high,.895],clock(top,tau/4),.633,.041,23,106)
  }
}
// Straight grain lengths across a sector. A distinct nosing sits ahead
// of each run. Socket and tread heights remain identical in both LODs.
function wet(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?24:12
  g.band(patch,zero,0,.134,.425,0,.011,n*2,vertical)
  g.band(iron,zero,.123,.174,.341,0,.012,n*2,vertical)
  g.band(press,zero,.157,4.354,.241,0,.024,n,vertical)
  g.band(steel,zero,4.283,4.359,.277,.171,.008,n,vertical)
  g.band(iron,zero,4.328,4.416,.259,0,.007,n,vertical)
  ribbon(job,frame,.013,19.977,[[1.515,.005],[1.632,.005],[1.643,.076],[1.643,.193,steel],[1.625,.221],[1.515,.221]])
  ribbon(job,iron,.062,19.941,[[1.458,.018],[1.614,.018,nickel],[1.614,.058],[1.46,.059]])
  spiral(job,steel,1.625,.203,.013,19.967,.022)
  spiral(job,darkOak,1.577,1.101,0,20,.037)
  spiral(job,steel,1.505,.945,0,20,.028)
  spiral(job,iron,.467,.945,0,20,.029)
  spiral(job,iron,.467,1.101,0,20,.036)
  for(const h of [.319,.434,.539,.646,.753,.866,.973])spiral(job,h<.32?iron:rope,1.588,h,.113,19.926,h<.32?.018:.007)
  for(let i=0;i<steps;i++){
    const y0=(i+1)*rise,front=angle(i),rear=angle(i+1)
    const at0=(r:number,h:number)=>ray(i+.493,r,y0+h)
    g.band(iron,zero,y0-.143,y0-.031,.343,.227,.006,n,vertical)
    g.beam(press,at0(.278,-.082),at0(1.592,-.082),.087,.066,.007)
    if(i>0)g.beam(frame,at0(.301,-.219),at0(1.073,-.095),.042,.051,.005)
    g.beam(steel,at0(.361,-.048),at0(.453,.395),.049,.043,.004)
    g.pipe(frame,at0(.457,-.066),at0(.467,1.024),.028,8)
    const side=outside(i+.5)
    // Three separately dowelled lengths of reclaimed timber and an
    // enamel grit strip under the leading edge.
    for(let j=0;j<3;j++){
      const r=.31+j*.403
      const paint=(i===13&&j===1||i===4&&j===2)?patch:j===1?pine:tread
      const color=tint(paint,.829+.19*noise(i+j*3.914))
      sweep(g,color,zero,[[r,y0-.056],[r+.392,y0-.056,iron],[r+.399,y0-.044],
        [r+.399,y0-.006],[r+.388,y0],[r,y0]],front+.002,rear-.002,fine?5:2)
    }
    g.beam(i===0||i===19?oxide:iron,radial(front+.018,.498,y0-.019),radial(front+.018,1.514,y0-.019),.041,.027,.004)
    g.pipe(iron,at0(1.581,-.044),at0(1.579,1.041),.032,8)
    g.band(press,at0(1.579,0),.11,.248,.047,.023,.009,n/2,vertical)
    g.pipe(steel,point(i+.495,1.574,.879),point(i+.495,1.502,.879),.019,8)
    g.pipe(steel,point(i+.495,1.502,.865),point(i+.495,1.502,.944),.016,8)
    if(!fine)continue
    for(const t of [.196,.339]){
      const theta=angle(i+t)
      g.beam(charcoal,radial(theta,.651,y0),radial(theta,1.363,y0),.004,.021)
    }
    for(const r of [.514,.936,1.363]) {
      rivet(job,at0(r,0),top,.012,steel)
      fretting(y,ray(i+.674,r,y0),clock(top,angle(i)+.274),r<.55?.061:.132,.018,5,72+i*3+r*10)
    }
    screw(job,point(i+.5,1.643,.111),side,.027)
    if(i%4===2){
      const p=point(i+.493,1.622,.678)
      die(y,press,p,side,rect(.288,.144),.044,.014,3)
      legend(job,add(p,mul(side[0],.008)),i===2?'UP':i===18?'EXIT':String(i+1),.233,.102,side)
    }
  }
  // Keep the conduit tails captive on a single full-size gate post.
  const stanchion=ray(.115,1.581,0)
  g.band(iron,stanchion,0,.126,.114,0,.011,n,vertical)
  g.pipe(press,add(stanchion,[0,.089,0]),add(stanchion,[0,1.157,0]),.057,n)
  g.band(iron,stanchion,1.057,1.166,.069,0,.008,n,vertical)
  for(const h of [.323,.941]){
    g.pipe(steel,ray(.115,1.505,h),ray(.115,1.584,h),.024,8)
    if(fine)g.band(nickel,stanchion,h-.029,h+.026,.063,.045,.004,14,vertical)
  }
  g.pipe(steel,ray(.11,.467,.039),ray(.11,.467,1.139),.036,10)
  g.band(iron,ray(.11,.467,0),.009,.089,.076,0,.01,n,vertical)
  g.beam(frame,ray(.109,.461,.837),ray(.109,.199,.801),.058,.071,.008)
  for(const i of [2.58,7.08,11.61,15.6,17.25]){
    const p=ray(i,1.612,0),h=rise*i+.087
    g.band(patch,p,0,.134,.124,0,.008,n,vertical)
    g.band(iron,p,.126,.194,.091,0,.008,n,vertical)
    g.pipe(press,add(p,[0,.161,0]),add(p,[0,h,0]),.059,n)
    g.beam(frame,add(p,[0,.221,0]),ray(i-.418,1.301,h-.144),.041,.064,.007)
    g.pipe(steel,ray(i+.129,1.547,.148),ray(i+.082,1.611,h),.026,9)
    if(fine){
      for(const q of [.31,.74])g.band(iron,p,h*q-.027,h*q+.031,.069,.045,.003,n,vertical)
      for(const s of signs)screw(job,add(p,[s*.097,.134,0]),top,.023)
    }
  }
}
// A district heat riser and a segmented wind screen replace the open
// frame. No spokes cross above the walking path. The deep sill is stepped
// down under the landing. Glazing sits clear of both outside handrails.
function frozen(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?32:14
  g.band(patch,zero,0,.114,.451,0,.011,n,vertical)
  g.band(iron,zero,.096,4.329,.318,0,.009,n,vertical)
  g.band(nickel,zero,4.271,4.377,.369,0,.013,n,vertical)
  g.band(enamel,zero,4.341,4.421,.306,0,.018,n,vertical)
  for(let j=0;j<10;j++){
    const p=ray(2*j,.321,0)
    g.pipe(j===1?steel:enamel,add(p,[0,.126,0]),add(p,[0,4.294,0]),.044,10)
    if(fine)for(let k=0;k<4;k++){
      g.band(cast,p,.47+k*.927,.552+k*.927,.053,.034,.004,12,vertical)
    }
  }
  // Continuous steel stringers meeting the heat riser behind the risers.
  ribbon(job,iron,.035,19.95,[[.341,.093],[.462,.091],[.476,.143,nickel],[.47,.214],[.342,.216]])
  ribbon(job,enamel,.047,19.991,[[1.482,.042],[1.609,.039],[1.623,.194,ceramic],[1.589,.242],[1.478,.231]])
  spiral(job,steel,.465,1.101,0,20,.035)
  spiral(job,dark,.472,.946,0,20,.026)
  spiral(job,dark,1.509,.946,0,20,.031)
  spiral(job,steel,1.577,1.1,0,20,.037)
  spiral(job,gun,1.539,.711,0,20,.019)
  for(let i=0;i<steps;i++){
    const front=angle(i)+.0018,rear=angle(i+1)-.0024,y0=(i+1)*rise
    sweep(g,iron,zero,[[.346,y0-.094],[1.567,y0-.094],[1.567,y0-.027],[.346,y0-.027]],front,rear,fine?6:2)
    sweep(g,tint(i===7?frame:ceramic,.76+.19*noise(i*.641)),zero,
      [[.441,y0-.034],[1.521,y0-.037],[1.531,y0-.014],[1.507,y0],[.441,y0]],front+.003,rear-.002,fine?6:2)
    // A shadow gap permits thermal movement of the stair tile.
    g.beam(i===0||i===19?oxide:gun,ray(i+.083,.466,y0-.079),ray(i+.083,1.5,y0-.079),.154,.02,.002)
    g.beam(steel,ray(i+.129,.48,y0-.015),ray(i+.129,1.532,y0-.015),.033,.036,.006)
    g.beam(cool,ray(i+.091,.721,y0-.027),ray(i+.091,1.231,y0-.027),.014,.015)
    g.pipe(cast,point(i+.282,.458,.071),point(i+.282,.453,1.11),.033,8)
    if(fine){
      for(const r of [.614,1.399]){
        rivet(job,ray(i+.574,r,y0),top,.012)
        fretting(y,ray(i+.641,r,y0),clock(top,angle(i+.61)),.091,.022,8,i+24)
      }
      for(const t of [.19,.305,.421,.538,.654,.774]){
        g.beam(charcoal,ray(i+t,.745,y0),ray(i+t,1.286,y0),.004,.016)
      }
    }
  }
  for(let j=0;j<10;j++){
    const i=.128+1.963*j
    const section=outside(i),r=1.619
    const a=i,b=i+1.956,mid=(a+b)/2
    const p=ray(j===9?i-.223:i,r,0)
    const foot=Math.max(.024,rise*i-.344),cap=Math.min(4.388,(b+.5)*rise+1.994)
    // Replaceable smoked panels, a narrow intake opening and a substantial
    // cap beam that sheds snow behind the handrail.
    const base=(i+1)*rise
    const sill=base+.739,shoulder=Math.min(cap-.083,base+1.517)
    const panel=(m:Coating,y1:number,y2:number,inside:number,out:number,h=.018)=>
      sweep(g,m,zero,[[inside,y1],[out-h,y1],[out,y1+h],[out,y2-h],[out-h,y2],[inside,y2]],
        angle(a+.018+.018*(out-1.54)),angle(b-.014-.022*(out-1.54)),fine?12:6)
    panel(j%3===0?enamel:frame,foot,sill,1.577,1.657)
    panel(gun,sill-.028,sill+.046,1.551,1.692,.014)
    if(j===2||j===7||j===9){
      // Lapped horizontal slats protect the warm air intake.
      for(let k=0;k<6;k++){
        const h=sill+.026+(shoulder-sill-.046)*k/6
        const tall=(shoulder-sill-.046)/6
        sweep(g,k===3?steel:enamel,zero,[[1.668,h],[1.692,h+.011],[1.601,h+tall+.018],[1.579,h+tall+.012]],
          angle(a+.013+.001*k),angle(b-.017-.001*k),fine?11:5)
      }
    }else{
      panel(glazing,sill+.016,shoulder+.023,1.585,1.612,.009)
      for(const t of [.431,1.513])
        g.pipe(iron,ray(a+t,1.612,sill),ray(a+t,1.612,shoulder+.047),.027,9)
    }
    panel(j===1||j===5?ceramic:enamel,shoulder,cap,1.579,1.665,.022)
    panel(iron,cap-.021,cap+.036,1.558,1.708,.009)
    // Stand the wall directly on the outer foundations at every seam.
    g.band(iron,p,0,.162,.107,0,.01,12,vertical)
    g.pipe(fine?steel:enamel,add(p,[0,.115,0]),ray(i,r,cap+.014),.063,n/2)
    g.band(cast,p,sill-.061,sill+.061,.081,0,.011,n/2,vertical)
    for(const t of [0,1.015]){
      const x=i+t
      g.pipe(steel,point(x,1.503,.879),point(x,1.589,.874),.021,8)
      g.pipe(frame,point(x,1.506,.869),point(x,1.506,.947),.014,7)
    }
    // Offset service cassette behind each return grille. The two field
    // joints beside it differ in width so an insert can be withdrawn.
    if(j===2||j===7||j===9) {
      const bed=ray(mid,1.705,sill-.328)
      die(y,iron,bed,outside(mid),[[-.241,-.186],[.184,-.186],[.241,-.119],
        [.241,.177],[-.178,.177],[-.241,.121]],.103,.024,3,cast)
      for(let u=0;u<4;u++)
        g.pipe(steel,at(bed,outside(mid),-.143,-.105+u*.057,-.004),
          at(bed,outside(mid),.153,-.105+u*.057,.006),.013,7)
      if(fine){
        const b=outside(mid)
        for(const s of signs)for(const k of signs)
          screw(job,at(bed,b,s*.177,k*.108),b,.024)
        chip(y,at(bed,b,-.063,.139),b,.155,.041,j+50)
      }
    }
    // A turned down edge carries the drain below the panel instead of
    // letting melt water freeze in the elbow on the tread side.
    for(const t of [.232,1.723]){
      const q=i+t,b=outside(q)
      g.pipe(t<1?frame:steel,ray(q,1.668,foot+.033),ray(q,1.663,sill+.017),.021,8)
      for(const h of [sill-.117,foot+.161]){
        die(y,cast,ray(q,1.701,h),b,rect(.129,.068),.064,.009,2)
        if(fine)for(const s of signs)rivet(job,at(ray(q,1.701,h),b,s*.042,0),b,.011)
      }
      if(t<1&&j%2===1){
        const h=sill-.176
        const nozzle=ray(q,1.684,h)
        g.band(iron,nozzle,-.088,.012,.042,0,.004,9,vertical)
        g.band(nickel,nozzle,-.103,-.065,.048,.024,.003,9,vertical)
      }
    }
    if(fine){
      const b=outside(mid)
      const h=cap-.147
      g.pipe(iron,ray(mid,1.648,foot+.063),ray(mid,1.645,sill-.041),.028,8)
      if(h>shoulder+.09){
        const p=ray(mid,1.69,h)
        die(y,j===8?ceramic:cast,p,b,rect(.481,.141),.071,.022,3,nickel)
        for(const s of signs)screw(job,at(p,b,.207*s,0),b,.029)
        bleed(y,at(p,b,.171,.031),b,.087,.03,567+j)
        if(j%2)legend(job,at(p,b,-.024,0,.004),'HT '+String(12+j),.257,.078,b)
        else for(let k=0;k<6;k++){
          const x=-.104+.038*k
          g.pipe(k<4?gun:ceramic,at(p,b,x,-.032),at(p,b,x+.029,.027),.01,6)
        }
      }
      for(const v of [.319,.677,1.263,1.587]){
        const t=i+v
        g.pipe(cast,ray(t,1.705,cap-.061),ray(t,1.7,cap+.026),.013,8)
        if(j%2===0)g.band(steel,ray(t,1.7,cap),-.014,.021,.021,0,.002,7,vertical)
      }
      die(y,enamel,ray(i,1.69,base+.218),section,rect(.191,.291),.082,.033,3)
      for(const t of signs)screw(job,ray(i,1.69,base+.218+t*.117),section,.024)
      bleed(y,ray(i,1.69,base+.31),section,.107,.032,643+j)
      if(j%3===0)legend(job,ray(i,1.694,base+.166),'H'+String(10+j),.161,.068,section)
    }
  }
  g.pipe(frame,point(19.735,1.586,.06),point(19.735,1.586,1.168),.042,9)
}
// Stock lifted from a decommissioned skip shaft. The iron mast remains
// hollow down its centre. Cross ties carry both the sector trays and
// the vertical service duct kept in the lee of the mast.
function scoria(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine),n=fine?20:9
  const ropeway=metal.satin(0x674837),pad=metal.grit(0x714931)
  const strut=metal.satin(0x494541),bitumen=metal.grit(0x373834)
  slab(g,ore,[0,.064,0],.733,.128,.823,.151)
  slab(g,iron,[0,.146,0],.579,.073,.601,.074)
  g.band(iron,zero,.127,4.417,.119,0,.013,n,vertical)
  g.band(sand,zero,4.301,4.367,.167,0,.014,n,vertical)
  for(const s of signs)for(const t of signs){
    const x=.209*s,z=.203*t
    g.box(ropeway,[x,2.207,z],[.083,4.113,.091],.014)
    g.box(strut,[x,2.217,z+.04*t],[.132,4.106,.024],.006)
    for(let j=0;j<6;j++){
      const h=.212+j*.66
      const p:V=[x,h,z]
      if(s===1)g.beam(j%2?iron:steel,p,[-x,h+.663,z],.042,.047,.003)
      if(t===-1)g.beam(j%2?strut:loam,p,[x,h+.66,-z],.046,.036,.004)
      if(fine)g.box(steel,p,[.125,.103,.132],.014)
    }
    g.band(bitumen,[x,0,z],.102,.291,.103,0,.011,10,vertical)
  }
  slab(g,iron,[0,4.288,0],.628,.119,.682,.061)
  for(let i=0;i<5;i++){
    g.pipe(strut,[-.189+i*.089,.221,-.096],[-.189+i*.089,4.266,-.096],.037,9)
    g.box(i===1?strut:loam,[0,4.372,-.242+.114*i],[.462,.067,.074],.019)
  }
  ribbon(job,strut,.02,19.984,[[.283,.033],[.378,.033],[.393,.113,loam],[.364,.182],[.282,.177]])
  ribbon(job,bitumen,.086,19.946,[[1.486,.042],[1.62,.042],[1.623,.099,steel],[1.51,.147]])
  for(const [r,h] of [[.467,1.101],[.469,.945],[1.506,.945],[1.577,1.101]])
    spiral(job,h<1?steel:ropeway,r,h,0,20,h<1?.029:.038)
  for(const h of [.198,.337,.467,.594,.716,.847,1.015])
    spiral(job,h<.21?iron:rope,1.548,h,.133,19.957,h<.21?.024:.009)
  for(let i=0;i<steps;i++){
    const h=(i+1)*rise
    const q=(r:number,offset:number)=>ray(i+.473,r,h+offset)
    g.beam(loam,q(.178,-.071),q(1.657,-.071),.096,.094,.008)
    if(i)g.beam(iron,q(.269,-.192),q(.857,-.068),.052,.066,.009)
    for(const t of [.118,.834]) {
      g.beam(strut,ray(i+t,.377,h-.048),ray(i+t,1.564,h-.05),.054,.046,.006)
    }
    // Furnace tiles inside two folded channels. The outer lip is
    // slotted. Dust drops through the open slots between bridges.
    const f=angle(i),a=f+.003,b=f+pitch-.003
    const plate=i===3||i===9?pad:tint(sand,.74+noise(i+411)*.211)
    sweep(g,plate,zero,[[.379,h-.049],[1.465,h-.049],[1.474,h-.041],
      [1.474,h-.008],[1.463,h],[.38,h]],a,b,fine?6:3)
    sweep(g,strut,zero,[[1.514,h-.063],[1.617,h-.063],[1.617,h-.026,loam],[1.516,h-.017]],a+.009,b-.011,fine?6:2)
    for(let k=0;k<6;k++){
      const u=i+.072+.169*k
      g.beam(iron,ray(u,1.447,h-.027),ray(u,1.56,h-.031),.033,.032,.002)
    }
    g.beam(i===0||i===19?oxide:steel,ray(i+.089,.505,h-.018),ray(i+.089,1.495,h-.018),.039,.026,.004)
    g.pipe(strut,q(.445,-.04),q(.466,1.032),.031,7)
    g.pipe(ropeway,q(1.571,-.089),q(1.563,1.049),.031,8)
    g.pipe(nickel,q(1.588,.816),q(1.503,.811),.018,7)
    g.pipe(steel,q(1.507,.805),q(1.507,.883),.017,7)
    if(!fine)continue
    for(const r of [.644,1.33]){
      g.band(iron,q(r,0),-.013,.002,.023,0,.001,10,vertical)
      rivet(job,q(r,.001),top,.013,steel)
    }
    for(let k=0;k<7;k++){
      const r=.686+.109*k
      const u=i+.202+.116*(k%2)
      for(let t=0;t<3;t++){
        const j=u+t*.213
        g.beam(k%3?ore:bitumen,ray(j,r,h),ray(j+.08,r+.063,h),.005,.014,.001)
      }
    }
    if(i%5===2)chip(y,ray(i+.823,.756,h),top,.067,.039,43+i)
    g.band(cast,q(1.585,0),.041,.116,.046,.019,.007,9,vertical)
  }
  gritSails(job)
}
// A bank of belted dust screens on the exposed side of the stair.
// Their bolt ropes run outside the stair guard. The repair strips
// follow the displaced cloth instead of floating across its creases.
function gritSails(job:Job) {
  const {g,fine}=job,y=yard(job.w,job.theme,fine)
  const r=1.632,L=1.901
  const cloth=metal.cord(0x5b4b3e),sidecloth=metal.cord(0x6d5945),belting=metal.cord(0x37332e)
  const caps=[1.41,2.53,3.36,3.718,4.364,4.398,4.228,4.337,4.396,4.284]
  const n=fine?12:7
  for(let k=0;k<caps.length;k++) {
    const i=.164+k*L,b=outside(i),end=caps[k],p=ray(i,r,0)
    const s=Math.max(.127,rise*i+.084)
    const tube=(m:Coating,h0:number,h1:number,w:number,d:number,dr=0)=>{
      g.box(m,ray(i,r+dr,(h0+h1)/2),[d,w,h1-h0],.005,b)
    }
    // Staggered flanges at each bent. Inboard stiffeners mechanically
    // tie each post back to the descent. Bolts remain externally accessible.
    tube(ore,0,.138,.249,.214,-.043)
    tube(iron,.107,.203,.224,.166,-.022)
    tube(loam,.179,end,.144,.073)
    tube(iron,.154,end-.01,.042,.084,.021)
    tube(gun,end-.091,end+.013,.18,.115)
    g.beam(frame,ray(i,1.625,s-.056),ray(i,1.541,s+.293),.072,.049,.006)
    if(k>0)g.beam(iron,ray(i,r,.184),ray(i-L,1.614,Math.max(.318,s-.285)),.067,.058,.009)
    const h=Math.min(end-.166,s+.719)
    const plate=ray(i,1.716,h)
    die(y,iron,plate,b,[[-.098,-.129],[.091,-.129],[.092,.078],[.036,.136],[-.098,.136]],.084,.016,fine?4:2,loam)
    if(fine){
      for(const t of signs){
        screw(job,at(plate,b,-.034,t*.081),b,.031)
        g.pipe(nickel,at(p,b,t*.064,.128,.043),at(p,b,t*.064,.211,.043),.016,8)
      }
      rust(y,at(plate,b,.043,-.031),b,.049,.096,191+k)
      if(k%3===1)legend(job,at(plate,b,-.031,-.011,.0025),'R'+String(k+2),.083,.046,b)
      for(let j=0;j<4;j++){
        const h=.26+(end-.48)*j/3
        g.band(j===0?steel:iron,ray(i,1.702,h),-.042,.021,.023,0,.002,7,b)
      }
    }
    if(k===0)continue
    const start=caps[k-1]
    const left=(h:number)=>ray(i-L,r,h),right=(h:number)=>ray(i,r,h)
    g.beam(iron,left(start-.055),right(end-.055),.067,.081,.008)
    const low=.126+s,low0=low-.267
    g.beam(loam,left(low0),right(low),.071,.043,.006)
    if(k>1){
      g.pipe(rope,left(.137),right(low),.014,7)
      g.pipe(steel,left(.173),right(low),.018,7)
    }
    if(k%4===1) {
      g.beam(steel,left(start-.132),right(low),.048,.041,.004)
      g.pipe(rope,left(low0),right(end-.119),.021,8)
      continue
    }
    const h0=low0+(k===7?.263:.088),h1=low+(k===6?.323:.099)
    const crown0=start-.128,crown1=end-.101
    const sheet=(u:number,v:number):V=>{
      const a=left(h0+(crown0-h0)*v),b=right(h1+(crown1-h1)*v)
      const slack=u*(1-u)*4
      const gap=.086+.017*Math.sin(k+v*7.5)
      const flutter=slack*(gap+(.015*Math.sin(u*12.9-v*5.63+k)*Math.sin(v*Math.PI)))
      const n=radial(angle(i-L*.5))
      return [a[0]+(b[0]-a[0])*u+n[0]*flutter,
        a[1]+(b[1]-a[1])*u-slack*(.053+.028*v),a[2]+(b[2]-a[2])*u+n[2]*flutter]
    }
    skin(y,k%2?cloth:sidecloth,belting,sheet,14,12,.011)
    const seam=(m:Coating,sample:(t:number)=>V,N:number,d:number)=>{
      let a=sample(0)
      for(let j=1;j<=N;j++){
        const q=sample(j/N)
        g.pipe(m,a,q,d,6)
        a=q
      }
    }
    for(const v of [.008,.987])seam(rope,t=>sheet(t,v),fine?14:5,.014)
    if(fine) {
      for(const u of [.074,.915]){
        seam(belting,t=>sheet(u,t),12,.014)
        for(const q of [.045,.931]){
          const p=sheet(u,q)
          g.band(gun,p,-.023,.024,.032,0,.004,n,outside(i-L+u*L))
          g.band(steel,p,.016,.031,.02,.013,.003,n,outside(i-L+u*L))
        }
      }
      if(k===6)for(let j=0;j<4;j++){
        seam(rope,t=>sheet(.341+t*.289,.243+.015*j+.13*t),5,.008)
      }
    }
  }
  // The entry side has an unbroken head-height return, stopping above
  // the open entry rather than bringing another support across it.
  const s=.164+9*L
  g.pipe(iron,point(19.54,1.605,.047),point(19.54,1.581,1.162),.048,10)
  g.pipe(steel,ray(s,r,4.218),ray(19.52,1.585,4.241),.031,8)
}
