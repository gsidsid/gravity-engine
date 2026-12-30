import { metal } from '../../port/metalwork'
import { type Axes, type Coating, X, Y, Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import type { Standard } from '../letterpress/measure'
import { type Stand, charcoal, edge, honey, iron, rubber, sizes, tin, worktop } from './merchStand'

const blue=metal.enamel(0x30474d),claret=metal.enamel(0x5e2c32),rust=metal.enamel(0x69382c)
const black=metal.carbon(0x15191c),paper=metal.grit(0xd4c5a2)
const brass=metal.satin(0xb08a59),lead=metal.satin(0x44494d),slate=metal.grit(0x434a50)
const green=metal.enamel(0x428476),red=metal.enamel(0x9a352e)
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

// Pass tray, customer-facing payment terminal and rounded intercom
// grille. The recessed cash well stays accessible from the street side.
function wicket(q:Stand,h:number,paint:Coating){
  const {box,at,t}=q
  const x=.222
  box(lead,x,h+.021,-.829,1.272,.065,.796)
  box(rubber,x,h+.053,-.793,1.039,.026,.591)
  for(const k of sizes)box(edge,x+k*.59,h+.081,-.838,.113,.137,.863)
  box(tin,x,h+.026,-.429,1.316,.079,.141)
  const a=-1.116,v=h+.335
  box(iron,a,h+.125,-.763,.169,.277,.191)
  box(tin,a,h+.037,-.766,.461,.099,.394)
  const s=.615,c=Math.sqrt(1-s*s),axes:Axes=[X,[0,c,-s],[0,s,c]]
  const pad=(m:Coating,u:number,b:number,d:number,w:number,r:number,l:number)=>
    t.box(m,at(a+u,v+c*b+s*d,-.731-s*b+c*d),[w,r,l],0,axes)
  pad(paint,0,0,0,.467,.55,.181)
  pad(black,0,.109,.09,.397,.201,.041)
  pad(green,0,.112,.112,.346,.14,.018)
  for(let i=0;i<3;i++)pad(i===2?edge:lead,-.063,-.056-.064*i,.096,.252,.046,.031)
  pad(green,.131,-.144,.093,.084,.117,.042)
  // Raised, perforated bronze cover over a dark acoustic cloth.
  const u=2.581,y=h+.825,z=-.858
  box(paint,u,h+.437,-1.05,.251,.898,.293)
  box(tin,u,h+.06,-1.023,.499,.141,.451)
  t.turn(brass,at(u,y,z),[[-.199,0],[-.199,.216],[-.083,.26],[.037,.24],[.037,0]],12,[Z,X,Y])
  box(charcoal,u,y,z+.038,.316,.312,.022)
  for(let i=-2;i<=2;i++)
    box(lead,u,y+i*.057,z+.055,.26-.016*i*i,.024,.027)
}

// Rear spindle, roll, delivery slot and the first uncollected ticket.
// The paper bends over the metal lip and hangs below the perforator.
function printer(q:Stand,x:number,h:number,paint:Coating){
  const {box,pipe,t,at}=q
  box(iron,x,h+.052,-.977,1.159,.137,.85)
  box(paint,x,h+.346,-1.023,1.013,.515,.761)
  box(lead,x,h+.603,-1.026,1.107,.066,.823)
  const y=h+.819,z=-1.091
  for(const k of sizes)box(iron,x+k*.369,y-.091,z,.107,.464,.166)
  pipe(brass,[x-.476,y,z],[x+.476,y,z],.053,8)
  pipe(paper,[x-.24,y,z],[x+.24,y,z],.171,14)
  box(black,x,h+.435,-.647,.762,.182,.113)
  box(edge,x,h+.496,-.594,.667,.044,.103)
  box(tin,x,h+.159,-.545,.857,.047,.327)
  box(red,x+.409,h+.364,-.637,.077,.072,.062)
  const slip=(a:number,b:number,c:number,d:number)=>{
    const p=(k:number,v:number,z:number)=>at(x+k*.234,v,z)
    t.face([p(-1,a,b),p(1,a,b),p(1,c,d),p(-1,c,d)],paper,[0,1,1])
  }
  slip(y,z+.169,h+.581,-.849)
  slip(h+.416,-.608,h+.384,-.474)
  slip(h+.384,-.474,h+.224,-.443)
}

export function boxOffice(q:Stand){
  const h=.279
  const paint=q.dry?rust:q.ice?blue:claret
  worktop(q,h,4,q.ice?tin:q.dry?honey:lead)
  closed(q,-3.266,h,paint)
  feature(q,h,paint)
  wicket(q,h,paint)
  printer(q,3.711,h,paint)
}
