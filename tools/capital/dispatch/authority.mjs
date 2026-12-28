// Production signs. Both sides, all three levels and all three climates.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'

// Watch the production writer. Its callback may project into nested
// translated and mirrored drawings. Measure *final* cap vertices after
// those changes, never the sign-shop's untransformed local coordinates.
const cast=new URL('citykit/letterpress/cast.ts',root).href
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
  if(!(t-b>.11&&r-l>.042))return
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

let cases=0,rays=0,surfaces=0
const problems=[]
const note=(...v)=>{problems.push(v);if(problems.length<18)console.log('FAIL',...v)}
const parent=new Works()
const expected=['BROTH','BATHS','STEAM PRESS','CHARGE','TOOL HIRE','FLEET WASH']
const editions=new Map()
for(const theme of ['alpine','ice','badlands']){
  const own=finishedWorks(parent,theme,'sign')
  const child=Object.create(own),sheet=Object.create(own.g)
  assert.equal(standardOf(child),theme)
  assert.equal(standardOf(sheet),theme)
  assert.equal(standardOf(parent),'flight')
  assert.equal(standardOf(parent.g),'flight')
  const reg=issued('airside',w=>flightLabel(specify(w,theme),'APRON',[0,0,0],2,.32,[0xcccccc,.22,72]))
  assert.equal(reg.lines[0]?.standard,'flight')
  const kit=inventory(theme)
  pavilions(theme,kit.entries)
  const hosts=[
    ...expected.map(word=>[kit.entries.get('pavilion '+word),word,2]),
    ...[...kit.porches.entries()].map(([kind,p])=>[p,kind==='aid'?'FIRST AID':kind==='shelter'?theme==='ice'?'WARM ROOM':'RAIN STOP':kind.toUpperCase(),1]),
    [kit.shelters[1],'DAY BREAD',1],[kit.shelters[3],'DISPATCH',1]]
  assert.equal(hosts.length,12)
  for(const [p,word,repeat] of hosts){
    assert(p,'missing '+word)
    let datum
    for(let lod=0;lod<=2;lod++){
      const id=[theme,word,lod].join('/')
      const model=issued(id,w=>{specify(w,'flight');if(!lod)p.far(w);else p.build(w,lod===2);assert.equal(standardOf(w),'flight')})
      cases++
      const {g}=model
      const lines=model.lines.filter(l=>l.word===word)
      if(lines.length!==repeat){note('missing words',id,lines.length);continue}
      if(repeat===2&&!(lines[0].n[2]*lines[1].n[2]<-.99))note('orientation',id)
      const glyphs=lines.map(l=>[l.l,l.r,l.t,l.b].map(n=>n.toFixed(5))).flat().join('/')
      if(!lod){datum=glyphs;if(expected.includes(word)){if(!editions.has(word))editions.set(word,new Set());editions.get(word).add(datum)}}
      else if(glyphs!==datum)note('changing type',id,datum,glyphs)
      for(const line of lines){
        const {first,last}=line
        const sign=panel([line])
        if(sign.standard!==theme||sign.h<.2||sign.w<1)note('wrong master or size',id,sign.standard,sign.w,sign.h)
        const vertices=new Map()
        const seen=new Set()
        for(let i=first;i<last;i+=3){
          const tri=g.idx.slice(i,i+3).map(j=>vtx(g.pos,j))
          const [a,b,c]=tri,f=cross(sub(b,a),sub(c,a))
          if(dot(f,vtx(g.norm,g.idx[i]))>=0 || !Number.isFinite(f[0]+f[1]+f[2]))note('winding',id,tri)
          const key=tri.map(t=>t.join(',')).sort().join('-')
          if(seen.has(key))note('duplicate',id)
          seen.add(key)
          for(const v of tri) if(abs(dot(v,line.n)-line.d)<.00001)vertices.set(v.join(','),v)
        }
        const targets=line.caps.concat([...vertices.values()])
        const front=ahead(g,sign,16)
        for(const [side,height,reach] of [[0,1.25,3.9],[-1.13,1.65,4.6],[2.2,1.65,6.17],[0,1.86,8.4],[-3.72,1.54,13]]){
          const eye=add(sign.center,add(mul(sign.n,reach),mul(sign.u,side)))
          eye[1]=height
          if(hidden(front,eye,targets))note('occlusion',id,line.n,eye)
          rays+=targets.length
        }
        surfaces++
      }
    }
  }
  console.log(theme,hosts.length,'full hosts',cases,surfaces,rays)
}
for(const [word,list] of editions)assert.equal(list.size,3,word)
console.log({cases,surfaces,rays,issues:problems.length})
assert.equal(problems.length,0)
