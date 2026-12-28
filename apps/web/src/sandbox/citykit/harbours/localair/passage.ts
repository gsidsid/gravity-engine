import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, jamb, legend, slab, weld } from '../../fabric/armour'
import { interval } from '../plan'
import { inland, returnWall } from '../reveal'
import { stationNumber } from '../rangespan/joinery'
import { paint } from '../sill'
import type { LocalPad } from './locations'

const white=metal.stripe(0xd6d5c2)
const brass=metal.tactile(0xb08c48)
const threshold=metal.footway(0x84837d)
const boarding=metal.optic(0xeaa352)
const arrivals=metal.optic(0x8fd4c7)
const mat=metal.elastic(0x2f393a)
const seam=metal.grate(0x343e40)
const drain=metal.satin(0x656e70)
const frost=metal.ceramic(0xb4c4c9)

export function passageSurvey({x,y,z}:LocalPad,start:number) {
  return [
    interval(x-13,x+13,start-10,z-53,y-9,y+.18),
    interval(x-12,x+12,start-10,z-55,y+7.4,y+11.2),
    ...sides.map(s=>interval(x+s*9.42-2.52,x+s*9.42+2.52,start-10,z-55,y-.3,y+9.2)),
    interval(x-14,x+14,start-10,start-3,y+5.08,y+18),
    ...sides.map(s=>interval(x+s*8.5-5.5,x+s*8.5+5.5,start-10,start-3,y-1,y+8.64)),
  ]
}

// The hall slab already runs to the outside edge. Seat one heated
// tread in its top, with a 38 mm lap onto the outboard walking plate.
function sill(d:Yard,p:LocalPad,start:number){
  const {x,y}=p,centre=start-5
  d.g.heatedFloor(()=>{
    d.box(threshold,x,y-.009,centre+.019,13.46,.082,10.038)
    paint(d,d.dry?seam:mat,x,y+.048,centre,5.928,9.949)
    paint(d,drain,x,y+.058,centre,.286,9.92)
    paint(d,d.dry?d.feature:d.fire,x,y+.067,start-2.16,11.45,1.29)
    for(const s of sides){
      const a=x+s*2.682
      paint(d,white,a,y+.079,centre,.125,9.88)
      for(const t of sides){
        const b=centre-1.02+t*1.548
        if(s>0)paint(d,drain,x,y+.091,b,.143,1.124)
        paint(d,brass,x+s*1.442,y+.089,b,2.544,.326)
        if(d.mid)for(let j=0;j<9;j++)
          paint(d,ink,x+s*(.289+j*.286),y+.106,b,.085,.254)
      }
    }
  })
}

