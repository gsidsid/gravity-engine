// Hosted only. Replay real addresses and clip each full loaded receiver
// corridor against measured kerbs, studs, crosswalks, steel and thresholds.
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {root,library,Works} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {corridors,carriageway}=await library('../urban/carriageways/plan.ts')
const {timetable,drive}=await library('../urban/carriageways/timetable.ts')
const {axleSeat}=await library('../urban/motorways/timetable.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {sills,paving}=await library('../urban/terraces.ts')
const {axles,rolling,spec}=await library('../urban/fleet/schedule.ts')
const {accessLots}=await library('access/routes.ts')
const {winterLots,registerWinterSeats}=await library('access/frostSites.ts')
const {palette,stop}=await library('../urban/pavement/surface.ts')
const {leadIn}=await library('kerbs/approachWear.ts')
const {skyline,doors,pocket,carriage,intersection}=await library('../urban/pavement/sections.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw),{wards}=city,theme=['alpine','badlands','ice'][city.gate[6]]
const go=f=>{for(;;){const q=f.next();if(q.done)return q.value}}
const masks=sills(city),kit=inventory(theme),scheme=palette(theme)
const streets={},seats=ward=>furnish(wards[ward],city,kit,true)
registerWinterSeats(streets,seats)
const source=readFileSync(new URL('urban/carriageways/dispatch.ts',root),'utf8')
assert.match(source,/local: true, deflection: p\.deflection/)
const flags=new Set(),fault=(key,what)=>{
 if(!flags.has(key)&&flags.size<20)console.log('FAIL',key,what)
 flags.add(key)
}
const running={y:0,grade:0}
const preload=axleSeat(running,0,23,1,false)
const center=running.y+preload
function faces(w,origin){
  const {pos:p,idx}=w.g,tri=[]
  const point=i=>[p[i*3],p[i*3+1]-origin,p[i*3+2]]
  for(let i=0;i<idx.length;i+=3){
    const a=point(idx[i]),b=point(idx[i+1]),c=point(idx[i+2])
    if(Math.min(a[1],b[1],c[1])>.19||Math.max(a[1],b[1],c[1])<-.035)continue
    tri.push({r:[a,b,c],lo:Math.min(a[0],b[0],c[0]),hi:Math.max(a[0],b[0],c[0]),l:Math.min(a[2],b[2],c[2]),h:Math.max(a[2],b[2],c[2])})
  }
  return tri
}
function height(tri,x,z){
  let h=-1
  for(const t of tri){
    if(x<t.lo-1e-7||x>t.hi+1e-7||z<t.l-1e-7||z>t.h+1e-7)continue
    const [a,b,c]=t.r,dx=x-a[0],dz=z-a[2],bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2]
    const den=bx*cz-bz*cx
    if(Math.abs(den)<1e-12)continue
    const u=(dx*cz-dz*cx)/den,v=(dz*bx-dx*bz)/den
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)h=Math.max(h,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]))
  }
  return h
}

function clip(ring,d,b,sign){
  const out=[]
  for(let i=0;i<ring.length;i++){
    const a=ring[i],v=ring[(i+1)%ring.length]
    const hit=(a[d]-b)*sign>=0
    if(hit)out.push(a)
    if(hit!==((v[d]-b)*sign>=0)){
      const f=(b-a[d])/(v[d]-a[d])
      out.push(a.map((k,j)=>k+(v[j]-k)*f))
    }
  }
  return out
}

