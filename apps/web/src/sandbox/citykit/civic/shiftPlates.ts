import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, add, tau, unit } from '../../vessel/geometry'
import { yard } from '../mobility/coachwork.ts'
import { at, die, rect, screw } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { chip, fretting } from '../mobility/yardwear.ts'
import { type Job, forward, signs } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, fold, oxide, rubber, zinc } from './joinery.ts'
import { saltRime, stains } from './mineral.ts'

const coating=metal.enamel(0x414c4c)
const steel=metal.satin(0x4a5050)
const enamel=metal.enamel(0x5b6664)
const dark=metal.satin(0x343838)
const plate=metal.satin(0x676b69)
const ink=metal.glass(0x16252b)
const lamp=metal.optic(0xd65d42)
const ivory=metal.ceramic(0xc1bca6)
const glaze=metal.enamel(0x813b30)

// A thin maintenance plate on four countersunk seats. Dimensions are
// from the outer land rather than the anchoring back of the die.
export function legend(job:Job,p:V,text:string,w:number,h:number,axes:Axes=forward,base=coating) {
  const {fine}=job
  const y=yard(job.w,job.theme,fine)
  const f=Math.min(.014,h*.073)
  die(y,base,p,axes,rect(w,h),f*1.101,h*.138,fine?3:1)
  const size=Math.min(h*.526,.817*w/Math.max(1,text.length*.88))
  if(fine||w>.453)stamp(y,p,axes,text,size,ivory)
  if(!fine)return
  for(const s of signs) {
    const q=at(p,axes,s*(w*.5-.079*h),0)
    screw(job,q,axes,h*.068)
  }
  const seed=Math.floor(w*1923+h*1371)
  chip(y,at(p,axes,-.289*w,-.371*h),axes,w*.096,h*.113,seed)
  fretting(y,at(p,axes,.087*w,.387*h),axes,w*.483,h*.089,11,seed+1)
}

export function serial(job:Job,p:V,text:string,h:number,axes:Axes=forward,finish:Coating=chalk) {
  if(job.fine)stamp(yard(job.w,job.theme,true),p,axes,text,h,finish)
}

// The black integral weather hood is formed over the top half of the
// bezel. A lower cap has a much shorter projection, leaving a drip edge.
export function glassEye(job:Job,p:V,r:number,lit:boolean,warning=false) {
  const {g,m,fine}=job
  const n=fine?22:12
  g.band(steel,p,-.37*r,.307*r,r,0,.074*r,n,forward)
  g.band(blackened,p,.25*r,.613*r,.91*r,.752*r,.038*r,n,forward)
  g.band(ink,p,.134*r,.44*r,.768*r,0,.036*r,n,forward)
  const glass=lit?(warning?lamp:m.signal):ink
  g.turn(glass,p,[[.417*r,0],[.417*r,.731*r],[.511*r,.71*r],[.565*r,.543*r],[.581*r,0]],n,forward)
  const steps=fine?14:8
  const rows=Array.from({length:steps+1},(_,j)=>{
    const a=Math.PI*(-.097+1.194*j/steps)
    const x=Math.cos(a),y=Math.sin(a)
    return {
      a:add(p,[x*.922*r,y*.922*r,.194*r]),
      b:add(p,[x*1.059*r,y*1.059*r,(1.192+.368*y)*r]),
      n:unit([x,y,-.138]),
    }
  })
  fold(g,steel,blackened,rows,r*.093)
  if(!fine)return
  for(let j=0;j<8;j++) {
    const a=tau*j/8
    fastener(g,add(p,[r*.843*Math.cos(a),r*.843*Math.sin(a),.613*r]),r*.039)
  }
  for(let k=-3;k<=3;k++) {
    const x=k*.184*r
    const y=r*Math.sqrt(.791**2-(x/r)**2)
    g.pipe(k===0?plate:dark,add(p,[x,-y,r*.601]),add(p,[x,y,r*.606]),r*.022,6)
  }
}

// Crossing request switch and the relay enclosure immediately below it.
// Cable enters behind the front face. The underside loop forms a drip leg.
export function request(job:Job,p:V,locked:boolean) {
  const {g,m,fine}=job
  const y=yard(job.w,job.theme,fine)
  const q=(x:number,h:number,z:number)=>add(p,[x,h,z])
  die(job,steel,p,forward,[[-.139,-.184],[.139,-.184],[.154,.127],[.109,.183],[-.108,.183],[-.154,.129]],.213,.026,fine?3:2)
  die(job,locked?coating:enamel,q(0,0,.013),forward,rect(.239,.302),.024,.031,fine?3:1)
  const t=q(0,-.013,.019)
  g.band(rubber,t,-.033,.021,.077,0,.004,14,forward)
  g.band(zinc,t,.017,.036,.071,.057,.004,16,forward)
  g.band(locked?glaze:m.accent,t,.016,.048,.061,0,.007,14,forward)
  g.box(blackened,q(0,.114,.016),[.184,.032,.012],.005)
  g.box(locked?lamp:m.signal,q(0,.115,.021),[.111,.013,.008],.003)
  cord(g,cable,q(-.053,-.151,-.079),q(-.039,-.38,-.036),
    q(.054,-.33,-.113),q(.067,-.139,-.159),.017,10)
  if(!fine)return
  serial(job,q(0,-.115,.013),locked?'HOLD':'CALL',.031)
  for(const s of signs) {
    screw(job,q(.101*s,-.11,.013),forward,.012)
    screw(job,q(.102*s,.089,.013),forward,.012)
    g.pipe(oxide,q(.054*s,-.172,-.072),q(.054*s,-.212,-.074),.027,7)
  }
  stains(job,q(-.067,-.063,.013),.066,.069,.628,job.ice?saltRime:undefined)
  chip(y,q(.092,.027,.013),forward,.019,.044,3317)
  fretting(y,q(.011,-.002,.067),forward,.051,.036,9,1473)
}
