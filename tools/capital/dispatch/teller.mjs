// Production signs. Both sides, all three levels and all three climates.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const cast=new URL('citykit/merchants/lettering.ts',root).href
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
let current
globalThis.collectType=(draw,args)=>{
  if(!current)return draw(...args)
  const {g,lines}=current
  const first=g.idx.length
  const result=draw(...args)
  if(g.idx.length>first)lines.push({word:args[1].name,standard:args[1].theme,
    first,last:g.idx.length})
  return result
}
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==cast)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function signature(','function issueCaps(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function signature(...args){return globalThis.collectType(issueCaps,args)}\n'}
}})


const {add,mul,dot,sub,cross,unit}=await library('../vessel/geometry.ts')
await library('merchants/lettering.ts')
const {abs,min,max}=Math,Y=[0,1,0]
hook.deregister()
const vtx=(p,i)=>p.slice(3*i,i*3+3)
function measure(g,{first,last,word,standard}){
  const n=vtx(g.norm,g.idx[first])
  if(abs(n[1])>.005)return
  const u=[n[2],0,-n[0]],d=dot(n,vtx(g.pos,g.idx[first]))
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  const caps=[]
  for(let j=first;j<last;j+=3){
    const p=g.idx.slice(j,j+3).map(a=>vtx(g.pos,a))
    if(p.some(v=>abs(dot(n,v)-d)>.00001))continue
    for(const v of p){
      const x=dot(u,v)
      l=min(l,x);r=max(r,x);b=min(b,v[1]);t=max(t,v[1])
    }
    caps.push(mul(add(p[0],add(p[1],p[2])),1/3))
  }
  if(!(t-b>.025&&r-l>.042))return
  return {word,standard,n,u,d,l,r,b,t,caps,first,last}
}
function panel(lines){
  const {n,u,d,standard}=lines[0]
  assert(lines.every(l=>dot(l.n,n)>.9999&&l.standard===standard))
  const l=min(...lines.map(t=>t.l)),r=max(...lines.map(t=>t.r))
  const b=min(...lines.map(t=>t.b)),t=max(...lines.map(t=>t.t))
  const center=add(add(mul(n,d),mul(u,(l+r)*.5)),mul(Y,(b+t)*.5))
  const caps=lines.flatMap(t=>{
    const q=t.caps.slice().sort((a,b)=>dot(t.u,a)-dot(t.u,b))
    const count=lines.length===1?17:5
    return Array.from({length:count},(_,j)=>q[Math.round(j*(q.length-1)/(count-1))])
  })
  return {n,u,d,center,standard,w:r-l,h:t-b,cap:min(...lines.map(l=>l.t-l.b)),
    word:lines.map(l=>l.word).join(lines.every(l=>l.word.length===1)?'':' / '),caps}
}
function issued(id,draw){
  const w=new Works()
  current={g:w.g,lines:[]}
  try{
    const done=capture(w);draw(w);const parts=done()
    const g=w.g,lines=current.lines.filter(l=>l.word.trim()).map(l=>measure(g,l)).filter(Boolean)
    return {id,g,lines,parts}
  }finally{current=undefined}
}

// Keep front-facing and back-facing blockers. Build one small list of
// triangles between the cap face and the possible approach positions.
function ahead(g,sign,radius){
  const {pos,idx}=g,{center,n,d}=sign,parts=[]
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    if(max(n[0]*pos[a]+n[2]*pos[a+2],n[0]*pos[b]+n[2]*pos[b+2],
      n[0]*pos[c]+n[2]*pos[c+2])<d+.00018)continue
    let out=false
    for(let j=0;j<3;j++)if(min(pos[a+j],pos[b+j],pos[c+j])>center[j]+radius||
      max(pos[a+j],pos[b+j],pos[c+j])<center[j]-radius){out=true;break}
    if(out)continue
    const x=vtx(pos,idx[i]),u=sub(vtx(pos,idx[i+1]),x),v=sub(vtx(pos,idx[i+2]),x)
    parts.push({x,u,v})
  }
  return parts
}
function hidden(parts,eye,points){
  for(const {x,u,v} of parts){
    const f=sub(eye,x),q=cross(f,u)
    const det=dot(v,q)
    for(const p of points){
      const dir=sub(p,eye),h=cross(dir,v),scale=dot(u,h)
      if(abs(scale)<1e-10)continue
      const t=det/scale
      if(t<=.00001||t>=.999992)continue
      const a=dot(f,h)/scale
      if(a<0||a>1)continue
      const b=dot(dir,q)/scale
      if(b>=0&&a+b<=1)return x
    }
  }
  return false
}


