// The wet belvedere overhangs the service road on two deep shoe frames.
// Radial ribs continue under the viewing arc. The rain hoods at the
// spring line light the relief table without crossing the telescope.
import { type V,add } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job,forward,radial,signs,slab,vertical } from './fabrication.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,die,gun,nickel,rect,rivet,screw,side,sole,steel,top } from '../mobility/machining.ts'
import { bleed,chip,rust } from '../mobility/yardwear.ts'
import { cord } from './joinery.ts'
import { sweep } from './seating.ts'
import { legend } from './shiftPlates.ts'
import { type Corner,floor,rail } from './balcony.ts'
import { basalt,bronze,fir,green,pin,pitch,stripLight,verdigris,wire } from './viaductWorks.ts'

const center:V=[0,0,1.204],bearing=(i:number)=>Math.PI+.892*i/4
const spot=(i:number,r:number,y:number)=>add(center,radial(bearing(i),r,y))

function pier(job:Job,s:number) {
  const {g,fine}=job,b=side(s),x=2.124*s,p:V=[x,0,-.992]
  const a=yard(job.w,job.theme,fine)
  slab(g,basalt,[x,.137,-.992],1.093,.274,2.074,.194)
  slab(g,pitch,[x,.291,-.992],.939,.146,1.84,.123)
  slab(g,cast,[x,.365,-.992],.836,.094,1.671,.133)
  g.loft(green,[[.394,.659,.317,.139],[.594,.581,.299,.111],
    [1.568,.292,.229,.056,.451],[1.812,.336,.259,.071,.524],
    [2.111,.509,.207,.061,.458],[2.851,.938,.32,.104,.182]],p,vertical)
  // Paired laminated braces project under the approach. Each brace has
  // a separate toe cap so the diagonal can be replaced from the lane.
  for(const d of signs){
    const u=x+d*.187
    g.beam(fir,[u,.421,-.451],[u,2.856,1.471],.19,.156,.022)
    g.beam(verdigris,[u,.428,-.344],[u,2.841,1.607],.083,.161,.016)
    g.beam(steel,[u,1.722,-.438],[u,2.927,1.429],.103,.107,.012)
    g.box(gun,[u,2.821,1.454],[.221,.179,.519],.037)
    g.beam(fir,[u,.453,-1.632],[u,1.731,-.411],.137,.151,.021)
  }
  const q:V=[s*2.497,1.663,-.481]
  die(job,verdigris,q,b,[[-.302,-.169],[-.159,-.285],[.199,-.216],[.345,.113],[.133,.269],[-.284,.205]],.277,.047,2)
  pin(job,q,b,.197)
  g.box(gun,[x,2.893,.089],[.799,.269,3.036],.043)
  g.box(verdigris,[x,2.772,.083],[.917,.094,3.041],.017)
  const pipe=2.552*s
  formedTube(g,bronze,[[x,2.924,-1.156],[pipe,2.924,-1.156],[pipe,2.682,-1.156],
    [pipe,.801,-1.156],[pipe,.509,-1.361],[x,.415,-1.773]],.074,.112,fine?12:8)
  for(const h of [.811,1.251,2.173,2.739]){
    g.band(cast,[pipe,h,-1.156],-.071,.061,.103,.052,.008,10,vertical)
    g.box(gun,[x+.233*s,h,-1.156],[.472,.079,.178],.008)
  }
  // A second, lighter fan on the road side distributes the thrust of
  // the long timber brace into the steel floor, through a common shoe.
  const inboard=side(-s),shoe:V=[1.692*s,1.349,-.524]
  for(let j=0;j<4;j++){
    const v=-1.194+.882*j
    g.beam(j===2?bronze:verdigris,[s*1.807,1.382,-.523],[s*1.773,2.934,v],.112,.078+.004*j,.009)
    g.box(gun,[s*1.797,2.852,v],[.231,.176,.198],.031)
  }
  die(job,cast,shoe,inboard,[[-.301,.201],[-.164,-.191],[.153,-.191],[.317,.201]],.265,.041,2)
  pin(job,shoe,inboard,.158)
  formedTube(g,wire,[[x,.37,-1.773],[s*1.758,.472,-1.773],[s*1.758,.676,-1.508],
    [s*1.758,1.248,-.575]],.041,.118,8)
  if(!fine)return
  for(const d of signs) {
    screw(job,at(shoe,inboard,.199*d,.117),inboard,.034)
    for(const v of signs)screw(job,[x+.297*v,.412,-.992+.739*d],top,.064)
    rivet(job,at(q,b,.218*d,.118),b,.023)
    rust(a,[2.6705*s,.164,-.937+.617*d],b,.269,.072,115+d)
  }
  bleed(a,at(q,b,.237,.087),b,.172,.099,734)
  chip(a,[x,.137,.045],forward,.293,.086,732)
}

