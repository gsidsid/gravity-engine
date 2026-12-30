// Hosted: node tools/capital/dispatch/yokeViews.mjs seatplan/live.json
// Use the same road level and sheared chord as the live deck. Mast posts have an independent
// orientation and cross-axis scale, read from the live support schedule.
import { readFileSync,writeFileSync } from 'node:fs'
import { Works,library } from '../terrace/load.mjs'
const { mastSchedule,high,low }=await library('roadlights/survey.ts')
const { streetPlan }=await library('projectors/plan.ts')
const { orbits }=await library('orbits/survey.ts')
const { dot,unit,cross,sub }=await library('../vessel/geometry.ts')
const { route,departures }=await library('../urban/motorways/timetable.ts')
const { profiles }=await library('mobility/ordinary/curvature.ts')
const { workSide }=await library('mobility/ordinary/workSide.ts')
const refs=[
  ['range',5100,[9040.572574,510.014,8038.264781],[9037.347317,511.323095,8034.708494]],
  ['copper',3546,[8224.518616,360.014,6662.373015],[8221.670971,361.197034,6658.549915]],
  ['frost',4317,[-10464.878707,828.014,-1421.292944],[-10460.253327,829.323095,-1420.006347]],
]
const round=p=>p.map(n=>+n.toFixed(6))
const source=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const city=streetPlan(source.capital??source),[gx,gz,gy,,gc,gs,region]=city.gate
const [nickname,ward,aim,eye]=refs[region]
const gate=([x,y,z])=>round([(x-gx)*gc-(z-gz)*gs,y-gy,(x-gx)*gs+(z-gz)*gc])
const {joins}=orbits(city),poles=[],panels=[],lower=[]
const distance=(x,y,z)=>Math.hypot(x-aim[0],10*(y-aim[1]),z-aim[2])
for(const [road,groups] of mastSchedule(city)){
  // Stay on the photographed streets for the tall stations and rails.
  // Some have no underpass head at all. Only that shot may travel to
  // the next closest live surveyed crossing.
  const home=road[0][3]-1===ward&&Math.abs(road[0][1]+.014-aim[1])<.01
  const all=groups.flat()
  if(!home&&!all.some(q=>q.low))continue
  const path=route(city,road),{c,s,y,intervals}=path
  const curves=profiles(road,c,s)
  for(let i=1;i<road.length;i++){
    if(joins.get(road)?.get(i))continue
    const [x,,z]=road[i-1],dx=road[i][0]-x,dz=road[i][2]-z
    const len=intervals[i]-intervals[i-1],count=Math.max(1,Math.round(len/36))
    for(const q of groups[i]){
      if(!q.low&&!home||q.repair||q.stretch<.965)continue
      const d=distance(q.x,q.y,q.z)
      const side=Math.sign((eye[0]-q.x)*q.s+(eye[2]-q.z)*q.c)||1
      const world=([u,h,v],sign=side)=>[q.x+sign*(u*q.c+v*q.s*q.stretch),q.y+h,q.z+sign*(v*q.c*q.stretch-u*q.s)]
      const group=q.low?lower:poles
      group.push({path,i,d,side,world,q,all,home})
    }
    if(!home||curves[i])continue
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

// Follow the surveyed lane at the driver's station even when the deck
// and the mast basis differ. Use the real t=0 trip list at that eye.
function roadEye(seat,sign,[u,h,v]){
  const {path,q}=seat,{intervals,road,s,c}=path
  const t=q.station+sign*u
  if(t<15||t>path.length-15)return
  const i=intervals.findIndex(x=>x>=t)
  const a=road[i-1],b=road[i],f=(t-intervals[i-1])/(intervals[i]-intervals[i-1])
  return [a[0]+f*(b[0]-a[0])+sign*v*s,q.y+h,a[2]+f*(b[2]-a[2])+sign*v*c]
}
function cuts(p,from,to){
  const local=([x,y,z])=>[(x-p.x)*p.dx+(z-p.z)*p.dz,y-p.y,(z-p.z)*p.dx-(x-p.x)*p.dz]
  const a=local(from),b=local(to),bounds=[[-4.21,4.21],[-.08,3.72],[-1.49,1.49]]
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
const photos=[],local=[],meshes=new Map()
for(const group of [poles,panels,lower])group.sort((a,b)=>a.d-b.d)
const {spanLight}=await library('roadlights/mast.ts')
function optics(short){
  if(meshes.has(short))return meshes.get(short)
  const w=new Works(),lenses=[]
  spanLight(w,['alpine','badlands','ice'][region],2,short)
  const {finish,pos}=w.g
  for(let i=0;i<pos.length/3;i++)if(finish[i*2+1]===70){
    if(!lenses.length||lenses.at(-1).length===4)lenses.push([])
    lenses.at(-1).push(pos.slice(i*3,i*3+3))
  }
  if(lenses.length!==6||lenses.some(l=>l.length!==4))throw Error('No six full optics')
  meshes.set(short,lenses)
  return lenses
}
function add(group,name,origin,target,fov,span,rise,driver=false){
  for(const seat of group)for(const sign of [seat.side,-seat.side]){
    if(group===panels&&sign<0)continue // asymmetric deck components
    const world=p=>seat.world(p,sign)
    const from=driver?roadEye(seat,sign,origin):world(origin),at=world(target)
    if(!from)continue
    if(driver&&seat.all.some(q=>q!==seat.q&&
      sign*(seat.q.station-q.station)>0&&sign*(seat.q.station-q.station)<-origin[0]+1.75))continue
    const d=unit(sub(at,from)),r=unit(cross(d,[0,1,0])),up=unit(cross(r,d))
    const scale=Math.tan(.5*fov)
    function visible(p){
      const v=sub(p,from),z=dot(v,d)
      return z>.2&&Math.max(Math.abs(dot(r,v))*9/16,Math.abs(dot(up,v)))<scale*z*.966
    }
    // Exact production lens corners. All six outlets must be in the
    // driver frame. Only the outside cassette must fill the close frame.
    const glass=seat.q?optics(seat.q.low):[]
    const selected=driver?glass:glass.slice(5)
    const vertices=selected.flat().map(world)
    if(!vertices.every(visible))continue
    const traffic=departures([seat.path],{visible:()=>true},()=>{})
    const nearby=traffic(0,{x:from[0],y:from[1],z:from[2]}).map(({p})=>p)
      .filter(p=>Math.hypot(p.x-at[0],p.z-at[2])<47)
    const rays=[-1,0,1].flatMap(u=>[-1,0,1].map(v=>world([target[0]+u*span,target[1]+v*rise,target[2]])))
    rays.push(...vertices)
    if(nearby.some(p=>rays.some(q=>cuts(p,from,q))))continue
    const id=nickname+'-'+name
    photos.push({name:id,from:round(from),at:round(at),fov,metric:true,wait:136})
    local.push([id,gate(from),gate(at),fov])
    console.log(id,{ward:seat.path.road[0][3]-1,i:seat.i,k:seat.k,sign,referenceMetres:+seat.d.toFixed(2),
      nearby:nearby.length,rays:rays.length,corners:vertices.length,
      station:seat.q?.station,range:round([Math.hypot(...at.map((x,k)=>from[k]-x))])[0]})
    return
  }
  throw Error('No clear camera for '+name+' of '+group.length)
}
add(poles,'lantern-road',[-33.24,1.48,6.18],[0,8.12,.5],.709,2.4,5.376,true)
add(poles,'lantern-fork',[-5.87,high-3.73,12.92],[0,high-1.62,9.594],.612,1.46,.65)
if(lower.length)add(lower,'lantern-low',[-18.64,1.48,6.18],[0,low-4.127,1.322],.78,1.2,2.046,true)
else console.log(nickname,'no surveyed underpass heads in this plan')
const slot=region===0?-10.78:region===1?-11.21:-10.44
add(panels,'median-lock',[slot-1.317,1.123,1.931],[slot,.635,.28],.557,.451,.376)
add(panels,'median-joint',[-16.39,1.398,1.982],[-17.85,.682,.249],.533,.472,.467)
writeFileSync('yokeViews.json',JSON.stringify(photos,null,2))
console.log('gateViews',JSON.stringify(local))
