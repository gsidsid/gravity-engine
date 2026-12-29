// Hosted alongside traversePorch.mjs. Rendered street and rear signs,
// including the public atlas, their supports and every optical aperture.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {address,turn}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {headrail}=await library('fitout/traverseHeader.ts')
const {porch}=await library('fitout/traversePorch.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const max=[0,0,0],sum=[0,0,0],flags=new Set()
const fmt=p=>p.map(x=>+x.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((x,i)=>.5*(p.high[i]+x)))+')'
const at=(p,i)=>p.slice(3*i,3*i+3)
const raise=(key,title)=>flags.add(key+' '+title)
const cell=(b,s)=>s<0?91:b.id>=9?95:90
let labels=0,panels=0,bolts=0,rays=0,apertures=0,shoes=0,lowest=12
function trace(faces,eye,line){
  for(const [a,e,f] of faces){
    const q=cross(line,f),det=dot(e,q)
    if(Math.abs(det)<1e-9)continue
    const v=sub(eye,a),t=dot(v,q)/det
    if(t<0||t>1)continue
    const k=cross(v,e),s=dot(k,line)/det
    if(s<0||s+t>1)continue
    const u=dot(k,f)/det
    if(u>1e-6&&u<1-1e-6)return a
  }
}

function isolated(theme,id,d,s){
  const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,id,d)
  const key=theme+'/'+id+'/'+d+'/'+s
  headrail(b,s)
  const parts=done(),g=w.g,{pos,idx,norm}=g,{finish,uv}=g.content()
  const y=b.ceiling+.183,plane=s===1?.201:.225,atlas=cell(b,s)
  const count=idx.length/3
  if(!count||![pos,norm,finish,uv].every(a=>a.every(Number.isFinite)))raise(key,'buffer')
  if(count>(d===2?900:288))raise(key,'cost '+count)
  max[d]=Math.max(max[d],count)
  sum[d]+=count
  panels++
  for(const p of parts){
    const a=p.low,c=p.high
    // Test against the previous hardware and the shallowest clearance.
    if(a[0]<-4.2156||c[0]>4.2156||a[1]<Math.max(y-.4866,5.095)||c[1]>y+.4866||
      a[2]<-.2131||c[2]>.3501)raise(key,'outside '+ref(p)+' '+fmt(a)+' / '+fmt(c))
    lowest=Math.min(lowest,a[1])
  }
  for(const k of [-1,1]){
    if(!parts.some(({low:l,high:h})=>l[0]<k*.934&&h[0]>k*.934&&
      l[1]<y+.176&&h[1]>y+.176&&l[2]<plane-.029&&h[2]>plane+.029))raise(key,'wall contact '+k)
    bolts++
  }
  for(const q of islands(g,parts))raise(key,'loose '+q.length+' '+q.slice(0,3).map(ref))
  for(const hit of skins(g,parts))raise(key,'overlap '+hit)
  const faces=[],lenses=[]
  let letters=0,area=0
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3),points=ids.map(i=>at(pos,i)),[a,c,f]=points
    const u=sub(c,a),v=sub(f,a),n=cross(u,v),mag=Math.hypot(...n)
    faces.push([a,u,v])
    if(!(mag>1e-9)||ids.some(i=>dot(at(norm,i),n)>-.62*mag))raise(key,'winding '+fmt(a))
    const m=finish[2*ids[0]+1]
    if(m===atlas){
      letters++
      if(ids.some(i=>Math.abs(finish[2*i]-.222)>1e-6||norm[3*i+2]<.99999)||
        points.some(([x,h,z])=>Math.abs(Math.abs(x)-1.2185)>1e-6||
          Math.abs(Math.abs(h-y)-.28)>1e-6||Math.abs(z-.307)>1e-6))raise(key,'changed label')
    }
    if(m===70){
      if(ids.some(i=>norm[3*i+2]<.99999||finish[2*i+1]!==70))raise(key,'emitting frame')
      lenses.push(points)
      area+=mag*.5
    }
  }
  if(letters!==2)raise(key,'label triangles '+letters)
  if(lenses.length!==4||area<.07||area>.222)raise(key,'marker count or area '+lenses.length+' / '+area)
  for(const [a,c,f] of lenses){
    for(const [u,v] of [[.33,.33],[.005,.005],[.99,.005],[.005,.99]]){
      const eye=a.map((x,k)=>x+u*(c[k]-x)+v*(f[k]-x))
      const hit=trace(faces,eye,[0,0,2.2])
      if(hit)raise(key,'lamp blocked by '+fmt(hit))
      apertures++
    }
  }
  console.log(key,count,'triangles',parts.length,'parts',area.toFixed(4),'sq m exposed lens')
}