// Pressure doors parked in their side pockets. The lower returns of
// both frames are buried under the tread. The unobstructed opening is
// 6.12 m across with a second departure board facing the ticket hall.
function door(d:Yard,p:LocalPad,start:number,i:number) {
  const {x,y}=p,z=start-7.3
  const {box,mid,fine}=d
  const status=p.occupied ? boarding : arrivals
  const hall=inland(d,2*x,2*z)
  sill(d,p,start)
  slab(d,[x,y+11.88,26.1,9.45,[.61,.61,1.97,1.97]],z-2.616,z+1.42,rib,.58,d.lip)
  jamb(d,[x,y+3.255,14.56,9,.937],start-10,4.336,.615,d.lip)
  jamb(d,[x,y+3.086,13.24,9.37,.87],z+1.53,1.27,.53,d.alum)
  box(cast,x,y+7.171,z+1.678,13.63,1.137,1.339,.145)
  for(const s of sides){
    const q=x+s*5.07
    slab(d,[x+s*9.816,y+3.95,6.37,8.51,.372],z-2.651,z+1.31,rib,.31,d.lip)
    slab(d,[q,y+3.578,3.84,7.234,.19],z+.49,z+2.12,d.service,.147)
    slab(d,[q,y+4.447,2.754,3.82,.37],z+2.034,z+2.31,d.glass,.11)
    box(status,q,y+2.03,z+2.14,2.47,.229,.18)
    box(mat,x+s*3.159,y+3.54,z+1.287,.194,6.82,1.812)
    slab(hall,[q,y+4.447,2.754,3.82,.37],z-.61,z-.314,d.glass,.087)
    hall.box(status,q,y+2.03,z-.452,2.47,.229,.189)
    if(!mid)continue
    for(const h of sides) {
      box(d.lip,q+.733*h,y+4.41,z+2.34,.145,3.91,.154)
      hall.box(weld,q+.733*h,y+4.41,z-.301,.148,3.91,.149)
      if(fine)box(zinc,q+h*.818,y+1.123,z+2.16,1.17,.31,.28)
    }
    // Opposed dogs and the exposed stainless blade of the slide lock.
    box(zinc,x+s*3.126,y+3.489,z+1.272,.119,6.6,.413)
    for(const h of [.687,3.406,6.341])
      box(weld,x+s*3.2,y+h,z+1.293,.257,.286,.764,.048)
    box(weld,x+s*7.68,y+4.292,z+1.63,1.33,7.48,1.62,.18)
    box(ink,x+s*7.68,y+2.19,z+2.42,.87,1.31,.481)
    box(status,x+s*7.68,y+2.39,z+2.669,.612,.537,.177)
  }
  stationNumber(d,i+1,x+4.15,y+12.66,z+1.42,4.83)
  legend(d,p.id.slice(0,2),x-4.17,y+12.55,z+1.439,7.15,4.45,d.alum)
  box(rib,x,y+7.49,z+2.291,10.93,.81,.951,.081)
  box(status,x,y+7.43,z+2.784,9.62,.35,.57)
  // The roof hides the outside designator when approaching from the pad.
  // A second board hangs from the inner lintel above the sliding leaves.
  const front=z+3.449
  for(const s of sides){
    box(weld,x+s*3.37,y+6.978,z+3.012,.212,1.413,.789)
    box(ink,x+s*5.436,y+1.487,z+2.219,.503,1.153,.477,.071)
    box(d.alum,x+s*5.436,y+1.601,z+2.468,.389,.733,.129)
    box(status,x+s*5.436,y+1.699,z+2.529,.261,.153,.047)
  }
  slab(d,[x,y+5.991,8.23,1.651,.277],z+2.798,front,ink,.077,weld)
  stationNumber(d,i+1,x+2.736,y+5.963,front,1.112)
  if(mid)legend(d,p.occupied?'BOARD':'ARRIVAL',x-.908,y+5.953,front+.016,5.207,.912,d.fire)
  else box(d.fire,x-.9,y+5.927,front,4.21,.268,.132)
  slab(hall,[x,y+6.02,9.614,1.413,.24],z-.621,z+.045,ink,.059,weld)
  stationNumber(hall,i+1,x+2.941,y+6.02,z+.045,1.032)
  if(mid)legend(hall,p.occupied?'BOARD':'ARRIVAL',x-.975,y+6.021,z+.061,5.641,.939,d.fire)
  else hall.box(d.fire,x-.9,y+6.02,z+.039,4.105,.271,.116)
  for(const s of sides){
    const a=x+s*3.566
    box(weld,a,y+6.818,z+.792,.196,1.276,.611)
    if(mid)box(status,x+s*3.351,y+3.18,z+.389,.119,5.433,.277)
  }
  if(!fine)return
  for(const s of sides) {
    const a=x+s*3.463
    box(weld,a,y+1.389,z+2.179,.123,1.12,.178)
    for(const k of sides)
      box(zinc,a,y+1.424+k*.397,z+2.241,.259,.097,.157)
    box(rib,a,y+1.414,z+2.346,.069,.884,.162)
  }
}

