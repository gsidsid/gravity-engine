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
    if(ids.some(i=>projected[i][2]<=0)||D<.00001)continue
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
  for(const group of islands(g,p))if(!group.some(q=>q.low[1]<=.0001))issues.add(tag+' loose '+group.length+' '+group.slice(0,3).map(ref).join(' '))
  let k=0
  for(let i=0;i<g.idx.length;i+=3){
    const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(j=>at(g.pos,j))
    const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
    while(k<p.length-1 && p[k].end<=ids[0])k++
    if(!(area>1e-12)||ids.some(j=>dot(n,at(g.norm,j))>-.42*area))
      issues.add(tag+' winding '+ref(p[k])+' '+fmt(a))
    tri++
  }

  return [g,p]
}
const {portHouse}=await library('garages/portHouse.ts')
const {portHouseBoxes}=await library('garages/portHouseSurvey.ts')
const theme=process.env.THEMES
let count=0
for(const tier of [0,1,2]){
 const start=tri,tag=theme+' '+tier
 const [g,p]=fit(tag,w=>portHouse(w,theme,tier))
 const boxes=portHouseBoxes(theme)
 for(const q of p){
   const offset=[]
   for(let j=q.start;j<q.end;j++){
     let a=at(g.pos,j)
     if(!boxes.some(([l,r,n,f,b,u])=>a[0]>=l-1e-6&&a[0]<=r+1e-6&&a[2]>=n-1e-6&&a[2]<=f+1e-6&&a[1]>=b-1e-6&&a[1]<=u+1e-6)){
       offset.push(a);count++
     }
   }
   if(offset.length)issues.add(tag+' outside '+ref(q)+' '+fmt(q.low)+' .. '+fmt(q.high)+' sample '+fmt(offset[0]))
 }
 console.log(tag,tri-start,p.length,p[0].start,p[0].end,'bounds',p.reduce((a,q)=>q.low.map((x,j)=>Math.min(x,a[j])),[Infinity,Infinity,Infinity]),p.reduce((a,q)=>q.high.map((x,j)=>Math.max(x,a[j])),[-Infinity,-Infinity,-Infinity]))
 if(tier!==2)continue
 const v=[
   [[35,22,40],[0,5,-3],1.22],
   [[-30,14,41],[0,4,-4],1.20],
   [[1.5,1.6,15],[2,3,-9],.74],
   [[-8,2,-3],[-5,2.74,-10.02],.69],
   [[5,1.59,2.6],[3,4,-12],.71],
   [[-12,15.35,8],[-8,9.6,-12],1.04]
 ]
 const width=832,height=456,raw={width,height,channels:3}
 await sharp({create:{...raw,width:width*2,height:height*3,background:'#dedede'}}).composite(v.map(([from,to,f],i)=>({input:image(g,from,to,f,width,height).data,raw,left:i%2*width,top:(i>>1)*height}))).jpeg({quality:94}).toFile('plant.jpg')
}
console.log('faults',issues.size,'out',count)
console.log([...issues].slice(0,380).join('\n'))
if(issues.size)process.exitCode=1