function seat(theme,id,d){
  const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,id,d)
  const key=theme+'/'+id+'/'+d+'/seat'
  porch(b)
  const parts=done(),first=parts.length
  turn(b,0,b.v-.415,1,0,()=>headrail(b,1))
  // The capture records untranslated bounds for a turned placement.
  // Rebase them from the actual transformed vertices, including studs.
  done()
  for(let j=first;j<parts.length;j++){
    const p=parts[j]
    p.low[2]=Infinity
    p.high[2]=-Infinity
    for(let v=p.start;v<p.end;v++){
      const z=w.g.pos[3*v+2]
      p.low[2]=Math.min(p.low[2],z)
      p.high[2]=Math.max(p.high[2],z)
    }
    p.method='sign/'+p.method
  }
  for(const k of [-1,1]){
    const x=k*2.738,y=b.ceiling-.048
    const contains=p=>p.low[0]<x&&p.high[0]>x&&p.low[1]<y&&p.high[1]>y&&
      p.low[2]<b.v-.619&&p.high[2]>b.v-.603
    if(!parts.slice(0,first).some(contains)||!parts.slice(first).some(contains))raise(key,'missing purlin '+k)
    shoes++
  }
  for(const group of islands(w.g,parts))raise(key,'disconnected '+group.slice(0,3).map(ref))
  for(const hit of skins(w.g,parts))raise(key,'combined overlap '+hit)
}

function street(theme,id,d){
  const w=new Works(),b=address(buildingWorks(w,theme),theme,id,d)
  passage(b)
  const {pos,idx,finish}=w.g,y=b.ceiling+.183
  for(const s of [-1,1]){
    const key=theme+'/'+id+'/'+d+'/'+s+'/street'
    const z=s*(b.v-(s===1?.108:.089)),atlas=cell(b,s)
    const faces=[]
    let n=0
    for(let i=0;i<idx.length;i+=3){
      const ids=idx.slice(i,i+3),p=ids.map(j=>at(pos,j))
      if(p.every(q=>Math.abs(q[2]-z)<1e-6&&Math.abs(q[0])<=1.22&&Math.abs(q[1]-y)<=.281)
        &&ids.every(j=>finish[2*j+1]===atlas))n++
      else if(p.some(q=>s*(q[2]-z)>.00001)){
        const [a,c,f]=p
        faces.push([a,sub(c,a),sub(f,a)])
      }
    }
    labels++
    if(n!==2)raise(key,'installed graphics '+n)
    const views=[[0,1.65,4.04],[0,2.71,12.55]]
    for(const k of [-1,1])views.push([9.57*k,1.65,.842],[8.582*k,1.65,4.37],[18.37*k,1.47,6.81])
    for(const [x,h,dist] of views){
      const eye=[x,h,s*(b.v+dist)]
      for(let i=-9;i<=9;i++)for(let j=-4;j<=4;j++){
        const aim=[1.216*i/9,y+.278*j/4,z],hit=trace(faces,eye,sub(aim,eye))
        rays++
        if(hit)raise(key,'header hidden from '+fmt(eye)+' by '+fmt(hit))
      }
    }
  }
}
for(const theme of themes)for(let id=0;id<12;id++)for(const d of [1,2]){
  for(const s of [-1,1])isolated(theme,id,d,s)
  seat(theme,id,d)
  street(theme,id,d)
}
console.log([...flags].slice(0,64))
console.log({labels,panels,bolts,shoes,rays,apertures,lowest,max,sum,issues:flags.size})
if(flags.size&&process.env.STRICT!=='0')process.exitCode=1
