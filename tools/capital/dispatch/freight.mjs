// Hosted checker for the three affected transfer members, the complete
// gate contact survey and the two independent paths through the bearing.
import { Works, library } from '../terrace/load.mjs'
const { undercity,transferBounds }=await library('../urban/admiralty/undercity.ts')
const { transfer,span }=await library('../urban/admiralty/transfer.ts')
const { gateBoxes,validGate }=await library('../urban/admiralty/survey.ts')
const { lower,upper,flightRise,flights,steps,flight,step,land,mouths,openings }=
  await library('harbours/freight/plan.ts')
const theme='badlands'
const gate=[1110,-40,0,753,0,-1,1]
const failures=new Set()
const check=(good,label,detail)=>{
  if(good||failures.has(label))return
  failures.add(label)
  if(failures.size<16)console.error(label,detail)
}
const close=(a,b,epsilon=1e-6)=>Math.abs(a-b)<epsilon
const count={surfaces:0,protected:0,stairs:0,landings:0,sections:0,apertures:0}
const parts=undercity(theme).map((p,id)=>({p,id})).filter(({p})=>p.well)
check(validGate(gate),'Copper survey moved',gate)
check(parts.map(({p})=>p.well).join()==='shaft,upper,lower','host assignment',parts)
check(['alpine','ice'].every(t=>undercity(t).every(p=>!p.well)),'changed an unrelated deck')
check(close(lower,-371.534)&&close(upper,-256.556),'loading sill heights')
check(flights===36&&steps===18&&close(steps*flights*(flightRise/steps),upper-lower),'flight rise')

// AABB order is X,Y,Z. Gate contacts use half-spans in the two plan
// directions, a bottom and height, expressed in the rotated city frame.
const overlaps=(p,q)=>p[0]<q[1]&&q[0]<p[1]&&p[2]<q[3]&&q[2]<p[3]&&p[4]<q[5]&&q[4]<p[5]
const within=(x,y,z,q)=>q[0]<x&&x<q[1]&&q[2]<y&&y<q[3]&&q[4]<z&&z<q[5]
const box=([x,z,u,v,y,t])=>[x-u,x+u,y,t,z-v,z+v]
const contacts=[...gateBoxes(gate)].map(({box:[X,Z,u,v,Y,h,c,s]})=>{
  const a=(X-gate[0])*c-(Z-gate[1])*s
  const b=(X-gate[0])*s+(Z-gate[1])*c
  return box([a,b,u,v,Y-gate[2],Y-gate[2]+h])
})
const host={
  shaft:[-853,-689,-551,-126,-55,123],
  lower:[-790,-170,-385,-332,-47,66],
  upper:[-905,-175,-274,-204,-149,-10],
}
const gaps=openings().map(([l,r,b,f,y,t])=>[l,r,y,t,b,f])
for(const {p} of parts){
  const q=host[p.well],cells=transferBounds(p).map(box)
  const {x,z,u,v,low,high}=span(p)
  check(box([x,z,u,v,low,high]).every((a,i)=>close(a,q[i])),'original bearing '+p.well)
  check(cells.every(c=>c.every((a,i)=>Number.isFinite(a)&&
    (i%2?a<=q[i]+1e-5&&a>c[i-1]:a>=q[i]-1e-5))),'outside host '+p.well)
  // Split on the aperture faces, including the remaining solid webs.
  // Every elementary uncut cuboid must still have a contact.
  const edges=i=>[...new Set([q[i],q[i+1],...gaps.flatMap(g=>g.slice(i,i+2))
    .filter(a=>a>q[i]&&a<q[i+1])])].sort((a,b)=>a-b)
  const sample=i=>edges(i).slice(1).map((a,k)=>(a+edges(i)[k])*.5)
  for(const a of sample(0))for(const b of sample(2))for(const c of sample(4)){
    if(gaps.some(g=>within(a,b,c,g)))continue
    check(cells.some(g=>within(a,b,c,g)),'erased a load path '+p.well,[a,b,c])
    count.protected++
  }
  count.sections+=cells.length
}
check(contacts.some(g=>within(-771,-385,34,g)&&within(-771,-651,34,g)),'missing original pier')