const {streetBed}=await library('../urban/carriageways/dispatch.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {first,pitch,route,departures}=await library('../urban/motorways/timetable.ts')
const {coachSlot}=await library('mobility/workshop/identity.ts')
const {place}=await library('../urban/placements.ts')
const {coupeHalf}=await library('mobility/workshop/coupePlan.ts')
const file=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const code=file('citykit/mobility/motor/contact'),vehicle=file('urban/carriageways')
const start=code.indexOf('let capacity = 0'),end=code.indexOf('  return { place, commit,',start)
assert(start>0&&end>start)
const uploads={}
const mesh={subMeshes:[{}],setVerticesData(){},setIndices(){},updateVerticesData(k,v){uploads[k]=v}}
const src=stripTypeScriptTypes('function held(){'+code.slice(start,end)+'return {place,commit}}')
const quad=Function('mesh','coupeHalf','chassis','wheels','centers',src+';return held()')(mesh,coupeHalf,spec,rolling,axles)
assert.match(vehicle,/contact\.place\(matrix, 16 \* index, gauge, p\.bend, range, id, deflection\)/)
assert.match(vehicle,/patch\.place\(matrix,k\*16,gauge,0,range,id\)/)

let drawn=0
const count={theme,wards:0,passes:0,controlled:0,raisedStud:0,canopies:0,
 road:0,flat:0,crossing:0,shoulder:0,express:0,sloping:0,blocked:0,transitions:0,full:0,
 receiverMM:[Infinity,-Infinity],maxY:-Infinity,minY:Infinity}
const seatStart=vehicle.indexOf('function seat(')
const seatEnd=vehicle.indexOf('\n}',seatStart)
const orient=Function('place',stripTypeScriptTypes(vehicle.slice(seatStart,seatEnd+2))+';return seat')(place)
function via(p,id,slot,amount,d=25){
 const matrix=new Float32Array(16)
 orient(matrix,0,p)
 const preload=p.deflection??0
 quad.place(matrix,0,id,p.bend,d,slot,preload,amount)
 quad.commit()
 const stamp=uploads.contactBed[0],y=uploads.position
 const compact=(id===0||id===4)&&slot!==17
 const permit=Boolean(amount&&d<36**2&&preload===.0119&&compact&&!matrix[1]&&!matrix[9])
 const t=Math.max(0,Math.min(1,(36**2-d)/(36**2-12**2)))
 const expected=permit?amount*t*t*(3-2*t):0
 if(Math.abs(stamp-expected)>1e-6)fault('bad condition',[id,slot,stamp,expected])
 if(!permit)count.blocked++
 if(stamp>=.99999)count.full++
 else if(stamp>0)count.transitions++
 count.passes++
 const vertices=[]
 for(let c=0;c<4;c++){
   if(uploads.contactBed[c]!==stamp)fault('wedge',c)
   const x=spec[id][1]*.5+.68,z=(slot===17?coupeHalf:spec[id][0]*.5)+.68
   const k=3*c
   const lift=.008+preload-.0069*expected
   const datum=matrix[13]+matrix[1]*(c&1?x:-x)+matrix[9]*(c&2?z:-z)+matrix[5]*lift
   // At 2,295 m a single Float32 step is 0.24414 mm. Require the
   // exact uploaded value, including correct rounding on high terrain.
   const expectedY=Math.fround(datum)
   if(y[k+1]!==expectedY)fault('basis',[slot,c,y[k+1],expectedY,datum])
   if(stamp>0){
      const mm=1000*(y[k+1]-p.y-.0115)
      count.receiverMM[0]=Math.min(count.receiverMM[0],mm)
      count.receiverMM[1]=Math.max(count.receiverMM[1],mm)
      if(mm<1.31||mm>8.59)fault('clearance',mm)
      vertices.push([y[k],y[k+2]])
   }
 }
 return vertices
}
for(const [grade,bank] of [[0,0],[.015,0],[0,-.02],[.014,.128]])
 for(const id of [0,1,4])for(const slot of id===0?[0,10,17]:[id])
  for(const deflection of [0,.006,.0119])for(const distance of [0,12,15,23,32,35,36,100])
   via({x:21,y:924.9885,z:11,dx:.6,dz:.8,bend:0,grade,bank,deflection},id,slot,1,distance**2)
function checkSpan(tris,lo,hi,zmin,zmax,tag){
 let area=0
 for(const t of tris){
  if(t.h<=zmin||t.l>=zmax||t.hi<=lo||t.lo>=hi)continue
  let ring=clip(clip(clip(clip(t.r,0,lo,1),0,hi,-1),2,zmin,1),2,zmax,-1)
  if(ring.length<3)continue
  let signed=0
  for(let i=0;i<ring.length;i++){
   const p=ring[i],q=ring[(i+1)%ring.length]
   signed+=p[0]*q[2]-p[2]*q[0]
  }
  if(Math.abs(signed)<1e-9)continue
  count.controlled++
  const peak=Math.max(...ring.map(r=>r[1]))
  if(peak>.0001)fault(tag+' raised',ring)
  count.maxY=Math.max(count.maxY,peak)
  if(peak<-.0001)continue
  count.minY=Math.min(count.minY,peak)
  area+=Math.abs(signed)*.5
 }
 const expected=(hi-lo)*(zmax-zmin)
 if(area<expected*.99998)fault(tag+' incomplete',[area,expected,lo,hi,zmin,zmax])
}
const seen=new Map()
function page(i){
  const w=wards[i],u=w[2],v=w[3],use=w[10]-4,mask=masks[i]
  count.wards++
  for(const lod of [0,1,2]){
    let pieces=[]
    function add(draw,x0=0,c=1,sx=1,sz=1){
      const g=new Works()
      draw(g)
      const p=g.g.pos
      for(let t=0;t<p.length;t+=3){
        p[t]=x0+c*sx*p[t]
        p[t+2]*=c*sz
      }
      const shape=faces(g,0)
      for(const q of shape){
        if(q.h< -6.5||q.l>6.5)continue
        for(const p of q.r)if(p[1]>.009&&Math.abs(p[2])<.15)count.raisedStud++
        pieces.push(q)
      }
      drawn++
    }
    if(!lod)add(g=>skyline(g,scheme,use,false),0,1,u/168,v/102)
    if(lod===1){
      const long=u-Math.max(pocket(mask&3),pocket((mask>>2)&3))>leadIn
      const start=long?leadIn:stop
      add(g=>intersection(g,scheme,long))
      for(const sign of [-1,1]){
        const end=mask>>(sign<0?2:0)&3,bay=pocket(end)
        add(g=>carriage(g,scheme),sign*start,sign,(u-start-bay)/100)
        if(bay)add(g=>doors(g,scheme,end),sign*(u-bay),sign)
      }
    }
    if(lod===2){
      const lots=accessLots(city,w)
      const blocks=theme==='ice'?winterLots(streets,city,i,lots):lots
      add(g=>paving(g,theme,u,v,mask,false,use,blocks,w[11]))
    }
    // Entire envelope for eligible streetBed poses, including yaw,
    // single-precision storage at the city edge and its easing zone.
    const span=u-32.7
    for(const side of [-1,1]){
      const low=side>0?.48:-4.22,high=side>0?4.22:-.48
      checkSpan(pieces,-span,span,low,high,'street '+[i,lod,side])
      for(const x of [-17.395,-16.12,-13.283,-4,0,4,13.283,16.12,17.395]){
        for(const z of [.49,1.28,1.636,2.35,3.064,4.21]){
          const y=height(pieces,x,z*side)
          if(Math.abs(y)>.0001)fault('marking '+[i,lod,x,z,side],y)
        }
      }
    }
  }
  for(const seat of seats(i))if(seat.piece.id.startsWith('shelter ')){
    count.canopies++
    for(const detail of [true,false]){
      const g=new Works()
      seat.piece.build(g,detail)
      const s=Math.sin(seat.turn*Math.PI/2),c=Math.cos(seat.turn*Math.PI/2)
      const p=g.g.pos
      for(let n=0;n<p.length;n+=3){
       const z=seat.z+c*p[n+2]-s*p[n]
       if(Math.abs(z)<4.22&&p[n+1]+seat.y<.022)fault('bus apron '+i,z)
      }
    }
  }
}
const list=go(corridors(city,masks))
assert(list.length)
const selected=new Set()
for(const f of [v=>v.length,v=>-v.length,v=>-v.blocks.length,
 v=>Math.min(...v.blocks.map(b=>wards[b.ward][2]))]){
  for(const line of list.slice().sort((q,p)=>f(q)-f(p)).slice(0,4))selected.add(line)
}
for(let k=0;k<38;k++)selected.add(list[Math.floor((k+.25)/38*list.length)])
// Explicitly include the crossing in #337b and every mask/use family.
if(theme==='badlands'){
 const actual=list.find(line=>line.blocks.some(t=>t.ward===931))
 if(actual)selected.add(actual)
}
for(const line of selected){
  const stations=new Map()
  for(const {ward} of line.blocks){
    const w=wards[ward],key=(masks[ward]&15)*2+Number(!!(w[11]&2))
    if(!seen.has(key)||theme==='badlands'&&ward===931){
      seen.set(key,ward)
      page(ward)
    }
    if(w[11]&2)stations.set(ward,seats(ward).filter(q=>q.piece.id.startsWith('shelter ')).map(q=>({at:q.x,side:Math.sign(q.z)})))
    for(const sign of [-1,1]){
      const [x,z,u,,y,,c,s]=w
      const pose=(a,b)=>({x:x+a*c+b*s,z:z-a*s+b*c,y:y-.0115,grade:0,bend:0,dx:sign*c,dz:-sign*s})
      for(const k of [0,-16.12,16.12,13.283,17.395,-4,4]){
        const a=pose(k,2.35*sign)
        if(u>Math.abs(k)+44&&streetBed(wards,line,a)<.9999)fault('missing through bed',[ward,u,k])
        if(streetBed(wards,line,pose(k,3.918*sign)))fault('bus shoulder',ward)
        if(streetBed(wards,line,pose(k,5.91*sign)))fault('kerb',ward)
        if(streetBed(wards,line,pose(k,0)))fault('cat eye',ward)
        if(streetBed(wards,line,pose(sign*(u-32),2.35*sign)))fault('end',ward)
      }
    }
  }
  const paths=[false,true].map(back=>carriageway(wards,line,stations,back))
  const roster=go(timetable(wards,line,paths)),tracks=new Set()
  for(const driver of roster){
   const {arrival,duration,id,track,number}=driver.trip
   if(tracks.has(track)||!(id===0||id===4))continue
   tracks.add(track)
   for(let k=0;k<arrival.length-1;k++)for(const f of [0,.37,.84]){
    const t=driver.time+(arrival[k]+f*(arrival[k+1]-arrival[k]))/duration*driver.period
    const p=drive(driver,t)
    const bed=p.deflection===.0119?streetBed(wards,line,p):0
    count.road++
    if(p.grade)count.sloping++
    if(track.mode[k]===1||track.mode[k]===2)count.shoulder++
    const corners=via(p,id,coachSlot(id,number,false),bed)
    if(!bed)continue
    count.flat++
    let resolved=false
    for(const {ward} of line.blocks){
      const [x,z,u,,y,,c,s]=wards[ward]
      const project=(a,b)=>[(a-x)*c-(b-z)*s,(a-x)*s+(b-z)*c]
      const [a,b]=project(p.x,p.z)
      if(Math.abs(a)>=u-36||Math.abs(Math.abs(b)-2.35)>.126||Math.abs(p.y+.0115-y)>.00016)continue
      for(const [X,Z] of corners){
        const [q,r]=project(X,Z)
        if(Math.abs(q)>u-32.7||Math.abs(r)<.48||Math.abs(r)>4.22)fault('clip street',[q,r,a,b])
      }
      if(Math.abs(a)<5.18)count.crossing++
      resolved=true
      break
    }
    if(!resolved)fault('unverified ground',p)
   }
  }
}

// The skin and all shoulder fittings separately, including the tapered
// merge and steel works sections. A 1.724 m half-field includes the
// 3.13 * .016 m diagonal and 23 mm reserve for shear and rounding.
for(const lod of [0,1,2])for(const [merge,works] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
 const mesh=new Works()
 deck(mesh,theme,lod,merge,works)
 const tri=faces(mesh,0)
 for(const hand of [-1,1])for(const k of [0,1,2]){
  const z=hand*(first+pitch*k)
  checkSpan(tri,-17.9999,17.9999,z-1.724,z+1.724,'deck '+[lod,merge,works,hand,k])
 }
}
function inspect(path,car,range){
 const {p,id,number,contactBed=0,deflection=0}=car
 if(!contactBed)return
 count.express++
 const slot=coachSlot(id,number,true),corners=via({...p,deflection},id,slot,contactBed,range)
 if(!corners.length)return
 const {road,c,s}=path,i=p.chord,a=road[i-1],b=road[i]
 const advance=(b[0]-a[0])*c-(b[2]-a[2])*s
 const rise=(b[0]-a[0])*s+(b[2]-a[2])*c
 if(Math.abs(rise)>.003)fault('curved A1',rise)
 for(const [x,z] of corners){
  const u=(x-a[0])*c-(z-a[2])*s
  const v=(x-a[0])*s+(z-a[2])*c-rise*(u/advance)
  const distance=path.intervals[i-1]+u
  if(u<=0||u>=advance||Math.min(distance,path.length-distance)<18)fault('portal',[u,advance,distance])
  if(Math.min(...[0,1,2].map(k=>Math.abs(Math.abs(v)-first-pitch*k)))>1.724)fault('stud',[v,u,contactBed])
 }
}
const seenA1={routes:0,near:0}
for(const road of city.motorways??[]){
 const path=route(city,road)
 const run=departures([path],{visible:()=>true},()=>{},()=>{})
 seenA1.routes++
 for(const t of [0,31,60.3,77.25,107.9,232]){
   const eye={x:path.x,y:path.y,z:path.z}
   const cars=run(t,eye)
   for(const car of cars){
     if(car.range<36**2){seenA1.near++;inspect(path,car,car.range)}
     else if(car.contactBed)fault('far opt-in',car.range)
   }
 }
}
const frames={}
// Measured using the metadata of #337b fleet-vesper-road and #330i
// fleet-ordo-profile. Rebuild the exact same eye in car coordinates.
const shots={
  10:{w:1456,center:[865.4812603199953,431.9885,-6015.008574421347],fov:.8853715777941633,
    tangent:[.6075719279401185,.7942646614190558],
    from:[869.390743530379,432.6784586,-6017.715643184189],
    at:[865.5298660742304,432.70423999999997,-6014.945033248433]},
  4:{w:1264,center:[-10464.878707209802,827.9885,-1421.2929436024965],fov:.8664014715104863,
    tangent:[.11273935162400785,-.9936245964122459],
    from:[-10460.253327337445,829.297595,-1420.006347104228],
    at:[-10464.887726357932,828.88436,-1421.2134536347835]}
}
function camera(id){
  const {w,center,tangent:[dx,dz],from,at,fov}=shots[id]
  const local=v=>{
    const [x,y,z]=v.map((p,i)=>p-center[i])
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),fov,w]
}
for(const [id,spot] of Object.entries(shots)){
 const [x,y,z]=spot.center
 const p={x,y,z,dx:spot.tangent[0],dz:spot.tangent[1],grade:0,bend:0,deflection:.0119}
 if(theme==='badlands'&&id==='10'){
   const bed=Math.max(...list.map(line=>streetBed(wards,line,p)))
   frames.vesper=bed
   if(bed<.99)fault('337b through lane',bed)
 }
 if(theme==='ice'&&id==='4'){
   const frame={x,y,z}
   let close=Infinity,bed=0
   for(const road of city.motorways??[]){
    const path=route(city,road),run=departures([path],{visible:()=>true},()=>{},()=>{})
    const next=run(0,frame)
    for(const car of next)if(car.range<close){close=car.range;bed=car.contactBed??0}
   }
   frames.ordo={distance:Math.sqrt(close),bed}
   if(close<.02&&bed<.99)fault('330i A1 straight',bed)
 }
}
console.log(JSON.stringify({count,drawn,seenA1,frames}))
writeFileSync('wheelsetGround.json',JSON.stringify({count,drawn,seenA1,frames,flags:[...flags]},null,2))
assert(count.minY>-.0001&&count.raisedStud>0&&count.full&&count.flat&&count.crossing&&count.transitions)
if(seenA1.routes)assert(count.express>0,'express samples missing')
assert.equal(flags.size,0)
