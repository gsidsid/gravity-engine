// Hosted. Compare full laps at real captures with and without gap offers.
// THEMES=ice node tools/capital/dispatch/streetLens.mjs seatplan/live.json
// Includes street fixture triangles in eye coordinates, deck survey and
// the focus corridor's submitted cars inside 196 m. Excludes other roads.
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {root,library,Works} from '../terrace/load.mjs'
const {sills}=await library('../urban/terraces.ts')
const {openSills,connections}=await library('connectors/survey.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {capitalBoxes}=await library('../urban/chart.ts')
const {corridors,carriageway,lane}=await library('../urban/carriageways/plan.ts')
const {drive,timetable}=await library('../urban/carriageways/timetable.ts')
const {forecourt}=await library('layers/forecourt.ts')
const cycleAPI=await library('../urban/signals/cycle.ts')
const {green,amber,cycle,walkTime,phase}=cycleAPI
const {spec,axles,family}=await library('../urban/fleet/schedule.ts')
const {random}=await library('../land/field.ts')
const {coachSlot,coachworks}=await library('mobility/workshop/identity.ts')
const {fall}=await library('../land/curve.ts')
const data=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const city=data.capital??data.site?.capital??data
const {wards}=city
const theme=['alpine','badlands','ice'][city.gate[6]]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme))
const code=['riva','sweeper','tractor','shuttle','ordo','reefer',...coachworks]
const read=path=>readFileSync(new URL(path+'.ts',root),'utf8')
const compile=(source,deps,returns)=>{
  const body=stripTypeScriptTypes(source.replace(/^export /gm,''))
  return Function(...Object.keys(deps),body+'\nreturn '+returns)(...Object.values(deps))
}
function drain(work){
  let value
  do{value=work.next()}while(!value.done)
  return value.value
}
const rnd=n=>Number.isFinite(n)?+n.toFixed(3):null
const {abs,min,max,hypot}=Math
const hist=()=>Object.create(null)
const bump=(h,k,n=1)=>{h[k]=(h[k]||0)+n}
const flags=[]
function flag(reason,...facts){
  if(flags.length<48)flags.push([reason,...facts])
}
function insert(s,k,b){
  assert.equal(s.split(k).length,2,k)
  return s.replace(k,b)
}
// Body-lens moved the first two missions a long way from their initial
// itinerary. These are the final fleet-*-road.json positions in chart
// metres, with proof of the target vehicle at the recorded time.
const photos={
 alpine:[
 ['336-riva',[6305.40121,409.347242,-2055.561821],[6299.891857,408.70424,-2058.272888],.661605,1052,0,40],
 ['337-vesper',[2226.763085,432.6784586,6004.725744],[2228.228825,432.70424,6000.205317],.88537158,1361,10,198],
 ['337-nami',[7303.970926,385.384868,-389.164921],[7298.933678,384.88436,-389.228497],.82191256,1094,11,172],
 ['338-terrace',[-4631.356,361.716,-382.1578],[-4642.97658,362.776,-365.486804],1.018],
 ['339-avenue',[-3472.12342,361.65,2582.94616],[-3466.35071,364.17,2602.5806],1.018]],
 badlands:[
 ['337-vesper',[869.390744,432.6784586,-6017.715643],[865.529866,432.70424,-6014.945033],.88537158,931,10,149],
 ['337-nami',[627.657397,361.384868,5722.558587],[628.074436,360.88436,5727.578943],.82191256,424,11,41],
 ['338-terrace',[7039.5293,409.716,650.1208],[7026.749557,410.776,665.920742],1.018],
 ['339-avenue',[1072.8922,361.65,5514.84349],[1091.42705,364.17,5506.16623],1.018]],
 ice:[
 ['336-riva',[4453.815019,481.347242,-2016.621814],[4456.858539,480.70424,-2011.288912],.661605,81,0,95],
 ['336-ordo',[-897.813527,361.049352,-6199.57918],[-899.642774,360.88436,-6205.476175],.6645385,1326,4,155],
 ['338-terrace',[-3955.7316,337.716,1278.9108],[-3974.720859,338.776,1286.147376],1.018],
 ['339-avenue',[-1590.25115,481.65,-3794.69197],[-1600.89839,484.17,-3812.16972],1.018]],
}[theme]
const masks=sills(city)