// Clip an actual triangle, never an oblique face's enclosing box.
function clips(points,bounds){
  let p=points
  for(let i=0;i<6;i++){
    const next=[],k=i>>1,s=i%2?-1:1
    for(let j=0;j<p.length;j++){
      const a=p[j],b=p[(j+1)%p.length]
      const u=(a[k]-bounds[i])*s,v=(b[k]-bounds[i])*s
      if(u>=0)next.push(a)
      if((u<0)!==(v<0))next.push(a.map((x,k)=>x+(b[k]-x)*u/(u-v)))
    }
    if(!next.length)return false
    p=next
  }
  return true
}
const region=[-770,-729,-375,-240,-150,-18]
const local=contacts.filter(c=>overlaps(c,region))
function checkLod(lod){
  const data=[]
  const mesh={}
  for(const {p,id} of parts) {
    const w=new Works()
    transfer(w,theme,lod,p,id)
    const {pos,idx,norm}=w.g
    mesh[p.well]=idx.length/3
    check(pos.every(Number.isFinite)&&norm.every(Number.isFinite),'finite geometry '+p.well)
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
      const q=[]
      for(let i=0;i<3;i++)q.push(Math.min(pos[a+i],pos[b+i],pos[c+i]),Math.max(pos[a+i],pos[b+i],pos[c+i]))
      if(!overlaps(q,region))continue
      const points=[a,b,c].map(h=>pos.slice(h,h+3))
      const u=points[1].map((v,k)=>v-points[0][k]),v=points[2].map((x,k)=>x-points[0][k])
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      check(Math.hypot(...n)>1e-11,'degenerate '+p.well,points)
      // Babylon triangles wind clockwise when viewed from outside.
      check(n.reduce((d,f,i)=>d+f*norm[a+i],0)<0,'winding '+p.well,points)
      data.push({points,q,host:p.well,up:n[1]<0})
    }
  }
  count.surfaces+=data.length
  // Index by height for all 648 treads. Reachable headroom is validated
  // against the same solids used by the gate-wide collision survey.
  const groups=new Map()
  const cell=y=>Math.floor((y-lower)/3)
  for(const f of data){
    for(let j=cell(f.q[2]);j<=cell(f.q[3]);j++){
      if(!groups.has(j))groups.set(j,[])
      groups.get(j).push(f)
    }
  }
  const clear=(q,label)=>{
    const blocker=local.find(c=>overlaps(c,q))
    check(!blocker,'contact inside '+label,{q,blocker})
    for(let j=cell(q[2]);j<=cell(q[3]);j++){
      const hit=groups.get(j)?.find(f=>overlaps(f.q,q)&&clips(f.points,q))
      if(hit){check(false,'mesh inside '+label,{q,hit});break}
    }
    count.apertures++
  }
  function floor(x,y,z,label) {
    const q=[x-.012,x+.012,y-.002,y+.024,z-.012,z+.012]
    const bearing=local.some(g=>x>=g[0]-1e-5&&x<=g[1]+1e-5&&z>=g[4]-1e-5&&z<=g[5]+1e-5&&close(y,g[3]))
    const mesh=groups.get(cell(y))?.some(f=>f.up&&overlaps(f.q,q)&&clips(f.points,q))
    check(bearing&&mesh,'unsupported '+label,{x,y,z,bearing,mesh})
  }
  for(const [deck,y] of [['lower',lower],['upper',upper]]){
    const start=mouths[deck]+.016,stop=deck==='lower'?-20.035:-38.486
    clear([-748.995,-731.005,y+.031,y+11.997,start,stop],deck+' freight')
    clear([-768.092,-764.508,y+.052,y+2.127,start+.28,-38.774],deck+' escape')
    clear([-766.424,-739.973,y+.05,y+2.176,-41.477,-38.49],deck+' link')
    for(let z=start+.452;z<stop;z+=2.713)
      for(const x of [-748.842,-740,-731.158])floor(x,y,z,'freight')
    for(let z=start+.543;z<-39;z+=2.117)floor(-766.3,y,z,'emergency gallery')
    for(let x=-766.25;x<-740;x+=.713)floor(x,y,-39.826,'lateral gallery')
  }
  clear([-748.83,-731.17,lower+13.85,upper-.41,-37.57,-20.206],'hoist travel')
  for(const [x,y,z,kind] of [[-740,upper+5.1,-38,'closed upper gate'],[-740,lower+12.55,-29,'car roof']]){
    const q=[x-.14,x+.14,y-.61,y+.61,z-.23,z+.23]
    check(local.some(g=>within(x,y,z,g))&&data.some(f=>overlaps(f.q,q)&&clips(f.points,q)),'missing '+kind)
  }
  for(let k=0;k<=flights;k++){
    const [l,r,a,b]=land(k),y=lower+k*flightRise
    clear([l+.31,r-.31,y+.048,y+2.153,a+.326,b-.326],'turn')
    for(const x of [-766.3,-764,-761.7])floor(x,y,(a+b)*.5,'turn')
    count.landings++
    if(k===flights)break
    const {x}=flight(k)
    for(let i=0;i<steps;i++){
      const [,,z,u,,top]=step(k,i)
      floor(x,top,(z+u)*.5,'tread')
      clear([x-1.798,x+1.798,top+.037,top+2.088,z+.002,u-.002],'stair flight')
      count.stairs++
    }
  }
  console.log({lod,triangles:mesh,inspected:data.length})
}
for(const lod of [0,1,2])checkLod(lod)
console.log({gateSections:contacts.length,...count,failures:[...failures]})
if(failures.size)process.exitCode=1
