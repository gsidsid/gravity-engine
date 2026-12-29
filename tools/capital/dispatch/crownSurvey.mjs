// Hosted only. THEMES=alpine PLATES=1 node tools/capital/dispatch/crownSurvey.mjs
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
    point[0]*mounted.p.side>mounted.p.start&&point[0]*mounted.p.side<mounted.p.start+mounted.p.sign){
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
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {diningRoom}=await library('merchants/diningPlan.ts')
const {diningSign}=await library('merchants/diningSign.ts')
const {restaurant}=await library('merchants/diningStreet.ts')
const {merchant}=await library('merchants/shops.ts')
const {housing,frontage,shopfront}=await library('../urban/estates/front.ts')
const {clients,estateIndex,firstAddition,familyLimit}=await library('../urban/estates/ledger.ts')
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

const ref=p=>p.method+'('+p.low.map((x,i)=>round((x+p.high[i])*.5)).join(',')+')'
function test(theme,p,lod,family){
 const w=new Works(),study=new Works()
 const {g}=study,body=merchant(theme,p.word),notes=new Set()
 const end=capture(study)
 diningSign(study,p,body,lod)
 const cuts=end(),a=g.pos
 const fail=t=>notes.add(t)
 for(const q of skins(g,cuts))fail('overlap '+q)
 for(const group of islands(g,cuts))fail('detached '+group.length+' '+group.slice(0,3).map(ref).join(' '))
 for(let i=0;i<a.length;i+=3){
   const x=p.side*a[i],y=a[i+1],z=a[i+2]-p.front
   if(!Number.isFinite(x+y+z)||x<p.start||x>p.start+p.sign||z<.057||z>2.85||y<3.299||y>4.66)fail('bounds '+[x,y,z].map(round))
 }
 let j=0
 for(let i=0;i<g.idx.length;i+=3){
  const ids=g.idx.slice(i,i+3),[a,b,c]=ids.map(k=>at(g.pos,k))
  const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
  while(j<cuts.length-1&&cuts[j].end<=ids[0])j++
  if(!(area>1e-12)||ids.some(k=>dot(n,at(g.norm,k))>-.42*area))fail('winding '+ref(cuts[j]))
 }
 if(g.idx.length/3>(lod===2?10000:5500))fail('geometry '+g.idx.length/3)
 mounted={p,w,draws:[]}
 if(clients[p.index].use===0)housing(w,theme,p.index,lod)
 else if(lod===2)frontage(w,theme,p.index)
 else shopfront(w,theme,p.index)
 const {draws}=mounted
 mounted=undefined
 if(draws.length!==2||!draws.find(d=>d.mode==='name')||!draws.find(d=>d.mode==='seal'))fail('missing sign '+draws.length)
 const parts=draws.map(d=>inspect(w.g,d,fail))
 if(parts.some(d=>d.name!==body.name))fail('identity')
 const tag=theme+'/'+family+'/'+p.sash+'/'+lod
 const row={tag,name:body.name,parts,word:p.word,cuts:cuts.length,tris:g.idx.length/3,errors:notes.size}
 proof.push(row)
 console.log(tag,body.name,p.word,row.tris,'tri',notes.size,'issues')
 for(const issue of notes)flags.push(tag+' '+issue)
 return {p,row}
}
async function plate(theme,leases){
 const W=694,H=257,layers=[]
 let i=0
 for(const sash of ['tea','coffee','bread','bistro','steam','grill']){
   const docs=leases.filter(v=>v.p.sash===sash)
   if(!docs.length)throw Error('missing '+sash)
   const {p,row}=docs.sort((a,b)=>b.p.sign-a.p.sign)[0]
   const w=new Works()
   restaurant(w,theme,p.index,p.side,2)
   const u=p.side*(p.start+p.sign*.5),z=p.front+p.depth
   const l=min(...row.parts.map(d=>d.x-d.width*.5)),r=max(...row.parts.map(d=>d.x+d.width*.5))
   const x=(l+r)*.5
   const frames=[[[u,.91,z+max(7,p.sign*.82)],[u,2.99,z],.748],[[x+.46,1.706,z+5],[x,3.941,z],min(1.311,4.366/(r-l+.62))]]
   for(const [j,[eye,aim,focal]] of frames.entries()){
     const {data}=image(w.g,eye,aim,focal,W*2,H*2)
     const input=await sharp(data,{raw:{width:W*2,height:H*2,channels:3}}).resize(W,H).jpeg({quality:92}).toBuffer()
     layers.push({input,left:j*(W+5),top:i*(H+5)})
   }
   ++i
 }
 await sharp({create:{width:W*2+5,height:6*H+25,channels:3,background:'#151719'}}).composite(layers).jpeg({quality:94}).toFile('crown-'+theme+'.jpg')
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 const list=[]
 for(let f=16;f<familyLimit;f++){
  if(f>=46&&f<firstAddition)continue
  for(const side of [-1,1]){
    const p=diningRoom(theme,estateIndex(f),side)
    if(!p)continue
    for(const lod of [1,2]){
      const row=test(theme,p,lod,f)
      if(lod===2)list.push(row)
    }
  }
 }
 if(sharp)await plate(theme,list)
}
writeFileSync('crown.json',JSON.stringify({proof,rays,flags}))
console.log({hangings:proof.length,rays,issues:flags.length,brands:[...new Set(proof.map(q=>q.name))].sort()})
for(const f of flags.slice(0,60))console.log(f)
if(!rays||flags.length)process.exitCode=1
