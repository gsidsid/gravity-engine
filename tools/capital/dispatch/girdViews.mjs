// Hosted chart-space inspection poses. The camera origins use the same
// level and sheared chord as the live deck. Mast posts have an independent
// orientation and cross-axis scale, read from the live support schedule.
import { readFileSync,writeFileSync } from 'node:fs'
import { library } from '../terrace/load.mjs'
const { mastSchedule }=await library('roadlights/survey.ts')
const { streetPlan }=await library('projectors/plan.ts')
const { orbits }=await library('orbits/survey.ts')
const { route,departures }=await library('../urban/motorways/timetable.ts')
const { profiles }=await library('mobility/ordinary/curvature.ts')
const { workSide }=await library('mobility/ordinary/workSide.ts')
const refs=[
  ['range','284',[9842.66744,553.014,7697.19698],[9843.79245,554.935,7691.7749]],
  ['copper','272',[8635.26331,360.014,6454.19534],[8638.30492,361.21743,6457.58682]],
  ['frost','237',[-10518.84914,829.01888,-1088.61099],[-10514.90843,829.81173,-1081.48495]],
]
const round=p=>p.map(n=>+n.toFixed(6))
const source=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const city=streetPlan(source.capital??source),[gx,gz,gy,,gc,gs,region]=city.gate
const [nickname,shot,aim,eye]=refs[region]
const gate=([x,y,z])=>round([(x-gx)*gc-(z-gz)*gs,y-gy,(x-gx)*gs+(z-gz)*gc])
const {joins}=orbits(city),poles=[],panels=[]
const distance=(x,y,z)=>Math.hypot(x-aim[0],10*(y-aim[1]),z-aim[2])
for(const [road,groups] of mastSchedule(city)){
  const path=route(city,road),{c,s,y,intervals}=path
  const curves=profiles(road,c,s)
  for(let i=1;i<road.length;i++){
    if(joins.get(road)?.get(i))continue
    const [x,,z]=road[i-1],dx=road[i][0]-x,dz=road[i][2]-z
    const len=intervals[i]-intervals[i-1],count=Math.max(1,Math.round(len/36))
    for(const q of groups[i]){
      if(q.low||q.repair||q.stretch<.96)continue
      const d=distance(q.x,q.y,q.z)
      const side=Math.sign((eye[0]-q.x)*q.s+(eye[2]-q.z)*q.c)||1
      const world=([u,h,v],sign=side)=>[q.x+sign*(u*q.c+v*q.s*q.stretch),q.y+h,q.z+sign*(v*q.c*q.stretch-u*q.s)]
      poles.push({path,i,d,side,world,q})
    }
    if(count===1&&curves[i])continue
    for(let k=0;k<count;k++){
      if(path.lifts&&((i===1&&!k)||(i===road.length-1&&k===count-1)))continue
      if(workSide(road[0][3],i,k,count,len/count))continue
      const xc=x+dx*(k+.5)/count,zc=z+dz*(k+.5)/count
      const d=distance(xc,y,zc),side=Math.sign((eye[0]-xc)*s+(eye[2]-zc)*c)||1
      const world=([u,h,v],sign=side)=>[xc+sign*(u*dx/(36*count)+v*s),y+h,zc+sign*(u*dz/(36*count)+v*c)]
      panels.push({path,i,k,d,side,world})
    }
  }
}
const piles=new WeakMap()
function cars({path}){
  if(!piles.has(path)){
    const traffic=departures([path],{visible:()=>true},()=>{})
    piles.set(path,traffic(0,{x:aim[0],y:aim[1],z:aim[2]}).map(({p})=>p))
  }
  return piles.get(path)
}
// At t=0 reject a car on any of nine rays across the subject. Use the
// larger goods gauge even on the two passenger-only lanes.
function cuts(p,from,to){
  const local=([x,y,z])=>[(x-p.x)*p.dx+(z-p.z)*p.dz,y-p.y,(z-p.z)*p.dx-(x-p.x)*p.dz]
  const a=local(from),b=local(to),bounds=[[-3.59,3.59],[-.08,3.04],[-1.34,1.34]]
  let l=0,h=1
  for(let i=0;i<3;i++){
    const v=b[i]-a[i],[lo,hi]=bounds[i]
    if(Math.abs(v)<1e-6){if(a[i]<lo||a[i]>hi)return false;continue}
    const s=(lo-a[i])/v,t=(hi-a[i])/v
    l=Math.max(l,Math.min(s,t))
    h=Math.min(h,Math.max(s,t))
    if(l>h)return false
  }
  return l<h
}
const photos=[],local=[]
for(const group of [poles,panels])group.sort((a,b)=>a.d-b.d)
function add(group,name,origin,target,fov,span,rise){
  for(const seat of group.slice(0,80))for(const sign of [seat.side,-seat.side]){
    if(name==='median-tray'&&sign<0)continue // drain slots are staggered
    const world=p=>seat.world(p,sign)
    const from=world(origin),at=world(target)
    const nearby=cars(seat).filter(p=>Math.hypot(p.x-at[0],p.z-at[2])<24)
    const rays=[-1,0,1].flatMap(u=>[-1,0,1].map(v=>world([target[0]+u*span,target[1]+v*rise,target[2]])))
    if(nearby.some(p=>rays.some(q=>cuts(p,from,q))))continue
    const id=nickname+'-'+name
    photos.push({name:id,from:round(from),at:round(at),fov,metric:true,wait:136})
    local.push([id,gate(from),gate(at),fov])
    console.log(id,{shot,ward:seat.path.road[0][3],i:seat.i,k:seat.k,sign,referenceMetres:+seat.d.toFixed(2),
      nearby:nearby.length,station:seat.q?.station,range:round([Math.hypot(...at.map((x,k)=>from[k]-x))])[0]})
    return
  }
  throw Error('No clear camera for '+name)
}
add(poles,'mast-door',[-1.625,1.619,3.717],[.011,1.924,.167],.613,1.124,.77)
add(poles,'mast-anchor',[2.185,1.547,.934],[.693,1.35,.053],.514,.52,.253)
add(poles,'mast-approach',[-6.53,1.345,2.882],[.747,1.637,.28],.722,1.67,.719)
add(panels,'guard-back',[-13.258,1.19,15.08],[-12.389,.864,12.943],.577,1.44,.425)
add(panels,'guard-seat',[-9.264,1.312,10.872],[-8.17,.806,12.559],.717,1.223,.52)
add(panels,'guard-shoe',[3.636,1.266,11.381],[-.577,.575,12.446],.626,1.06,.483)
const slot=region===0?-15.33:region===1?-16.3:-14.96
add(panels,'median-tray',[slot+1.54,1.146,1.477],[slot,.488,.336],.573,.698,.41)
writeFileSync('girdViews.json',JSON.stringify(photos,null,2))
console.log('gateViews',JSON.stringify(local))
