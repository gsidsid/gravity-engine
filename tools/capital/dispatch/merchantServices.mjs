// Hosted only. THEMES=alpine node tools/capital/dispatch/merchantServices.mjs
import { Works,library,root } from '../terrace/load.mjs'
import {capture,examine,metadata} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
const postal=new URL('citykit/merchants/postal.ts',root).href
const commercial=new URL('citykit/merchants/lettering.ts',root).href
let active
globalThis.track=(f,args,retail)=>{
  const g=args[0].g,a=g.idx.length
  f(...args)
  if(active&&g.idx.length>a)active.push([a,g.idx.length,retail?args[1].theme:args[1],retail?args[1].name:'City Post',retail?args[7]:args[8]??'full'])
}
const hooks=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==postal&&url!==commercial)return f
  const token=url===postal?'cityPost':'signature'
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function '+token+'(','function tracked(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function '+token+'(...args){return globalThis.track(tracked,args,'+(url===commercial)+')}\n'}
}})
const {postAccess}=await library('merchants/postAccess.ts')
const {post}=await library('market/dispatch.ts')
const {serviceRegister,duty}=await library('streetside/register.ts')
const {postalDrop}=await library('merchants/drop.ts')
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
function optical(g,batches,theme,site,issues){
  if(!batches.length)issues.push('missing assignment')
  if(site.kind==='courier'&&!batches.some(b=>b[4]!=='seal'))issues.push('missing private name')
  if(batches.some(b=>b[3]!==site.name))issues.push('wrong trading identity')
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
function path(g,site,item,level,issues){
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
  const runs=[]
  for(const {at,target,action} of site.points){
    const [u,f,v]=at,[x,y,z]=target
    const hit=depth(x,y)
    if(!Number.isFinite(hit))issues.push(action+' missed surface')
    // Target is the open mouth of the caddy rather than its backstop.
    const slot=site.kind==='drop'&&action==='send'
    const offset=slot?z-.263-hit:z-hit
    if(abs(offset)>(site.kind==='drop'&&action==='collect'?.06:level===false?.087:.023))
      issues.push(action+' target delta '+offset+' at '+fmt(target))
    const [side,,front]=item.placement.clearance,R=.251
    if(abs(u)+R>item.width*.5+side||f!==0||v-R<item.depth*.5||v+R>item.depth*.5+front)
      issues.push(action+' stance outside apron')
    if(v<=z||Math.hypot(u-x,v-z)>.706||y<.58||y>1.61)issues.push(action+' outside public reach')
    const aim=[x,y,Math.max(hit,z)+.004]
    const rays=ahead(g,{center:aim,n:[0,0,1],d:aim[2]},1.66)
    for(const h of [1.19,1.65]){
      const p=hidden(rays,[u,h,v],[aim])
      if(p)issues.push(action+' blocked from '+h+' at '+fmt(p))
    }
    runs.push(action+' '+Math.round(offset*1000))
  }
  return runs.join(' ')
}
for(const theme of themes){
  const composite=[],W=638,H=506
  const pose=async(g,a,b,k,row,col)=>{
    const {data}=image(g,a,b,k,W*2,H*2)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).png().toBuffer()
    composite.push({input,top:row*H,left:col*W})
  }
  const local=serviceRegister.filter(item=>item.themes.includes(theme)&&duty.get(item.id)==='post')
  assert.equal(local.length,1)
  for(const item of serviceRegister)if(!local.includes(item))assert.equal(postAccess(theme,item.id),undefined)
  const items=[postalDrop,local[0],post]
  for(const [row,item] of items.entries())for(const level of [false,true,'inspection']){
    const w=new Works(),done=capture(w),g=w.g,site=postAccess(theme,item.id)
    assert(site&&site.kind===['drop','branch','courier'][row])
    active=[]
    item.draw(w,theme,level)
    const parts=done(),ink=active
    active=undefined
    const report=examine(item,theme,level,true)
    const issues=metadata(item).concat(report.issues)
    for(const hit of skins(g,parts))issues.push('overlap '+hit)
    for(const group of islands(g,parts))
      issues.push('loose '+group.length+' '+group.slice(0,3).map(ref).join(' '))
    const rays=optical(g,ink,theme,site,issues),points=path(g,site,item,level,issues)
    console.log(theme,item.id,level,site.name,report.triangles,'triangles',rays,'rays',points,issues.length,'issues')
    if(issues.length){flagged++;for(const issue of issues.slice(0,28))console.log(' -',issue)}
    jobs++
    if(level===true){
      await pose(g,[.324,1.65,4.691],[0,1.226,.198],1.086,row,0)
      const n=ink[0]
      let x=0,y=0,z=0
      for(let i=n[0];i<n[1];i++){const p=vtx(g.pos,g.idx[i]);x+=p[0];y+=p[1];z+=p[2]}
      const k=n[1]-n[0],u=x/k,v=y/k,d=z/k
      await pose(g,[u-.457,1.65,d+2.317],[u,v-.2,d],row?1.16:.982,row,1)
    }
  }
  await sharp({create:{width:2*W,height:3*H,channels:3,background:'#ccc'}})
    .composite(composite).jpeg({quality:96}).toFile('post-services-'+theme+'.jpg')
}
console.log({jobs,flagged})
if(flagged)process.exitCode=1
