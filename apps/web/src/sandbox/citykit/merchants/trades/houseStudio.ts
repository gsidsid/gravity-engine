import { metal } from '../../../port/metalwork'
import {
  type Rig, ahead, bronze, ebony, flax, glass, gun, milk, nickel, oak,
  pair, seal, steel,
} from './kit'
import { runaFront } from './listeningCold'
import { adarFront } from './listeningRig'
import { downlight } from './houseWash'

const walnut=metal.grit(0x67432e),felt=metal.cord(0x363038)
const pace=metal.optic(0xda8664)

// Sound shops hang the listening-room glass on isolated clamp blocks.
// The timber cover stops above the floor to clear the floating slab.
function jamb(b:Rig,x:number,end:boolean){
  const {p,box,bolt,fine}=b,d=p.depth
  const w=end?.117:.089
  box(walnut,x,1.629,d+.076,w,2.861,.123)
  box(seal,x,.127,d+.055,w+.014,.196,.167)
  for(const y of [.388,2.507]){
    box(bronze,x,y,d+.109,w+.049,.127,.126)
    if(fine)bolt(x,y,d+.172,.014)
  }
  if(fine)box(ebony,x,.991,d+.134,w*.38,.867,.02)
}

function bay(b:Rig,x:number,width:number,i:number){
  const {p,box,t,at,rod,fine}=b,d=p.depth
  const w=width-.143,s=(i+p.scheme)%2?1:-1
  const rail=oak,grain=ebony
  // Below the window an inset fabric grille sits in a folded cabinet
  // with a single tapered slot and an end block at alternating hands.
  box(grain,x,.244,d+.035,w+.036,.376,.117)
  box(rail,x,.429,d+.062,w+.029,.067,.175)
  box(felt,x-s*.138,.235,d+.11,w-.413,.249,.068)
  box(seal,x-s*.155,.143,d+.14,w-.588,.055,.043)
  box(rail,x+s*(w*.5-.156),.218,d+.106,.25,.319,.098)
  if(fine){
    box(pace,x+s*(w*.5-.151),.342,d+.154,.112,.017,.023)
    box(nickel,x-s*.154,.114,d+.158,w-.612,.012,.018)
  }

  const v=x+s*(w*.5-.394)
  // Folded monitor on an acoustic baffle at one end. The opposite
  // end is open below, washing the window without a row of downlights.
  box(grain,x,2.88,d+.037,w+.062,.543,.129)
  const f=x-s*.304
  // Offset walnut fins and a narrow salmon wash under the felt.
  box(felt,f,2.846,d+.123,w-.673,.397,.103)
  for(let j=0;j<3;j++){
    const q=f+s*(j-1)*.126
    box(j===1?oak:walnut,q,2.879+(j-1)*.111,d+.17,w-1.119-j*.103,.081,.102)
  }
  box(pace,f-s*.184,2.667,d+.174,(w-.994)*.713,.032,.024)
  box(rail,v,2.868,d+.109,.528,.494,.171)
  const a=at(v,2.86,d+.19)
  const n=fine?20:10
  t.band(gun,a,-.012,.043,.209,.168,0,n,ahead)
  t.turn(felt,a,[[-.011,0],[.061,.158],[.047,.181],[.018,.188]],n,ahead)
  rod(flax,[v,2.86,d+.174],[v,2.86,d+.24],.071,15,.046)
  if(fine){
    for(const k of pair)b.bolt(v+.214*k,2.691,d+.1945,.011)
    box(rail,f,2.626,d+.093,w-.751,.06,.177)
  }
}

function crown(b:Rig){
  b.box(walnut,b.mid,3.099,b.p.depth+.081,b.span+.079,.13,.183)
}

function entry(b:Rig,u:number){
  const {box,rod,p,t,at,fine}=b
  const {door:x,entry:e,depth:d,hand:h}=p
  const grain=walnut,trim=bronze
  const light=milk
  const first=t.pos.length
  // Isolated music-room door, deep return on the pull side only.
  box(grain,u,1.618,d+.012,.677,3.202,.167)
  box(felt,u-h*.118,1.605,d+.094,.281,2.995,.071)
  for(const k of pair){
    const a=x+k*(e*.5-.098)
    box(seal,a,1.278,d-.117,.107,2.496,.368)
    box(grain,a,1.247,d+.07,.076,2.395,.124)
  }
  const edge=x-h*(e*.5-.085)
  box(trim,edge,1.221,d+.129,.071,1.774,.048)
  rod(oak,[edge,.823,d+.212],[edge,1.62,d+.212],.027,10)
  for(const y of [.867,1.577])box(trim,edge,y,d+.17,.079,.067,.109)
  box(felt,x,2.836,d+.046,e+.025,.689,.119)
  box(grain,x,2.648,d+.136,e-.113,.259,.177)
  box(seal,x,2.549,d+.146,e-.185,.113,.173)
  box(light,x,2.487,d+.199,e-.493,.028,.052)
  box(oak,x+h*.16,2.791,d+.118,e-.531,.073,.192)
  // Brushed metal audition selector, a vinyl-sized disc on its own
  // recessed bezel. Short enamel switches sit below the strobe port.
  const a=u+h*.044,y=1.424
  box(grain,a,1.436,d+.148,.452,.763,.11)
  rod(seal,[a,y,d+.188],[a,y,d+.212],.195,24)
  t.band(trim,at(a,y,d+.211),-.014,.029,.181,.137,0,fine?24:12,ahead)
  rod(glass,[a,y,d+.206],[a,y,d+.222],.131,18)
  rod(trim,[a,y,d+.213],[a,y,d+.245],.062,16)
  box(light,a,1.681,d+.201,.135,.028,.029)
  if(fine)for(let j=-1;j<=1;j++)box(j===0?trim:steel,a+j*.093,1.147,d+.211,.069,.064,.049)
  box(trim,a,1.83,d+.121,.516,.097,.243)
  box(light,a,1.786,d+.213,.314,.032,.038)
  downlight(b,first,a,1.764,d+.23,.313)
}

const paseFront={jamb,bay,crown,entry}
const frame=(b:Rig)=>b.ice?runaFront:b.dry?adarFront:paseFront

export const studio:typeof paseFront={
  jamb:(b,x,end)=>frame(b).jamb(b,x,end),
  bay:(b,x,w,i)=>frame(b).bay(b,x,w,i),
  crown:b=>frame(b).crown(b),
  entry:(b,u)=>frame(b).entry(b,u),
}
