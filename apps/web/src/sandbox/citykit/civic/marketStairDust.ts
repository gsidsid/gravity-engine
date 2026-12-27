// A high, ventilated grit screen. The masts lean away from the landing
// and carry two unequal runs of cable. Overlapping plate ends trap sand
// in the long lee trough, well clear of the treads below.
import { type V, roll } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job, signs, forward, vertical } from './fabrication.ts'
import { cord, tint } from './joinery.ts'
import { noise } from './wear.ts'
import { bronze, iron, pin, scale, wire } from './viaductWorks.ts'
import { cast, gun, nickel, rivet, side, steel } from '../mobility/machining.ts'
import { yard } from '../mobility/coachwork.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { concrete, flange, jacket, seal, stocks, stripe, tile } from './marketStairStock.ts'

const rear=-3.906, nose=1.537
const datum=(z:number)=>7.034+.158*(z-rear)
const left=(z:number)=>-2.391+Math.max(0,z+1.441)*.865

function tower(job:Job,s:number) {
  const {g,fine}=job
  const {cut}=stocks(job)
  const mast=(y:number):V=>[s*(2.365+y*.0113),y,-2.657-y*.141]
  const foot=mast(.321),head=mast(8.366)
  g.box(concrete,[foot[0],.207,foot[2]],[.529,.325,.643],cut)
  g.beam(iron,foot,head,.211,.213,cut)
  g.beam(cast,[s*2.327,.227,-3.873],mast(5.559),.154,.163,cut)
  g.beam(gun,[s*2.247,2.369,-2.561],mast(3.916),.154,.149,cut)
  for(const h of [.491,2.284,3.886,5.569,6.892,8.269]){
    const [x,y,z]=mast(h)
    g.box(flange,[x,y,z],[.296,.214,.357],cut,roll(-.14))
    if(fine) {
      for(const d of signs)rivet(job,[x+s*.148,y,z+d*.088],side(s),.027,nickel)
      if(h>3)bleed(yard(job.w,job.theme,true),[x+s*.148,y+.03,z],side(s),.092,.061,128)
    }
  }
  const q:V=[head[0]+.069*s,8.202,head[2]]
  g.pipe(gun,[q[0]-s*.107,q[1],q[2]],[q[0]+s*.043,q[1],q[2]],.255,fine?20:8)
  if(fine){
    const p:V=[q[0]+s*.057,q[1],q[2]]
    pin(job,p,side(s),.155)
    g.band(steel,p,-.137,-.086,.269,.193,.007,24,side(s))
    // Tail end returns to a ratchet strap on the lower mast.
    formedTube(g,wire,[[s*2.503,8.363,-3.76],[s*2.503,8.306,-4.055],
      [s*2.503,7.826,-4.106],[s*2.503,5.834,-4.013],
      [s*2.436,5.558,-3.446]],.023,.114,8)
  }
  // Backstay and perimeter suspension. No load is taken through the
  // middle of the turn. Hangers pick up both rails at the sheaves.
  const post:V=[s>0?2.475:.122,8.438,1.676]
  g.box(cast,[post[0],8.107,post[2]],[.149,.829,.173],cut)
  g.box(iron,post,[.212,.188,.269],cut)
  const x0=head[0],x1=post[0]
  const point=(t:number):V=>[x0+(x1-x0)*t,8.407-.357*4*t*(1-t),head[2]+(post[2]-head[2])*t]
  cord(g,wire,point(0),[x0+(x1-x0)/3,7.931,head[2]+(post[2]-head[2])/3],
    [x0+2*(x1-x0)/3,7.931,head[2]+2*(post[2]-head[2])/3],point(1),.031,fine?23:6,fine?9:6)
  for(const t of [.124,.365,.593,.816]) {
    const p=point(t),[x,y,z]=p
    g.pipe(steel,p,[x,datum(z)-.057,z],.026,fine?9:6)
    g.box(gun,[x,y-.052,z],[.111,.155,.112],cut)
    g.box(iron,[x,datum(z)-.022,z],[.137,.196,.182],cut)
    if(fine){
      for(const h of [y-.082,datum(z)+.117])g.band(bronze,[x,h,z],-.06,.052,.047,.021,.008,10,vertical)
      rivet(job,[x,y-.071,z+.056],forward,.024)
    }
  }
}

