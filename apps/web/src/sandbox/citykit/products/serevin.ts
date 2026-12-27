import { type V, add } from '../../vessel/geometry'
import { type Exhibition, polar, route, tone } from './exhibition'

// Marlowe. A split corolla illustrated in space. The lower petals fold
// down through the central light. Behind them, tall translucent standards
// expose the second membrane along the turned margin of each leaf.
const pearl=0xffecd9, warm=0xf1cbb8, coral=0xd6857d, wine=0x8a3f50, sage=0x8c9889
const pi=Math.PI
const path=(n:number,at:(t:number)=>V)=>Array.from({length:n+1},(_,i)=>at(i/n))
const bell=(t:number)=>Math.sin(pi*t)
const sq=(x:number)=>x*x

// Bearing, radial extent, end height, half width, torsion, arch height,
// tip curl. The asymmetric bracts leave true open space around the stamens.
type Blade=[number,number,number,number,number,number,number]
const standards:Blade[]=[
  [-1.18,282,895,166,.379,71,.78],
  [ 2.73,197,932,119,-.323,48,1.16],
  [ .69,296,831,157,-.413,89,.71],
  [-2.31,307,738,139,.591,112,1.28],
]
const falls:Blade[]=[
  [-.64,397,338,162,.368,172,.94],
  [1.38,413,448,158,-.521,135,1.15],
  [-1.99,415,476,151,.241,131,.79],
  [2.81,391,331,163,.338,183,.97],
]

function petal(e:Exhibition, blade:Blade, index:number, low:boolean){
  const {theme,film,line}=e
  const frost=theme==='ice',dry=theme==='badlands'
  const [theta,rise,height,span,twist,bow,curl]=blade
  const phase=index*.91+theta
  const colour=low?tone(coral,warm,index*.127):tone(warm,pearl,(index%3)*.32)
  const group=route.outer+(index+(low?4.29:.29))*.113
  const notch=(index%2?.49:1.04)*curl
  const base=432+9*Math.sin(phase)
  function point(u:number,t:number,d=0):V {
    const f=bell(t)
    const rolled=t*t*t*t
    const flare=Math.pow(t+.006,.73)*(.54+.74*Math.sin(2.68*t))
    const ripple=Math.cos(12*u+phase+1.62*t)*.61+.39*Math.sin(u*21-1.6*t)
    const edge=91*u*u+36*notch*Math.exp(-sq(6*u-.74))+6*ripple
    const az=theta+twist*(t-.61)+(dry?.16:frost?-.143:0)
    const reach=23+(rise-23)*t+f*(low?38:59)-rolled*edge*(low?.95:.31)
      +flare*(low?8:19)*ripple-d*(1-u*u)
    const lateral=u*span*flare*(frost?.879:dry?1.08:1)
    const y=base+(height-base)*t+bow*f-rolled*edge*(low?-.67:.97)
      +flare*(u*curl*31+12*ripple-(low?-1:1)*u*u*31)
    return [Math.sin(az)*reach+Math.cos(az)*lateral,y,Math.cos(az)*reach-Math.sin(az)*lateral]
  }
  film(group,16,18,(s,t)=>{
    const u=2*s-1,edge=Math.abs(u)
    const dye=tone(low?wine:coral,colour,.12+.79*t)
    return {p:point(u,t),rgb:tone(dye,pearl,.38*edge),
      weight:(low?.287:.233)*(.64+.37*t+.93*edge*edge)}
  })
  if(!low)film(group,8,12,(s,t)=>({p:point(s*2-1,t,12+21*bell(t)),rgb:tone(sage,pearl,t),weight:.087}))
  line(group,tone(colour,pearl,.32),low?4.614:3.781,path(23,t=>point(0,t)))
  line(group,pearl,3.419,path(27,t=>point(t*2-1,1)))
  for(const hand of [-1,1]){
    line(group,colour,3.267,path(22,t=>point(hand,t)))
    line(group,warm,1.51,path(14,t=>point(hand*.843,.37+.63*t)))
    if(!low)line(group,pearl,1.612,path(15,t=>point(hand*.52,.04+.96*t,24)))
    const count=frost?5:dry?7:6
    for(let j=0;j<count;j++){
      const s=.084+(j+(hand===1?.27:0))*.697/count
      const d=Math.min(.402,.993-s)
      const branch=(v:number)=>point(hand*(.014+.974*v**1.48),s+d*v**.81)
      line(group,j%2?warm:pearl,j%3?1.46:2.244,path(6,branch))
      if(j%2===1){
        const start=s+d*.561**.81
        line(group,coral,1.41,path(5,v=>point(hand*(.014+.974*(.561+.43*v)**1.48),
          start+(s+.793*d-start)*v)))
      }
    }
  }
}

function filaments(e:Exhibition){
  const {film,line}=e
  for(let i=0;i<13;i++){
    const a=i*2.4
    const h=180+91*(.5+.5*Math.sin(4*a))
    const d=48+81*(.5+.5*Math.cos(2.46*a))
    const group=route.inner+(i+.24)/13
    const stem=(t:number):V=>polar(13+d*t**1.16,440+h*t,a+.53*t+.173*bell(t))
    line(group,i%3?pearl:coral,i%3?3.431:4.921,path(14,stem))
    const tip=stem(1)
    const r=8.4+4.71*Math.sin(i+.64)
    film(group,8,5,(s,t)=>({
      p:add(tip,polar(1.11+r*bell(t),t*31-4,s*2*pi)),
      rgb:tone(coral,pearl,t),
      weight:.427,
    }))
    line(group,pearl,6.24,[tip,add(tip,[0,26,0])])
  }
}

export function* serevin(e:Exhibition){
  const {feed,film,line}=e
  feed(warm,wine,21,183)
  // Slim curving stem. The two tinted films remain separately legible
  // wherever one lip turns back over the other.
  for(let j=0;j<3;j++){
    const group=route.filament+j*.31
    const stem=(s:number,t:number):V=>add(polar(7+12*t+17*t*t,172+291*t,2.1*j+1.77*t+s*.78),
      [19*bell(t),0,-24*bell(t)])
    film(group,3,13,(s,t)=>({p:stem(s,t),weight:.19,rgb:tone(sage,pearl,t)}))
    line(group,warm,2.87,path(17,t=>stem(0,t)))
  }
  for(let i=0;i<4;i++){
    petal(e,standards[i],i,false)
    petal(e,falls[i],i,true)
    yield
  }
  filaments(e)
  for(let j=0;j<33;j++){
    const t=(j+.48)/33,a=2.39996*j
    const q=polar(129+174*bell(.14+.65*t),673+t*254,a)
    line(route.filament+t*.967,j%3?warm:pearl,2.237+Math.sin(a*4),
      [q,add(q,[3.6*Math.cos(a),5.42+3.61*Math.cos(a*3.71),3.6*Math.sin(a)])])
  }
}
