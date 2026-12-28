// Hosted. Read the live royal apron stream, crop only after construction.
// VIEWS=1 THEMES=ice ... apronCharge.mjs seatplan/live.json seatplan/alternate.json
import {readFileSync} from 'node:fs'
import {library,Works} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {apronEV,apronDrive,apronBay,apronPlug,apronSource,apronStance,apronWalk,apronSeats,
  apronX:ox,apronZ:oz}=await library('garages/apronPlan.ts')
const {pockets}=await library('garages/apronMarkings.ts')
const {gateBoxes}=await library('../urban/admiralty/survey.ts')
const {royalApronSteps}=await library('../urban/admiralty/apron.ts')
const {spec,rolling,axles}=await library('../urban/fleet/schedule.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {tug}=await library('mobility/tug.ts')
const {linkHeight}=await library('mobility/connector.ts')
const {dot,cross,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const eps=1e-6
let bad=0,sites=0,draws=0,rays=0,wheels=0,bodies=0,plates=0,total=0
const at=(a,i)=>a.slice(3*i,3*i+3),round=a=>a.map(x=>+x.toFixed(4))
const fmt=a=>round(a).join(','),ref=p=>p.method+'('+fmt(p.low.map((x,k)=>(x+p.high[k])/2))+')'
function clip(path,axes){
  for(const [i,[a,b]] of axes.entries())for(const s of [-1,1]){
    const next=[],end=s===1?a:b
    for(let j=0;j<path.length;j++){
      const p=path[j],q=path[(j+1)%path.length],x=s*(p[i]-end),y=s*(q[i]-end)
      if(x>=0)next.push(p)
      if((x>=0)!==(y>=0))next.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!next.length)return false
    path=next
  }
  return true
}
function ray([a,b,c],eye,d){
  const u=sub(b,a),v=sub(c,a),t=sub(eye,a),k=cross(d,v),det=dot(u,k)
  if(Math.abs(det)<1e-12)return
  const x=dot(t,k)/det
  if(x< -1e-8||x>1+1e-8)return
  const q=cross(t,u),y=dot(d,q)/det
  if(y< -1e-8||x+y>1+1e-8)return
  return dot(v,q)/det
}
function extract(theme,detail){
  const w=new Works(),g=w.g,done=capture(w),stamps=[]
  const stream=royalApronSteps(w,theme,detail)
  for(;;){
    const item=stream.next()
    stamps.push(g.pos.length/3)
    if(item.done)break
  }
  const start=stamps.at(-5),end=stamps.at(-4)
  if(!(end>start))throw Error('missing apron coupling')
  const heated=new Set()
  if(theme==='ice')for(const [a,b] of w.heated??[])for(let j=a;j<b;j++)heated.add(j)
  const pos=[],norm=[],idx=[],parts=[],all=done()
  let k=0,count=0
  for(const entry of all){
    const first=k
    while(k<g.idx.length&&g.idx[k]<entry.end)k+=3
    const hardware=entry.start>=start&&entry.start<end
    if(!hardware&&(entry.high[0]<ox-22||entry.low[0]>ox+22||entry.high[2]<oz-22||entry.low[2]>oz+12))continue
    const {method}=entry,low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity],old=pos.length/3
    for(let j=entry.start;j<entry.end;j++){
      const a=sub(at(g.pos,j),[ox,0,oz])
      for(let i=0;i<3;i++){low[i]=Math.min(low[i],a[i]);high[i]=Math.max(high[i],a[i])}
      pos.push(...a);norm.push(...at(g.norm,j))
    }
    for(let j=first;j<k;j++)idx.push(old+g.idx[j]-entry.start)
    if(hardware)count+=(k-first)/3
    parts.push({method,low,high,start:old,end:pos.length/3,hardware,heated:heated.has(entry.start),faces:[]})
  }
  return {pos,norm,idx,parts,count}
}
const drawings=new Map()
function run(file,city,theme,detail){
  const tag=[file,theme,detail].join('/'),issues=new Set(),fail=k=>issues.add(k)
  const key=theme+'/'+detail
  if(!drawings.has(key))drawings.set(key,extract(theme,detail))
  const g=drawings.get(key),{parts,pos,norm,idx}=g
  const gear=parts.filter(p=>p.hardware)
  const ev=apronEV(city)
  const {x,y,z,dx,dz}=ev
  const local=([a,h,b])=>[(a-x)*dx+(b-z)*dz,h-y,(b-z)*dx-(a-x)*dz]
  const match=(a,b)=>Math.hypot(...sub(a,b))<eps
  for(const [k,p] of Object.entries({bay:apronBay,charger:apronSource,connector:apronPlug,interaction:apronStance}))
    if(!match(local(ev[k]),p))fail('registration '+k)
  if(!match(ev.turnIn.at(-1),ev.bay)||!match(ev.turnOut[0],ev.bay)||
    Math.abs(local(ev.turnIn[ev.edgeIndex])[2]+12.5)>eps||
    Math.abs(local(ev.turnOut[ev.exitIndex])[2]+12.5)>eps)fail('street edge')
  for(const [i,p] of ev.poses.entries()){
    const q=apronDrive.poses[i]
    if(!match(local([p.x,p.y,p.z]),[q.x,0,q.z])||
      Math.abs(p.s*dx+p.c*dz-q.s)>eps||Math.abs(p.c*dx-p.s*dz-q.c)>eps)fail('pose')
    if(!i||i+1===ev.poses.length)continue
    const a=ev.poses[i-1],b=ev.poses[i+1],u=p.x-a.x,v=p.z-a.z,l=b.x-p.x,r=b.z-p.z
    const radius=Math.hypot(u,v)*Math.hypot(l,r)*Math.hypot(u+l,v+r)/(2*Math.abs(u*r-v*l))
    if(!(radius>=6.199)||Math.hypot(l,r)>.26||p.s*l+p.c*r<=0)fail('steering '+i)
  }
  const boxes=[]
  for(const {box:[u,v,h,k,b,height]} of gateBoxes(city.gate,{x,z,radius:47,exact:true})){
    const [X,Y,Z]=local([u,b,v])
    if(Math.abs(X)>23+h||Math.abs(Z)>22+k||Y>4||Y+height<-.04)continue
    boxes.push({X,Y,Z,h,k,height})
  }
  if(!idx.length||!g.count||![pos,norm].every(a=>a.every(Number.isFinite)))fail('buffers')
  for(const p of parts)p.faces=[]
  let k=0
  for(let i=0;i<idx.length;i+=3){
    const ids=idx.slice(i,i+3),abc=ids.map(j=>at(pos,j)),[a,b,c]=abc
    while(k+1<parts.length&&ids[0]>=parts[k].end)k++
    const p=parts[k],n=cross(sub(b,a),sub(c,a)),m=Math.hypot(...n)
    if(m<1e-11||ids.some(j=>dot(n,at(norm,j))>-.52*m))fail('winding '+ref(p))
    p.faces.push(abc)
  }
  for(const q of skins(g,parts))fail('overlap '+q)
  const covered=([X,Y,Z])=>apronSeats.some(([l,r,a,b,h,k])=>X>=l-eps&&X<=r+eps&&
    Z>=a-eps&&Z<=b+eps&&Y>=h-eps&&Y<=k+eps)||
    (Y>=-.177&&Y<=eps&&Math.abs(Z+5.123)<=.362&&pockets.some(x=>Math.abs(X-x)<=.155))
  for(const p of gear){
    for(let i=p.start;i<p.end;i++)if(!covered(at(pos,i))){
      fail('outside '+ref(p)+' at '+fmt(at(pos,i)));break
    }
    if(theme==='ice'&&!p.heated&&p.high[1]>.25)fail('ice on '+ref(p))
    if(p.high[2]+oz>228||Math.hypot(p.high[0]+ox+196,p.high[2]+oz-356)<150)fail('landing clearance')
  }
  const loose=islands(g,parts).map(group=>group.filter(p=>p.hardware)).filter(group=>group.length)
  const floating=new Set(loose.flat())
  function backed(p){
    if(!['face','sweep'].includes(p.method)||!p.faces.length)return false
    const near=gear.filter(q=>!floating.has(q)&&p.low.every((a,i)=>a<=q.high[i]+.021&&p.high[i]>=q.low[i]-.021))
    const n=at(norm,p.start).map(x=>-x)
    for(const t of p.faces){
      const c=t[0].map((a,i)=>(a+t[1][i]+t[2][i])/3)
      for(const p of [c,...t]){
        const q=p.map((x,i)=>x*.989+c[i]*.011)
        if(!near.some(r=>r.faces.some(T=>{const z=ray(T,q,n);return z>0&&z<=.021})))return false
      }
    }
    plates++
    return true
  }
  for(const group of loose)if(!group.every(backed))
    fail('loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  const tops=parts.filter(p=>p.low[1]<=.04&&p.high[1]>=-.04)
  const obstacles=parts.filter(p=>p.high[1]>.025&&p.low[1]<4)
  function floor(name,x,z){
    wheels++
    const on=tops.filter(p=>p.low[0]<=x+eps&&p.high[0]>=x-eps&&p.low[2]<=z+eps&&p.high[2]>=z-eps&&
      p.faces.some(t=>Math.abs(ray(t,[x,.12,z],[0,-1,0])-.12)<.001))
    if(!on.length)fail(name+' tread '+fmt([x,z]))
    else if(theme==='ice'&&!on.some(p=>p.heated))fail(name+' ice at '+fmt([x,z]))
    if(!boxes.some(p=>Math.abs(x-p.X)<=p.h+eps&&Math.abs(z-p.Z)<=p.k+eps&&
      Math.abs(p.Y+p.height)<eps))fail(name+' survey floor '+fmt([x,z]))
  }
  function body(name,x,z,c,s,w,l,h){
    bodies++
    const a=Math.abs(c),b=Math.abs(s),u=a*w+b*l,v=b*w+a*l
    for(const p of obstacles){
      if(p.low[0]>=x+u||p.high[0]<=x-u||p.low[2]>=z+v||p.high[2]<=z-v||p.low[1]>=h)continue
      if(p.faces.some(t=>clip(t.map(([i,j,k])=>[(i-x)*c-(k-z)*s,j,(k-z)*c+(i-x)*s]),
        [[-w,w],[.032,h],[-l,l]])))fail(name+' render '+ref(p))
    }
    for(const p of boxes){
      if(p.Y>=h||p.Y+p.height<=.032)continue
      const X=p.X-x,Z=p.Z-z
      if(Math.abs(X)>=p.h+u||Math.abs(Z)>=p.k+v||Math.abs(X*c-Z*s)>=w+a*p.h+b*p.k||
        Math.abs(X*s+Z*c)>=l+b*p.h+a*p.k)continue
      fail(name+' survey '+fmt([p.X,p.Y,p.Z,p.h,p.k]))
    }
  }
  // Full truck and coach envelopes, power tug as built, and its
  // declared service connection including cable payout at rest.
  const tw=new Works()
  tug.draw(tw,theme,detail===2)
  let L=0,H=0,W=0
  for(let j=0;j<tw.g.pos.length;j+=3){
    W=Math.max(W,Math.abs(tw.g.pos[j]));H=Math.max(H,tw.g.pos[j+1]);L=Math.max(L,Math.abs(tw.g.pos[j+2]))
  }
  if(!L||!W||!H||Math.hypot(...sub([apronBay[0],linkHeight,apronBay[2]-1.47],apronPlug))>4.25)
    fail('ground power range')
  const tugAxles=theme==='ice'?[-.881,-.514,-.17,.174,.518,.881]:
    theme==='badlands'?[-.862,-.112,.783]:[-.842,.804]
  const tugTrack=theme==='ice'?.576:theme==='badlands'?.636:.597
  for(const id of [0,1,2,3,4,5,6,7,8,9,'tug']){
    const n=chassis(id==='tug'?0:id),is=id==='tug'
    const [l,w,h]=is?[2*L,2*W,H]:spec[n]
    for(const {x,z,s,c} of apronDrive.poses){
      body('drive '+id,x,z,c,s,w/2+.061,l/2+.061,h+.095)
      for(const a of is?tugAxles:axles[n])for(const side of [-1,1]){
        const u=side*(is?tugTrack:rolling[n][1])
        floor('tyre '+id,x+u*c+a*s,z-u*s+a*c)
      }
    }
    // Sweep the full-height door approach with the actual vehicle
    // parked, including a 60 mm reserve for the wing mirror.
    for(let j=1;j<apronWalk.length;j++){
      const a=local(ev.walk[j-1]),b=local(ev.walk[j])
      if(!match(a,apronWalk[j-1])||!match(b,apronWalk[j]))fail('walk registration')
      for(let k=0;k<=22;k++){
        const x=a[0]+(b[0]-a[0])*k/22,z=a[2]+(b[2]-a[2])*k/22
        if(Math.abs(x-apronBay[0])<w*.5+.51&&Math.abs(z-apronBay[2])<l*.5+.51)
          fail('door '+id+' '+fmt([x,z]))
        if(id===0){
          body('walk to plug',x,z,1,0,.45,.45,2.26)
          for(const s of [-1,0,1])floor('crew',x+.422*s,z)
        }
      }
    }
  }
  body('through',0,-17.2,0,1,1.641,20.66,3.88)
  body('crew',apronStance[0],apronStance[2],1,0,.353,.496,2.212)
  body('walk',-9.263,-8.53,1,0,3.675,.639,2.234)
  for(let j=0;j<=45;j++)floor('crew',-12.819+j*.155,-8.522)
  function sight(label,eye,target){
    const d=sub(target,eye)
    rays++
    for(const p of obstacles){
      if(p.low.some((a,i)=>a>Math.max(eye[i],target[i])||p.high[i]<Math.min(eye[i],target[i])))continue
      if(p.faces.some(t=>{const r=ray(t,eye,d);return r>eps&&r<.999997}))
        fail('hidden '+label+' '+fmt(eye)+' by '+ref(p))
    }
  }
  let signs=0
  for(const p of gear)if(p.method==='face'&&p.end-p.start===3){
    const dest=p.faces[0][0].map((v,i)=>(v+p.faces[0][1][i]+p.faces[0][2][i])/3)
    const [X,Y,Z]=dest
    if(Math.abs(X+2.549)<eps&&Y>1.18&&Y<2.01&&Z< -6.65){
      signs++
      for(const q of [-17.63,-13.27,-10.93])sight('TUG DC',[q,1.387,-17.2],dest)
    }
    if(Math.abs(X-2.549)<eps&&Y>1.18&&Y<2.01&&Z< -6.65){
      signs++;sight('EXIT',[6.35,1.763,-4.288],dest)
    }
  }
  if(!signs)fail('missing boards')
  if(detail>0)for(const h of [1.319,1.635])for(const a of [-.176,.176]){
    const eye=[apronStance[0]+a,h,apronStance[2]]
    sight('coupler',eye,apronPlug)
    sight('trip',eye,[apronSource[0]-.252,1.035,apronSource[2]-.387])
    sight('lock',[-12.421,h,-8.534],[-12.742,.847,-5.756])
  }
  console.log(tag,g.count,'tri',gear.length,'items',signs,'sign faces',boxes.length,'seats',issues.size,'issues')
  for(const msg of [...issues].slice(0,+(process.env.LIMIT??65)))console.log(tag,msg)
  draws++;total+=g.count;bad+=issues.size
}
for(const file of process.argv.slice(2).filter(v=>v.endsWith('.json'))){
  const raw=JSON.parse(readFileSync(file,'utf8')),city=raw.capital??raw.site?.capital??raw
  const theme=['alpine','badlands','ice'][city.gate[6]]
  if(!themes.includes(theme))continue
  sites++
  const ev=apronEV(city),{x,y,z,dx,dz}=ev
  const world=([a,h,b])=>round([x+a*dx-b*dz,y+h,z+b*dx+a*dz])
  console.log(theme,file,'bay',ev.bay,'plug',ev.connector)
  if(process.env.VIEWS==='1'&&!file.includes('alternate')){
    const port={alpine:'range',ice:'frost',badlands:'copper'}[theme]
    const views=[
      ['approach',[-16.327,1.66,-17.014],[-5.125,1.156,-6.98],.941],
      ['bay',[-5.437,1.612,-10.229],[-9.886,1.197,-6.214],.871],
      ['coupler',[-9.333,1.425,-8.496],[-9.481,1.278,-7.089],.922],
      ['skid',[5.145,2.781,-.016],[.075,1.063,-5.432],.973],
      ['overview',[-17.215,14.72,10.648],[-3.505,.622,-3.857],1.153],
    ].map(([id,eye,target,fov])=>({name:port+'-u1-ev-'+id,metric:true,from:world(eye),at:world(target),fov,wait:144}))
    console.log('cameras',JSON.stringify(views))
  }
  for(const q of process.env.DETAIL??'012')run(file,city,theme,+q)
}
console.log({sites,draws,triangles:total,bodies,wheels,rays,plates,bad})
if(!draws||(bad&&process.env.STRICT!=='0'))process.exitCode=1
