// Node 24. Seat all three new structural assemblies in their actual
// fabricated shells, at both visible detail levels, before testing fit.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {drawing}=await library('../urban/estates/drawing.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {drawing:station,programmes}=await library('../urban/strata/station.ts')
const {concourse}=await library('../urban/strata/concourse.ts')
const {concourseBays,freight,jambOffset}=await library('../urban/promenade/openings.ts')
const {address}=await library('../urban/fronts/site.ts')
const {estatePier}=await library('fitout/supportsEstate.ts')
const {arcade}=await library('fitout/supports.ts')
const {weatherEdge}=await library('fitout/soffitEstate.ts')
const {passageBeam,sideReturn}=await library('fitout/soffitPassage.ts')
const {stationHall,stationBay}=await library('fitout/soffitStation.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'12',flags=new Set(),cost=new Map(),hands=[-1,1]
const fmt=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const at=(p,i)=>p.slice(3*i,3*i+3)
const emit=(id,msg)=>flags.add(id+' '+msg)
let draws=0,faces=0,contacts=0,walks=0,labels=0,rays=0
function clips(path,bounds){
  for(const [i,[min,max]] of bounds.entries())for(const s of hands){
    const cut=s===1?min:max
    const out=[]
    for(let j=0;j<path.length;j++){
      const a=path[j],b=path[(j+1)%path.length]
      const p=s*(a[i]-cut),q=s*(b[i]-cut)
      if(p>=0)out.push(a)
      if((p>=0)!==(q>=0))out.push(a.map((v,k)=>v+(b[k]-v)*p/(p-q)))
    }
    if(!out.length)return false
    path=out
  }
  return true
}
function job(theme){
  const w=new Works(),done=capture(w),g=buildingWorks(w,theme)
  return {w,g,done}
}
function probe(id,kind,{w,done},bounds,walk,seats,extras=()=>{}){
  const g=w.g,{idx,pos,norm}=g
  const count=idx.length/3
  const {finish,uv}=g.content()
  if(!count||![pos,norm,finish,uv].every(l=>l.every(Number.isFinite)))emit(id,'buffer')
  extras()
  const parts=done()
  const pending=new Set(seats)
  const block=new Set(walk)
  let k=0
  for(let i=0;i<count*3;i+=3){
    const ids=idx.slice(i,i+3),p=ids.map(j=>at(pos,j)),[a,b,c]=p
    while(parts[k].end<=ids[0])k++
    const n=cross(sub(b,a),sub(c,a)),len=Math.hypot(...n)
    if(!(len>1e-10)||ids.some(j=>dot(n,at(norm,j))>-.62*len))emit(id,'winding '+ref(parts[k]))
    if(p.some(q=>q.some((u,j)=>u<bounds[j][0]-.0001||u>bounds[j][1]+.0001)))
      emit(id,'bounds '+ref(parts[k])+' '+fmt(parts[k].low)+' to '+fmt(parts[k].high))
    for(const q of pending)if(clips(p,q))pending.delete(q)
    for(const q of block)if(clips(p,q)){
      emit(id,'blocked '+JSON.stringify(q)+' '+ref(parts[k]));block.delete(q)
    }
  }
  for(const q of pending)emit(id,'bearing misses '+JSON.stringify(q))
  for(const match of skins(g,parts))emit(id,'overlap '+match)
  for(const group of islands(g,parts))emit(id,'loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  const r=cost.get(kind)??{min:1e8,max:0,n:0,tris:0}
  r.min=Math.min(r.min,count);r.max=Math.max(r.max,count);r.n++;r.tris+=count
  cost.set(kind,r)
  contacts+=seats.length;walks+=walk.length;draws++;faces+=count
}
// A ray segment ends on the front of a cast letter. Check each face
// centre against the *complete* concourse, including the gallery lip.
function title(theme,d,index,h,z){
  const {w,g}=job(theme),b=station(g,theme,index,d)
  const key=theme+'/'+b.name+'/'+d,plane=z+5.277+(d===2?.152:.121)
  const y=Math.min(6.354,h-1.194)+.005
  concourse(b)
  const {pos,idx}=w.g,obstacles=[],samples=[]
  for(let i=0;i<idx.length;i+=3){
    const p=idx.slice(i,i+3).map(j=>at(pos,j)),[a,c,f]=p
    if(p.every(q=>Math.abs(q[2]-plane)<1e-5&&Math.abs(q[1]-y)<.794&&Math.abs(q[0])<13.4)){
      samples.push(a.map((v,k)=>(v+c[k]+f[k])/3))
    }else if(p.some(q=>q[2]>plane+.00001))obstacles.push([a,sub(c,a),sub(f,a)])
  }
  if(!samples.length)emit(key,'missing letters')
  labels++
  for(const target of samples)for(const [u,v,range] of [[0,1.65,16],[-8,1.65,12],[8,2.3,11],[2,3.47,28]]){
    rays++
    const origin=[u,v,plane+range],line=sub(target,origin)
    for(const [a,e,f] of obstacles){
      const q=cross(line,f),det=dot(e,q)
      if(Math.abs(det)<1e-9)continue
      const w=sub(origin,a),j=dot(w,q)/det
      if(j<0||j>1)continue
      const r=cross(w,e),k=dot(line,r)/det
      if(k<0||k+j>1)continue
      const t=dot(f,r)/det
      if(t>0&&t<1-1e-6){emit(key,'letter obstruction '+fmt(a));break}
    }
  }
}
for(const theme of themes)for(const level of levels){
  const d=+level,key=theme+'/'+level
  for(const [index,lease] of clients.entries()){
    const a=job(theme),b=drawing(a.g,theme,index,d)
    const u=b.u-.6,v=b.v-2.85
    weatherEdge(b,u,v)
    const feet=hands.map(s=>[[(u-2.1)*s-.602,(u-2.1)*s+.602],[5.094,5.217],[v+.024,v+1.207]])
    // Dry service nose has its own 2.462 m slot, see quarry.mjs.
    // Check the complete volume against circulation as well.
    const lip=(theme==='badlands'&&lease.name==='Hammer Yard')?2.462:2.105
    probe(key+'/'+lease.name,key+' estate',a,[[-u,u],[5.095,6],[v,v+lip]],
      [[[-u,u],[0,5.0949],[v,v+lip]]],feet,()=>{
        for(const s of hands)estatePier(b,s*(u-2.1),v+.6,s)
      })
  }
  for(let index=0;index<12;index++){
    const a=job(theme),b=address(a.g,theme,index,d)
    const {front,side,edge,plan,ceiling,u,v,base}=b
    const seats=[]
    for(const s of hands){
      passageBeam(b,s)
      for(const outer of [true,false]){
        const x=s*(outer?edge-.706:side+.821)
        const z=front+plan.porch*(outer?.693:.634)
        seats.push([[x-.521,x+.521],[ceiling-.658,ceiling],[z-.334,z+.334]])
      }
    }
    probe(key+'/passage'+index,key+' passage',a,[[-u,u],[5.095,base],[front-.3,v]],
      [[[-3.2,3.2],[0,base],[front-.3,v]],[[-u,u],[0,5.094],[front-.3,v]]],seats,()=>{
        for(const s of hands){
          sideReturn(b,s)
          for(const outer of [true,false])arcade(b,s,outer)
        }
      })
    for(const s of hands){
      const r=job(theme),d0=address(r.g,theme,index,d)
      sideReturn(d0,s)
      const bound=s===1?[edge-.818,u]:[-u,-edge+.818],x=s*(edge+1.306)
      const route=[bound,[0,ceiling-.417],[b.back,front]]
      const seats=[b.back+.293,front].map(z=>[[x-.211,x+.211],[ceiling,ceiling+.08],[z,z+.357]])
      probe(key+'/return'+index+'/'+s,key+' return',r,[bound,[Math.max(5.095,ceiling-.391),ceiling+.122],[b.back,v]],[route],seats)
    }
  }
  for(let index=0;index<programmes.length;index++){
    const a=job(theme),b=station(a.g,theme,index,d)
    const {name,u,v,plinth}=b
    const z=v-5.763,h=Math.min(9.774,plinth*.612)
    const {gate,bays,width}=concourseBays(u-.237)
    stationHall(b,z,h)
    const routes=[-9,0,9].map(x=>[[x-3.359,x+3.359],[.001,3.901],[z-.3,v]])
    const seats=[]
    function foot(x,z,r,d){
      seats.push([[x-r,x+r],[0,.013],[z-d,z+d]],[[x-r,x+r],[h,h+.1],[z-d,z+d]])
    }
    for(const s of hands){
      foot(16.347*s,z+2.083,.617,1.272)
      for(let k=0;k<bays;k++){
        const start=gate+width*k,loading=freight(index,s,k)
        stationBay(b,s,k,start,width,z,h,loading)
        const x=s*(start+width*.5+jambOffset),run=(width-5.261)*.5-.353
        routes.push([[x-run,x+run],[.001,4.014],[z-.3,v]])
        foot((start+1.873)*s,z+2.267,.781,.993)
      }
    }
    probe(key+'/'+name,key+' station',a,[[-u,u],[0,h+.071],[z-.52,v]],routes,seats)
    title(theme,d,index,h,z)
  }
}
for(const [name,r] of cost)console.log(name,{...r,average:Math.round(r.tris/r.n)})
console.log({draws,faces,contacts,walks,labels,rays,flags:flags.size})
// Group the printed examples by fabrication step. Preserve the full
// issue count and exit status even when the same seam appears 78 times.
const cases=new Map()
for(const f of flags){
  const pattern=f.replace(/^.*?(overlap|loose|winding|bounds|blocked|bearing misses|letter obstruction|missing letters|buffer)/,'$1')
    .replace(/plane d=[-\d.]+/g,'plane')
    .replace(/\(.*?,([-\d.]+),[-\d.]+\)/g,'(x,$1,z)')
    .replace(/\[.*?\]\]/g,'[bounds]')
    .replace(/\) [-\d., ]+ to [-\d., ]+$/,')')
  const item=cases.get(pattern)??{n:0,example:f}
  item.n++;cases.set(pattern,item)
}
for(const {n,example} of cases.values())console.log(n,'×',example)
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