// The wind screen widens over the cross-landing. Short, pressed returns
// stiffen each rib. The two leading plates came from a different tank.
function awning(job:Job) {
  const {g,fine}=job
  const {cut}=stocks(job)
  const a=yard(job.w,job.theme,fine)
  const slats=13,step=(nose-rear)/slats
  for(let j=0;j<slats;j++){
    const z=rear+j*step, v=z+step
    const p=left(z),q=left(v),edge=2.427+.064*noise(j+4)
    const paint=j===3||j===11?jacket:j===5?flange:iron
    const y=datum(z)
    g.loft(tint(paint,.786+.343*noise(j+.42)),[
      [z-.029,(edge-p)/2,.043,cut,(p+edge)/2,y+.053],
      [v+.009,(edge-q)/2,.043,cut,(q+edge)/2,y-.037],
    ],[0,0,0],forward)
    const w=edge-p
    g.box(j===8?stripe:flange,[(edge+p)/2,y+.051,z-.021],[w+.027,.134,.065],cut)
    if(fine) {
      const x=p+.31*w
      for(const t of [.073,.304,.752,.935])
        rivet(job,[p+t*w,y+.077,z+.0115],forward,.022)
      if(j%3===1) {
        g.box(scale,[x,y+.019,z+.186],[.811,.049,.263],.014,roll(.209))
        g.box(steel,[x+.093,y+.061,z+.102],[.536,.027,.047],.004,roll(.209))
      }
      fretting(a,[x,y+.099,z+.0115],forward,.623,.024,7,j+152)
    }
  }
  for(const [x,z,u,v] of [[-2.368,rear,-2.368,-1.441],[-2.373,-1.441,.147,nose],
    [2.399,rear,2.399,nose],[.012,rear,.165,nose]]){
    g.beam(cast,[x,datum(z)-.092,z],[u,datum(v)-.092,v],.167,.156,cut)
  }
  for(const z of [rear,-1.44,1.521]){
    const x=left(z)
    g.box(gun,[(x+2.444)/2,datum(z)-.117,z],[2.563-x,.227,.191],cut)
  }
  // A dropped edge across the return catches the crosswind. Open slots
  // between the bent blades bleed pressure through to the back.
  for(const x of [-2.341,-.818,.818,2.341]){
    g.box(flange,[x,5.181,-4.136],[.121,3.714,.099],cut)
    g.beam(iron,[x,6.692,-4.056],[x,6.98,-3.645],.161,.131,cut)
  }
  for(let i=0;i<7;i++){
    const y=4.011+i*.407
    g.box(i===3?jacket:tint(tile,.85+.26*noise(i+3)),[0,y,-4.134],[4.828,.321,.055],cut,roll(-.137))
    g.box(flange,[0,y+.129,-4.16],[4.787,.07,.053],cut)
    if(fine)for(const d of signs) {
      rivet(job,[d*2.334,y+.13,-4.1335],forward,.022)
      if(i%2===0)chip(a,[d*1.245,y+.135,-4.1335],forward,.452,.031,i+461)
    }
  }
}

function lee(job:Job,s:number) {
  const {g,fine}=job
  const {cut}=stocks(job)
  const x=s*2.481, end=s<0?-1.382:1.506
  const edge=(z:number,h:number,dx=0):V=>[x+s*dx,datum(z)-h,z]
  g.beam(flange,edge(rear,.272),edge(end,.272),.227,.168,cut)
  const count=s<0?4:8, step=(end-rear)/count
  for(let i=0;i<count;i++) {
    const u=rear+i*step,z=u+step*.5
    const h=(s<0?1.689:.976)+.314*noise(i+.124)
    const stock=i===2?jacket:i===5?scale:iron
    const t=datum(z)
    g.box(tint(stock,.806+.234*noise(i)),[x,t-.399-h/2,z],[.068,h,step-.038],cut)
    for(const d of signs) {
      const p=z+d*(step*.5-.089)
      g.box(cast,[x+s*.038,t-.316-h/2,p],[.071,h+.046,.052],cut)
      if(fine) {
        for(const y of [t-.55,t-h-.237])rivet(job,[x+s*.0735,y,p],side(s),.024)
        g.band(flange,[x+s*.039,t-.414,p],-.047,.037,.069,0,.008,10,side(s))
      }
    }
    if(fine) {
      const a=yard(job.w,job.theme,true)
      bleed(a,[x+s*.034,t-.523,z+.068],side(s),h*.771,.177,i+301)
      chip(a,[x+s*.034,t-h-.241,z-.067],side(s),.198,.086,i+276)
      // Abraded linked droppers, passing through alternating planes.
      const len=6+i%3
      for(let j=0;j<len;j++){
        const p:V=[x,t-h-.353-j*.083,z+.074]
        g.band(j%3?cast:bronze,p,-.014,.014,.064,.042,.004,10,j%2?side(s):forward)
      }
    }
  }
  const y=s<0?2.248:1.589
  g.beam(gun,edge(rear,y),edge(end,y),.135,.259,cut)
  for(const d of signs)g.beam(d>0?flange:seal,edge(rear,y-.094,d*.096),edge(end,y-.094,d*.096),.159,.047,cut)
  for(const z of [rear,end]) {
    g.beam(cast,edge(z,.031),edge(z,y+.138),.144,.146,cut)
    if(fine)pin(job,edge(z,y,.128),side(s),.075)
  }
  if(s<0) {
    g.beam(iron,[-2.363,2.287,-2.548],edge(end,.082),.183,.177,cut)
    g.beam(flange,edge(end,1.842),edge(-2.864,.241),.116,.138,cut)
    g.pipe(wire,[-2.469,8.271,-3.781],edge(end,.049),.037,fine?10:6)
  }
}

export function dustShelter(job:Job) {
  awning(job)
  for(const s of signs) {
    tower(job,s)
    lee(job,s)
  }
}
