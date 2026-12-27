/** A two-part fall. Both rope centres meet the rolling radius of their
 * sheaves. A swaged dead end takes the returning line under the crown. */
import { type V, Z, add, sub, mul, cross, unit, along } from '../../../vessel/geometry.ts'
import { type Stock, front, signs, oil, steel, upright } from '../stock.ts'
import {
  bearing, braid, bronzePatina, carbide, chevrons, clip, ferrule, iron,
  number, pinhead, scuff, side, slip, spot, stamp, tone, zinc,
} from '../precision.ts'
import { drum, crown } from './drive.ts'

function wire(a:Stock,p:V,q:V,r:number) {
  const {g}=a
  if(!a.fine)return g.pipe(iron,p,q,r,6)
  g.pipe(iron,p,q,.916*r,9)
  const axis=along(p,q), length=Math.hypot(...sub(q,p)), steps=Math.ceil(length*24)
  for (let j=0;j<4;j++) {
    const points:V[]=[]
    for(let k=0;k<=steps;k++) {
      const t=k/steps,phi=Math.PI*(j*.5+length*t*5)
      points.push(spot(p,axis,.76*r*Math.cos(phi),.76*r*Math.sin(phi),length*t))
    }
    braid(a,points,r*.31,j===0?scuff:carbide,5)
  }
}

/** Drop-forged asymmetric hook with an oval section that fattens into the
 * load seat and draws to a chamfered nose. The latch pivots at the throat. */
function hook(a:Stock) {
  const {g,m,fine}=a, n=fine?12:6,steps=fine?36:12,z=2.653,seat=fine?23:8
  const station=(i:number)=>{
    // Both tessellations include the bearing point of the load eye.
    const sweep=i<=seat?i/seat:1+.578*(i-seat)/(steps-seat)
    const t=sweep/1.578
    const theta=Math.PI*(.5+sweep)
    const u:V=[Math.cos(theta),Math.sin(theta),0],v:V=[0,0,-1]
    const section=i===seat?.029:.029+.018*Math.exp(-Math.pow(9*t,2))-.017*Math.pow(t,7)
    const depth=.037+.006*Math.sin(t*3.14)-.015*Math.pow(t,6)
    const center=add([0,.927,z],mul(u,.148))
    const ring=Array.from({length:n},(_,j)=>{
      const q=j*Math.PI*2/n
      return {
        p:add(center,add(mul(u,section*Math.cos(q)),mul(v,depth*Math.sin(q)))),
        normal:unit(add(mul(u,depth*Math.cos(q)),mul(v,section*Math.sin(q)))),
      }
    })
    return {ring,tangent:cross(Z,u)}
  }
  // Polishing changes roughness and tint along the seat. The material index
  // must stay constant on every triangle of this continuous forged hook.
  const polished=tone(m.trim,slip,1)
  let last=0
  for(let i=0;i<=steps;i++) {
    const {ring}=station(i)
    const base=g.pos.length/3
    for(let j=0;j<n;j++) {
      const q=ring[j], k=(j+1)%n
      const land=i>16 && i<28 && j>4&&j<8
      g.vertex(q.p,q.normal,land?polished:tone(m.trim,carbide,.278+.17*Math.sin(i*.18)))
      if(i)g.idx.push(last+j,base+j,base+k,last+j,base+k,last+k)
    }
    last=base
  }
  for(const i of [0,steps]){
    const {ring,tangent}=station(i)
    g.face(ring.map(p=>p.p),steel,mul(tangent,i===0?-1:1))
  }
  const latch:V=[.011,1.081,z]
  if(!fine){
    g.beam(m.accent,latch,[.147,.959,z],.02,.026)
    g.pipe(steel,latch,[0,1.234,z],.049,8)
    return
  }
  g.band(iron,latch,-.054,.053,.028,0,.004,12,front)
  g.beam(m.accent,latch,[.147,.959,z],.021,.025,.005)
  g.pipe(slip,[.011,1.081,z-.061],[.011,1.081,z+.061],.012,8)
  for (const b of signs)g.band(bronzePatina,latch,b*.039-.007,b*.039+.007,.032,.026,0,12,front)
  g.turn(carbide,[0,0,z],[[1.059,0],[1.071,.041],[1.108,.037],[1.117,.059],
    [1.162,.061],[1.167,.045],[1.248,.048],[1.251,0]],16,upright)
  g.band(iron,[0,1.182,z],-.021,.021,.074,.039,0,8,upright)
}