const at=(a,i)=>a.slice(i*3,i*3+3)
function image(g,from,target,focal,width,height){
  const f=unit(sub(target,from)),right=unit(cross(f,[0,1,0])),up=unit(cross(right,f))
  const depth=new Float32Array(width*height).fill(Infinity),data=Buffer.alloc(3*depth.length,222)
  const projected=[]
  for(let i=0;i<g.pos.length/3;i++){
    const q=sub(at(g.pos,i),from),z=dot(q,f)
    projected.push([width*(.5+dot(q,right)*focal/z),height*.5-width*dot(q,up)*focal/z,1/z])
  }
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(i=>projected[i])
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<.00001)continue
    const left=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),rightmost=Math.min(width,Math.ceil(Math.max(a[0],b[0],c[0])))
    const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),base=Math.min(height,Math.ceil(Math.max(a[1],b[1],c[1])))
    const rgb=ids.map(i=>{
      const n=at(g.norm,i),view=-dot(n,f)
      const amount=g.finish[2*i+1]===70?1.49:.58+.59*Math.max(0,.83*n[1]-.44*n[0]+.32*n[2])+.28*Math.max(0,view)
      return g.tint.slice(i*4,i*4+3).map(v=>amount*v*255)
    })
    for(let y=top;y<base;y++)for(let x=left;x<rightmost;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(dy*u[0]-dx*u[1])/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+width*y
      if(z<=.041||z>=depth[j])continue
      depth[j]=z
      for(let c=0;c<3;c++)data[3*j+c]=Math.min(255,Math.round(rgb[0][c]*(1-i-k)+rgb[1][c]*i+rgb[2][c]*k))
    }
  }
  for(let k=0;k<depth.length;k++)if(Number.isFinite(depth[k])){
    let ao=0
    for(const j of [1,-1,width,-width,width+1,width-1,-width+1,-width-1]){
      if(depth[k+j]+.013<depth[k])ao+=.037
      if(depth[k+j*6]+.081<depth[k])ao+=.022
      if(depth[k+j*23]+.28<depth[k])ao+=.019
    }
    for(let c=0;c<3;c++)data[k*3+c]*=1-ao
  }
  return {data,depth}
}