function mast(job:Job,s:number) {
  const {g,fine}=job,b=side(s),x=2.617*s,z=-.701,a=yard(job.w,job.theme,fine)
  const height=s<0?5.541:5.184
  const w=s<0?1.61:1.041
  g.box(gun,[x,3.521,z],[.312,.781,.332],.036)
  g.loft(green,[[3.556,.129,.121,.029],[4.223,.098,.078,.023,0,.087*s],
    [height-.394,.099,.081,.021,0,.166*s],[height-.066,.167,.107,.043,0,.099*s]],
    [x,0,z],vertical)
  g.beam(verdigris,[x+.111*s,4.515,z],[x-.676*s,height-.127,z],.113,.092,.015)
  g.beam(steel,[x,3.741,z+.029],[x+.228*s,height-.152,z+.091],.063,.072,.017)
  const seat:V=[x+.253*s,height-.138,z]
  die(job,green,seat,b,rect(.446,.347),.212,.047,2)
  pin(job,seat,b,.131)
  const c:V=[s*(2.852-w*.5),height,z]
  g.box(gun,c,[w,.143,.447],.039)
  g.box(verdigris,add(c,[0,.069,0]),[w+.037,.067,.492],.021)
  stripLight(job,add(c,[0,-.084,.071]),sole,w-.113)
  for(const t of signs) {
    g.box(bronze,add(c,[0,.113,t*.179]),[w-.042,.053,.062],.007)
    g.box(green,add(c,[t*(w*.5-.132),.006,0]),[.087,.281,.551],.018)
  }
  cord(g,wire,[x,3.612,z-.097],[x+.223*s,4.072,z-.327],
    [x+.212*s,height-.229,z-.375],[x-.511*s,height-.042,z-.164],.027)
  if(s>0)legend(job,[x,3.603,z+.178],'21',.262,.206,forward,green)
  if(!fine)return
  for(let j=-2;j<=2;j++){
    g.box(cast,add(c,[w*.144*j,.121,0]),[.034,.032,.302],.006)
    rivet(job,add(c,[w*.144*j,.137,0]),top,.012,nickel)
  }
  chip(a,at(seat,b,-.16,.017),b,.041,.107,824)
}

export function fan(job:Job) {
  const {g,fine}=job
  floor(job,5.776,29,x=>[1.204-Math.sqrt(3.6**2-x*x),2.331-.656*Math.max(0,x-1.18)])
  const edge:Corner[]=[[1.061,2.29],[1.866,1.776],[2.713,1.181],[2.746,.103]]
  const rim=Array.from({length:9},(_,i):Corner=>{
    const [x,,z]=spot(i-4,3.481,0)
    return [x,z]
  })
  rail(job,[...edge,...rim,...edge.slice().reverse().map(([x,z]):Corner=>[-x,z])])
  const n=fine?42:21
  sweep(g,green,center,[[3.244,2.747],[3.493,2.747,bronze],[3.575,2.837],[3.575,3.047],[3.244,3.047]],
    bearing(-4),bearing(4),n)
  sweep(g,bronze,center,[[3.543,2.899],[3.593,2.899],[3.593,2.938],[3.543,2.938]],
    bearing(-4)+.003,bearing(4)-.003,n)
  for(let j=-4;j<=4;j++){
    g.beam(steel,spot(j,.733,2.939),spot(j,3.449,2.939),.194,.122,.017)
    g.beam(gun,spot(j,2.315,2.791),spot(j,3.36,2.818),.117,.186,.012)
    if(fine)for(const u of signs)
      screw(job,spot(j,3.314+.091*u,2.747),sole,.054)
  }
  g.box(steel,[0,2.882,-.997],[4.388,.281,.49],.043)
  g.box(gun,[0,2.866,.821],[4.413,.309,.413],.038)
  stripLight(job,[0,2.732,-.997],sole,1.742)
  for(const s of signs){
    pier(job,s)
    mast(job,s)
    g.beam(green,[s*1.891,2.826,.521],[s*.941,3.083,2.232],.208,.183,.017)
  }
}
