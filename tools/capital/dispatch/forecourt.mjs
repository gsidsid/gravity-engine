// Hosted Node geometry check. Routes are searched over the drawn ground
// triangles with vehicles parked in the same envelope as live traffic.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {commons}=await library('../urban/commons.ts')
const {district}=await library('../urban/commons/district.ts')
const {dimensions}=await library('../urban/chart.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {spec,axles,rolling}=await library('../urban/fleet/schedule.ts')
const {forecourt}=await library('courtyards/walk.ts')
const {courtParking,courtEntries,courtDrive}=await library('courtyards/parcels.ts')
const {entrance}=await library('courtyards/approach.ts')
const {equipment}=await library('courtyards/goods.ts')
const {goodsSeats}=await library('courtyards/goodsPlan.ts')
const {station}=await library('fabric/local.ts')
let accepted=0,rejected=0
let tag,vehicles=0,contacts=0,doors=0,maxRun=0,clearances=0
let errors=new Set(),cost=[[],[],[]],profiles=0,furthest=''
const error=s=>errors.add(tag+' '+s)
const inv=3
function inspect(t,d,f,k,u,v,cars){
  const p=t.pos,idx=t.idx
  const W=2*u*inv+1,H=2*v*inv+1,N=W*H
  const grade=new Float32Array(N).fill(-5)
  const forbidden=new Uint8Array(N)
  const east=x=>Math.round((x+u)*inv), south=z=>Math.round((z+v)*inv)
  const mask=(l,h,a,b,r=.49)=>{
    const l0=Math.max(0,east(l-r)),h0=Math.min(W-1,east(h+r))
    const first=Math.max(0,south(a-r)),last=Math.min(H-1,south(b+r))
    for(let z=first;z<=last;z++)forbidden.fill(1,W*z+l0,W*z+h0+1)
  }
  const shape=cars.map(q=>{
    const id=chassis(q.id),[len,span,height]=spec[id]
    const l=q.x-span*.5-.16,r=q.x+span*.5+.16
    const a=q.z-len*.5-.16,b=q.z+len*.5+.16
    const slot=courtDrive(f,k)
    if(a<slot.rear||b>slot.end||l<slot.x-slot.half||r>slot.x+slot.half)error('park envelope')
    mask(l,r,a,b,.39)
    const wheels=[]
    for(const z of axles[id])for(const side of [-1,1])
      wheels.push({x:q.x+side*rolling[id][1],z:q.z+z*q.c,y:-Infinity})
    return {q,l,r,a,b,height,wheels}
  })
  for(const [,lo,,outline] of d.plan.houses)if(!lo) {
    const x=outline.map(a=>a[0]),z=outline.map(a=>a[1])
    mask(Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z),.39)
  }
  for(let j=0;j<idx.length;j+=3){
    const i=3*idx[j],m=3*idx[j+1],n=3*idx[j+2]
    const y0=p[i+1],y1=p[m+1],y2=p[n+1]
    const hi=Math.max(y0,y1,y2),lo=Math.min(y0,y1,y2)
    if(lo>3.161)continue
    const x=p[i],z=p[i+2],X=p[m],Z=p[m+2],a=p[n],b=p[n+2]
    const left=Math.min(x,X,a),right=Math.max(x,X,a)
    const back=Math.min(z,Z,b),front=Math.max(z,Z,b)
    if(hi>.154&&lo<2.16)mask(left,right,back,front)
    if(hi>.063)for(const box of shape){
      if(lo>box.height+.21||right<box.l||left>box.r||front<box.a||back>v)continue
      error('obstruction at '+[left,back,right,front,hi].map(n=>n.toFixed(3)).join(','))
    }
    if(hi>.145||lo<-.002)continue
    const s=X-x,t=Z-z,h=a-x,g=b-z,det=s*g-t*h
    if(Math.abs(det)<1e-9)continue
    const hit=(u,v)=>{
      const p=(g*(u-x)-h*(v-z))/det,q=(s*(v-z)-t*(u-x))/det
      return p>=-1e-7&&q>=-1e-7&&p+q<=1.0000001?y0+p*(y1-y0)+q*(y2-y0):-Infinity
    }
    const ex=Math.max(0,east(left)),mx=Math.min(W-1,east(right)),mz=Math.min(H-1,south(front))
    for(let j=Math.max(0,south(back));j<=mz;j++)for(let i=ex;i<=mx;i++){
      const a=j*W+i
      grade[a]=Math.max(grade[a],hit(i/inv-u,j/inv-v))
    }
    for(const car of shape)if(right>car.l&&left<car.r&&front>car.a&&back<car.b)
      for(const w of car.wheels)w.y=Math.max(w.y,hit(w.x,w.z))
  }
  for(const {wheels,q} of shape) {
    for(const w of wheels){
      contacts++
      if(Math.abs(w.y-q.y)>.002)error('wheel seat '+JSON.stringify(w))
    }
    vehicles++
  }
  const dist=new Int32Array(N).fill(-1),queue=new Uint32Array(N)
  let counter=0
  const seed=(x,z)=>{
    const at=east(x)+south(z)*W
    if(!forbidden[at]&&grade[at]>-.001&&dist[at]===-1){
      queue[counter++]=at
      dist[at]=0
    }
  }
  for(const b of courtEntries(f,k))if(b.kind!=='drive'){
    clearances++
    for(const step of [-.612,0,.612])seed(b.x+b.c*step,b.z-b.s*step)
  }
  if(!counter)error('no entrance')
  for(let j=0;j<counter;j++){
    const i=queue[j]
    for(const a of [i-1,i+1,i-W,i+W]){
      if(a<0||a>=N||dist[a]!==-1||forbidden[a]||
        Math.abs(a%W-i%W)>1||Math.abs(grade[a]-grade[i])>.129)continue
      dist[a]=dist[i]+1
      queue[counter++]=a
    }
  }
  const target=(x,z,name)=>{
    if(Math.abs(x)>u||Math.abs(z)>v)return
    let path=Infinity
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const a=dist[(south(z)+j)*W+east(x)+i]
      if(a>=0)path=Math.min(path,a/inv)
    }
    if(!Number.isFinite(path))error('walk to '+name+' '+x+','+z)
    else if(path>maxRun){maxRun=path;furthest=tag+'/'+name}
  }
  const approach=entrance(d.plan,f-82)
  const end=approach.from*.921
  target(approach.x+end*approach.sin,approach.z+end*approach.cos,'garden')
  for(const [,lo,,outline,edge=0,name] of d.plan.houses)if(!lo&&name){
    const [a,b]=outline[edge],[r,s]=outline[(edge+1)%outline.length]
    const x=(a+r)*.5,z=(b+s)*.5
    target(x+1.063*Math.sign(b-s),z+1.063*Math.sign(r-a),name)
    doors++
  }
}
for(let f=82;f<=89;f++)for(let k=0;k<4;k++)for(const theme of ['alpine','ice','badlands']){
  const [u,v]=dimensions(f,0)
  for(const lod of [0,1,2]){
    const w=new Works(),d=district(w,theme,f-82,lod,k)
    tag=theme+'/'+d.plan.name+'/'+lod
    forecourt(d)
    const t=w.g
    profiles++
    cost[lod].push(t.idx.length/3)
    if(!lod)continue
    if(theme==='ice'&&!w.heated?.length)error('unheated')
    for(const motor of (courtDrive(f,k)?[true,false]:[false])){
      tag=theme+'/'+d.plan.name+'/'+lod+'/'+(motor?'drive':'delivery')
      const whole=new Works()
      commons(whole,theme,f-82,lod,k)
      for(const q of goodsSeats(theme,f,k,motor))
        station(whole,q.x,q.y,q.z,0,()=>equipment(whole,theme,lod,q.kind))
      inspect(whole.g,d,f,k,u,v,motor?courtParking(f,k):[])
      if(courtDrive(f,k))motor?accepted++:rejected++
    }
  }
}
console.log({profiles,accepted,rejected,doors,clearances,vehicles,contacts,maxRun,furthest,cost:cost.map(a=>[Math.min(...a),Math.floor(a.reduce((s,n)=>s+n)/a.length),Math.max(...a)]),errors:errors.size})
for(const e of [...errors].slice(0,100))console.log(e)
assert.equal(errors.size,0)
assert(contacts>520&&doors>640&&accepted===108&&rejected===108)
