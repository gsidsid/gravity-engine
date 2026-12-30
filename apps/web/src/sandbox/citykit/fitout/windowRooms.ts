import { eaveLeg } from './eaveLeg'
import type { Drawing } from '../../urban/estates/front'
import type { Coating } from '../../vessel/geometry'
import { indoors } from '../merchants/shelter'
import { windows, type Recess } from './windowPlan'
import { type Room, alloy, bottle, bronze, cloth, cork, edge, graphite, hands, ink, leather,
  lining, ochre, pale, rust, slate, slat, steel, studio, teak, tile, walnut } from './windowKit'
import { archive, clock, clubChair, readingLamp, reception, terrain } from './windowClub'
import { article, bellStand } from './windowFlight'
import { towards } from './rigBench'

// Continuous low wall bench, with upholstered pads, return arm, and
// lower storage. A free lounge chair and task light can face it.
function settle(r:Room,x:number,w:number,z:number,m:Coating){
  const {box,near}=r
  box(walnut,x,.361,z,w-.207,.57,.688)
  box(cork,x,.519,z,w,.151,.761)
  box(m,x,.913,z+.312,w-.064,.823,.224,.051)
  box(edge,x,.598,z-.063,w-.077,.069,.684)
  const n=near?Math.ceil(w/.931):1,pitch=(w-.159)/n
  for(let i=0;i<n;i++)box(m,x+(i-(n-1)*.5)*pitch,.673,z-.064,pitch-.015,.145,.619,.027)
  for(const s of hands)box(teak,x+s*(w*.5-.043),.679,z,.104,.549,.713)
}

// A material library in the administrative wings. The joinery is
// deep enough for sample binders. Pull a couple out and lay them
// open on the central oak conference table.
function samples(r:Room,x:number,w:number){
  const {box,d,near,piece}=r
  const z=d-.269
  box(walnut,x,1.893,z,w,1.854,.436)
  const q=x+w*.146
  box(piece%2?bottle:ink,q,1.947,z-.202,w*.627,1.517,.087)
  box(teak,x,1.006,z-.027,w+.091,.137,.541)
  box(cork,x-w*.187,1.906,z-.163,.079,1.796,.227)
  box(pale,x-w*.335,1.962,z-.187,w*.217,1.347,.144)
  box(slat,q,2.172,z-.222,w*.676,.056,.163)
  if(!near)return
  box(bronze,x-w*.192,1.943,z-.275,.027,.296,.042)
  for(const [i,m] of [bottle,pale,teak,bronze].entries()){
    const a=x+w*(.352-.101*i)
    const h=[.523,.43,.376,.493][i]
    box(m,a,2.184+h*.5,z-.263,w*.085,h,.161)
    box(edge,a,2.306,z-.349,w*.055,.039,.021)
  }
  box(slate,q-.063,1.243,z-.268,w*.262,.348,.163)
  box(steel,q-.063,1.273,z-.357,w*.137,.071,.022)
}

function office(r:Room){
  const {p,h,near,piece,box,light,top}=r
  const sign=p.side*(piece%2===1?-1:1)
  const count=p.count
  const span=2*h-(count===2?1.415:3.127)
  const q=sign*(count===2?.176:.747),z=1.497
  box(slat,q,.602,z,span-.991,.139,.233)
  for(const s of hands){
    const x=q+s*(span*.5-.453)
    box(walnut,x,.532,z,.163,.878,.753)
    box(bronze,x,.211,z,.252,.16,.844)
  }
  box(teak,q,.946,z,span,.11,.984)
  box(bronze,q,.923,z-.489,span-.062,.035,.019)
  const centres=Array.from({length:count},(_,i)=>(i-(count-1)*.5)*p.pitch)
  for(const [i,x] of centres.entries()){
    // The step in the back, formed sheet arms and a continuous
    // leather facing are visible above the edge of the desk.
    const u=x+(i===0?.091:-.064)
    const m=(i+piece)%3?graphite:leather
    box(edge,u,.436,2.216,.548,.694,.494)
    box(m,u,.941,2.441,.581,.934,.142)
    if(near){
      box(m,u,1.121,2.352,.526,.631,.119)
      box(steel,u,.827,2.364,.619,.071,.073)
    }
  }
  // Individual samples lie on a blotter, kept off the writing strip.
  box(bottle,q,1.019,z+.084,1.796,.049,.573)
  box(pale,q+.249,1.059,z+.061,.611,.052,.414)
  box(ink,q-.382,1.097,z+.077,.439,.11,.366)
  if(near){
    box(teak,q+.147,1.097,z+.091,.188,.043,.218)
    box(leather,q+.356,1.097,z+.084,.176,.038,.201)
    box(steel,q-.397,1.122,z-.106,.268,.036,.029)
    box(steel,q-.967,1.037,z-.099,.174,.109,.143)
  }
  const end=(count-1)*p.pitch*.5
  const a=-sign*end
  samples(r,a,Math.min(2.014,p.pitch*.671))
  if(piece%2===0)clock(r,-a,2.251,.391)
  else terrain(r,-a,2.251,p.pitch*.713,1.183)
  const reach=Math.min(3.464,span*.733)
  for(const s of hands)box(edge,q+s*reach*.306,top-.512,z-.103,.027,1.105,.034)
  light(q,top-1.114,z-.103,reach,.927,1.288)
  if(count<3)return
  readingLamp(r,a-sign*.744,.937)
  if(near)clubChair(r,a,.807,cloth)
  if(count===4)samples(r,-sign*p.pitch*.5,1.466)
}

