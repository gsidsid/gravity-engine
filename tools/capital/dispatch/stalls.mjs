// Production signs. Both sides, all three levels and all three climates.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const cast=new URL('citykit/letterpress/cast.ts',root).href
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
let current
globalThis.collectType=(draw,args)=>{
  if(!current)return draw(...args)
  const {g,lines}=current
  const first=g.idx.length
  const result=draw(...args)
  if(g.idx.length>first)lines.push({word:String(args[2]).toUpperCase(),standard:args[1],
    first,last:g.idx.length})
  return result
}
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==cast)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function castText(','function issueCaps(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function castText(...args){return globalThis.collectType(issueCaps,args)}\n'}
}})
const {inventory,furnish}=await library('../urban/fittings.ts')

const {add,mul,dot,sub,cross}=await library('../vessel/geometry.ts')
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
    draw(w)
    const g=w.g,lines=current.lines.filter(l=>l.word.trim()).map(l=>measure(g,l)).filter(Boolean)
    return {id,g,lines}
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
      if(b>=0&&a+b<=1)return true
    }
  }
  return false
}


const {dayBake}=await library('fitout/dayBake.ts')
const {dispatchDesk}=await library('fitout/dispatchDesk.ts')
const {metal}=await library('../port/metalwork.ts')
const issues=new Set()
const fmt=v=>v.map(q=>q.toFixed(3)).join(',')
const at=p=>p.method+'('+fmt(mul(add(p.low,p.high),.5))+')'
let caps=0,rays=0,faces=0
for(const theme of ['alpine','ice','badlands']){
  const buildings=inventory(theme)
  for(const [i,drawer] of [[1,dayBake],[3,dispatchDesk]])for(const lod of [0,1,2]) {
    const tag=theme+'/'+drawer.name+'/'+lod
    const flag=(...s)=>issues.add(tag+' '+s.join(' '))
    const w=new Works(),g=w.g,done=capture(w),m=metal.satin(0x778899)
    // Mount the two assemblies into the matching depth profile.
    if(i===1){
      g.box(m,[-1.368,.451,.708],[8.297,.902,.639])
      g.box(m,[-1.368,.947,.746],[8.521,.164,.843],lod===2?.041:0)
      g.box(m,[-1.368,.546,1.016],[8.193,.493,.179])
      g.box(m,[-1.368,.827,1.087],[8.023,.096,.138])
      g.box(m,[-1.368,.841,1.164],[7.915,.042,.036])
    }else{
      g.loft(m,[[-6.38,1.336,.718,.127],[-6.15,1.608,.908,.172],[2.374,1.682,.929,.068,.074],
        [2.761,1.493,.643,.033,.033]],[-.002,1.608,-.139])
    }
    const start=g.idx.length,first=g.pos.length/3
    drawer(w,theme,lod)
    const parts=done()
    for(const hit of skins(g,parts))flag(hit)
    let missing=0
    for(const group of islands(g,parts)){
      const p=group.find(p=>p.start>=first)
      if(p&&missing++<4)flag('loose',group.length,at(p))
    }
    for(const p of parts)if(p.start>=first){
      if(p.low[0]<(i===1?-5.63:-3)||p.high[0]>(i===1?2.9:2.025)||p.low[1]<.002||p.high[1]>(i===1?1.9:2.64)||
        p.low[2]<.25||p.high[2]>1.24501)flag('bound',at(p),fmt(p.low),fmt(p.high))
    }
    if(![g.pos,g.norm,g.finish,g.tint,g.uv].every(a=>a.every(Number.isFinite)))flag('finite')
    let op=0
    for(let j=start;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(k=>vtx(g.pos,k))
      const norm=cross(sub(b,a),sub(c,a)),ar=Math.hypot(...norm)
      while(op<parts.length-1&&parts[op].end<=ids[0])op++
      if(ar<1e-12||ids.some(k=>dot(norm,vtx(g.norm,k))>-.42*ar))flag('wind',at(parts[op]))
      faces++
    }
    const p=buildings.shelters[i]
    const model=issued(tag,w=>lod?p.build(w,lod===2):p.far(w))
    const lines=model.lines.filter(l=>l.d>0&&l.t<2.41&&l.l> (i===1?-5:-3.1)&&l.r<2.39&&l.n[2]>.999)
    if(lod&&i===3&&(!lines.some(l=>l.word==='INTERCITY')||!lines.some(l=>l.word==='CREW LIFT')))flag('missing passenger lines')
    for (const l of lines){
      if(l.standard!==theme)flag(l.word,'wrong edition',l.standard)
      const s=panel([l])
      const front=ahead(model.g,s,2.4)
      const points=l.caps
      for(const [dx,y,z] of [[-.55,1.68,2.8],[.65,1.82,3.2],[0,1.24,2.5],[0,1.52,4.25]]) {
        const eye=[s.center[0]+dx,y,z]
        if(hidden(front,eye,points))flag('occluded',l.word,fmt(eye))
        rays+=points.length
      }
      caps+=points.length
    }
    console.log(tag,(g.idx.length-start)/3,'tri',model.g.idx.length/3,'host',lines.map(l=>l.word).join('/'))
  }
}
console.log({faces,caps,rays,issues:issues.size})
for(const v of issues)console.log('issue',v)
assert.equal(issues.size,0)
