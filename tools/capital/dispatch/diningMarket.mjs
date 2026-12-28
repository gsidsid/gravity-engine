// HERITAGE COUNTERS. Hosted Node, THEMES=ice node tools/capital/dispatch/diningMarket.mjs
// Check the finished registry object as installed. The same test also
// calls the raw tool drawing so a finish can't hide a floating bracket.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const cast=new URL('citykit/merchants/lettering.ts',root).href
let current
globalThis.collect=(draw,args)=>{
  const g=current.g,first=g.idx.length,result=draw(...args)
  assert(g.idx.length>first,'empty merchant die')
  current.lines.push({word:args[1].name,standard:args[1].theme,first,last:g.idx.length})
  return result
}
const hook=registerHooks({load(url,c,next){
  const f=next(url,c)
  if(url!==cast)return f
  const src=typeof f.source==='string'?f.source:new TextDecoder().decode(f.source)
  const text=src.replace('export function signature(','function issueCaps(')
  assert.notEqual(text,src)
  return {...f,source:text+'\nexport function signature(...args){return globalThis.collect(issueCaps,args)}\n'}
}})
const {provisions}=await library('market/provisions.ts')
const {bench}=await library('market/craft.ts')
const {brine}=await library('market/preserves.ts')
const {add,mul,dot,sub,cross}=await library('../vessel/geometry.ts')
const {abs,min,max,hypot}=Math
const host=provisions.find(p=>p.id==='shopfront-brine-window')
assert(host)
hook.deregister()
const Y=[0,1,0]
const fmt=v=>v.map(q=>+q.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((q,i)=>(q+p.high[i])/2))+')'
const vtx=(p,i)=>p.slice(3*i,i*3+3)
function measure(g,{first,last,word,standard}){
  const n=[0,0,1],u=[1,0,0]
  let d=-Infinity
  for(let j=first;j<last;j++)d=max(d,g.pos[3*g.idx[j]+2])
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
  if(!(t-b>.016&&r-l>.042))return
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


let failed=0,jobs=0,rays=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const fine of [false,true])for(const mode of ['plain','street']){
    const desc=theme+' '+mode+' '+(fine?'full':'low'),issue=new Set()
    const {g,lines,parts}=issued(desc,w=>mode==='street'?host.draw(w,theme,fine):brine(bench(w,theme,fine)))
    if(!g.pos.length||![g.pos,g.norm,g.tint,g.finish].every(v=>v.every(Number.isFinite)))issue.add('bad mesh')
    for(const hit of skins(g,parts))issue.add('overlap '+hit)
    for(const group of islands(g,parts))issue.add('loose '+group.length+' '+group.slice(0,3).map(ref).join(' '))
    let k=0
    for(let i=0;i<g.idx.length;i+=3){
      const ids=g.idx.slice(i,i+3),points=ids.map(j=>vtx(g.pos,j)),[a,b,c]=points
      const n=cross(sub(b,a),sub(c,a)),area=hypot(...n)
      while(k<parts.length-1&&parts[k].end<=ids[0])k++
      if(!(area>1e-12)||ids.some(j=>dot(n,vtx(g.norm,j))>-.42*area))
        issue.add('winding '+ref(parts[k]))
      for(const [x,y,z] of points)if(abs(x)>host.width*.5+.001||abs(z)>host.depth*.5+.001||y>host.height+.001||y<-.001)
        issue.add('extent '+ref(parts[k]))
    }
    if(lines.length!==1)issue.add('mark count '+lines.length)
    for(const l of lines){
      if(l.standard!==theme)issue.add(l.word+' '+l.standard)
      const p=panel([l]),front=ahead(g,p,3.4)
      for(const offset of [-.51,0,.51]){
        const v=add(p.center,add(mul(l.u,2.754*offset),mul(l.n,2.754)))
        v[1]=1.65
        const bad=hidden(front,v,l.caps)
        if(bad)issue.add(l.word+' eye '+fmt(v)+' blocked by '+fmt(bad))
        rays+=l.caps.length
      }
    }
    console.log(desc,lines.map(l=>l.word).join('/'),g.idx.length/3,'triangles',issue.size,'flags')
    if(issue.size){failed++;console.log([...issue].slice(0,20))}
    jobs++
  }
}
console.log({failed,jobs,rays})
assert.equal(failed,0)