const {createRequire}=await import('node:module')
const sharp=createRequire(new URL('station.ts',root))('sharp')
const {metal}=await library('../port/metalwork.ts')
const fmt=v=>v.map(q=>+q.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((q,i)=>(q+p.high[i])/2))+')'
const issues=new Set()
let rays=0,devices=0,ads=0,tri=0
function fit(tag,draw){
  const w=new Works(),end=capture(w),g=w.g
  draw(w)
  const p=end()
  if(!g.pos.length||![g.pos,g.norm,g.tint,g.finish].every(v=>v.every(Number.isFinite)))issues.add(tag+' bad buffer')
  for(const hit of skins(g,p))issues.add(tag+' overlap '+hit)
  for(const group of islands(g,p))issues.add(tag+' loose '+group.length+' '+group.slice(0,3).map(ref).join(' '))
  let k=0
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
    const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
    while(k<p.length-1 && p[k].end<=ids[0])k++
    if(!(area>1e-12)||ids.some(j=>dot(n,at(g.norm,j))>-.42*area))
      issues.add(tag+' winding '+ref(p[k])+' '+fmt(a))
    tri++
  }
}
import {readFileSync,writeFileSync} from 'node:fs'
const {branchPlan,bankingRoom}=await library('branches/survey.ts')
const {bankingHall}=await library('branches/index.ts')
const {addressModel}=await library('../urban/models.ts')
const {building,address}=await library('../urban/chart.ts')
const {circulation}=await library('access/routes.ts')
const {inventory,furnish}=await library('../urban/fittings.ts')
const {capital:c}=JSON.parse(readFileSync(process.argv[2]))
const theme=['alpine','badlands','ice'][c.gate[6]],city=['range','copper','frost'][c.gate[6]]
const pictures=[],areas=[],scenes=[]
const W=768,H=426
const branches=branchPlan(c)
for(const f of [35,37]){
 const {w,center,front,owner,side,entry,desk,sockets,gates}=bankingRoom(f)
 const single=[...branches.values()].filter(h=>h.f===f)
 if(single.length!==10)issues.add(owner+' count '+single.length)
 for(const {i,ward,point} of single){
  const a=address(c,i)
  const paths=circulation(c,ward).paths.filter(p=>p.address===i&&p.source==='branch')
  if(paths.length!==2)issues.add(owner+' gates '+i)
  if(paths.some(p=>p.steps.length!==2||p.steps[0][0]!==p.steps[1][0]))issues.add('unstable passage '+i)
  if(areas.some(q=>Math.hypot(q[0]-point[0],q[2]-point[2])<910))issues.add('adjacent '+i)
  areas.push(point)
 }
 const {ward,i}=single[0],a=address(c,i),[x,z,,,floor,,r,s]=building(ward,a)
 const transform=([u,h,b])=>[x+u*r+b*s,floor+h,z+b*r-u*s].map(x=>+x.toFixed(4))
 function shot(label,from,at,fov){
   scenes.push({name:city+'-'+owner.toLowerCase()+'-'+label,metric:true,from:transform(from),at:transform(at),fov,wait:143})
 }
 shot('entrance',[center-side*2.126,1.62,front+7.043],[center,2.492,front-1.1],.939)
 shot('teller',[desk+side*.325,1.474,front+.22],sockets.display,.993)
 shot('foyer',[entry-side*.351,1.7,front+1.198],[entry,1.564,front-2.2],1.021)
 shot('approach',[entry-side*7.6,1.632,front+7.87],[entry,2.547,front-1.17],.984)
 for(const level of [0,1,2]){
   const tag=f+'-'+level
   const draw=g=>bankingHall(g,theme,f,level)
   fit(tag,draw)
   const {g,lines}=issued(tag,draw)
   let envelope=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity]
   for(let j=0;j<g.pos.length;j+=3)for(let k=0;k<3;k++){
     envelope[2*k]=min(envelope[2*k],g.pos[j+k]);envelope[2*k+1]=max(envelope[2*k+1],g.pos[j+k])
   }
   const [l,h,base,roof,rear,toe]=envelope
   if(l<center-w/2||h>center+w/2||base<-.0002||roof>5.3||rear<front-2.96||toe>front-.01)
     issues.add(tag+' envelope '+fmt(envelope))
   if(lines.length!==2||lines.some(q=>q.word!==owner))issues.add(tag+' mark')
   const issuedWall=issued('active'+tag,g=>addressModel(g,theme,f,1,level||1))
   if(issuedWall.lines.filter(q=>q.word===owner).length!==2)issues.add(tag+' missing in active lease')
   const data=issuedWall.g
   for(const [dest,q] of Object.entries(sockets))if(['display','reader','drawer','entrance'].includes(dest)){
     const tip=dest==='entrance'?[q[0],1.4,q[2]]:[...q]
     tip[2]+=.001
     const eye=dest==='entrance'?[entry,1.6,front+4.2]:[desk,1.425,front-.423]
     const p={n:[0,0,1],center:tip,d:tip[2]},parts=ahead(data,p,6)
     const collision=hidden(parts,eye,[tip])
     if(collision)issues.add(tag+' '+dest+' blocked '+fmt(collision))
     rays++
   }
   console.log(theme,tag,owner,fmt(envelope),g.idx.length/3,'triangles',lines.length,'signatures')
   if(level===2)for(const [from,target,focal]of [
     [[center+side*1.34,1.63,front+9.34],[center,2.547,front-1.23],.836],
     [[desk-side*.58,1.424,front+1.088],[desk,1.351,front-1.487],.687],
    ])pictures.push(image(g,from,target,focal,W,H).data)
 }
}
const input=await Promise.all(pictures.map(async(data,i)=>({
  input:await sharp(data,{raw:{width:W,height:H,channels:3}}).jpeg({quality:95}).toBuffer(),left:i%2*W,top:Math.floor(i/2)*H})))
await sharp({create:{width:2*W,height:2*H,channels:3,background:'#1c1c1c'}}).composite(input).jpeg({quality:95}).toFile('banking.jpg')
writeFileSync('branchViews.json',JSON.stringify(scenes))
console.log({offices:areas.length,tri,rays,issues:issues.size})
for(const x of [...issues].slice(0,70))console.log(x)
if(issues.size)process.exitCode=1
