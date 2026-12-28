// Hosted only, no scene or graphics context. Probe the uploaded train
// basis, leaf assignment, physical passage, real route and dwell windows.
import { readFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'

const { portBoarding,trunkBoarding,shuttle }=await library('mobility/platform.ts')
const { portRail }=await library('mobility/portway.ts')
const { doorDemand,plugLift,plugStroke,doorStation }=await library('rail/expressDoors.ts')
const { portService,timetable,cab,saloon }=await library('../urban/fleet/servicePath.ts')
const { railStock }=await library('../urban/fleet/serviceStock.ts')
const { length }=await library('mobility/footsteps.ts')
const failures=new Set()
const check=(ok,tag)=>{ if(!ok)failures.add(tag) }
const near=(a,b,t=.00001)=>Math.abs(a-b)<t
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
const hands=[-1,1]
let routes=0,samples=0,vertices=0,stock=0,crossings=0

function timeTable(train,express){
  const {offset,wait,duration,cycle,first,last}=train
  const tag=express?'P1':'R2'
  for(const lap of [-3,0,2])for(const end of [0,1]){
    const center=offset+cycle*lap+duration*end
    const side=(end&&express?-1:1)*train.s
    for(const q of hands)for(const extra of [0,.08,.31,.52,1.07,1.74,2.44,3.17,3.34,4.28,wait*.5,wait*.5+.75]){
      const time=center+q*(wait*.5-extra)
      const opening=doorDemand(train,time,express)
      check(Number.isFinite(opening)&&Math.abs(opening)<=1,tag+' demand')
      if(opening!==0) {
        check(Math.sign(opening)===side,tag+' flank')
        check(near(train.center(time),end?last:first),tag+' open while moving')
      }
      if(extra<1.1)check(opening===0,tag+' early release')
      if(extra>=3.22)check(opening===side,tag+' insufficient dwell')
      samples++
    }
    const cars=[]
    train.sample(center,-190,last+230,p=>cars.push(p))
    check(cars.length===4,tag+' consist')
    for(const p of cars){
      // UV-independent storage: quarter turn [-Z,Y,X] when uploaded.
      const phase=doorDemand(train,center,express)*p.facing
      for(const bank of hands){
        const localX=-bank*p.facing*2.607
        check((localX*phase<0)===(bank===side),tag+' handedness')
      }
      if(!express)continue
      for(const leaf of hands) {
        const door=p.x+leaf*doorStation
        check(end?Math.abs(door-last)<60:door>=-165&&door<=-57,'P1 marked doors')
      }
    }
  }
  for(let i=-128;i<256;i++){
    const time=offset+i*cycle/128,d=doorDemand(train,time,express)
    if(Math.abs(train.center(time+.005)-train.center(time-.005))>.0001)
      check(!d,tag+' unlocked motion')
    samples++
  }
}

function checkCity(city) {
  const line=portRail(city),service=portService(line),train=service.trains[0]
  for(const t of service.trains)timeTable(t,true)
  const {x,y,z,dx,dz,length:L}=line
  const local=([u,v,w])=>[(u-x)*dx+(w-z)*dz,v-y,(w-z)*dx-(u-x)*dz]
  for(const from of [true,false]){
    const legs=shuttle(city,from)
    const port=portBoarding(city),cityStop=trunkBoarding(city)
    let prior=from?port:cityStop
    check(legs.map(q=>q.mode).join()==='walk,transfer,express,transfer,walk','P1 leg order')
    for(const q of legs){
      check(gap(prior,q.path[0])<1e-5,'route discontinuity')
      check(q.geometry==='structure'&&near(length(q.path),q.metres),'length / structure')
      check(q.seconds>0&&!q.wait,'duplicated wait')
      prior=q.path.at(-1)
    }
    check(gap(prior,from?cityStop:port)<1e-5,'wrong arrival point')
    const ride=legs[2]
    check(ride.line==='P1'&&near(ride.seconds,train.duration),'run time')
    check(near(ride.metres,L+48,.001),'P1 length')
    for(const i of [0,1]) {
      const inland=from?i:1-i
      const [u,v,w]=local(ride.path[i])
      const t=train.offset+train.duration*inland
      const cars=[]
      train.sample(t,-170,L,p=>cars.push(p))
      check(near(u,cars[2].x-doorStation,.002)&&near(w,cars[2].z,.002)&&near(v,cars[2].y-y+1.39),'same vestibule')
      const walk=legs[i?4:0],transfer=legs[i?3:1]
      for(const p of walk.path){
        const [a,b,c]=local(p)
        check(near(b,1.35)&& (inland?Math.abs(a-L+64)<8&&c>=-.001&&c<=5.191:
          a>=-165&&a<=-57&&c>=10.809&&c<15.76),'walk off platform')
      }
      const points=i?transfer.path.slice().reverse():transfer.path
      const edge=local(points[0]),lip=local(points[1])
      check(near(edge[2],inland?5.19:10.81,.002)&&near(lip[1],1.35),'platform lip')
      check(near(gap(points[0],points[1]),.0875,.0001),'wrong horizontal gap')
      check(points.every(p=>near(local(p)[0],u,.002)),'diagonal boarding')
      crossings++
    }
    routes++
  }
}

function tread(p,x,z){
  const [a,b,c]=p
  const u=b[0]-a[0],v=b[2]-a[2],r=c[0]-a[0],s=c[2]-a[2]
  const det=u*s-r*v
  if(Math.abs(det)<1e-8)return -Infinity
  const k=((x-a[0])*s-(z-a[2])*r)/det,h=((z-a[2])*u-(x-a[0])*v)/det
  if(k<-.00001||h<-.00001||k+h>1.00001)return -Infinity
  return a[1]+k*(b[1]-a[1])+h*(c[1]-a[1])
}

// The tapered threshold reaches its maximum height at the inboard end.
// Clip actual triangles to the swept prism. Its overall AABB includes
// air above the lower, outboard tread and is only a broad-phase filter.
function clipped(triangle,box){
  let polygon=triangle
  for(let i=0;i<6;i++){
    const axis=i>>1
    const inside=v=>(v[axis]-box[i])*(i%2?-1:1)
    const next=[]
    for(let j=0;j<polygon.length;j++){
      const a=polygon[j],b=polygon[(j+1)%polygon.length]
      const u=inside(a),v=inside(b)
      if(u>=0)next.push(a)
      if((u<0)!==(v<0))next.push(a.map((x,k)=>x+(b[k]-x)*(u/(u-v))))
    }
    polygon=next
    if(polygon.length===0)return false
  }
  return true
}
function checkStock(theme,lod,model){
  const w=new Works()
  railStock(w,theme,lod,model)
  const {pos,idx}=w.g
  const faces=new Float32Array(pos.length/3*4)
  w.chartStock(pos,faces)
  const tag=[theme,lod,model].join('/')
  const leaves=new Set()
  const pts=[]
  for(let i=0;i<pos.length/3;i++){
    const [x,y,z]=[pos[3*i+2],pos[3*i+1],-pos[3*i]]
    const mark=faces[4*i+1],hand=Math.sign(mark)
    if(mark){
      const edge=Math.abs(z)+plugLift
      const dx=x-Math.sign(x)*5.324
      leaves.add([Math.sign(z),Math.sign(x),hand].join())
      check(Math.abs(mark)===.375&&Math.sign(dx)===hand,tag+' tagged leaf')
      check(edge<=2.7225+.00001&&Math.abs(x+hand*plugStroke)<7.41,tag+' swept envelope')
      check(Math.abs(dx+hand*plugStroke)>=1.02,tag+' door width')
      check(Math.abs(z)>=2.525-1e-6&&y>=1.3845-1e-6&&y<=3.9815+1e-6,tag+' leaf inside certified prism')
      vertices++
    }
    pts.push([x,y,z,hand])
  }
  check(leaves.size===8,tag+' missing leaf')
  for(const m of hands) {
    const center=m*5.324
    const support=[[0,1.39]]
    for(const s of hands) for(const [d,y] of [[2.301,1.39],[2.493,1.37],[2.685,1.35],[2.7225,1.35]])
      support.push([d*s,y])
    const high=support.map(()=>-Infinity)
    for(let j=0;j<idx.length;j+=3){
      const p=[pts[idx[j]],pts[idx[j+1]],pts[idx[j+2]]]
      check(p.every(q=>q[3]===p[0][3]),tag+' mixed motion triangle')
      if(p[0][3])continue
      const l=Math.min(...p.map(q=>q[0])),r=Math.max(...p.map(q=>q[0]))
      if(l>center+2.08||r<center-2.08)continue
      const top=Math.max(...p.map(q=>q[1])),bottom=Math.min(...p.map(q=>q[1]))
      if(top>1.406&&bottom<3.611&&l<center+.82&&r>center-.82)
        check(false,tag+' fixed obstruction')
      if(top>=1.3845&&bottom<=3.9815&&p.some(q=>Math.abs(q[2])>=2.525)){
        for(const z of [-2.7225,2.525]){
          if(clipped(p,[center-2.08,center+2.08,1.3845,3.9815,z,z+.1975])){
            if(!failures.has(tag+' leaf sweep obstructed'))console.log(tag,'first contact',p)
            check(false,tag+' leaf sweep obstructed')
          }
        }
      }
      if(bottom>1.45||l>center||r<center)continue
      for(const [i,[d]] of support.entries()){
        const h=tread(p,center,d)
        if(h<1.45)high[i]=Math.max(high[i],h)
      }
    }
    for(const [i,[d,h]] of support.entries())
      check(near(high[i],h,.003),tag+' floor at '+d+': '+high[i])
  }
  stock++
}

const themes=['alpine','badlands','ice']
for(const [role,theme] of themes.entries()){
  for(const angle of [0,.317,-1.432,2.536])
    checkCity({gate:[-1712,978,367,0,Math.cos(angle),Math.sin(angle),role]})
  for(const lod of [0,1,2])for(const model of [cab,saloon])checkStock(theme,lod,model)
}
for(const file of process.argv.slice(2))checkCity(JSON.parse(readFileSync(file,'utf8')).capital)
for(const t of timetable({mode:2,from:4,to:1,purpose:3,profile:[185,185,185],length:1300,level:[11,9]},0).trains)
  timeTable(t,false)
console.log({routes,crossings,samples,stock,vertices,failures:[...failures]})
if(failures.size)process.exitCode=1
