// Production signs. Both sides, all three levels and all three climates.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const cast=new URL('citykit/merchants/lettering.ts',root).href
const civic=new URL('citykit/merchants/publicWorks.ts',root).href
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
  if(url===civic){
    const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
    const text=src.replace('export function civicMark(','function issueMark(')
    assert.notEqual(text,src)
    return {...f,source:text+'\nexport function civicMark(...args){return globalThis.collectType(()=>issueMark(...args),[args[0],{name:args[2],theme:args[1]}])}\n'}
  }
  if(url!==cast)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function signature(','function issueCaps(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function signature(...args){return globalThis.collectType(issueCaps,args)}\n'}
}})
const {inventory}=await library('../urban/fittings.ts')

const {add,mul,dot,sub,cross,unit}=await library('../vessel/geometry.ts')
const {standardOf,specify}=await library('letterpress/measure.ts')
const {finishedWorks}=await library('surface.ts')
const {pavilions}=await library('../urban/promenade/pavilions.ts')
const {flightLabel}=await library('letterpress/cast.ts')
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


const cases=[
 ['BROTH',5.16,3.06,4.94,6.23,0xffbc64],['BATHS',4.86,4.33,4.94,5.67,0x77ddcf],
 ['STEAM PRESS',10.41,3.48,4.3,5.04,0xff9c80],['TOOL HIRE',9.24,3.53,4.6,5.34,0xffd882],
 ['CHARGE',5.37,3.74,5.88,6.61,0x97e5ad],['FLEET WASH',8.56,10.04,4.6,5.35,0x9edcf8]
]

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
const {relief}=await library('civic/relief.ts')
const {flag,bakery}=await library('merchants/suspension.ts')
const {merchant}=await library('merchants/shops.ts')
const {signature}=await library('merchants/lettering.ts')
const {metal}=await library('../port/metalwork.ts')
const {serviceHead}=await library('merchants/hatch.ts')
const {workRoof}=await library('fitout/workRoof.ts')
const {serviceCase}=await library('tenants/returns.ts')
const {dayBake}=await library('fitout/dayBake.ts')
const {archiveEave,waterEave}=await library('merchants/publicWorks.ts')
const {waybill}=await library('merchants/waybill.ts')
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
function sight(theme,id,f,expect){
  const {g,lines}=issued(id,f)
  if(lines.length!==expect)issues.add(id+' found '+lines.length+' expected '+expect)
  for(const l of lines){
    if(l.standard!==theme)issues.add(id+' issue '+l.word+' '+l.standard)
    const p=panel([l]),front=ahead(g,p,3.4),small=l.t<2.05||l.t-l.b<.16&&l.t<3.18
    const r=small?2.27:l.t<3.1?4.45:7.72
    for(const offset of [-.59,0,.59]){
      const v=add(p.center,add(mul(l.u,r*offset),mul(l.n,r)))
      v[1]=1.65
      const bad=hidden(front,v,l.caps)
      if(bad)issues.add(id+' '+l.word+' eye '+fmt(v)+' blocked by '+fmt(bad))
      rays+=l.caps.length
    }
    ads++
  }
  console.log(id,'issued',lines.map(l=>l.word).join(' / '),g.idx.length/3,'triangles')
  return g
}
const W=692,H=244
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const kit=inventory(theme)
  if(!kit.entries.get('pavilion BROTH'))pavilions(theme,kit.entries)
  const composite=[]
  async function photo(g,eye,aim,focal,row,col){
    const {data}=image(g,eye,aim,focal,W*2,H*2)
    const input=await sharp(data,{raw:{width:2*W,height:2*H,channels:3}}).resize(W,H).jpeg({quality:96}).toBuffer()
    composite.push({input,top:row*H,left:col*W})
  }
  const keys=['DAY BREAD','BROTH','BATHS','STEAM PRESS','TOOL HIRE','CHARGE','FLEET WASH','FIRST AID','SEEDS','BOOKS','OPTICS','COFFEE','PARTS','STUDIO','KEYS','SUPPLY','PARCELS','BANK']
  for(const key of keys){
    const m=merchant(theme,key)
    fit(theme+'/'+key+'/die',w=>{
      w.g.box(metal.satin(),[0,0,-.054],[6,1,.108])
      signature(w,m,[0,0,.024],5.84,.742,.03,2,'signature')
    })
    fit(theme+'/'+key+'/blade',w=>flag(w,m,0,2.822,3.931))
    devices++
  }
  for(const level of [0,1,2]){
    for(const [row,[name,width,depth,soffit,h,letter]] of cases.entries()){
      const host=kit.entries.get('pavilion '+name),tag=theme+'/'+name+'/'+level
      fit(tag+'/roof',w=>workRoof(w,theme,{name,width,depth,soffit,letter},level,metal.enamel()))
      if(row<4)fit(tag+'/return',w=>{
        workRoof(w,theme,{name,width,depth,soffit,letter},level,metal.enamel())
        serviceCase(w,theme,level,host.window,metal.enamel())
        serviceHead(w,theme,name,level)
      })
      const g=sight(theme,tag,w=>level?host.build(w,level===2):host.far(w),!row?2+(theme==='badlands'?1:0):row===4?1:2)
      if(level!==2)continue
      await photo(g,[.41,1.65,-depth*.5-7.21],[0,soffit-.351,-depth*.5],Math.min(1.182,7.02/width),row,0)
      await photo(g,[.37,1.65,depth*.5+7.21],[0,soffit+.084,depth*.5],Math.min(1.29,7.25/width),row,1)
      if(!row){
        const {span,bars,head,glass}=host.window
        const x=span*(.5-.5*(bars[1]+bars[2]))
        await photo(g,[x-.25,1.65,glass-2.05],[x,head-.462,glass+.065],1.41,7,1)
        await photo(g,[-.9,1.65,glass-4.52],[0,1.931,glass+.14],.94,8,0)
        await photo(g,[2.41,2.01,glass-5.149],[.12,4.645,glass+.11],.936,8,1)
        await photo(g,[1.1,1.65,glass-2.321],[span*.268,1.917,glass+.154],.871,9,0)
        await photo(g,[-1.1,1.65,glass-2.321],[-span*.268,1.917,glass+.154],.871,9,1)
        await photo(g,[-.319,1.65,5.287],[0,1.88,1.236],.513,14,0)
        await photo(g,[.919,1.65,glass-2.614],[1.213,1.03,glass+.591],.832,14,1)
      }
    }
    const label=theme+'/bakery/'+level
    fit(label,w=>bakery(w,theme,level))
    fit(label+'/counter',w=>{
      w.g.box(metal.satin(),[-1.368,.451,.708],[8.297,.902,.639])
      w.g.box(metal.satin(),[-1.368,.947,.746],[8.521,.164,.843])
      w.g.box(metal.satin(),[-1.368,.546,1.016],[8.193,.493,.179])
      dayBake(w,theme,level)
    })
    for(const [row,[name,host,draw,count,focus]] of [
      ['archive',kit.entries.get('porch archive'),archiveEave,2,[-1.13,3.063,1.137]],
      ['refill',kit.entries.get('porch refill'),waterEave,1,[.712,3.497,1.354]],
      ['dispatch',kit.shelters[3],waybill,2,[-.494,2.967,1.091]],
    ].entries()){
      const title=theme+'/'+name+'/'+level
      fit(title,w=>{
        if(row===2){
          for(const s of [-1,1])w.g.box(metal.satin(),[-.494+s*.379*4.663,3.181,.998],[.073,.286,.089])
        }else{
          const back=row===0?1.041:1.278,y=row===0?3.214:3.41
          w.g.box(metal.satin(),[0,y,back-.047],[5.09,.141,.094])
        }
        draw(w,theme,level)
      })
      const mesh=sight(theme,title,w=>level?host.build(w,level===2):host.far(w),count)
      for(let k=0;k<mesh.pos.length;k+=3){
        if(Math.abs(mesh.pos[k])>host.width*.5+.001||Math.abs(mesh.pos[k+2])>host.depth*.5+.001||
          mesh.pos[k+1]<-.001||mesh.pos[k+1]>host.height+.001){
          issues.add(title+' envelope '+fmt(mesh.pos.slice(k,k+3)));break
        }
      }
      if(level===2){
        const [a,h,c]=focus
        await photo(mesh,[a-.402,1.65,c+4.163],focus,1.164,row+10,0)
        await photo(mesh,[a+1.181,1.65,c+8.762],[a,h-.872,c-.234],.771,row+10,1)
      }
    }
    const p=kit.shelters[1]
    const g=sight(theme,label,w=>level?p.build(w,level===2):p.far(w),2)
    const s=sight(theme,theme+'/aid/'+level,w=>relief(w,theme,level,'FIRST AID'),1)
    if(level===2){
      await photo(g,[-1.38,1.65,6.9],[-1.823,2.436,1.013],1.086,6,0)
      await photo(s,[.41,1.65,8.61],[-.41,3.522,1.463],1.26,6,1)
      await photo(g,[-1.182,1.647,8.7],[-1.437,1.834,.969],.712,7,0)
      await photo(g,[-3.376,1.671,4.893],[-2.873,1.441,.923],.794,13,0)
      await photo(g,[-2.319,1.722,2.717],[-2.577,1.219,.802],1.017,13,1)
    }
  }
  await sharp({create:{width:W*2,height:H*15,channels:3,background:'#ccc'}}).composite(composite).jpeg({quality:95}).toFile('diningBrands-'+theme+'.jpg')
}
console.log({tri,rays,ads,devices,issues:issues.size})
for(const x of issues)console.log(x)
if(issues.size)process.exitCode=1