function lounge(r:Room){
  const {h,p,piece,d,b,box,near}=r
  const count=p.count
  const x=count===1?0:(count-1)*p.pitch*.5
  const width=count===1?2*h-.315:Math.min(p.pitch*1.261,2*h-p.pitch*.886)
  const side=piece%2===1?-1:1
  const q=side*(h-width*.5-.186)
  settle(r,q,width,d-.693,b.hot?cloth:leather)
  terrain(r,q,2.342,width*.889,1.373)
  if(count===1){
    readingLamp(r,-side*(h-.42),1.266)
    return
  }
  const t=-side*x
  if(piece%3!==1)clock(r,t,2.477,.428)
  else samples(r,t,p.pitch*.66)
  if(piece%3===0)archive(r,t,p.pitch*.697,1.382)
  else{
    clubChair(r,t,1.544,b.cold?cloth:graphite)
    readingLamp(r,t-side*.875,1.473)
    if(near)clubChair(r,t+side*.95,1.387,b.hot?graphite:leather)
  }
  if(count>2){
    const v=count===4?p.pitch*.5:0
    const u=-side*v
    if(piece%3===0)readingLamp(r,u+.257,1.267)
    else archive(r,u,p.pitch*.653,1.003)
    if(count===4){
      const a=side*v
      samples(r,a,1.359)
      if(near)clubChair(r,a+.113,1.237,leather)
    }
  }
  // A low freestanding magazine table. Its top is visible through
  // the front glass, its pedestal partly concealed by the stone apron.
  box(walnut,q,.516,1.433,.656,.851,.332)
  box(tile,q,.936,1.447,1.266,.092,.616)
  box(rust,q+.162,1.012,1.368,.311,.076,.351)
  if(near)box(pale,q+.128,1.049,1.383,.353,.027,.329)
}

// Press shop inspection fixture. The headstock sits on a dovetailed
// cast bed and the independent gate carries the suspended measuring arm.
function gauge(r:Room,x:number){
  const {t,box,bar,pipe,at,near}=r
  box(slate,x,.438,1.36,1.784,.722,1.156)
  box(bottle,x,.928,1.343,2.052,.429,1.278)
  box(edge,x,1.155,1.348,2.18,.128,1.302)
  box(steel,x-.117,1.245,1.259,1.625,.086,.812)
  box(slat,x-.309,1.417,1.305,.588,.304,.673)
  box(alloy,x-.307,1.768,1.453,.828,.429,.325)
  pipe(ink,[x-.346,1.914,1.481],[x-.346,1.914,.928],.413,14)
  pipe(steel,[x-.346,1.914,.983],[x-.346,1.914,.881],.363,14)
  pipe(edge,[x-.346,1.914,.913],[x-.346,1.914,.864],.114,8)
  if(near){
    const hub=at(x-.346,1.914,.891)
    t.turn(bronze,hub,[[0,.291],[.021,.292],[.06,.257],[.064,.194],[0,.187]],18,towards)
    for(let k=0;k<6;k++){
      const u=x-.346+.156*Math.cos(k*Math.PI/3),v=1.914+.156*Math.sin(k*Math.PI/3)
      pipe(slat,[u,v,.918],[u,v,.841],.026,6)
    }
  }
  box(ochre,x+.715,1.869,1.521,.337,1.52,.451)
  bar(slat,[x+.71,1.254,1.077],[x+.71,1.945,1.368],.153,.215)
  box(alloy,x+.343,2.55,1.451,1.271,.214,.416)
  box(ochre,x-.19,2.529,1.132,.302,.268,.572)
  pipe(steel,[x-.19,2.561,1.08],[x-.19,2.234,1.08],.032,7)
  if(!near)return
  box(slat,x+.713,2.354,1.252,.219,.187,.176)
  box(rust,x+.717,2.346,1.147,.14,.067,.049)
  for(const s of hands)box(slat,x+s*.686,.906,.694,.379,.192,.057)
}