// The centre remains a continuous clear run for passenger and baggage
// traffic. The tactile edges change to transverse bars at the airlock.
function walkway(d:Yard,p:LocalPad,start:number,front:number,index:number){
  const {x,y}=p,{mid,fine}=d
  const len=front-start, a=(front+start)*.5
  const pitch=len/Math.max(4,Math.round(len/(d.ice?4.18:5.54)))
  const count=Math.round(len/pitch)
  const colour=p.occupied ? boarding : arrivals
  d.g.heatedFloor(()=>{
    d.box(threshold,x,y-.32,a,18.92,.64,len)
    // The apron wear plate starts with a 183 mm bevel. Bridge the
    // full bevel with a heated expansion joint seated on both slabs.
    d.box(weld,x,y-.085,front+.129,18.46,.208,.326)
    d.box(mat,x,y+.009,front+.119,18.21,.058,.119)
    paint(d,d.dry?seam:mat,x,y+.023,a,5.928,len-.082)
    paint(d,drain,x,y+.029,a,.286,len-.11)
    for(const s of sides) {
      paint(d,brass,x+s*6.73,y+.043,a,1.078,len-.077)
      paint(d,white,x+s*5.69,y+.061,a,.346,len-.128)
      paint(d,d.ice?frost:d.service,x+s*3.13,y+.038,a,.245,len-.158)
      paint(d,seam,x+s*4.177,y+.042,a,.787,len-.203)
      for(let i=0;i<count;i++){
        const b=start+(i+.5)*pitch
        paint(d,i%3===index?colour:drain,x+s*4.177,y+.077,b,.287,pitch*.516)
        if(mid){
          if(s>0)paint(d,ink,x,y+.049,b,11.03,.058)
          paint(d,white,x+s*2.683,y+.054,b,.125,pitch*.639)
          for(let j=0;j<(fine?5:2);j++) {
            const c=b+pitch*((j+.5)/(fine?5:2)-.5)
            paint(d,ink,x+s*6.721,y+.073,c,.828,.077)
          }
        }
      }
      if(mid)for(let j=0;j<5;j++)
        paint(d,brass,x+s*1.602,y+.092,start+1.207+j*.253,2.488,.104)
    }
    stationNumber(d,index+1,x,y+.104,front-4.67,2.37,true)
  })
}

// Modules are fixed to the inner web. Nothing projects across the tactile
// walking edge. Broad climate equipment is present in the cruise profile.
function equipment(d:Yard,p:LocalPad,s:1|-1,back:number,end:number,index:number) {
  const {x,y}=p,{box,t,mid,fine}=d
  const len=end-back, a=(end+back)/2
  const edge=x+s*8.11, near=x+s*7.779
  const count=Math.max(2,Math.ceil(len/11.8))
  const step=(len-1.8)/count
  const rail=d.ice?frost:d.dry?brass:zinc
  // The continuous handrail runs out to the first and last bracket.
  t.pipe(rail,[near,y+1.108,back+.8],[near,y+1.108,end-.8],.063,fine?12:6)
  box(ink,edge,y+.267,a,.571,.323,len-.763)
  for(let j=0;j<=count;j++){
    const u=back+.9+j*step
    box(weld,edge,y+1.023,u,.781,.19,.242)
    if(j===count)break
    const b=u+step*.5
    const special=j===(index+(s>0?1:0))%count
    box(special?d.fire:d.dim,x+s*7.837,y+.28,b,.075,.093,step*.691)
    if(d.ice){
      // Radiant skirting, heated return headers and accessible isolators.
      box(d.service,edge,y+.646,b,.433,.552,step-.57,.053)
      box(drain,x+s*7.891,y+.651,b,.063,.34,step-.79)
      if(mid)for(const k of sides)
        box(k===1?frost:weld,x+s*7.856,y+.652+k*.082,b,.063,.059,step-1.013)
      if(fine&&special){
        const v=b-step*.32
        box(ink,x+s*7.79,y+.663,v,.193,.43,.516,.041)
        box(d.feature,x+s*7.702,y+.676,v,.068,.227,.317)
      }
    }else if(d.dry){
      // Open-sided dust baffles and a raised scavenging-air intake.
      box(ink,edge,y+.658,b,.419,.39,step-.507)
      if(mid)for(let k=-1;k<=1;k++)
        box(d.lip,x+s*7.897,y+.651+k*.119,b,.083,.036,step-.617)
      if(special)for(const k of sides)
        box(d.feature,x+s*8.824,y+4.192,b+k*.535,.639,4.577,.304)
    }else{
      // The valley walk has a waist-high luggage shelf with a drip lip.
      box(d.service,x+s*7.904,y+.718,b,.898,.172,step-.413,.042)
      box(zinc,x+s*7.481,y+.774,b,.11,.125,step-.494)
      if(mid)for(const k of sides)
        t.beam(rib,[x+s*8.297,y+.425,b+k*.323*step],[x+s*7.594,y+.691,b+k*.323*step],.105,.159)
    }
    if(!special)continue
    // Floor-mounted emergency call point and a small flush reader.
    const support=x+s*7.239
    box(rib,support,y+.104,b,.571,.284,.844,.058)
    box(d.service,support,y+.778,b,.407,1.48,.593,.063)
    box(ink,support,y+1.422,b,.51,.421,.728,.088)
    box(d.fire,support,y+1.54,b+.361,.36,.071,.048)
    if(mid){
      box(zinc,support,y+1.354,b+.358,.391,.164,.084)
      box(d.feature,support,y+1.348,b+.411,.158,.076,.049)
    }
  }
}

