// THEMES=alpine node tools/capital/dispatch/railLock.mjs seatplan/live.json
// Use the finished 36 m deck including its thermal chart, taper and arch.
// Placements below are the car and observer logs of flights 306 and 307.
import { readFileSync } from 'node:fs'
import { Works,library } from '../terrace/load.mjs'
const {deck}=await library('../urban/motorways/deck.ts')
const {fleet}=await library('../urban/fleet.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bend,profiles}=await library('mobility/ordinary/curvature.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {orbits}=await library('orbits/survey.ts')
const {paving}=await library('orbits/alignment.ts')
const {reach,bank}=await library('lifts/survey.ts')
const {mastSchedule}=await library('roadlights/survey.ts')
const {dot,cross,unit,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {abs,hypot,min,max,round}=Math
const key=x=>+x.toFixed(5),issues=new Map()
const check=(ok,tag,...sample)=>{if(!ok&&!issues.has(tag))issues.set(tag,sample)}
const cuts={
 alpine:[-15.33,-10.78,-5.98,-1.38,3.84,8.64,13.94],
 ice:[-14.96,-10.44,-6.06,-2.49,2.01,6.51,10.21,14.68],
 badlands:[-16.3,-11.21,-7.09,-1.71,3.51,6.94,11.29,15.4],
}
const offset=(code,x)=>{
  const path=bend(code)?.rows
  if(!path)return 0
  let j=1
  while(j+1<path.length&&path[j].x<x)j++
  const a=path[j-1],b=path[j]
  return a.offset+(b.offset-a.offset)*(x-a.x)/(b.x-a.x)
}
const stats={decks:0,rays:0,studs:0,studFaces:0,bays:0,joints:0,openings:0,poles:0,shots:0}
function formed(theme,lod,code,open,repair){
  const w=new Works()
  deck(w,theme,lod,open,repair,code)
  const ready=prepareWorks(w,false,true)
  let done
  do done=ready.next();while(!done.done)
  const {data:{position:p,normal:n,indices:ix},panel}=done.value
  const point=i=>p.slice(i*3,i*3+3)
  const label=[theme,lod,code,open,repair].join('/')
  const proof=(ok,msg,...v)=>check(ok,label+' '+msg,...v)
  const dim=theme==='ice'?200:theme==='alpine'?192:208
  stats.decks++
  if(open||repair)stats.openings++
  const faces=[]
  for(let i=0;i<ix.length;i+=3){
    const a=point(ix[i]),b=point(ix[i+1]),c=point(ix[i+2])
    if(a[1]<-.001||abs(a[2])>.8)continue
    const k=ix[i],dx=sub(b,a),dy=sub(c,a)
    const lo=min(a[0],b[0],c[0]),hi=max(a[0],b[0],c[0])
    faces.push({k,a,dx,dy,lo,hi})
    if(round(panel[k*4])===dim+4){
      for(const q of [a,b,c]){
        const z=q[2]-offset(code,q[0])
        // The signed median chart also coats the raised ceramic-stud
        // casings, 519 mm off axis, on the wearing course itself.
        if(abs(z)>.44002&&q[1]<.043){
          stats.studFaces++
          proof(lod===2&&abs(abs(z)-.519)<.05802&&abs(q[0]-12*round(q[0]/12))<.09702&&
            q[1]<=.04002,'stud beyond skid seat',...q)
        }else proof(abs(z)<.44002&&q[1]<=1.05002,'hardware beyond envelope',...q)
      }
    }
  }
  function surface(x,s,v,top=false){
    const j=top?2:1,k=top?1:2,z=offset(code,x)
    if(top)v=v*s+z
    let best=-Infinity,stock,tag
    for(const f of faces){
      if(f.lo>x||f.hi<x||n[f.k*3+k]*(top?1:s)<.03)continue
      const {a,dx,dy}=f,D=dx[0]*dy[j]-dy[0]*dx[j]
      if(abs(D)<1e-13)continue
      const m=((x-a[0])*dy[j]-(v-a[j])*dy[0])/D,l=((v-a[j])*dx[0]-(x-a[0])*dx[j])/D
      if(min(m,l,1-m-l)<-1e-6)continue
      const d=a[k]+dx[k]*m+dy[k]*l,value=top?d:s*(d-z)
      if(value>best){best=value;stock=panel[4*f.k+2];tag=round(panel[4*f.k])-dim}
    }
    stats.rays++
    return {best,stock,tag}
  }
  for(const s of [-1,1]){
    for(const x of [-17.963,-17.901,-17.878,-17.834,-17.788,-17.713,-10,0,10,17.99]){
      for(const v of [.001,.117,.212]){
        const q=surface(x,s,v,true)
        proof(abs(q.best-1.05)<.00002,'lamp support',s,x,v,q)
        if(x> -17.887&&x< -17.813)proof(q.stock===67,'thermal bed',s,x,v,q)
      }
    }
    for(const x of [-17.879,-17.855,-17.816]){
      const mouth=surface(x,s,.269)
      proof(abs(mouth.best-.407)<.00001&&mouth.stock===67,'collector seal',s,x,mouth)
      if(lod===2){
        const boot=surface(x,s,.62)
        proof(abs(boot.best-.2875)<.00002&&boot.stock===67,'movement boot',s,x,boot)
      }
      stats.joints++
    }
    for(const [i,x] of cuts[theme].entries()){
      for(const [y,depth] of [[.531,.326],[.689,.335],[.857,.271]]){
        const q=surface(x+.004,s,y)
        const d=lod===2?depth:y<.8?.312:.271
        proof(abs(q.best-d)<.00003,'loose strap',x,s,y,d,q)
        if(y>.8)proof(q.tag===4,'missed median treatment',s,x,q)
        if(lod===2&&y<.8)stats.studs++
      }
      // At the base of the sliding slot, the actuator has to bear
      // directly on a steel land, even in a reverse bend.
      const land=surface(x+.039,s,.573)
      proof(abs(land.best-.312)<.00003&&land.tag===4,'missing land',x,s,land)
      if((i+(s>0?1:0))%2===1){
        const t=surface(x+.047,s,.268)
        proof(t.best>.289&&t.best<.321,'collector blocked',s,x,t)
      }
    }
    let closed=0,open=0
    for(let j=0;j<177;j++){
      const x=-17.639+j*.199
      const bay=surface(x,s,.852)
      if(bay.best>.275){closed++;stats.bays++}
      else if(abs(bay.best-.209)<.0002)open++
    }
    proof(closed>19&&open>73,'lost service rhythm',s,closed,open)
    for(const x of [-12,0,12]){
      const lens=surface(x+.019,s,.651)
      // The flat 311 mm lens spans the bend tangent at x=0. Its own
      // chord is defined by its two actual ends, not the web behind.
      const f=(.1555+.019)/.311
      const bow=(1-f)*offset(code,x-.1555)+f*offset(code,x+.1555)
      const expected=.3665+s*(bow-offset(code,x+.019))
      proof(abs(lens.best-expected)<.00002&&lens.stock===77,'covered reflector',x,s,lens.best,expected,lens.stock)
    }
  }
}
for(const theme of themes)for(const lod of [1,2]){
  for(const code of [0,-3,3,-7,7])formed(theme,lod,code,0,0)
  for(const hand of [-1,1]){
    formed(theme,lod,0,hand,0)
    formed(theme,lod,0,0,hand)
  }
}
const refs={
 alpine:[
  [5100,[8710.373680,510.014,8454.836652],[8703.932581,511.482126,8455.937419],[8710.322135,510.90986,8454.897833],.70417,4,[-.644314375319,.764760737589]],
  [5100,[9040.572574,510.014,8038.264781],[9037.347317,511.323095,8034.708494],[9040.622619,510.90986,8038.202367],.866401,4,[-.625561130668,.780175154563]],
 ],
 badlands:[[3546,[8224.518616,360.014,6662.373015],[8221.670971,361.197034,6658.549915],[8224.448567,360.90986,6662.411657],.864539,11,[-.875604691072,.483028389406]]],
 ice:[[4317,[-10464.878707,828.014,-1421.292944],[-10460.253327,829.323095,-1420.006347],[-10464.887726,828.90986,-1421.213454],.8664,4,[.112739351624,-.993624596412]]],
}
function view(city,theme,[ward,car,eye,aim,fov,id,[tx,tz]]){
  const orbit=orbits(city),lights=mastSchedule(city)
  const d=unit(sub(aim,eye)),right=unit(cross(d,[0,1,0])),up=cross(right,d),f=355.5/Math.tan(fov*.5)
  // These four recorded views have zero bank and grade. Project each
  // face of the real fleet mesh, including the wheels and mirrors, then
  // test rays against reciprocal depth. An axis-aligned vehicle box hid
  // exposed work above the bonnet and below the boot on Frost.
  const body=new Works()
  fleet(body,theme,id,2)
  const {pos,idx}=body.g,projected=[],bands=Array.from({length:711},()=>[])
  check(idx.length>12000,'missing body '+theme,id)
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],z=pos[i+2]
    const v=sub([car[0]+tz*x+tx*z,car[1]+pos[i+1],car[2]-tx*x+tz*z],eye)
    const depth=dot(d,v)
    check(depth>0,'body beyond near plane '+theme,id)
    projected.push([632+f*dot(right,v)/depth,355.5-f*dot(up,v)/depth,1/depth])
  }
  for(let i=0;i<idx.length;i+=3){
    const a=projected[idx[i]],b=projected[idx[i+1]],c=projected[idx[i+2]]
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-v[0]*u[1]
    if(abs(D)<1e-8)continue
    const tri={a,u,v,D,l:min(a[0],b[0],c[0]),r:max(a[0],b[0],c[0])}
    const j=max(0,Math.floor(min(a[1],b[1],c[1]))),k=min(710,Math.floor(max(a[1],b[1],c[1])))
    for(let h=j;h<=k;h++)bands[h].push(tri)
  }
  function behind(px,py,depth){
    for(const {a,u,v,D,l,r} of bands[Math.floor(py)]){
      if(px<l||px>r)continue
      const x=px-a[0],y=py-a[1]
      const b=(x*v[1]-y*v[0])/D,c=(y*u[0]-x*u[1])/D
      if(min(b,c,1-b-c)>=-1e-8&&a[2]+b*u[2]+c*v[2]>1/depth)return true
    }
    return false
  }
  const sill=sub([car[0],car[1]+.608,car[2]],eye)
  check(behind(632+f*dot(right,sill)/dot(d,sill),355.5-f*dot(up,sill)/dot(d,sill),40),
    'missed vehicle '+theme,id)
  let found=0,peak=0,visible=0,hardware=0,service
  const poses=[]
  for(const road of city.motorways){
    // ordoLens and namiLens log ward array indices, not the one-based
    // owner field in the source survey.
    if(road[0][3]-1!==ward||abs(road[0][1]+.014-car[1])>.001)continue
    const [,,,,,,c,s]=city.wards[ward],bends=profiles(road,c,s),lifts=bank(city,road)
    const seats=lights.get(road).flat()
    const closest=seats.reduce((best,p)=>min(best,hypot(p.x-car[0],p.z-car[2])),Infinity)
    const gaps=seats.slice(1).map((p,i)=>p.station-seats[i].station)
    stats.poles+=seats.length
    console.log('ward',ward,'masts',seats.length,'low',seats.filter(p=>p.low).length,
      'nearest',key(closest),'interval m',key(min(...gaps)),key(max(...gaps)))
    for(let i=1;i<road.length;i++){
      const a=road[i-1],b=road[i],dx=b[0]-a[0],dz=b[2]-a[2],span=hypot(dx,dz)
      const across=(car[0]-a[0])*s+(car[2]-a[2])*c,along=(car[0]-a[0])*c-(car[2]-a[2])*s
      const sweep=dx*c-dz*s
      if(sweep<1||along<0||along>sweep)continue
      const dist=across-(dx*s+dz*c)*along/sweep
      if(![2.42,6.18,9.94].some(v=>abs(abs(dist)-v)<.002))continue
      found++
      const join=orbit.joins.get(road)?.get(i)
      const slots=join&&orbit.openings.has(join)?paving(join,span,false):undefined
      const count=slots?.length??max(1,round(span/36)),hand=Math.sign(dist)
      for(let k=0;k<count;k++){
        let lo=(slots?slots[k].start:k/count)*span,hi=(slots?slots[k].finish:(k+1)/count)*span
        if(lifts&&i===1&&!k)lo+=reach
        if(lifts&&i===road.length-1&&k===count-1)hi-=reach
        const world=(x,y,v)=>{
          const f=(lo+(hi-lo)*(x+18)/36)/span,h=hand*v+offset(bends[i],x)
          return [a[0]+dx*f+s*h,a[1]+y,a[2]+dz*f+c*h]
        }
        if(along/sweep*span>=lo&&along/sweep*span<=hi){
          const x=(along/sweep*span-lo)/(hi-lo)*36-18
          if(!service){
            const p=cuts[theme].reduce((a,b)=>abs(a-x)<abs(b-x)?a:b)
            service=[world(p-1.396,1.178,2.123).map(key),world(p,.625,.281).map(key),.604]
          }
          console.log('registered deck',{theme,ward,i,k,x:key(x),metres:key(hi-lo),lane:key(dist)})
        }
        for(let j=0;j<360;j++){
          const x=-17.95+j*.1,y=.811
          const p=world(x,y,.267),v=sub(p,eye),depth=dot(d,v)
          if(depth<.3||depth>54)continue
          const px=632+f*dot(right,v)/depth,py=355.5-f*dot(up,v)/depth
          if(px<1||px>1263||py<1||py>710||behind(px,py,depth))continue
          visible++
          if(cuts[theme].some(z=>abs(z-x)<.094)||abs(x+17.85)<.127){
            hardware++
            peak=max(peak,f*.442/depth)
            if(poses.length<3)poses.push([key(x),key(px),key(py)])
          }
        }
      }
    }
  }
  stats.shots++
  check(found&&visible>0&&hardware&&peak>9,'camera registration '+ward+' '+car[0],found,visible,hardware,peak)
  console.log('unobstructed 10 cm stations',{visible,hardware,peak:key(peak),poses,service})
}
for(const path of process.argv.slice(2)){
  const raw=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(raw.capital??raw)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  for(const ref of refs[theme])view(city,theme,ref)
}
if(process.argv.length>2)check(stats.shots>0,'missing registered plan')
console.log(stats,'flags',issues.size,[...issues].slice(0,18))
if(issues.size)process.exitCode=1