function lab(r:Room){
  const {box,p,near,h,d,piece}=r
  const sign=(p.side===1?1:-1)*(piece%2===0?1:-1)
  const x=(p.count-1)*p.pitch*.5*sign
  gauge(r,x)
  if(p.count===1)return
  const width=2*h-p.pitch-.203
  const q=-sign*p.pitch*.5
  const head=width-.358
  for(const s of hands)box(slat,q+s*(width*.5-.387),.6,1.631,.366,1.071,.622)
  box(steel,q,1.094,1.665,width,.191,.824)
  box(ink,q,1.944,1.981,head,1.693,.107)
  const a=-x
  box(slat,a,1.782,1.882,1.267,.837,.151)
  box(tile,a,1.786,1.796,1.159,.731,.049)
  box(slat,a+.044,1.213,1.563,1.239,.133,.377)
  if(near){
    for(const [i,w] of [.713,.501,.678,.185].entries())
      box(i===0?rust:ink,a-.38+w*.5,2.012-i*.146,1.759,w,.067,.027)
    box(edge,a+.449,1.892,1.756,.102,.36,.037)
    clubChair(r,a-.387,.539,graphite)
  }
  if(p.count>2){
    const u=-sign*p.pitch*(p.count===4?.5:0)
    const w=Math.min(1.962,p.pitch*.631)
    box(slate,u,1.279,1.619,w,.231,.546)
    box(ochre,u+.026,1.546,1.644,w-.211,.446,.391)
    box(slat,u+.123,1.708,1.411,w-.634,.109,.11)
    box(alloy,u,2.746,d-.161,w+.026,.376,.391)
    if(near)box(edge,u,2.701,d-.387,w-.081,.182,.18)
  }
  if(p.count===4)clock(r,sign*p.pitch*.5,2.807,.395)
}

function fill(r:Room){
  const {b,p,piece,h}=r
  const rocket=b.lease.name==='Rocket School'&&p.side!==b.lease.direction
  const wall=b.works?piece%2?bottle:slat:b.cold?walnut:piece%2?ink:bottle
  lining(r,wall,b.cold||p.lobby?bronze:alloy)
  if(p.lobby)reception(r)
  else if(rocket){
    if(p.ordinal===0)article(r)
    else bellStand(r)
  }else if(b.works){
    if(h>3.61&&piece===2&&/^(Fairing|Helium|Rocket School)$/.test(b.lease.name))article(r)
    else if(p.count<3&&piece%2===1)bellStand(r)
    else lab(r)
  }else if(p.count>=2&&((!b.publicHall&&piece%3!==0)||(b.publicHall&&piece===4)))office(r)
  else lounge(r)
}

// Remove the stock virtual room only where a surveyed opening takes
// its place. Keep a solid pier behind the original turbine cabinet.
export function streetWindows(b:Drawing,index:number,near:boolean,branch=0){
  const m=near?b.dark:b.frame
  const wall=(a:number,v:number,lo:number,hi:number)=>{
    if(v-a>.00001)b.pane(m,(a+v)*.5,(lo+hi)*.5,0,v-a,hi-lo)
  }
  let prev=-b.u
  const schedule=windows(index,branch)
  for(const p of schedule){
    const left=p.x-p.width*.5,right=p.x+p.width*.5
    wall(prev,left,0,6)
    wall(left,right,0,p.bottom)
    wall(left,right,p.top,6)
    fitWindow(b,p,index,near)
    prev=right
  }
  wall(prev,b.u,0,6)
  // A restaurant which hired the entire frontage has its own closure.
  for(const hand of hands)if(schedule.some(p=>!p.lobby&&p.side===hand))
    eaveLeg(b.g,b.cold?'ice':b.hot?'badlands':'alpine',index,hand,b.u,b.face,near)
}

export function fitWindow(b:Drawing,p:Recess,index:number,near:boolean){
  const piece=(index*5+(p.side===1?2:0)+p.ordinal*5)%6
  indoors(b.g,()=>{
    const r=studio(b,p,near,piece)
    fill(r)
    r.finish()
  })
}
