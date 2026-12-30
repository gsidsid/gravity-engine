// Run under Node 24 with the hosted terrace loader. The first pass is a
// measurement of the incoming road, not a comparison against a nominal car.
import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {root,Works,library} from '../terrace/load.mjs'
const {fleet,rolling,axles,spec}=await library('../urban/fleet.ts')
const {chassis,coachSlot}=await library('mobility/workshop/identity.ts')
const {gate}=await library('../urban/motorways/gates.ts')
const {first,pitch}=await library('../urban/motorways/timetable.ts')
const {deck}=await library('../urban/motorways/deck.ts')
const {street,threshold,carriage}=await library('lifts/steel.ts')
const {offset,dock,stroke,pocket,supply}=await library('lifts/survey.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const report=[],issues=[]
const mm=n=>Number((1000*n).toFixed(4))
const check=(ok,text)=>{if(!ok)issues.push(text)}
const PI=Math.PI, tau=2*PI
const slots=[0,4,9,10,11,12,17],lanes=[-1,1].flatMap(s=>[0,1,2].map(k=>s*(first+k*pitch)))
const far=[offset,-offset]
const lugs=Array.from({length:360},(_,i)=>[Math.cos(i*PI/180),Math.sin(i*PI/180)])
for(const id of [0,4])for(let k=1;k<=230;k++)check(slots.includes(coachSlot(id,k,true)),'uncovered compact '+id+'/'+k)
// A rotation about X then a yaw about Y leaves the rolling vertical support
// function invariant under steer, including reverse, lock and the zero pose.
function rollingMesh(theme,lod,slot){
  const w=new Works(),id=chassis(slot)
  const [r,track]=rolling[id]
  assert([0,4].includes(id))
  fleet(w,theme,slot,lod)
  const p=w.g.pos,roll=new Uint8Array(p.length/3)
  const sample={theme,lod,slot,tracks:[],parts:p.length/3,low:0}
  let high=0,low=Infinity,body=Infinity
  for(const z of axles[id])for(const side of [-1,1]){
    const bands=w.uniforms.filter(([a,b,g,h])=>side*p[3*a]>0&&Math.abs(g+32+z)<1e-7&&Math.abs(h-r*.25)<1e-7)
    assert.equal(bands.length,1,theme+'/'+lod+'/'+slot+' wheel')
    const [a,b]=bands[0],angles=new Set(),lands=new Map()
    let radius=0,inner=1,outer=0
    roll.fill(1,a,b)
    for(let j=a;j<b;j++){
      const x=p[j*3]*side,y=p[3*j+1]-r,t=p[3*j+2]-z,d=Math.hypot(y,t)
      radius=Math.max(radius,d)
      if(d<r-.016)continue
      const key=y.toFixed(7)+'/'+t.toFixed(7)
      if(!lands.has(key))lands.set(key,[y,t])
      if(d<r-.000002)continue
      angles.add(+Math.atan2(t,y).toFixed(7))
      inner=Math.min(inner,x)
      outer=Math.max(outer,x)
    }
    assert.ok(angles.size>=10,'missing running land '+[slot,lod,z,side])
    const az=[...angles].sort((a,b)=>a-b)
    const largest=Math.max(...az.map((t,i)=>(az[i+1]??az[0]+tau)-t))
    const limit=r*(1-Math.cos(largest*.5))
    let best=1,worst=-1
    for(const [c,s] of lugs){
      let floor=1
      for(const [y,t] of lands.values())floor=Math.min(floor,r+y*c-t*s)
      best=Math.min(best,floor);worst=Math.max(worst,floor)
    }
    low=Math.min(low,r-radius);high=Math.max(high,limit)
    sample.tracks.push({z,side,track,inner,outer,n:az.length,best:mm(best),worst:mm(worst),limit:mm(limit),radius:mm(radius)})
    check(radius<=r+.00001&&radius>=r-.00001,'radius '+[theme,slot,lod,z,side,r,radius])
    check(worst<=limit+.00001,'support '+[theme,slot,lod,z,side,worst,limit])
  }
  for(let j=0;j<roll.length;j++)if(!roll[j])body=Math.min(body,p[3*j+1])
  check(body>.051,'fixed clearance '+[theme,lod,slot,body])
  Object.assign(sample,{low:mm(low),high:mm(high),body:mm(body)})
  return sample
}
// Exact convex clipping, so even the lip of a one-millimetre joint is
// measured. Check the complete +/-1.06 m swept envelope, not a centre ray.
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
function surface(theme,lod,name,draw,left,right,tracks=lanes,y=0,coverage=true){
  const w=new Works()
  draw(w,theme,lod)
  const tri=faces(w,y)
  let high=-Infinity,low=Infinity,witness=[],minimum=[],tested=0,gaps=0,over=[Infinity,-Infinity]
  for(const lane of tracks){
    const strip=tri.filter(t=>t.lo<right+1e-7&&t.hi>left-1e-7&&t.l<lane+1.06&&t.h>lane-1.06)
    for(const t of strip){
      let r=clip(clip(t.r,0,left,1),0,right,-1)
      r=clip(clip(r,2,lane-1.06,1),2,lane+1.06,-1)
      for(const v of r){
        if(v[1]>high){high=v[1];witness=v}
        if(v[1]>.00001){over[0]=Math.min(over[0],v[0]);over[1]=Math.max(over[1],v[0])}
      }
    }
    if(!coverage)continue
    // End sections are the shoulder to shoulder joins. Include both end
    // caps, all four thermal cut boundaries and 181 samples per tyre.
    const xs=new Set([left+.00001,right-.00001,...Array.from({length:181},(_,i)=>left+(i+.5)*(right-left)/181)])
    if(left===-18)for(const x of [-17.999,-17.976,-17.931,-17.926,-17.914,-17.887,-17.86,-17.813,-17.801,-17.779,-17.7])xs.add(x)
    for(const side of [-1,1])for(const x of xs)for(const patch of [-.069,0,.069]){
      const z=lane+side*.714+patch,y=height(strip,x,z)
      tested++
      if(y<-.0201)gaps++
      if(y<low){low=y;minimum=[x,y,z]}
    }
  }
  return {name,lod,high:mm(high),low:mm(low),witness,minimum,over,tested,gaps}
}

for(const theme of themes){
  const wheels=[],roads=[]
  for(const lod of [0,1,2]){
    for(const slot of slots)wheels.push(rollingMesh(theme,lod,slot))
    const draw=(name,fn,left=-18,right=18,tracks=lanes,origin=0,coverage=true)=>{
      const s=surface(theme,lod,name,fn,left,right,tracks,origin,coverage)
      roads.push(s);return s
    }
    const ordinary=(name,...args)=>draw(name,(g,t,d)=>deck(g,t,d,...args))
    ordinary('plain')
    for(const side of [-1,1]) {
      ordinary('splice'+side,0,side)
      ordinary('merge'+side,side)
      for(const code of [1,2,3,4,5,6,7])ordinary('arc'+side*code,0,0,side*code)
      for(const [i,scar] of ['scrub','patch','seam'].entries()){
        ordinary('scar'+side+'/'+scar,0,0,0,{hand:side,seed:9477+i*9,scar,damage:['dent','splice','none'][i],freight:true})
      }
    }
    for(const s of roads.filter(s=>s.lod===lod)){
      check(s.high<=.01&&s.gaps===0,'running surface '+JSON.stringify(s))
    }
    const grates=draw('detector',gate,3,29,lanes,0,false)
    const near=draw('lift-detector',(g,t,d)=>gate(g,t,d,true),3,29,lanes,0,false)
    const lip=draw('edge',threshold,stroke+pocket,12.8,far)
    const inside=draw('inside',threshold,.01,12.8,lanes.filter(z=>Math.abs(z)<9))
    const carrier=draw('carriage',carriage,-2.8,3.32,[0])
    const underneath=draw('bottom',street,stroke+pocket,supply+1.61,far,dock)
    console.log(theme,lod,'fixed minimum mm',Math.min(...wheels.filter(w=>w.lod===lod).map(w=>w.body)),
        'largest gaps mm (spin)',wheels.filter(w=>w.lod===lod).map(w=>w.slot+'='+w.high).join(' '),
        'grate/carrier/lip/inboard/landing mm',grates.high,near.high,carrier.high,lip.high,inside.high,underneath.high)
    for(const s of [lip,inside,carrier,underneath])check(!s.gaps,'missing support '+JSON.stringify(s))
  }
  const under=wheels.reduce((n,w)=>n+w.tracks.length,0)
  const tested=roads.reduce((n,s)=>n+s.tested,0)
  console.log(theme,under,'rolling groups',under*lugs.length,'spin steps',roads.length,'surfaces',tested,'wheel rays')
  report.push({theme,wheels,roads})
}

// Loaded support sweep. Replay the production roller, axle pitch and
// receiver through both portals, exits and lift landings. The nearest point
// of the circular support is a lower bound for every spun polygon chord.
const road=await library('../urban/motorways/timetable.ts')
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
const mat=new Float32Array(16)
function probeProfile(theme,lod,mode){
  const down=mode==='lower',lift=mode!=='plain',height=571
  const features=[[0,24,0]]
  function append(draw,dx,z,y=0){
    const w=new Works()
    draw(w,theme,lod)
    for(const t of faces(w,y)){
      if(t.l>z+1.06||t.h<z-1.06)continue
      const poly=clip(clip(t.r,2,z-1.06,1),2,z+1.06,-1)
      if(poly.length<3)continue
      const h=Math.max(...poly.map(p=>p[1]))
      if(h<=.00001)continue
      const u=Math.min(...poly.map(p=>p[0]))+dx,v=Math.max(...poly.map(p=>p[0]))+dx
      if(v<(lift?4.12:1.42)||u>23)continue
      assert(h<.01,'unrecessed work '+[theme,lod,mode,u,v,h])
      if(!features.some(f=>Math.abs(f[0]-u)+Math.abs(f[1]-v)+Math.abs(f[2]-h)<1e-7))features.push([u,v,h])
    }
  }
  if(!down)append((g,t,d)=>gate(g,t,d,lift),0,lift?offset:first)
  if(lift){
    append(carriage,stroke,0)
    if(!down)append(threshold,0,offset)
    else append(street,0,offset,dock)
  }
  let closest=Infinity,receiver=Infinity,pitch=0,up=Infinity,underside=Infinity,step=0,maxSpan=0
  let firstRisk,closestReceiver,samples=0,widthError=0
  const floor=report.find(t=>t.theme===theme).wheels
  const rigid=Math.min(...floor.filter(w=>w.lod===lod).map(w=>w.body))*.001
  const radius=.343
  const t0=lift?stroke:4.56,t1=down?supply:20.5
  for(const sign of [-1,1])for(const slot of [0,4,17]){
    let last
    const id=chassis(slot)
    for(let i=0;i<=1750;i++){
      const x=t0+(t1-t0)*i/1750
      const p={y:height,grade:0}
      const load=road.axleSeat(p,id,x,sign,lift,down)
      assert(Math.abs(load-.0119)<1e-6)
      const a=1/Math.hypot(1,p.grade),g=p.grade
      if(last!==undefined)step=Math.max(step,Math.abs(p.y-last))
      last=p.y
      pitch=Math.max(pitch,Math.abs(g))
      place(mat,0,x,p.y,0,0,sign,1,1,1,g)
      quad.place(mat,0,id,0,16,slot,load)
      quad.commit()
      const {position:v}=uploads
      const dx=v[6]-v[0],dy=v[7]-v[1],dz=v[8]-v[2]
      const w=[v[3]-v[0],v[4]-v[1],v[5]-v[2]]
      const span=Math.hypot(dx,dy,dz)
      const length=slot===17?2*coupeHalf+1.36:spec[id][0]+1.36
      widthError=Math.max(widthError,Math.abs(Math.hypot(...w)-spec[id][1]-1.36))
      maxSpan=Math.max(maxSpan,Math.abs(span-length))
      up=Math.min(up,(dz*w[0]-dx*w[2])/(span*Math.hypot(...w)))
      for(const [left,right,h] of features){
        const l=Math.max(left,Math.min(v[6],v[0])),r=Math.min(right,Math.max(v[6],v[0]))
        if(l<=r)for(const q of [l,r]){
          const above=v[1]-height+dy*(q-v[0])/dx-h
          if(above<receiver){receiver=above;closestReceiver=[slot,sign,x,left,right,q]}
          underside=Math.min(underside,p.y-height+rigid+g*(q-x)*sign-h)
        }
        for(const axis of axles[id]){
          // Superset of all local longitudinal coordinates reaching the
          // obstacle under this pitch, including changes at the axle centre.
          const t=(left-x)*sign/a-axis,u=(right-x)*sign/a-axis
          const L=Math.max(-radius,Math.min(t,u)-.002)
          const H=Math.min( radius,Math.max(t,u)+.002)
          if(H<L)continue
          const chord=Math.sqrt(load*(2*radius-load))
          for(const station of [-chord,chord,-radius*g*a]){
            const s=Math.min(H,Math.max(L,station))
            const f=Math.max(load,radius-Math.sqrt(Math.max(0,radius*radius-s*s)))
            const gap=mat[13]-height+a*(f+g*(axis+s))-h
            if(gap<closest){closest=gap;firstRisk=[slot,sign,x,left,right,axis,s,h]}
          }
        }
      }
      samples++
    }
  }
  const r={theme,lod,mode,samples,closest:mm(closest),firstRisk,receiver:mm(receiver),closestReceiver,
     pitch,up,underside:mm(underside),step:mm(step),lengthError:mm(maxSpan),widthError:mm(widthError)}
  console.log('seat',theme,lod,mode,'mm min',r.closest,'receiver',r.receiver,'chassis',r.underside,'up',up.toFixed(6))
  check(closest>.00012&&receiver>.00016&&up>.9999&&underside>.105&&step<.0003&&maxSpan<.0001&&widthError<.0001,
        'loaded clearance '+JSON.stringify(r))
  return r
}
for(const item of report){
  item.seating=[]
  for(const {high,name,lod} of item.roads){
    if(name.includes('detector')&&lod===2)check(Math.abs(high-3.6)<.001,'detector height '+high)
  }
  for(const wheel of item.wheels)for(const t of wheel.tracks)check(t.limit<11.9,'sagitta '+[wheel.slot,wheel.lod,t.limit])
  for(const lod of [0,1,2])for(const type of ['plain','lift','lower'])item.seating.push(probeProfile(item.theme,lod,type))
}
// Preserve pitch and height in the unmodified classes and a continuous
// upper/lower ownership handshake at the dwell, in either direction.
for(const id of [0,1,2,3,4,5])for(const s of [-1,1]){
  const upper={y:619,grade:0},lower={...upper}
  const h=road.axleSeat(upper,id,stroke,s,true)
  assert.equal(road.axleSeat(lower,id,stroke,s,true,true),h)
  assert.deepEqual(upper,lower)
  if(id!==0&&id!==4)assert.equal(upper.y,619.014)
}

writeFileSync('pressureFit.json',JSON.stringify({report,issues},null,2))
for(const q of issues.slice(0,18))console.log(q)
assert.equal(issues.length,0)