export function tackle(a:Stock) {
  const {g,m,fine}=a
  const angle=Math.atan2(crown[1]-drum[1],crown[2]-drum[2])-Math.asin(.079/Math.hypot(...sub(crown,drum)))
  const radial:V=[0,Math.cos(angle),-Math.sin(angle)]
  const start=add(drum,mul(radial,.284)),end=add(crown,mul(radial,.205))
  wire(a,start,end,.015)
  if(!fine)g.band(m.inlay,crown,-.102,.102,.221,.061,0,12)
  else g.turn(m.inlay,crown,[[-.102,.068],[-.102,.216],[-.066,.227],[-.029,.218],
    [-.016,.188],[.016,.188],[.029,.218],[.066,.227],[.102,.216],[.102,.068]],28)
  for(const s of signs){
    const b=side(s),q=add(crown,[s*.1,0,0])
    if(fine)for(let j=0;j<7;j++) {
      const t=j*Math.PI*2/7
      const p=spot(q,b,.15*Math.sin(t),.15*Math.cos(t))
      g.turn(iron,p,[[-.016,.036],[.013,.034],[.011,.027],[.007,0]],10,b)
    }
    // The becket is carried by the fixed side plates, below the sheave.
    // The pin clears its rim, leaving the live fall free to run.
    const bracket:V=[s*.165,3.524,2.557]
    if(fine){
      stamp(a,iron,bracket,b,clip(.129,.363,.036),.057,.009)
      pinhead(a,[s*.166,3.395,2.572],b,.042)
    }else g.box(iron,[s*.136,3.524,2.557],[.059,.345,.11])

  }
  if(fine)braid(a,Array.from({length:14},(_,i):V=>{
    const t=-angle+(Math.PI*.5+angle)*i/13
    return add(crown,[0,.205*Math.cos(t),.205*Math.sin(t)])
  }),.015,carbide,8)
  const dead:V=[0,3.395,2.572]
  g.pipe(steel,add(dead,[-.164,0,0]),add(dead,[.164,0,0]),.024,fine?10:6)
  g.pipe(zinc,dead,[0,3.287,2.572],.034,fine?10:6,.022)
  if(fine)ferrule(a,[0,3.317,2.572],[0,1,0],.019)
  const pulley:V=[0,1.364,2.653]
  wire(a,[0,3.679,2.734],[0,1.364,2.734],.015)
  wire(a,[0,3.31,2.572],[0,1.364,2.572],.015)
  if(!fine){
    g.box(m.accent,pulley,[.166,.248,.239])
    g.pipe(steel,add(pulley,[-.099,0,0]),add(pulley,[.099,0,0]),.077,8)
    g.box(m.frame,[0,1.224,2.653],[.154,.061,.219])
    return hook(a)
  }
  braid(a,Array.from({length:13},(_,i):V=>add(pulley,[0,-.081*Math.sin(i*Math.PI/12),.081*Math.cos(i*Math.PI/12)])),.015,carbide)
  g.turn(steel,pulley,[[-.041,0],[-.041,.106],[-.019,.104],[-.014,.067],[.014,.067],[.019,.104],[.041,.106],[.041,0]],20)
  for(const s of signs){
    const b=side(s),p=add(pulley,[s*.083,0,0])
    stamp(a,m.accent,p,b,clip(.244,.247,[.057,.046,.072,.065]),.046,.009)
    bearing(a,p,b,.073,iron)
    for(const t of signs)pinhead(a,spot(p,b,.089*t,-.069),b,.012)
  }
  g.box(m.frame,[0,1.224,2.653],[.154,.061,.219],.009)
  chevrons(a,[0,1.227,2.764],front,.133,.043,4)
  number(a,'A1',[.083,1.273,2.651],side(1),.035,oil)
  hook(a)
}