openSills(connections(city),masks)
const all=drain(corridors(city,masks))
const owner=new Map()
for(const line of all)for(const block of line.blocks)owner.set(block.ward,line)


const kit=inventory(theme)
const toLocal=(w,[x,y,z])=>[(x-w[0])*w[6]-(z-w[1])*w[7],y-w[4],(x-w[0])*w[7]+(z-w[1])*w[6]]
const world=(w,x,y,z)=>[w[0]+x*w[6]+z*w[7],w[4]+y,w[1]-x*w[7]+z*w[6]]
const carPoint=p=>[p.x,p.y,p.z]
const eyeWard=from=>{
 let best=Infinity,index=-1
 for(const [i,w] of wards.entries()){
   if(w[10]<4||w[10]>=12)continue
   const [x,y,z]=toLocal(w,from)
   const d=hypot(max(0,abs(x)-w[2]),abs(y-1.65)*5,abs(z))
   if(d<best){best=d;index=i}
 }
 return index
}

const dt=.25
const source=read('urban/carriageways/timetable')
const text=source.slice(source.indexOf('const tau ='),source.indexOf('function pavement('))
const old=text.replace(/^ +yield\* (?:relief|extraDuty)\(drivers, count, .+\)\s*$/gm,'')
assert.notEqual(text,old)
const baseline=compile(old,{lane,spec,family,axles,random,cycle,green,amber,phase,walkTime},'timetable')
const schedules=new Map()
function schedule(line){
 if(schedules.has(line))return schedules.get(line)
 const stops=new Map()
 for(const {ward} of line.blocks)if(wards[ward][11]&2)
   stops.set(ward,furnish(wards[ward],city,kit,true).filter(s=>s.piece.id.startsWith('shelter ')).map(s=>({at:s.x,side:Math.sign(s.z)})))
 const roads=[false,true].map(back=>carriageway(wards,line,stops,back))

 const before=drain(baseline(wards,line,roads)),now=drain(timetable(wards,line,roads))
 const ids=new Set(before.map(d=>d.time))
 for(const o of before){
   const n=now.find(d=>d.time===o.time)
   assert(n&&n.trip.number===o.trip.number&&n.trip.id===o.trip.id)
   for(const channel of ['arrival','dwell','speed'])assert.deepEqual(o.trip[channel],n.trip[channel])
 }
 const pair={before,now,ids}
 schedules.set(line,pair)
 return pair
}
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>{const d=hypot(...a);return a.map(e=>e/d)}
const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-b[2]*a[0],a[0]*b[1]-b[0]*a[1]]
function camera(from,at,lens){
 const fy=Math.tan(lens*.5),fx=fy*16/9,ex=hypot(1,fx),ey=hypot(1,fy)
 const forward=unit(minus(at,from)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward)
 const clip=(x,y,z,r=0,guard=false)=>{
   const a=x-from[0],b=z-from[2]
   const d=[a,y-from[1]-fall(hypot(a,b)),b],p=dot(d,forward)
   const pad=r+(guard?35+.055*hypot(...d):0)
   return p>max(-pad,.04-pad)&&abs(dot(d,right))<fx*p+ex*pad&&abs(dot(d,up))<fy*p+ey*pad
 }
 return {visible:(x,y,z,r)=>clip(x,y,z,r,true),clip}
}
// StationBox surveys are conservative at street openings. Separate
// survey occlusion and the angular test. Skip a volume enclosing the
// eye, or a service wing's outer rectangle would hide the entire street.
const activeBoxes=(from,ward)=>{
 const x=from[0],z=from[2],w=wards[ward]
 const blocks=[],near=[],items=[],touched=[]
 const add=(box,type,name,piece)=>{
   const [a,b,u,v,h,d,c,s]=box
   if(!(u>0&&v>0&&d>0)||h>from[1]+5||h+d<from[1]-190)return
   if(!Number.isFinite(c+s))return
   const [l,y,q]=toLocal(box,from)
   const dist=hypot(max(0,abs(l)-u),max(0,abs(q)-v))
   if(dist>234)return
   if(abs(l)<u&&abs(q)<v&&y>0&&y<d){touched.push(name);return}
   const row={a,b,u,v,h,d,c,s,l,y,q,dist,name,piece,box}
   if(type===2)items.push(row)
   else{
     blocks.push(row)
     if(h+d>w[4]+.045&&h<w[4]+4.1)near.push(row)
   }
 }
 for(const {box} of capitalBoxes(city,false,{x,z,radius:248}))add(box,0,box.length>8?'lot'+box[8]:'structure')
 for(const {piece:p,x,y,z,turn} of furnish(w,city,kit)){
   const [u,h,v]=world(w,x,y,z)
   const c=Math.cos(turn*Math.PI*.5),s=Math.sin(turn*Math.PI*.5)
   add([u,v,p.width*.5,p.depth*.5,h,p.height,c*w[6]-s*w[7],c*w[7]+s*w[6]],2,p.id,p)
 }
 for(const list of [blocks,near,items])list.sort((a,b)=>a.dist-b.dist)
 return {blocks,near,items,touched}
}

