// Hosted only. THEMES=alpine node tools/capital/dispatch/merchantPost.mjs
import { Works,library,root } from '../terrace/load.mjs'
import {capture,examine,metadata} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
const postal=new URL('citykit/merchants/postal.ts',root).href
const access=new URL('citykit/merchants/dropAccess.ts',root).href
let active
globalThis.binpunch=(issue,args)=>{
  const d=args[0],g=d.t,first=g.idx.length
  issue(...args)
  if(active&&g.idx.length>first)active.push([first,g.idx.length,d.theme,d.lod,'bin '+args[1]])
}
globalThis.punch=(issue,args)=>{
  const g=args[0].g,first=g.idx.length
  issue(...args)
  if(active)active.push([first,g.idx.length,args[1],args[2],args[8]])
}
const hooks=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url===access){
    const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
    const text=src.replace('export function binNumber(','function issueBin(')
    assert.notEqual(text,src)
    return {...f,source:text+'\nexport function binNumber(...args){return globalThis.binpunch(issueBin,args)}\n'}
  }
  if(url!==postal)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function cityPost(','function issuePost(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function cityPost(...args){return globalThis.punch(issuePost,args)}\n'}
}})
const {postalDrop,dropTerminal}=await library('merchants/drop.ts')
const {finishedWorks}=await library('surface.ts')
const {add,sub,dot,mul,cross,unit}=await library('../vessel/geometry.ts')
hooks.deregister()
const {min,max,abs}=Math
const vtx=(p,i)=>p.slice(3*i,i*3+3)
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
      if(z>=depth[j])continue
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

const fmt=v=>v.map(q=>+q.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((q,i)=>(q+p.high[i])/2))+')'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
let jobs=0,flagged=0
const profiles=new Set()
function optical(g,batches,theme,issues,level){
  const tags=batches.filter(q=>q[4]?.startsWith('bin ')).map(q=>q[4])
  const want=level===0?0:theme==='ice'?7:theme==='alpine'?3:4
  if(tags.length!==want||!Array.from({length:want},(_,i)=>tags.includes('bin '+(i+1))).every(Boolean))
    issues.push('non-consecutive lockers '+tags.join('/'))
  if(batches.length-tags.length!==(theme==='badlands'?2:1))issues.push('wrong seal count')
  let rays=0
  for(const [a,b,climate,,mark] of batches){
    if(climate!==theme)issues.push('issue '+climate)
    const points=[]
    let d=-Infinity
    for(let j=a;j<b;j++)d=max(d,g.pos[g.idx[j]*3+2])
    for(let j=a;j<b;j+=3){
      const group=g.idx.slice(j,j+3).map(i=>vtx(g.pos,i))
      if(group.every(v=>abs(v[2]-d)<.00001))points.push(mul(add(group[0],add(group[1],group[2])),1/3))
    }
    if(!points.length){issues.push('no ink');continue}
    const center=mul(points.reduce(add,[0,0,0]),1/points.length)
    const mask=ahead(g,{center,n:[0,0,1],d},3)
    for(const y of [1.19,1.65])for(const x of [-1.07,0,1.07]){
      const p=hidden(mask,[x,y,2.85],points)
      if(p)issues.push('covered '+(mark||'full')+' from '+x+','+y+' by '+fmt(p))
      rays+=points.length
    }
  }
  return rays
}
function path(g,issues){
  const hits=[]
  for(let j=0;j<g.idx.length;j+=3){
    const p=g.idx.slice(j,j+3).map(i=>vtx(g.pos,i))
    const u=sub(p[1],p[0]),v=sub(p[2],p[0]),det=u[0]*v[1]-u[1]*v[0]
    if(abs(det)>1e-8)hits.push({a:p[0],u,v,det})
  }
  function depth(x,y,s=1){
    let z=-Infinity
    for(const {a,u,v,det} of hits){
      const r=(x-a[0])*v[1]-(y-a[1])*v[0],d=(y-a[1])*u[0]-(x-a[0])*u[1]
      if(r/det>=-1e-6&&d/det>=-1e-6&&(r+d)/det<=1.000001)z=max(z,s*(a[2]+r/det*u[2]+d/det*v[2]))
    }
    return s*z
  }
  const sockets=[]
  for(const {name,at:[x,y,z],normal:[,,s]} of postalDrop.placement.sockets){
    if(!s)continue
    const hit=depth(x,y,s)
    const offset=s*(z-hit)
    if(name==='deposit'?(offset<.219||offset>.31):name==='locker'?abs(offset)>.076:abs(offset)>.014)
      issues.push(name+' surface '+hit+' at '+z)
    sockets.push(name+' '+Math.round(offset*1000))
  }
  for(let j=0;j<9;j++)for(let i=0;i<3;i++){
    const x=-.332+.083*j,y=1+.039*i,z=depth(x,y)
    if(!(z>.25&&z<.28))issues.push('parcel throat obstruction '+fmt([x,y,z]))
  }
  return sockets.join(' ')
}
for(const theme of themes){
  const composite=[],W=638,H=506
  const pose=async(g,a,b,k,row,col)=>{
    const {data}=image(g,a,b,k,W*2,H*2)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    composite.push({input,top:row*H,left:col*W})
  }
  for(const level of [0,1,2,'inspection']){
    const w=new Works(),done=capture(w),g=w.g
    const draw=(g)=>typeof level==='number'?dropTerminal(finishedWorks(g,theme,postalDrop.id),theme,level):
      postalDrop.draw(g,theme,level)
    active=[]
    draw(w)
    const parts=done(),ink=active
    active=undefined
    const production={...postalDrop,draw}
    const out=examine(production,theme,level,true)
    const issues=metadata(postalDrop).concat(out.issues)
    if(level!=='inspection'){
      if(profiles.has(out.shape))issues.push('same geometry')
      profiles.add(out.shape)
    }
    if(level!==1&&level!=='inspection'){
      const w2=new Works()
      postalDrop.draw(w2,theme,level>0)
      if(g.idx.length!==w2.g.idx.length||g.pos.some((x,i)=>x!==w2.g.pos[i]))issues.push('catalogue substitution')
    }
    if(w.lamps.length!==1)issues.push('unexpected task lighting')
    for(const hit of skins(g,parts))issues.push('overlap '+hit)
    for(const group of islands(g,parts))issues.push('loose '+group.length+' '+group.slice(0,3).map(ref).join(' '))
    const check=path(g,issues),rays=optical(g,ink,theme,issues,level)
    console.log(theme,level,out.triangles,'triangles',out.materials,'stocks',rays,'rays',check,issues.length,'issues')
    if(issues.length){flagged++;for(const issue of issues.slice(0,44))console.log(' -',issue)}
    jobs++
    if(level===2){
      await pose(g,[.147,1.65,4.751],[0,1.237,.03],1.171,0,0)
      await pose(g,[2.612,1.49,-4.477],[0,1.191,-.12],1.181,0,1)
      await pose(g,[-.192,1.185,1.852],[.01,1.211,.39],.973,1,0)
      await pose(g,[-1.926,1.708,3.461],[-.231,1.906,.239],1.333,1,1)
    }
    if(level===0)await pose(g,[-2.3,2.88,4.675],[0,1.273,.015],1.162,2,0)
    if(level==='inspection')await pose(g,[-1.521,1.57,2.381],[-.894,1.171,.316],1.037,2,1)
  }
  await sharp({create:{width:2*W,height:3*H,channels:3,background:'#ccc'}})
    .composite(composite).jpeg({quality:96}).toFile('post-'+theme+'.jpg')
}
console.log({jobs,flagged})
if(flagged)process.exitCode=1
