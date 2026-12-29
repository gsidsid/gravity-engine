// Hosted only. THEMES=alpine PLATES=1 node tools/capital/dispatch/marquee.mjs
// Walk both sides of the finished wall at 1.65 m and test every foreground cap.
// The optional studio plate omits game lighting and animated glass.
import {Works,library,root} from '../terrace/load.mjs'
import {createRequire,registerHooks} from 'node:module'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const file=new URL('citykit/merchants/lettering.ts',root).href
let mounted
globalThis.measureMarquee=(draw,args)=>{
  if(!mounted||args[0]!==mounted.w)return draw(...args)
  const g=mounted.w.g,first=g.idx.length,ret=draw(...args)
  const [,m,point,,,,,mode]=args
  if(point[1]>3.52&&point[2]>mounted.p.front+mounted.p.depth-.08&&
    point[0]*mounted.p.side>mounted.p.start&&point[0]*mounted.p.side<mounted.p.start+mounted.p.w){
    mounted.draws.push({first,last:g.idx.length,point,name:m.name,mode})
  }
  return ret
}
const hook=registerHooks({load(url,context,next){
  const file0=next(url,context)
  if(url!==file)return file0
  const src=typeof file0.source==='string'?file0.source:new TextDecoder().decode(file0.source)
  const patched=src.replace('export function signature(','function issue(')
  assert.notEqual(patched,src)
  return {...file0,source:patched+'\nexport function signature(...args){return globalThis.measureMarquee(issue,args)}\n'}
}})
const {rig}=await library('merchants/trades/kit.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {retail}=await library('merchants/trades/street.ts')
const {survey}=await library('merchants/trades/marqueeCast.ts')
const {fascia}=await library('merchants/trades/fascia.ts')
const {housing,frontage,shopfront}=await library('../urban/estates/front.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
hook.deregister()
const {max,min,abs}=Math
const sharp=process.env.PLATES?createRequire(new URL('station.ts',root))('sharp'):null
const round=x=>+x.toFixed(5)
const proof=[],flags=[]
let rays=0
const at=(a,b)=>a.slice(b*3,b*3+3)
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
    // Skip sign triangles behind this diagnostic lens. Actual occlusion comes from both sides of each installed face.
    if(min(a[2],b[2],c[2])<=0)continue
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

function inspect(g,{first,last,point:[x,y,z],name,mode},fail){
  const {pos,idx}=g,caps=[]
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  for(let i=first;i<last;i+=3){
    const tri=[at(pos,idx[i]),at(pos,idx[i+1]),at(pos,idx[i+2])]
    if(tri.some(p=>abs(p[2]-z)>.00001))continue
    for(const v of tri){l=min(l,v[0]);r=max(r,v[0]);b=min(b,v[1]);t=max(t,v[1])}
    const [a,c,d]=tri
    caps.push(a.map((v,j)=>(v+c[j]+d[j])/3))
    for(const v of tri)caps.push(v.map((n,j)=>n*.78+.22*(a[j]+c[j]+d[j])/3))
  }
  if(caps.length<8||t-b<.263||b<3.54||t>4.44)fail(mode+' cap extent '+[b,t,caps.length])
  const eyes=[[-3.7,3.671],[0,2.919],[3.7,3.671],[0,7.817]].map(([offset,d])=>[x+offset,1.65,z+d])
  const covering=eyes.map(()=>new Set())
  let firstBlock
  for(let i=0;i<idx.length;i+=3){
    if(i>=first&&i<last)continue
    const k=idx[i]*3,m=idx[i+1]*3,n=idx[i+2]*3
    const front=max(pos[k+2],pos[m+2],pos[n+2])-z
    if(front<.00007)continue
    const dx=1.37*front,dy=1.014*front
    if(max(pos[k+1],pos[m+1],pos[n+1])<b-dy||min(pos[k+1],pos[m+1],pos[n+1])>t||
       max(pos[k],pos[m],pos[n])<l-dx||min(pos[k],pos[m],pos[n])>r+dx)continue
    const a=at(pos,idx[i]),u=sub(at(pos,idx[i+1]),a),v=sub(at(pos,idx[i+2]),a)
    for(const [k,eye] of eyes.entries()){
      const f=sub(eye,a),q=cross(f,u),det=dot(v,q)
      for(const [j,p] of caps.entries()){
        const dir=sub(p,eye),h=cross(dir,v),scale=dot(u,h)
        if(abs(scale)<1e-12)continue
        const t=det/scale
        if(t<.000003||t>.99999)continue
        const r=dot(f,h)/scale,s=dot(dir,q)/scale
        if(r>=0&&s>=0&&r+s<=1){
          covering[k].add(j)
          firstBlock??={eye:eye.map(round),point:p.map(round),block:a.map(round)}
        }
      }
    }
  }
  rays+=eyes.length*caps.length
  const blocked=covering.map(s=>s.size)
  if(firstBlock)fail(mode+' blocked '+blocked.join('/')+' of '+caps.length+' '+JSON.stringify(firstBlock))
  return {name,mode,triangles:caps.length/4,blocked,width:round(r-l),height:round(t-b),x:round(x),z:round(z)}
}

function test(p,lod){
  const w=new Works(),study=new Works(),b=rig(study,p,lod),q=survey(b)
  const fail=t=>flags.push([p.theme,p.index,p.side,lod,p.m.name,t].join(' '))
  mounted={p,w,draws:[]}
  if(clients[p.index].use===0)housing(w,p.theme,p.index,lod)
  else if(lod===2)frontage(w,p.theme,p.index)
  else shopfront(w,p.theme,p.index)
  const {draws}=mounted
  mounted=undefined
  if(!draws.some(s=>s.mode==='name')||!draws.some(s=>s.mode==='seal')||draws.length!==2)fail('draw count '+draws.length)
  const parts=draws.map(d=>inspect(w.g,d,fail))
  if(parts.some(d=>d.name!==p.m.name))fail('store identity mismatch')
  fascia(b)
  let zmax=0,ymax=0
  for(let j=0;j<study.g.pos.length;j+=3){
    zmax=max(zmax,study.g.pos[j+2]-p.front-p.depth)
    ymax=max(ymax,study.g.pos[j+1])
  }
  if(zmax>.167||ymax>4.535)fail('outside head '+[round(zmax),round(ymax)])
  const row={theme:p.theme,index:p.index,side:p.side,word:p.word,merchant:p.m.name,lod,
    trade:p.m.business,variant:q.variant,parts,triangles:study.g.idx.length/3,zmax:round(zmax),ymax:round(ymax)}
  proof.push(row)
  console.log(p.theme,p.index,p.word,p.m.name,lod,'variant',q.variant,row.triangles,'caps',
    parts.map(s=>s.triangles).join('/'),'blocked',parts.map(s=>s.blocked.join('/')).join(' '))
  return {row,p,q}
}

async function board(theme,all){
  const W=639,H=282,C=596,layers=[]
  const shots=[]
  for(const trade of ['theatre','sound','nursery']){
    const opts=all.filter(s=>s.row.trade===trade),choose=new Map()
    for(const item of opts)if(!choose.has(item.q.variant))choose.set(item.q.variant,item)
    if(choose.size<2)flags.push(theme+' only one layout for '+trade)
    shots.push(...choose.values())
  }
  if(!sharp||!shots.length)return
  for(const [i,{p,q}] of shots.entries()){
    const room=new Works()
    retail(room,theme,p.index,p.side,2)
    const x=p.side*(p.start+p.w*.5),z=p.depth+p.front
    const center=p.side*(p.start+(q.x+q.dir*q.run*.5+q.u-q.dir*.521)*.5)
    const span=abs(q.u-q.x)+q.run*.5+1.337
    const views=[
      [[x+(i%2?.59:-.41),1.65,z+max(p.w*.877,6)],[x,2.32,z-.056],.774,W,0],
      [[center+p.side*1.147,1.65,z+4.341],[center,3.947,z],4.68/span,C,W],
    ]
    for(const [eye,aim,focal,width,left] of views){
      const {data}=image(room.g,eye,aim,focal,width*2,H*2)
      const input=await sharp(data,{raw:{width:width*2,height:H*2,channels:3}}).resize(width,H).jpeg({quality:91}).toBuffer()
      layers.push({input,left,top:i*H})
    }
  }
  await sharp({create:{width:W+C,height:H*shots.length,channels:3,background:'#1c1d22'}})
    .composite(layers).jpeg({quality:93}).toFile('marquee-'+theme+'.jpg')
}

for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const all=[]
  for(let i=0;i<clients.length;i++)for(const side of [-1,1]){
    const p=tenancy(theme,i,side)
    if(!p||p.use!=='florist'&&p.use!=='audio')continue
    const a=test(p,1),item=test(p,2)
    if(JSON.stringify(a.row.parts)!==JSON.stringify(item.row.parts))flags.push(theme+' '+p.index+' LOD caps change')
    all.push(item)
  }
  if(all.length<26)flags.push(theme+' missing leases '+all.length)
  await board(theme,all)
}
writeFileSync('marquee.json',JSON.stringify({proof,flags,rays},null,2))
console.log(proof.length+' heads, '+rays+' rays, '+flags.length+' flags')
if(flags.length){console.log(flags.slice(0,28));process.exitCode=1}
