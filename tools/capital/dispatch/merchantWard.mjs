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
const {frontage,shopfront}=await library('../urban/estates/front.ts')
const {clients}=await library('../urban/estates/ledger.ts')
const {district,house,wall}=await library('../urban/commons/district.ts')
const {drawing:commission}=await library('../urban/commons/commission.ts')
const {street}=await library('../urban/commons/street.ts')
const {gallery}=await library('../urban/vaults/gallery.ts')
const {layouts}=await library('../urban/vaults/plans.ts')
const {building,bay}=await library('../urban/vaults/station.ts')
const {district:entrance,room}=await library('../urban/estates/returns.ts')
const {fascia}=await library('../urban/estates/directory.ts')
const {address}=await library('../urban/stacks/frame.ts')
const {shop}=await library('../urban/stacks/street.ts')
const {drawing,programmes}=await library('../urban/strata/station.ts')
const {concourse}=await library('../urban/strata/concourse.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const {streetRoom}=await library('fabric/streetRooms.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {cornice}=await library('merchants/cornice.ts')
const {commission:order}=await library('merchants/shops.ts')
let shops=0
const W=570,H=224,levels=[1,2]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 const composite=[],placed=new Map()
 let drawn=0
 const store=(key,draw,business,require=false,height=1.65)=>{
   const {g,lines}=issued(key,w=>draw(buildingWorks(w,theme)))
   const label=theme+'/'+key
   if(require&&!lines.length)issues.add(label+' no mark')
   shops++
   if(!g.pos.every(Number.isFinite))issues.add(label+' nonfinite vertices')
   for(const l of lines){
     ads++
     const tag=label+'/'+l.word
     if(l.standard!==theme)issues.add(tag+' climate '+l.standard)
     const p=panel([l]),obstacles=ahead(g,p,5),small=p.w<1.7
     const eyeY=typeof height==='number'?height:l.b-1.379
     const radius=small?4.33:Math.max(6.389,1.18*p.w)
     const stand=(dist,k)=>{
       const v=add(add(p.center,mul(l.u,k)),mul(l.n,dist))
       v[1]=eyeY
       return v
     }
     for(const k of [-.47,0,.47]){
       const eye=stand(radius,radius*k),bad=hidden(obstacles,eye,l.caps)
       if(bad)issues.add(tag+' '+fmt(eye)+' obstruction '+fmt(bad))
       rays+=l.caps.length
     }
     if(!business||composite.length>=24||(placed.get(business)??0)>=4)continue
     if(composite.some(x=>x.id===l.word))continue
     const eye=stand(radius*1.164,radius*.227)
     const {data}=image(g,eye,p.center,Math.min(1.5,radius*.993/(p.w+.701)),W,H)
     composite.push({id:l.word,data})
     placed.set(business,(placed.get(business)??0)+1)
   }
   return lines.map(l=>l.word).sort().join(',')
 }
 for(const [id,{size,use,front}] of clients.entries()){
   if(use===0||(!front&&id%3>0))continue
   const a=store('estate/'+id+'/2',g=>frontage(g,theme,id),'front')
   const b=store('estate/'+id+'/1',g=>shopfront(g,theme,id))
   if(a!==b)issues.add(theme+'/estate/'+id+' inconsistent '+a+' '+b)
   drawn++
   if(!front)continue
   const width=Math.min((size[0]-.6-3.035-5.58)*.521,use===3?13.972:12.231)
   for(const [j,key] of front.entries()){
     const m=order(theme,key)
     if(!m||width<6.33)continue
     for(const lod of [0,2])fit(theme+'/cornice/'+id+'/'+key+'/'+lod,w=>{
       w.g.box(metal.satin(),[0,0,-.132],[width,.861,.264])
       cornice(w,m,[0,0,0],width,j?1:-1,use===3&&!j,lod)
     })
   }
 }
 for(let edition=0;edition<4;edition++)for(let id=0;id<8;id++){
   const plan=commission(id,edition)
   for(const [i,wing] of plan.houses.entries()){
     if(!wing[5]||!order(theme,wing[5])||wing[1]!==0)continue
     for(const lod of levels)store('commons/'+id+'/'+edition+'/'+wing[5]+'/'+lod,w=>{
       const d=district(w,theme,id,lod,edition),b=house(d,wing,i)
       street(wall(b,b.street))
     },lod===2?'commons':'',true)
   }
 }
 for(const [i,key] of ['STRAPS','PRINTS','PARTS','COFFEE','LINEN','FITTINGS','SEEDS','BOOKS'].entries())
   store('market/'+key,w=>fascia(room(entrance(w,theme,2,6.434,1),-7.71,7.71,'market',key,i%2?1:-1)),'blade',true)
 for(const [i,stations] of layouts.entries())for(const row of stations){
   if(!row[12]||!order(theme,row[12]))continue
   store('vault/'+i+'/'+row[12],w=>gallery(bay(building(w,theme,i,2),row)),'vault',true,'raised')
 }
 for(const id of [3,8])for(const lod of [0,1,2])
   store('streetRoom/'+id+'/'+lod,w=>streetRoom(yard(w,theme,lod),0,id),lod===2?'streetRoom':'',true)
 for(let id=0;id<programmes.length;id++)store('strata/'+id,w=>concourse(drawing(w,theme,id,2)),'strata')
 for(let i=1;i<18;i++)
   store('stack/'+i,w=>shop(address(w,theme,1,2),0,0,22.426,false,i),'stack')
 const frame=await Promise.all(composite.map(async({id,data},i)=>{
   const input=await sharp(data,{raw:{width:W,height:H,channels:3}}).jpeg({quality:94}).toBuffer()
   return {input,left:i%3*W,top:Math.floor(i/3)*H}
 }))
 if(!frame.length)issues.add(theme+' no plates')
 else await sharp({create:{width:W*3,height:H*Math.ceil(frame.length/3),channels:3,background:'#ccc'}})
   .composite(frame).jpeg({quality:97}).toFile('merchantWard-'+theme+'.jpg')
 console.log(theme,drawn,composite.map(p=>p.id))
}
console.log({tri,shops,rays,ads,issues:issues.size})
for(const x of issues)console.log(x)
if(issues.size)process.exitCode=1