const mesh=new Map(),batch=32
let triangles=0,queries=0
function fixture(row){
 if(row.drawn)return row.mesh
 row.drawn=true
 const p=row.piece,distance=hypot(row.l,row.y-row.d*.5,row.q)
 if(distance>p.radius)return
 const fine=p.inspect!==false&&distance<min(p.floor?18:57,13+max(p.width,p.height,p.depth)*2.4)
 const coarse=!!p.far&&distance>=(p.stock?(p.inspect?74:42):166)
 const key=[p.model??p.id,fine,coarse].join('|')
 if(mesh.has(key))return row.mesh=mesh.get(key)
 const g=new Works()
 if(coarse)p.far(g)
 else {p.build(g,fine);forecourt(g,theme,p,fine)}
 const {pos,idx}=g.g,groups=[]
 for(let i=0;i<idx.length;i+=3*batch){
    const ends=min(i+3*batch,idx.length)
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    const tris=[]
    for(let j=i;j<ends;j+=3){
      const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
      const x=pos[a],y=pos[a+1],z=pos[a+2]
      for(const u of [a,b,c]){
        x0=min(x0,pos[u]);x1=max(x1,pos[u])
        y0=min(y0,pos[u+1]);y1=max(y1,pos[u+1])
        z0=min(z0,pos[u+2]);z1=max(z1,pos[u+2])
      }
      tris.push(x,y,z,pos[b]-x,pos[b+1]-y,pos[b+2]-z,pos[c]-x,pos[c+1]-y,pos[c+2]-z)
    }
    groups.push({x0,x1,y0,y1,z0,z1,tris})
 }
 triangles+=idx.length/3
 mesh.set(key,groups)
 return row.mesh=groups
}
function hit(groups,l,y,q,dx,dy,dz){
 queries++
 const rx=1/(dx||1e-18),ry=1/(dy||1e-18),rz=1/(dz||1e-18)
 for(const g of groups){
   const a=(g.x0-l)*rx,b=(g.x1-l)*rx,c=(g.y0-y)*ry,d=(g.y1-y)*ry,e=(g.z0-q)*rz,f=(g.z1-q)*rz
   if(max(.0001,min(a,b),min(c,d),min(e,f))>min(.9995,max(a,b),max(c,d),max(e,f)))continue
   const h=g.tris
   for(let j=0;j<h.length;j+=9){
     const u=h[j+3],v=h[j+4],w=h[j+5],m=h[j+6],n=h[j+7],o=h[j+8]
     const px=dy*o-dz*n,py=dz*m-dx*o,pz=dx*n-dy*m
     const det=u*px+v*py+w*pz
     if(abs(det)<1e-12)continue
     const x=l-h[j],yy=y-h[j+1],z=q-h[j+2]
     const i=(x*px+yy*py+z*pz)/det
     if(i<0||i>1)continue
     const ax=yy*w-z*v,ay=z*u-x*w,az=x*v-yy*u
     const k=(dx*ax+dy*ay+dz*az)/det
     if(k<0||i+k>1)continue
     const t=(m*ax+n*ay+o*az)/det
     if(t>.0001&&t<.9995)return true
   }
 }
 return false
}
function blocked(list,from,to){
 const ax=to[0]-from[0],ay=to[1]-from[1],az=to[2]-from[2],maxD=hypot(ax,az)
 for(const box of list){
   const {l,y,q,c,s,d,dist,u,v}=box
   if(dist>maxD+.01)break
   if(y+max(0,ay)<0||y+min(0,ay)>d)continue
   let lo=.0002,hi=.9995
   const dx=ax*c-az*s,dz=ax*s+az*c
   if(abs(dx)<1e-8){if(abs(l)>u)continue}
   else {const k=-l/dx,e=abs(u/dx);lo=max(lo,k-e);hi=min(hi,k+e)}
   if(hi<lo)continue
   if(abs(dz)<1e-8){if(abs(q)>v)continue}
   else {const k=-q/dz,e=abs(v/dz);lo=max(lo,k-e);hi=min(hi,k+e)}
   if(hi<lo)continue
   if(abs(ay)>1e-8){const k=(d*.5-y)/ay,e=abs(d*.5/ay);lo=max(lo,k-e);hi=min(hi,k+e)}
   if(hi<lo)continue
   if(box.piece){
     const sample=fixture(box)
     if(!sample||!hit(sample,l,y,q,dx,ay,dz))continue
   }
   return box.name
 }
 return ''
}
function footprint(car,from){
 const {p,id}=car,[l,u,h]=spec[id],box=[p.x,p.z,l*.5,u*.5,p.y,h,p.dx,-p.dz]
 const a=toLocal(box,from)
 return {car,l:a[0],y:a[1],q:a[2],c:p.dx,s:-p.dz,u:box[2],v:box[3],d:h,dist:max(0,Math.sqrt(car.range)-l*.6),name:'vehicle'}
}
function rays(car,from,cam,boxes,others,balanced){
 const {p,id}=car,[l,w,h]=spec[id]
 if(!cam.clip(p.x,p.y+h*.5,p.z,l*.61))return 0
 const stat=balanced?boxes.near:boxes.blocks
 let view=0
 for(const [u,v,y] of [[0,0,.53],[.37,.28,.48],[-.37,.28,.48],[-.37,-.28,.51],[.37,-.28,.51],[0,0,.85],[0,0,.24]]){
   const pt=[p.x+u*l*p.dx+v*w*p.dz,p.y+y*h+u*l*p.grade,p.z+u*l*p.dz-v*w*p.dx]
   if(!cam.clip(...pt))continue
   view=max(view,1)
   if(blocked(stat,from,pt))continue
   view=max(view,2)
   const obstruction=blocked(boxes.items,from,pt)
   if(obstruction){bump(boxes.tags,obstruction);continue}
   view=max(view,3)
   if(!balanced)return 4
   if(!blocked(others,from,pt))return 4
 }
 return view
}
function longestGap(tally){
 let streak=0,peak=0
 for(const x of tally){streak=x?0:streak+1;peak=max(peak,streak)}
 return rnd(peak*dt)
}
function countStats(series){
 return {mean:rnd(mean(series)),empty:rnd(series.filter(x=>!x).length/series.length),peak:maxAll(series),longestEmpty:longestGap(series)}
}
const mean=a=>a.reduce((sum,v)=>sum+v,0)/max(1,a.length),maxAll=a=>a.reduce((v,w)=>max(v,w),-Infinity)
const results=[]
function study([name,from,at,lens,ward,model,plate]){
 const w=wards[ward],line=owner.get(ward)
 const {before,now,ids}=schedule(line)
 const cam=camera(from,at,lens),blocks=activeBoxes(from,ward)
 const period=before[0].period,span=period*Math.ceil(268/period)
 function test(drivers){
   const series=[],moves=[],frame=[],scheduled=[],movingBefore=[],nearby=[],street=[],added=[],close=[]
   blocks.tags=hist()
   const tally=hist()
   let matched=model===undefined
   for(let k=0;k<span/dt;k++){
     const time=k*dt,vehicles=[],bodies=[]
     for(const d of drivers){
       const p=drive(d,time)
       const alt=hypot(p.x-from[0],p.y-from[1],p.z-from[2])
       if(alt>196||abs(p.y-w[4])>=4||!cam.clip(p.x,p.y+1,p.z,4.8))continue
       const v={p,id:d.trip.id,range:alt**2,new:!ids.has(d.time),number:d.trip.number}
       vehicles.push(v)
       bodies.push(footprint(v,from))
     }
     bodies.sort((a,b)=>a.dist-b.dist)
     let inFrame=0,clear=0,n=0,m=0,extra=0,pre=0,local=0,main=0
     for(const v of vehicles){
       const r=rays(v,from,cam,blocks,bodies.filter(o=>o.car!==v),true)
       const id=coachSlot(v.id,v.number,false)
       if(k===0){
         frame.push([code[id],v.number,r,rnd(Math.sqrt(v.range)),v.new])
         if(id===model&&v.number===plate&&r===4)matched=true
       }
       if(r>=1)inFrame++
       if(r>=2)clear++
       if(r<4)continue
       n++;bump(tally,code[id])
       if(v.new)extra++
       if(v.range<80**2)main++
       if(v.range<36**2)local++
       if(abs(v.p.airSpeed)>.2){m++;if(!v.new)pre++}
     }
     series.push(n);moves.push(m);scheduled.push(inFrame);movingBefore.push(pre)
     nearby.push(main);street.push(clear);added.push(extra);close.push(local)
   }
   const quiet=series.map(n=>n>0)
   const gap=min(span,longestGap(quiet.concat(quiet)))
   return {drivers:drivers.length,matched,frame,inFrame:countStats(scheduled),clear:countStats(street),visible:countStats(series),
     moving:countStats(moves),incumbentMotion:countStats(movingBefore),within80:countStats(nearby),within36:countStats(close),
     newVehicles:countStats(added),gap,tally,blocked:Object.entries(blocks.tags).sort((a,b)=>b[1]-a[1]).slice(0,6)}
 }
 const old=test(before),current=before.length===now.length?old:test(now)
 if(!old.matched||!current.matched)flag('retained sightline',name,old.matched,current.matched)
 const row={name,ward,period,span,old,current}
 console.log(name,JSON.stringify({ward,span,n:[old.drivers,current.drivers],visible:[old.visible.mean,current.visible.mean],
   moving:[old.moving.mean,current.moving.mean],empty:[old.visible.empty,current.visible.empty],
   gap:[old.gap,current.gap],block:current.blocked.slice(0,2),matched:current.matched}))
 results.push(row)
}
for(const [name,from,at,fov,known,id,plate] of photos){
 const i=known??eyeWard(from),w=wards[i],[u,,v]=toLocal(w,from)
 const ahead=u<0?1:-1,bank=v<0?-1:1
 const pos=min(w[2]-12,max(12-w[2],u))
 study([name,from,at,fov,i,id,plate])
 study([name+'-street',world(w,pos,1.65,7.1*bank),world(w,pos+ahead*56,1.42,0),1.018,i])
}
writeFileSync('streetLens-'+theme+'.json',JSON.stringify({theme,results,triangles,queries,flags},null,2))
console.log(theme,{triangles,queries,issues:flags.length,flags})
if(flags.length)process.exitCode=1
