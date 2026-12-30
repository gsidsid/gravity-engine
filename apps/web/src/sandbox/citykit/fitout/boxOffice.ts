import { metal } from '../../port/metalwork'
import { type Coating, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import type { Standard } from '../letterpress/measure'
import { type Stand, charcoal, edge, iron, sizes, tin } from './merchStand'
import { desk } from './boxDesk'
import { coda } from './boxDeskCoda'
import { elsi } from './boxDeskElsi'
import { opera } from './boxDeskOpera'

const blue=metal.enamel(0x394850),claret=metal.enamel(0x5e2c32),rust=metal.enamel(0x69382c)
const black=metal.carbon(0x15191c)
const brass=metal.satin(0xb08a59),lead=metal.satin(0x44494d),slate=metal.grit(0x434a50)
const amber=metal.optic(0xcb8241),ice=metal.optic(0x72b6c6),mint=metal.optic(0x87b6a0)
const hot=metal.optic(0xda513e),warm=metal.optic(0xd5ac76),linen=metal.optic(0xcfbf9f)
const digits=[63,6,91,79,102,109,125,7,127,111]

// The clock uses seven narrow lenses per digit. Only the front aperture
// emits. Both long returns meet the black mask behind each light pipe.
function display(q:Stand,x:number,y:number,z:number){
  const {t,at}=q
  const p=(u:number,v:number,d=0)=>at(x+u,y+v,z+d)
  function lens(m:Coating,u:number,v:number,w:number,h:number){
    const a=u-w*.5,b=u+w*.5,c=v-h*.5,d=v+h*.5
    t.face([p(a,c),p(b,c),p(b,d),p(a,d)],m,Z)
    for(const k of sizes){
      if(w>h){
        const j=k<0?c:d
        t.face([p(a,j),p(b,j),p(b,j,-.012),p(a,j,-.012)],black,[0,k,0])
      }else{
        const i=k<0?a:b
        t.face([p(i,c),p(i,d),p(i,d,-.012),p(i,c,-.012)],black,[k,0,0])
      }
    }
  }
  function digit(m:Coating,n:number,u:number,v:number,h:number){
    const on=digits[n],w=h*.264,r=h*.083
    if(on&1)lens(m,u,v+h*.5,2*w-r*1.45,r)
    if(on&8)lens(m,u,v-h*.5,2*w-r*1.45,r)
    if(on&64)lens(m,u,v,2*w-r*1.45,r)
    for(const k of sizes){
      const a=u+k*w
      if(on&(k<0?32:2))lens(m,a,v+h*.25,r,h*.5-r*1.39)
      if(on&(k<0?16:4))lens(m,a,v-h*.25,r,h*.5-r*1.39)
    }
  }
  const word=(font:Standard,text:string,m:Coating,u:number,v:number,w:number,h:number)=>
    castText(t,font,text,w,h,m,Z,(a,b,d)=>p(a+u,b+v,d),.012,black,true)
  return {word,lens,digit}
}

// The smaller admission counters keep their original monitor case and
// tills. The swimming hall shows water temperature, the sound stage
// carries a take counter with a separate red recording tally.
export function serviceReadout(q:Stand,y:number){
  const {box}=q
  box(black,0,y,-1.139,2.548,.604,.035)
  const {word,lens,digit}=display(q,0,y,-1.114)
  if(q.id===5){
    const n=q.ice?31:q.dry?26:28
    digit(ice,Math.floor(n/10),-.039,0,.324)
    digit(ice,n%10,.227,0,.324)
    word('ice','C',ice,.726,.012,.307,.365)
    for(const k of sizes){
      lens(ice,.481+k*.036,.139,.015,.045)
      lens(ice,.481,.139+k*.036,.054,.015)
    }
    for(let i=0;i<3;i++){
      const h=.177-i*.042
      lens(mint,-.892+i*.185,.023,.038,h)
    }
    lens(mint,-.707,-.143,.582,.036)
  }else{
    word('flight','TAKE',linen,-.124,0,1.15,.324)
    digit(warm,0,.726,0,.282)
    digit(warm,q.ice?4:q.dry?7:3,.947,0,.282)
    lens(hot,-.981,0,.126,.126)
  }
}

// One current show at a time. Each feature has a matching print in
// the programme window across the passage. The time is a performance
// time, fixed to that print, independent of the departure clocks.
function feature(q:Stand,h:number,casework:Coating){
  const {box,ice:cold,dry}=q
  const x=.184,y=1.461
  const title=cold?'FLUX':dry?'NADIR':'TIDE'
  const times=cold?[2,3,1,0]:dry?[0,0,1,5]:[2,3,4,0]
  for(const k of sizes){
    const u=x+k*1.812
    box(iron,u,(y+h)*.5,-1.398,.102,y-h+.058,.141)
    box(tin,u,h+.038,-1.398,.247,.093,.189)
  }
  box(casework,x,y,-1.318,4.147,.972,.421)
  box(black,x,y,-1.108,3.935,.801,.051)
  box(tin,x,y+.465,-1.162,4.239,.067,.224)
  box(lead,x,y-.451,-1.097,4.201,.097,.277)
  box(brass,x+.403,y,-1.081,.027,.57,.033)
  const {word,lens,digit}=display(q,x,y,-1.075)
  word(cold?'alpine':dry?'badlands':'flight',title,cold?ice:dry?warm:mint,-.774,.045,1.789,.434)
  const colour=cold?linen:amber
  for(let i=0;i<4;i++)digit(colour,times[i],.694+i*.269+(i>1?.147:0),.048,.315)
  for(const k of sizes)lens(colour,1.173,.048+k*.071,.036,.036)
  // The lower channel carries a sliding brass cue and the spring
  // clips holding the interchangeable title strip.
  box(lead,x-.777,y-.249,-1.08,1.94,.032,.025)
  for(const k of sizes)box(edge,x-.769+k*.941,y-.252,-1.067,.061,.099,.047)
  box(brass,x+(cold?.869:dry?1.493:1.156),y-.252,-1.072,.236,.05,.042)
}

// The second window is shuttered after the evening rush. Slats are
// actually folded into a shadowed return, captured by two vertical guides.
function closed(q:Stand,x:number,h:number,paint:Coating){
  const {box,t,at}=q
  const top=1.979,bottom=h+.12,half=1.131
  box(charcoal,x,(top+h)*.5,-1.168,2.323,top-h+.058,.454)
  for(const k of sizes){
    box(paint,x+k*half,1.158,-.934,.116,1.789,.398)
    box(tin,x+k*(half-.043),1.124,-.735,.041,1.678,.05)
  }
  const point=(k:number,y:number,z:number)=>at(x+k*half,y,z)
  const strip=(m:Coating,a:number,b:number,c:number,d:number)=>
    t.face([point(-1,a,b),point(1,a,b),point(1,c,d),point(-1,c,d)],m,Z)
  for(let i=0;i<11;i++){
    const a=bottom+i*(top-bottom)/11,c=bottom+(i+1)*(top-bottom)/11
    strip(i===1?lead:slate,a,-.847,c-.024,-.816)
    strip(iron,c-.024,-.816,c,-.847)
  }
  box(tin,x,top,-.978,2.428,.219,.552)
  box(paint,x,bottom-.043,-.844,2.213,.129,.23)
  box(black,x,bottom+.058,-.803,.46,.134,.139)
  box(edge,x,bottom+.088,-.737,.39,.057,.047)
  box(brass,x-.734,bottom-.045,-.73,.168,.09,.072)
}

export function boxOffice(q:Stand){
  // Visitor datum is 1.11 m above grade; the title and the four digits
  // stay on their original centre lines. Only the two pylons run lower.
  const h=.137,paint=q.dry?rust:q.ice?blue:claret
  desk(q,h)
  feature(q,h,paint)
  if(q.ice)elsi(q,h)
  else if(q.dry)opera(q,h)
  else {
    closed(q,-3.266,h,paint)
    coda(q,h)
  }
}