export function passage(d:Yard,p:LocalPad,start:number,index:number) {
  const {x,y,z}=p, back=start-7.5, front=z-54
  const {box,mid,fine}=d
  const length=front-back, centre=(front+back)/2
  door(d,p,start,index)
  box(cast,x,y-5.82,centre,23.8,5.66,length,.59)
  box(d.spine,x,y-1.99,centre,21.86,3.74,length-.22,.37)
  // The terminal tread laps the first 38 mm of the walking plate.
  // The visible route strip begins just beyond its front edge.
  walkway(d,p,start,front,index)
  const b=front-2.14, span=b-back, a=(back+b)/2
  box(d.service,x,y+8.51,a,21.27,1.69,span,.58)
  box(d.hull,x,y+9.48,a,22.96,.97,span-.17,.33)
  box(ink,x,y+9.95,a,17.3,.47,span-2.14)
  const count=Math.max(2,Math.round(span/(d.dry?8.17:6.2)))
  for(const s of [-1,1] as const){
    equipment(d,p,s,start+.283,b-.69,index)
    const q=x+s*9.34
    box(rib,q,y+.791,a,2.21,2.1,span-.81,.28)
    box(zinc,q,y+1.901,a,1.68,.48,span-.63)
    if(!d.dry){
      box(d.glass,q,y+4.97,a,.29,6.27,span-1.19)
      box(weld,q,y+6.82,a,.531,.25,span-1.08)
    } else {
      box(zinc,q,y+2.63,a,.6,.31,span-.45)
      box(ink,q,y+3.487,a,.472,.22,span-.48)
    }
    box(d.light,x+s*7.37,y+7.621,a,.41,.35,span-.82)
    for(let i=0;i<=count;i++){
      const u=back+.88+i*(span-1.76)/count
      box(i===0||i===count?d.feature:d.lip,q,y+4.74,u,1.45,6.92,1.43,mid?.194:0)
      if(fine){
        box(ink,q+s*.719,y+4.52,u,.308,4.76,.49)
        box(d.fire,q+s*.86,y+5.69,u,.25,1.043,.31)
      }
    }
    if(mid){
      const side=returnWall(d,q,a,s>0?1:-1)
      side.box(ink,0,y+1.04,1.16,span-1.91,.63,.35)
      for(let j=0;j<count;j++){
        const k=(j+.5-count*.5)*span/count
        side.box(j===index ? d.light : zinc,k,y+1.041,1.33,span/count*.58,.24,.19)
      }
    }
  }
  // Flush removable ceiling trays in the service lane. The two outboard
  // chase covers leave a narrow, dark reveal between pressing and light.
  for(let j=0;j<count;j++){
    const u=back+(j+.5)*span/count,k=span/count
    box(j%4===2?d.lip:rib,x,y+7.657,u,5.87,.282,k-.139)
    if(mid){
      box(ink,x,y+7.519,u,4.277,.107,k*.553)
      for(const h of sides)box(h===1&&j%3===0?d.dim:weld,x+h*1.703,y+7.478,u,.348,.114,k*.365)
      if(fine&&j%3===1)for(let a=-3;a<=3;a++)
        box(zinc,x,y+7.462,u+.208*a,2.438,.084,.076)
    }
  }
  if(mid)for(let i=0;i<count;i++) {
    const q=back+(i+.5)*span/count
    box(i%4===0?d.alum:d.lip,x,y+10.299,q,14.61,.684,span/count*.8,.28)
    if(fine)for(const s of sides)
      box(zinc,x+s*5.71,y+10.651,q,1.16,.176,span/count*.61)
  }
}
